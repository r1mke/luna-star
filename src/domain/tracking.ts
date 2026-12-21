/**
 * Courier tracking link from the admin's template ("https://…/{{trackingNumber}}").
 * Null when the template is empty, lacks the placeholder or is not http(s).
 */
export function trackingLink(template: string, trackingNumber: string): string | null {
  const t = template.trim();
  if (!t.includes("{{trackingNumber}}") || trackingNumber.trim() === "") return null;
  const link = t.replaceAll("{{trackingNumber}}", encodeURIComponent(trackingNumber.trim()));
  try {
    const url = new URL(link);
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : null;
  } catch {
    return null;
  }
}
