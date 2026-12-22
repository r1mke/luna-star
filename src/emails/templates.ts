/**
 * Every editable e-mail (docs/01-analiza.md §11.5): default text, allowed
 * placeholders and rules. Plain data without imports, because the seed, the
 * server and the admin form (browser) all use it.
 *
 * The database keeps only the shop's changes: a row that is not `customized`
 * follows the text below.
 */
export const EMAIL_PLACEHOLDERS = {
  customerName: "Ime kupca",
  orderNumber: "Broj narudžbe",
  orderItems: "Lista artikala s cijenama",
  orderTotal: "Ukupan iznos",
  shippingFee: "Cijena dostave",
  shippingAddress: "Adresa dostave",
  courierName: "Kurirska služba",
  trackingNumber: "Broj pošiljke",
  trackingUrl: "Link za praćenje",
  cancelReason: "Razlog otkazivanja",
  requestType: "Vrsta zahtjeva (zamjena ili povrat)",
  decisionMessage: "Vaša poruka kupcu",
  itemDeadline: "Rok do kojeg čuvamo zamjenski komad",
  refundAmount: "Iznos povrata",
  refundMethod: "Način povrata",
  actionUrl: "Link za kupca",
  adminUrl: "Link u admin panel",
  shopPhone: "Telefon butika",
  shopHours: "Radno vrijeme",
} as const;

export type EmailPlaceholder = keyof typeof EMAIL_PLACEHOLDERS;

export type EmailTemplateDefinition = {
  /** Shown in the admin. */
  name: string;
  audience: "customer" | "admin";
  subject: string;
  body: string;
  placeholders: readonly EmailPlaceholder[];
  /** Must stay in the body, otherwise the e-mail is useless (e.g. the reset link). */
  required?: readonly EmailPlaceholder[];
  /** Account security e-mails cannot be switched off. */
  alwaysOn?: boolean;
  /** Label when {{actionUrl}} / {{adminUrl}} stands alone on a line. */
  buttonLabel?: string;
};

const SHOP = ["shopPhone", "shopHours"] as const;
const SIGNATURE = `\n\nHvala što kupujete u Luna Staru!\nLuna Star, Kakanj · {{shopPhone}} · {{shopHours}}`;

const defineTemplates = <K extends string>(templates: Record<K, EmailTemplateDefinition>) =>
  templates;

