/**
 * Creates an OWNER account or promotes an existing user to OWNER.
 *
 *   npm run admin:create
 *
 * Interactive only: the e-mail and the password are typed at the prompt
 * (password hidden), never passed as arguments, so they do not end up in
 * shell history or process lists. Weak passwords are refused by the same
 * policy as the website. Uses DATABASE_URL from the environment / .env.
 */
import "dotenv/config";

import { createInterface } from "node:readline";
import { Writable } from "node:stream";

import { PrismaPg } from "@prisma/adapter-pg";

import { PrismaClient } from "../src/generated/prisma/client";
import { hashPassword } from "../src/server/auth/password";
import { passwordSchema } from "../src/shared/schemas/auth";
import { emailSchema, personNameSchema } from "../src/shared/schemas/common";

if (process.argv.length > 2) {
  console.error("Ova skripta ne prima argumente. Pokrenite je bez njih i unesite podatke na upit.");
  process.exit(1);
}
if (!process.stdin.isTTY) {
  console.error("Pokrenite skriptu u interaktivnom terminalu (lozinka se unosi skriveno).");
  process.exit(1);
}
if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL nije postavljen.");
  process.exit(1);
}

let muted = false;
const output = new Writable({
  write(chunk, _encoding, callback) {
    if (!muted) process.stdout.write(chunk);
    callback();
  },
});
const rl = createInterface({ input: process.stdin, output, terminal: true });

function ask(question: string, { hidden = false } = {}): Promise<string> {
  return new Promise((resolve) => {
    process.stdout.write(question);
    muted = hidden;
    rl.question("", (answer) => {
      muted = false;
      if (hidden) process.stdout.write("\n");
      resolve(answer);
    });
  });
}

async function main() {
  const db = new PrismaClient({
    adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }),
  });
  try {
    const emailResult = emailSchema.safeParse(await ask("E-mail administratora: "));
    if (!emailResult.success) throw new Error(emailResult.error.issues[0]!.message);
    const email = emailResult.data;

    const existing = await db.user.findUnique({
      where: { email },
      select: { id: true, role: true },
    });
    let name: string | null = null;
    if (existing) {
      const answer = await ask(
        `Korisnik postoji (uloga ${existing.role}). Postaviti ulogu OWNER i novu lozinku? (da/ne): `,
      );
      if (answer.trim().toLowerCase() !== "da") {
        console.log("Prekinuto, ništa nije promijenjeno.");
        return;
      }
    } else {
      const nameInput = (await ask("Ime i prezime (opcionalno): ")).trim();
      if (nameInput) {
        const parsed = personNameSchema.safeParse(nameInput);
        if (!parsed.success) throw new Error(parsed.error.issues[0]!.message);
        name = parsed.data;
      }
    }

    const password = await ask("Lozinka (skriveno): ", { hidden: true });
    const policy = passwordSchema.safeParse(password);
    if (!policy.success) throw new Error(policy.error.issues[0]!.message);
    if ((await ask("Ponovite lozinku: ", { hidden: true })) !== password) {
      throw new Error("Lozinke se ne podudaraju.");
    }

    const passwordHash = await hashPassword(password);
    const now = new Date();
    if (existing) {
      await db.user.update({
        where: { id: existing.id },
        data: {
          role: "OWNER",
          passwordHash,
          isBlocked: false,
          emailVerified: now,
          // End every session that used the old password.
          sessionVersion: { increment: 1 },
        },
      });
      console.log(`✔ ${email} je sada OWNER.`);
    } else {
      await db.user.create({
        data: { email, name, role: "OWNER", passwordHash, emailVerified: now },
      });
      console.log(`✔ Kreiran OWNER nalog ${email}. Prijava: /admin/prijava`);
    }
  } finally {
    rl.close();
    await db.$disconnect();
  }
}

main().catch((e: unknown) => {
  console.error(`✖ ${e instanceof Error ? e.message : String(e)}`);
  process.exitCode = 1;
});
