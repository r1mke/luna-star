import type { Metadata } from "next";
import Link from "next/link";

import { ActionButton } from "@/components/admin/catalog/action-button";
import { InlineForm } from "@/components/admin/catalog/inline-form";
import { Callout, Card, PageShell } from "@/components/admin/catalog/page-shell";
import { listBannedWords } from "@/server/admin/banned-words";
import { findPublishedWithBannedWords } from "@/server/admin/products";
import { requireAdmin } from "@/server/auth/guards";

import { createBannedWordAction, deleteBannedWordAction, updateBannedWordAction } from "./actions";

export const metadata: Metadata = { title: "Zabranjene riječi" };

export default async function BannedWordsPage() {
  await requireAdmin();
  const [words, affected] = await Promise.all([listBannedWords(), findPublishedWithBannedWords()]);
  return (
    <PageShell title="Zabranjene riječi">
      <div className="space-y-6">
        <p className="max-w-2xl text-[15px] text-muted">
          Proizvod koji u nazivu, opisu, SEO tekstu ili opisu fotografije sadrži neku od ovih riječi
          ne može se objaviti. Ovdje upišite nazive tuđih brendova.
        </p>
        {affected.length > 0 && (
          <Callout>
            <p className="font-semibold">Već objavljeni proizvodi sa zabranjenim riječima:</p>
            <ul className="mt-1">
              {affected.map((product) => (
                <li key={product.id}>
                  <Link
                    href={`/admin/proizvodi/${product.id}`}
                    className="inline-flex min-h-11 items-center underline underline-offset-4"
                  >
                    {product.name}
                  </Link>
                </li>
              ))}
            </ul>
          </Callout>
        )}
        <Card title="Nova riječ">
          <InlineForm
            field="word"
            label="Riječ ili izraz"
            action={createBannedWordAction}
            submitLabel="Dodaj"
          />
        </Card>
        <Card title={`Lista (${words.length})`}>
          {words.length === 0 && <p className="text-muted">Lista je prazna.</p>}
          <ul className="divide-y divide-line">
            {words.map(({ id, word }) => (
              <li key={id} className="flex flex-wrap items-center gap-2 py-2">
                <InlineForm
                  field="word"
                  label={`Riječ ${word}`}
                  action={updateBannedWordAction}
                  extra={{ id }}
                  initial={word}
                  submitLabel="Sačuvaj"
                />
                <ActionButton
                  action={deleteBannedWordAction}
                  input={{ id }}
                  confirm={`Obrisati riječ „${word}”?`}
                  label={`Obriši riječ ${word}`}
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
