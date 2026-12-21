import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { PageShell } from "@/components/admin/catalog/page-shell";
import { ProductForm } from "@/components/admin/catalog/product-form";
import { ProductImages } from "@/components/admin/catalog/product-images";
import { ProductStatusCard } from "@/components/admin/catalog/product-status";
import { StockMatrix } from "@/components/admin/catalog/stock-matrix";
import { env } from "@/env";
import { listBannedWords } from "@/server/admin/banned-words";
import { getAdminProduct, getProductFormOptions } from "@/server/admin/products-queries";
import { requireAdmin } from "@/server/auth/guards";
import { uploadsConfigured } from "@/server/uploads";
import { kmInputValue } from "@/shared/money-input";

export const metadata: Metadata = { title: "Proizvod" };

export default async function ProductPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const [product, options, bannedWords] = await Promise.all([
    getAdminProduct(id),
    getProductFormOptions(),
    listBannedWords(),
  ]);
  if (!product) notFound();
  const words = bannedWords.map((b) => b.word);
  const todo = [
    product.variants.length === 0 && "boje i veličine",
    product.variants.length > 0 && product.variants.every((v) => v.stock === 0) && "zaliha",
    product.images.length === 0 && "fotografije",
  ].filter((item) => item !== false);

  return (
    <PageShell title={product.name} back={{ href: "/admin/proizvodi", label: "Proizvodi" }}>
      {/* A different product must not inherit this one's unsaved input. */}
      <div key={product.id} className="space-y-6">
        <ProductStatusCard
          id={product.id}
          name={product.name}
          slug={product.slug}
          status={product.status}
          todo={todo}
        />
        <StockMatrix
          productId={product.id}
          colors={product.colors}
          allColors={product.allColors}
          sizes={product.sizeSystem.sizes}
          variants={product.variants}
        />
        <ProductImages
          productId={product.id}
          colors={product.colors}
          images={product.images}
          bannedWords={words}
          uploadsConfigured={uploadsConfigured()}
        />
        <ProductForm
          productId={product.id}
          published={product.status === "PUBLISHED"}
          sizeSystemLocked={product.colors.length > 0}
          initial={{
            name: product.name,
            slug: product.slug,
            description: product.description,
            categoryId: product.categoryId,
            sizeSystemId: product.sizeSystemId,
            price: kmInputValue(product.basePrice),
            isFeatured: product.isFeatured,
            isNew: product.isNew,
            composition: product.composition ?? "",
            careInstructions: product.careInstructions ?? "",
            seoTitle: product.seoTitle ?? "",
            seoDescription: product.seoDescription ?? "",
          }}
          {...options}
          bannedWords={words}
          siteUrl={env.NEXT_PUBLIC_SITE_URL}
        />
      </div>
    </PageShell>
  );
}
