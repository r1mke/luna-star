import type { Metadata } from "next";

import { ActionButton, MoveButtons } from "@/components/admin/catalog/action-button";
import { InlineForm } from "@/components/admin/catalog/inline-form";
import { Card, PageShell } from "@/components/admin/catalog/page-shell";
import { CategoryTabs } from "@/components/admin/catalog/tabs";
import { listSizeSystems } from "@/server/admin/categories-attributes";
import { requireAdmin } from "@/server/auth/guards";

import {
  createSizeAction,
  createSizeSystemAction,
  deleteSizeAction,
  deleteSizeSystemAction,
  moveSizeAction,
  renameSizeAction,
  renameSizeSystemAction,
} from "../actions";

export const metadata: Metadata = { title: "Veličine" };

export default async function SizesPage() {
  await requireAdmin();
  const systems = await listSizeSystems();
  return (
    <PageShell title="Veličine">
      <CategoryTabs active="/admin/kategorije/velicine" />
      <div className="space-y-6">
        <Card title="Novi tip veličina">
          <InlineForm
            field="name"
            label="Naziv novog tipa"
            action={createSizeSystemAction}
            submitLabel="Dodaj tip"
          />
        </Card>
        {systems.map((system) => (
          <Card
            key={system.id}
            title={system.name}
            actions={
              <ActionButton
                action={deleteSizeSystemAction}
                input={{ id: system.id }}
                confirm={`Obrisati tip „${system.name}” sa svim veličinama?`}
                label={`Obriši tip ${system.name}`}
                variant="ghost"
                className="text-sale!"
              >
                Obriši tip
              </ActionButton>
            }
          >
            <p className="mb-4 text-sm text-muted">
              Koriste ga proizvodi: {system._count.products}, kategorije: {system._count.categories}
            </p>
            <InlineForm
              field="name"
              label={`Naziv tipa ${system.name}`}
              action={renameSizeSystemAction}
              extra={{ id: system.id }}
              initial={system.name}
              submitLabel="Sačuvaj"
            />
            <ul
              aria-label={`Veličine: ${system.name}`}
              className="my-5 divide-y divide-line border-y border-line"
            >
              {system.sizes.map((size, i) => (
                <li key={size.id} className="flex flex-wrap items-center gap-2 py-2">
                  <InlineForm
                    field="label"
                    label={`Veličina ${size.label}`}
                    action={renameSizeAction}
                    extra={{ id: size.id }}
                    initial={size.label}
                    submitLabel="Sačuvaj"
                  />
                  <MoveButtons
                    action={moveSizeAction}
                    input={{ id: size.id }}
                    name={size.label}
                    first={i === 0}
                    last={i === system.sizes.length - 1}
                  />
                  <ActionButton
                    action={deleteSizeAction}
                    input={{ id: size.id }}
                    confirm={`Obrisati veličinu „${size.label}”?`}
                    label={`Obriši veličinu ${size.label}`}
                    variant="ghost"
                    className="text-sale!"
                  >
                    Obriši
                  </ActionButton>
                </li>
              ))}
            </ul>
            <InlineForm
              field="label"
              label={`Nova veličina za ${system.name}`}
              action={createSizeAction}
              extra={{ systemId: system.id }}
              submitLabel="Dodaj veličinu"
            />
          </Card>
        ))}
      </div>
    </PageShell>
  );
}
