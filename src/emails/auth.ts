import { button, emailLayout, p, type RenderedEmail } from "./layout";

/** Auth e-mails. Every user-provided value (name, links) is escaped by the helpers. */

const greeting = (name: string | null | undefined) => (name ? `Pozdrav ${name},` : "Pozdrav,");

export function verifyEmailTemplate({
  name,
  url,
}: {
  name?: string | null;
  url: string;
}): RenderedEmail {
  const subject = "Potvrdite e-mail adresu – Mavi Star";
  const html = emailLayout({
    title: "Potvrdite e-mail adresu",
    bodyHtml:
      p(greeting(name)) +
      p(
        "hvala što ste otvorili nalog u Mavi Star webshopu. Potvrdite e-mail adresu klikom na dugme:",
      ) +
      button("Potvrdi e-mail", url) +
      p("Link vrijedi 24 sata. Ako niste otvorili nalog, zanemarite ovu poruku."),
  });
  const text = `${greeting(name)}

hvala što ste otvorili nalog u Mavi Star webshopu. Potvrdite e-mail adresu otvaranjem linka:
${url}

Link vrijedi 24 sata. Ako niste otvorili nalog, zanemarite ovu poruku.`;
  return { subject, html, text };
}

export function resetPasswordTemplate({
  name,
  url,
}: {
  name?: string | null;
  url: string;
}): RenderedEmail {
  const subject = "Nova lozinka – Mavi Star";
  const html = emailLayout({
    title: "Postavite novu lozinku",
    bodyHtml:
      p(greeting(name)) +
      p(
        "primili smo zahtjev za novu lozinku za vaš nalog. Novu lozinku postavite klikom na dugme:",
      ) +
      button("Postavi novu lozinku", url) +
      p(
        "Link vrijedi 1 sat i može se iskoristiti samo jednom. Nakon promjene lozinke bićete odjavljeni sa svih uređaja. Ako niste tražili novu lozinku, zanemarite ovu poruku.",
      ),
  });
  const text = `${greeting(name)}

primili smo zahtjev za novu lozinku za vaš nalog. Novu lozinku postavite otvaranjem linka:
${url}

Link vrijedi 1 sat i može se iskoristiti samo jednom. Ako niste tražili novu lozinku, zanemarite ovu poruku.`;
  return { subject, html, text };
}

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
