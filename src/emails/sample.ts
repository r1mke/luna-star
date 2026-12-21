import type { EmailVars } from "./render";

/** Made-up data for the admin preview and test e-mails. */
export const SAMPLE_EMAIL_VARS: EmailVars = {
  customerName: "Amra Primjer",
  orderNumber: "MS-000123",
  orderItems: [
    ["1 × Haljina Lana (Bordo, M)", "59,90 KM"],
    ["2 × Majica Mia (Bijela, S)", "39,80 KM"],
  ],
  shippingFee: "10,00 KM",
  orderTotal: "109,70 KM",
  shippingAddress: "Amra Primjer\nUlica primjera 1\n71000 Sarajevo\n061 000 000",
  courierName: "EuroExpress",
  trackingNumber: "PRIMJER-123",
  trackingUrl: "https://example.com/pracenje/PRIMJER-123",
  cancelReason: "Artikal više nije dostupan.",
  requestType: "zamjena",
  decisionMessage: "Artikal pošaljite na adresu butika, uz broj narudžbe na paketu.",
  itemDeadline: "15.01.2027.",
  refundAmount: "59,90 KM",
  refundMethod: "gotovina u butiku",
  actionUrl: "https://example.com/primjer",
  adminUrl: "https://example.com/admin/primjer",
  shopPhone: "062 888 929",
  shopHours: "Pon–sub: 09–19 h",
};
