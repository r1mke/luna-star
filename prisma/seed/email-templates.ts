/**
 * Default e-mail texts for every event in docs/01-analiza.md §11.5.
 * {{placeholders}} are filled (and HTML-escaped) by the mailer in phase 5.
 * The shop edits these in the admin; the seed only creates missing ones.
 *
 * Placeholders: customerName, orderNumber, orderItems, orderTotal, shippingFee,
 * shippingAddress, trackingNumber, trackingUrl, courierName, cancelReason,
 * requestNumber, requestType, decisionMessage, refundAmount, refundMethod,
 * newTrackingNumber, actionUrl, adminUrl, shopPhone, shopHours.
 */
export type EmailTemplateSeed = { key: string; name: string; subject: string; body: string };

const SIGNATURE = `\n\nHvala što kupujete u Mavi Staru!\nMavi Star, Kakanj · {{shopPhone}} · {{shopHours}}`;

export const EMAIL_TEMPLATES: readonly EmailTemplateSeed[] = [
  {
    key: "order.created",
    name: "Narudžba primljena (kupcu)",
    subject: "Primili smo vašu narudžbu {{orderNumber}}",
    body:
      "Poštovani/a {{customerName}},\n\nhvala na narudžbi! Uskoro ćemo vas nazvati da potvrdimo narudžbu prije slanja.\n\n" +
      "Broj narudžbe: {{orderNumber}}\n{{orderItems}}\nDostava: {{shippingFee}}\nUkupno za plaćanje pouzećem: {{orderTotal}}\n\n" +
      "Adresa dostave:\n{{shippingAddress}}" +
      SIGNATURE,
  },
  {
    key: "order.created.admin",
    name: "Nova narudžba (adminu)",
    subject: "Nova narudžba {{orderNumber}} – {{orderTotal}}",
    body:
      "Stigla je nova narudžba {{orderNumber}}.\n\nKupac: {{customerName}}\n{{shippingAddress}}\n\n{{orderItems}}\nUkupno: {{orderTotal}}\n\n" +
      "Otvori u adminu: {{adminUrl}}",
  },
  {
    key: "order.confirmed",
    name: "Narudžba potvrđena",
    subject: "Narudžba {{orderNumber}} je potvrđena",
    body:
      "Poštovani/a {{customerName}},\n\nvaša narudžba {{orderNumber}} je potvrđena i pripremamo je za slanje. " +
      "Javit ćemo vam kada paket krene." +
      SIGNATURE,
  },
  {
    key: "order.shipped",
    name: "Narudžba poslana",
    subject: "Vaša narudžba {{orderNumber}} je poslana",
    body:
      "Poštovani/a {{customerName}},\n\nvaša narudžba {{orderNumber}} je predana kurirskoj službi {{courierName}}.\n" +
      "Broj pošiljke: {{trackingNumber}}\nPraćenje pošiljke: {{trackingUrl}}\n\n" +
      "Iznos za plaćanje kuriru pri preuzimanju: {{orderTotal}}." +
      SIGNATURE,
  },
  {
    key: "order.delivered",
    name: "Narudžba isporučena",
    subject: "Narudžba {{orderNumber}} je isporučena",
    body:
      "Poštovani/a {{customerName}},\n\nvaša narudžba {{orderNumber}} je isporučena. Nadamo se da ste zadovoljni!\n\n" +
      "Ako vam veličina ne odgovara, zamjenu ili povrat možete zatražiti u roku od 14 dana: {{actionUrl}}" +
      SIGNATURE,
  },
  {
    key: "order.cancelled",
    name: "Narudžba otkazana",
    subject: "Narudžba {{orderNumber}} je otkazana",
    body:
      "Poštovani/a {{customerName}},\n\nvaša narudžba {{orderNumber}} je otkazana.\nRazlog: {{cancelReason}}\n\n" +
      "Za sva pitanja nazovite nas na {{shopPhone}}." +
      SIGNATURE,
  },
  {
    key: "exchange.received",
    name: "Zahtjev za zamjenu/povrat primljen (kupcu)",
    subject: "Primili smo vaš zahtjev ({{requestType}}) za narudžbu {{orderNumber}}",
    body:
      "Poštovani/a {{customerName}},\n\nzaprimili smo vaš zahtjev ({{requestType}}) za narudžbu {{orderNumber}}. " +
      "Pregledat ćemo ga u najkraćem roku i javiti vam odluku.\n\nStatus zahtjeva: {{actionUrl}}" +
      SIGNATURE,
  },
  {
    key: "exchange.received.admin",
    name: "Novi zahtjev za zamjenu/povrat (adminu)",
    subject: "Novi zahtjev ({{requestType}}) – narudžba {{orderNumber}}",
    body: "Kupac {{customerName}} je poslao zahtjev ({{requestType}}) za narudžbu {{orderNumber}}.\n\nOtvori u adminu: {{adminUrl}}",
  },
  {
    key: "exchange.approved",
    name: "Zahtjev odobren",
    subject: "Vaš zahtjev za narudžbu {{orderNumber}} je odobren",
    body:
      "Poštovani/a {{customerName}},\n\nvaš zahtjev ({{requestType}}) je odobren.\n{{decisionMessage}}\n\n" +
      "Detalji i sljedeći koraci: {{actionUrl}}" +
      SIGNATURE,
  },
  {
    key: "exchange.rejected",
    name: "Zahtjev odbijen",
    subject: "Odgovor na vaš zahtjev za narudžbu {{orderNumber}}",
    body:
      "Poštovani/a {{customerName}},\n\nnažalost, vaš zahtjev ({{requestType}}) ne možemo odobriti.\nRazlog: {{decisionMessage}}\n\n" +
      "Za sva pitanja nazovite nas na {{shopPhone}}." +
      SIGNATURE,
  },
  {
    key: "exchange.shipped",
    name: "Nova pošiljka (zamjena) poslana",
    subject: "Zamjenski artikal za narudžbu {{orderNumber}} je poslan",
    body:
      "Poštovani/a {{customerName}},\n\nposlali smo vam zamjenski artikal.\nBroj pošiljke: {{newTrackingNumber}}\n" +
      "Praćenje pošiljke: {{trackingUrl}}" +
      SIGNATURE,
  },
  {
    key: "exchange.refunded",
    name: "Povrat novca isplaćen",
    subject: "Povrat novca za narudžbu {{orderNumber}}",
    body:
      "Poštovani/a {{customerName}},\n\nisplatili smo povrat novca u iznosu od {{refundAmount}} ({{refundMethod}})." +
      SIGNATURE,
  },
  {
    key: "account.verify-email",
    name: "Potvrda e-mail adrese",
    subject: "Potvrdite svoju e-mail adresu",
    body:
      "Zdravo {{customerName}},\n\nza dovršetak registracije potvrdite svoju e-mail adresu klikom na link:\n{{actionUrl}}\n\n" +
      "Ako niste otvorili nalog u Mavi Staru, zanemarite ovu poruku." +
      SIGNATURE,
  },
  {
    key: "account.password-reset",
    name: "Reset lozinke",
    subject: "Promjena lozinke",
    body:
      "Zdravo,\n\nzatražena je promjena lozinke za vaš nalog. Novu lozinku postavite ovdje:\n{{actionUrl}}\n\n" +
      "Link vrijedi ograničeno vrijeme. Ako niste vi zatražili promjenu, zanemarite ovu poruku." +
      SIGNATURE,
  },
  {
    key: "account.welcome",
    name: "Dobrodošlica",
    subject: "Dobro došli u Mavi Star",
    body:
      "Zdravo {{customerName}},\n\ndobro došli! U svom nalogu možete pratiti narudžbe, čuvati adrese i listu želja te " +
      "zatražiti zamjenu ili povrat.\n\n{{actionUrl}}" +
      SIGNATURE,
  },
];
