import type { ProductCardView } from "@/server/catalog/product-view";

import { ProductCard } from "./product-card";

/** "Možda vam se svidi": products from the same category. Renders nothing when empty. */
export function RelatedProducts({ products }: { products: ProductCardView[] }) {
  if (products.length === 0) return null;
  return (
    <section aria-labelledby="related-title" className="mx-auto max-w-7xl px-4 pb-18 sm:px-6">
      <h2 id="related-title" className="mb-6 font-serif text-[32px] font-medium sm:text-4xl">
        Možda vam se svidi
      </h2>
      <ProductGrid products={products} />
    </section>
  );
}

export function ProductGrid({ products }: { products: ProductCardView[] }) {
  return (
    <ul className="grid grid-cols-2 gap-3.5 lg:grid-cols-4 lg:gap-6">
      {products.map((p) => (
        <li key={p.id}>
          <ProductCard
            id={p.id}
            slug={p.slug}
            name={p.name}
            imageUrl={p.imageUrl}
            imageAlt={p.imageAlt}
            price={p.price}
            finalPrice={p.finalPrice}
          />
        </li>
      ))}
    </ul>
  );
}
