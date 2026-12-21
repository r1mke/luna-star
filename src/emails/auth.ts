import { button, emailLayout, p, type RenderedEmail } from "./layout";

/**
 * Security notice, not editable in the admin (the other account e-mails are
 * in templates.ts). Every user-provided value is escaped by the helpers.
 */

const greeting = (name: string | null | undefined) => (name ? `Pozdrav ${name},` : "Pozdrav,");

export function alreadyRegisteredTemplate({
  name,
  loginUrl,
  resetUrl,
}: {
  name?: string | null;
  loginUrl: string;
  resetUrl: string;
}): RenderedEmail {
  const subject = "Pokušaj registracije – Mavi Star";
  const html = emailLayout({
    title: "Već imate nalog",
    bodyHtml:
      p(greeting(name)) +
      p(
        "neko (vjerovatno vi) pokušao je otvoriti novi nalog s ovom e-mail adresom, ali nalog već postoji.",
      ) +
      button("Prijavi se", loginUrl) +
      p(`Zaboravili ste lozinku? Novu možete postaviti ovdje: ${resetUrl}`) +
      p("Ako to niste bili vi, zanemarite ovu poruku. Vaš nalog je siguran."),
  });
  const text = `${greeting(name)}

neko (vjerovatno vi) pokušao je otvoriti novi nalog s ovom e-mail adresom, ali nalog već postoji.
Prijava: ${loginUrl}
Nova lozinka: ${resetUrl}

Ako to niste bili vi, zanemarite ovu poruku. Vaš nalog je siguran.`;
  return { subject, html, text };
}
