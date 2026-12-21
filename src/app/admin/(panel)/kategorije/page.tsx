import type { Metadata } from "next";

import { ActionButton, MoveButtons } from "@/components/admin/catalog/action-button";
import { EmptyState, PageShell, StatusPill } from "@/components/admin/catalog/page-shell";
import { CategoryTabs } from "@/components/admin/catalog/tabs";
import { ButtonLink } from "@/components/ui";
import { flattenCategories } from "@/domain/category-rules";
import { listAdminCategories } from "@/server/admin/categories";
import { requireAdmin } from "@/server/auth/guards";

import { deleteCategoryAction, moveCategoryAction } from "./actions";

export const metadata: Metadata = { title: "Kategorije" };

export default async function CategoriesPage() {
  await requireAdmin();
  const categories = flattenCategories(await listAdminCategories());

  return (
    <PageShell
      title="Kategorije"
      actions={<ButtonLink href="/admin/kategorije/nova">Nova kategorija</ButtonLink>}
    >
      <CategoryTabs active="/admin/kategorije" />
      {categories.length === 0 ? (
        <EmptyState>Još nema kategorija.</EmptyState>
      ) : (
        <ul className="divide-y divide-line rounded-sm border border-line bg-white">
          {categories.map((category) => {
            const siblings = categories.filter((c) => c.parentId === category.parentId);
            return (
              <li
                key={category.id}
                className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2 sm:px-4"
              >
                <div
                  className="min-w-52 flex-1"
                  style={{ paddingLeft: `${Math.min(category.depth, 4) * 1.25}rem` }}
                >
                  <p className="font-semibold break-words">{category.name}</p>
                  <p className="text-sm text-muted">
                    proizvoda: {category.productCount}
                    {category.sizeSystemName && ` · ${category.sizeSystemName}`}
                    {!category.exchangeable && " · bez zamjene"}
                  </p>
                </div>
                {!category.isVisible && <StatusPill tone="off">Skrivena</StatusPill>}
                <div className="flex flex-wrap items-center">
                  <MoveButtons
                    action={moveCategoryAction}
                    input={{ id: category.id }}
                    name={category.name}
                    first={siblings[0]?.id === category.id}
                    last={siblings.at(-1)?.id === category.id}
                  />
                  <ButtonLink
                    href={`/admin/kategorije/${category.id}`}
                    variant="ghost"
                    aria-label={`Uredi ${category.name}`}
                  >
                    Uredi
                  </ButtonLink>
                  <ActionButton
                    action={deleteCategoryAction}
                    input={{ id: category.id }}
                    confirm={`Obrisati kategoriju „${category.name}”?`}
                    label={`Obriši ${category.name}`}
                    variant="ghost"
                    className="text-sale!"
                  >
                    Obriši
                  </ActionButton>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </PageShell>
  );
}