export const EMAIL_TEMPLATES = defineTemplates({
  "order.created": {
    name: "Narudžba primljena",
    audience: "customer",
    subject: "Primili smo vašu narudžbu {{orderNumber}}",
    body:
      "Poštovani/a {{customerName}},\n\nhvala na narudžbi! Uskoro ćemo vas nazvati da potvrdimo narudžbu prije slanja.\n\n" +
      "Broj narudžbe: {{orderNumber}}\n\n{{orderItems}}\n\nDostava: {{shippingFee}}\nUkupno za plaćanje pouzećem: {{orderTotal}}\n\n" +
      "Adresa dostave:\n{{shippingAddress}}" +
      SIGNATURE,
    placeholders: [
      "customerName",
      "orderNumber",
      "orderItems",
      "shippingFee",
      "orderTotal",
      "shippingAddress",
      ...SHOP,
    ],
  },
  "order.created.admin": {
    name: "Nova narudžba",
    audience: "admin",
    subject: "Nova narudžba {{orderNumber}} – {{orderTotal}}",
    body:
      "Stigla je nova narudžba {{orderNumber}}.\n\nKupac i adresa:\n{{shippingAddress}}\n\n{{orderItems}}\n\n" +
      "Dostava: {{shippingFee}}\nUkupno: {{orderTotal}}\n\n{{adminUrl}}",
    placeholders: [
      "customerName",
      "orderNumber",
      "orderItems",
      "shippingFee",
      "orderTotal",
      "shippingAddress",
      "adminUrl",
    ],
    buttonLabel: "Otvori narudžbu",
  },
  "order.confirmed": {
    name: "Narudžba potvrđena",
    audience: "customer",
    subject: "Narudžba {{orderNumber}} je potvrđena",
    body:
      "Poštovani/a {{customerName}},\n\nvaša narudžba {{orderNumber}} je potvrđena i pripremamo je za slanje. " +
      "Javit ćemo vam kada paket krene." +
      SIGNATURE,
    placeholders: ["customerName", "orderNumber", "orderItems", "orderTotal", ...SHOP],
  },
  "order.shipped": {
    name: "Narudžba poslana",
    audience: "customer",
    subject: "Vaša narudžba {{orderNumber}} je poslana",
    body:
      "Poštovani/a {{customerName}},\n\nvaša narudžba {{orderNumber}} je predana na dostavu: {{courierName}}.\n" +
      "Broj pošiljke: {{trackingNumber}}\nPraćenje pošiljke: {{trackingUrl}}\n\n" +
      "Iznos za plaćanje pri preuzimanju: {{orderTotal}}." +
      SIGNATURE,
    placeholders: [
      "customerName",
      "orderNumber",
      "orderItems",
      "orderTotal",
      "courierName",
      "trackingNumber",
      "trackingUrl",
      ...SHOP,
    ],
  },
  "order.delivered": {
    name: "Narudžba isporučena",
    audience: "customer",
    subject: "Narudžba {{orderNumber}} je isporučena",
    body:
      "Poštovani/a {{customerName}},\n\nvaša narudžba {{orderNumber}} je isporučena. Nadamo se da ste zadovoljni!\n\n" +
      "Ako vam nešto ne odgovara, ovdje možete zatražiti zamjenu ili povrat:\n\n{{actionUrl}}" +
      SIGNATURE,
    placeholders: ["customerName", "orderNumber", "actionUrl", ...SHOP],
    buttonLabel: "Zamjena ili povrat",
  },
  "order.cancelled": {
    name: "Narudžba otkazana",
    audience: "customer",
    subject: "Narudžba {{orderNumber}} je otkazana",
    body:
      "Poštovani/a {{customerName}},\n\nvaša narudžba {{orderNumber}} je otkazana.\nRazlog: {{cancelReason}}\n\n" +
      "Za sva pitanja nazovite nas na {{shopPhone}}." +
      SIGNATURE,
    placeholders: ["customerName", "orderNumber", "cancelReason", ...SHOP],
  },
  "exchange.received": {
    name: "Zahtjev za zamjenu ili povrat primljen",
    audience: "customer",
    subject: "Primili smo vaš zahtjev ({{requestType}}) za narudžbu {{orderNumber}}",
    body:
      "Poštovani/a {{customerName}},\n\nprimili smo vaš zahtjev ({{requestType}}) za narudžbu {{orderNumber}}. " +
      "Pregledat ćemo ga u najkraćem roku i javiti vam odluku. Molimo vas da do tada ne šaljete artikal.\n\n{{actionUrl}}" +
      SIGNATURE,
    placeholders: ["customerName", "orderNumber", "requestType", "actionUrl", ...SHOP],
    buttonLabel: "Pogledaj zahtjev",
  },
  "exchange.received.admin": {
    name: "Novi zahtjev za zamjenu ili povrat",
    audience: "admin",
    subject: "Novi zahtjev ({{requestType}}) – narudžba {{orderNumber}}",
    body: "{{customerName}} šalje zahtjev ({{requestType}}) za narudžbu {{orderNumber}}.\n\n{{adminUrl}}",
    placeholders: ["customerName", "orderNumber", "requestType", "adminUrl"],
    buttonLabel: "Otvori zahtjev",
  },
  "exchange.approved": {
    name: "Zahtjev odobren",
    audience: "customer",
    subject: "Vaš zahtjev za narudžbu {{orderNumber}} je odobren",
    body:
      "Poštovani/a {{customerName}},\n\nvaš zahtjev ({{requestType}}) je odobren.\n\n{{decisionMessage}}\n\n" +
      "Zamjenski komad čuvamo za vas do {{itemDeadline}} Pošaljite nam artikal tako da stigne do tada.\n\n" +
      "Detalji i sljedeći koraci:\n\n{{actionUrl}}" +
      SIGNATURE,
    placeholders: [
      "customerName",
      "orderNumber",
      "requestType",
      "decisionMessage",
      "itemDeadline",
      "actionUrl",
      ...SHOP,
    ],
    buttonLabel: "Pogledaj zahtjev",
  },
  "exchange.rejected": {
    name: "Zahtjev odbijen",
    audience: "customer",
    subject: "Odgovor na vaš zahtjev za narudžbu {{orderNumber}}",
    body:
      "Poštovani/a {{customerName}},\n\nnažalost, vaš zahtjev ({{requestType}}) ne možemo odobriti.\nRazlog: {{decisionMessage}}\n\n" +
      "Za sva pitanja nazovite nas na {{shopPhone}}." +
      SIGNATURE,
    placeholders: [
      "customerName",
      "orderNumber",
      "requestType",
      "decisionMessage",
      "actionUrl",
      ...SHOP,
    ],
    required: ["decisionMessage"],
    buttonLabel: "Pogledaj zahtjev",
  },
  "exchange.expired": {
    name: "Zamjena istekla",
    audience: "customer",
    subject: "Zamjena za narudžbu {{orderNumber}} je istekla",
    body:
      "Poštovani/a {{customerName}},\n\nartikal za zamjenu nam nije stigao u roku, pa zamjenski komad više ne čuvamo za vas.\n\n" +
      "Ako ste artikal već poslali, nazovite nas na {{shopPhone}} da pronađemo rješenje." +
      SIGNATURE,
    placeholders: ["customerName", "orderNumber", "actionUrl", ...SHOP],
    buttonLabel: "Pogledaj zahtjev",
  },
  "exchange.shipped": {
    name: "Zamjenski artikal poslan",
    audience: "customer",
    subject: "Zamjenski artikal za narudžbu {{orderNumber}} je poslan",
    body:
      "Poštovani/a {{customerName}},\n\nposlali smo vam zamjenski artikal.\nBroj pošiljke: {{trackingNumber}}\n" +
      "Praćenje pošiljke: {{trackingUrl}}" +
      SIGNATURE,
    placeholders: [
      "customerName",
      "orderNumber",
      "trackingNumber",
      "trackingUrl",
      "actionUrl",
      ...SHOP,
    ],
    buttonLabel: "Pogledaj zahtjev",
  },
  "exchange.refunded": {
    name: "Povrat novca isplaćen",
    audience: "customer",
    subject: "Povrat novca za narudžbu {{orderNumber}}",
    body:
      "Poštovani/a {{customerName}},\n\nisplatili smo vam povrat novca u iznosu od {{refundAmount}} ({{refundMethod}})." +
      SIGNATURE,
    placeholders: [
      "customerName",
      "orderNumber",
      "refundAmount",
      "refundMethod",
      "actionUrl",
      ...SHOP,
    ],
    buttonLabel: "Pogledaj zahtjev",
  },
  "account.verify-email": {
    name: "Potvrda e-mail adrese",
    audience: "customer",
    subject: "Potvrdite e-mail adresu – Luna Star",
    body:
      "Pozdrav {{customerName}},\n\nhvala što ste otvorili nalog u Luna Star webshopu. Potvrdite e-mail adresu:\n\n{{actionUrl}}\n\n" +
      "Link vrijedi 24 sata. Ako niste otvorili nalog, zanemarite ovu poruku.",
    placeholders: ["customerName", "actionUrl", ...SHOP],
    required: ["actionUrl"],
    alwaysOn: true,
    buttonLabel: "Potvrdi e-mail",
  },
  "account.password-reset": {
    name: "Nova lozinka",
    audience: "customer",
    subject: "Nova lozinka – Luna Star",
    body:
      "Pozdrav {{customerName}},\n\nprimili smo zahtjev za novu lozinku za vaš nalog. Novu lozinku postavite ovdje:\n\n{{actionUrl}}\n\n" +
      "Link vrijedi 1 sat i može se iskoristiti samo jednom. Nakon promjene lozinke bićete odjavljeni sa svih uređaja. " +
      "Ako niste tražili novu lozinku, zanemarite ovu poruku.",
    placeholders: ["customerName", "actionUrl", ...SHOP],
    required: ["actionUrl"],
    alwaysOn: true,
    buttonLabel: "Postavi novu lozinku",
  },
  "account.welcome": {
    name: "Dobrodošlica",
    audience: "customer",
    subject: "Dobro došli u Luna Star",
    body:
      "Pozdrav {{customerName}},\n\ndobro došli! U svom nalogu možete pratiti narudžbe, čuvati adrese i listu želja te " +
      "zatražiti zamjenu ili povrat.\n\n{{actionUrl}}" +
      SIGNATURE,
    placeholders: ["customerName", "actionUrl", ...SHOP],
    buttonLabel: "Otvori moj nalog",
  },
});

export type EmailTemplateKey = keyof typeof EMAIL_TEMPLATES;
export const EMAIL_TEMPLATE_KEYS = Object.keys(EMAIL_TEMPLATES) as EmailTemplateKey[];
export const isEmailTemplateKey = (key: string): key is EmailTemplateKey =>
  Object.hasOwn(EMAIL_TEMPLATES, key);
/** Widened view, so optional fields can be read for any key. */
export const emailTemplate = (key: EmailTemplateKey): EmailTemplateDefinition =>
  EMAIL_TEMPLATES[key];
