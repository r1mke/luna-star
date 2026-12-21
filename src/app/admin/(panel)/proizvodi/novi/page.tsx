import type { Metadata } from "next";

import { PageShell } from "@/components/admin/catalog/page-shell";
import { ProductForm } from "@/components/admin/catalog/product-form";
import { env } from "@/env";
import { listBannedWords } from "@/server/admin/banned-words";
import { getProductFormOptions } from "@/server/admin/products-queries";
import { requireAdmin } from "@/server/auth/guards";

export const metadata: Metadata = { title: "Novi proizvod" };

export default async function NewProductPage() {
  await requireAdmin();
  const [options, bannedWords] = await Promise.all([getProductFormOptions(), listBannedWords()]);
  return (
    <PageShell title="Novi proizvod" back={{ href: "/admin/proizvodi", label: "Proizvodi" }}>
      <ProductForm
        {...options}
        bannedWords={bannedWords.map((b) => b.word)}
        siteUrl={env.NEXT_PUBLIC_SITE_URL}
      />
    </PageShell>
  );
}
