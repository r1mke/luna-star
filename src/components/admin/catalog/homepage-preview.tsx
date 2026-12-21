import { HomeSections } from "@/components/shop/home-sections";
import { DEFAULT_PROMO_MESSAGES } from "@/components/shop/promo-bar";
import type { HomepagePreview } from "@/server/admin/homepage";

/** The homepage body with the shop's own components; the caller has checked `requireAdmin()`. */
export function HomepagePreviewView({ preview }: { preview: HomepagePreview }) {
  return (
    <div
      data-testid="homepage-preview"
      className="overflow-hidden border border-line bg-white shadow-sm"
    >
      <p className="bg-navy px-4 py-2 text-center text-xs leading-5 font-medium text-cream sm:text-sm">
        {(preview.promoMessages ?? DEFAULT_PROMO_MESSAGES).join(" · ")}
      </p>
      {preview.sections.length > 0 ? (
        <HomeSections sections={preview.sections} />
      ) : (
        <p className="px-4 py-16 text-center text-muted">Nema sekcija za prikaz.</p>
      )}
    </div>
  );
}
