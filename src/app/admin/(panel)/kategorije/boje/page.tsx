import type { Metadata } from "next";

import { ActionButton } from "@/components/admin/catalog/action-button";
import { ColorForm } from "@/components/admin/catalog/inline-form";
import { Card, PageShell } from "@/components/admin/catalog/page-shell";
import { CategoryTabs } from "@/components/admin/catalog/tabs";
import { listColors } from "@/server/admin/categories-attributes";
import { requireAdmin } from "@/server/auth/guards";

import { createColorAction, deleteColorAction, updateColorAction } from "../actions";

export const metadata: Metadata = { title: "Boje" };

export default async function ColorsPage() {
  await requireAdmin();
  const colors = await listColors();
  return (
    <PageShell title="Boje">
      <CategoryTabs active="/admin/kategorije/boje" />
      <div className="space-y-6">
        <Card title="Nova boja">
          <ColorForm action={createColorAction} />
        </Card>
        <Card title="Sve boje">
          <ul className="divide-y divide-line">
            {colors.map((color) => (
              <li key={color.id} className="flex flex-wrap items-center gap-3 py-2">
                <ColorForm
                  action={updateColorAction}
                  color={{ id: color.id, name: color.name, hex: color.hex }}
                />
                <span className="text-sm text-muted">proizvoda: {color._count.products}</span>
                <ActionButton
                  action={deleteColorAction}
                  input={{ id: color.id }}
                  confirm={`Obrisati boju „${color.name}”?`}
                  label={`Obriši boju ${color.name}`}
                  variant="ghost"
                  className="text-sale!"
                >
                  Obriši
                </ActionButton>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </PageShell>
  );
}
