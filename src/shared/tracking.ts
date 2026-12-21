/** Courier tracking links built from the template in settings (shipping.tracking_url). */
export const TRACKING_PLACEHOLDER = "{{trackingNumber}}";

/**
 * A usable template is an https URL without credentials that carries the
 * placeholder after the host name.
 */
export function isTrackingTemplate(template: string): boolean {
  if (!template.includes(TRACKING_PLACEHOLDER)) return false;
  const probe = "PROBE123";
  let url: URL;
  try {
    url = new URL(template.replaceAll(TRACKING_PLACEHOLDER, probe));
  } catch {
    return false;
  }
  return (
    url.protocol === "https:" &&
    url.username === "" &&
    url.password === "" &&
    !url.host.includes(probe.toLowerCase())
  );
}

/** Link for a tracking number, or null when the template is missing or unsafe. */
export function trackingLink(template: string, trackingNumber: string): string | null {
  if (!trackingNumber || !isTrackingTemplate(template)) return null;
  return template.replaceAll(TRACKING_PLACEHOLDER, encodeURIComponent(trackingNumber));
}
