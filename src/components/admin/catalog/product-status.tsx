"use client";

import { useRouter } from "next/navigation";

import { deleteProductAction, setProductStatusAction } from "@/app/admin/(panel)/proizvodi/actions";
import { ButtonLink } from "@/components/ui";
import { PRODUCT_STATUS_LABELS, type ProductStatus } from "@/shared/schemas/product-admin";

import { ActionButton } from "./action-button";
import { Card, StatusPill } from "./page-shell";
import { PRODUCT_STATUS_TONES } from "./tones";

/** Publish, unpublish, archive or delete. The server enforces the publishing rules. */
export function ProductStatusCard({
  id,
  name,
  slug,
  status,
  todo,
}: {
  id: string;
  name: string;
  slug: string;
  status: ProductStatus;
  /** What is still missing before publishing makes sense. */
  todo: string[];
}) {
  const router = useRouter();
  return (
    <Card>
      <div className="flex flex-wrap items-center gap-3">
        <span data-testid="product-status">
          <StatusPill tone={PRODUCT_STATUS_TONES[status]}>
            {PRODUCT_STATUS_LABELS[status]}
          </StatusPill>
        </span>
        {status !== "PUBLISHED" && (
          <ActionButton
            action={setProductStatusAction}
            input={{ id, status: "PUBLISHED" }}
            variant="primary"
          >
            Objavi
          </ActionButton>
        )}
        {status !== "DRAFT" && (
          <ActionButton action={setProductStatusAction} input={{ id, status: "DRAFT" }}>
            Vrati u nacrt
          </ActionButton>
        )}
        {status !== "ARCHIVED" && (
          <ActionButton
            action={setProductStatusAction}
            input={{ id, status: "ARCHIVED" }}
            confirm={`Arhivirati „${name}”? Proizvod se više neće prikazivati u shopu.`}
          >
            Arhiviraj
          </ActionButton>
        )}
        {status === "PUBLISHED" && (
          <ButtonLink href={`/proizvod/${slug}`} variant="link" target="_blank">
            Otvori u shopu
          </ButtonLink>
        )}
        <ActionButton
          action={deleteProductAction}
          input={{ id }}
          confirm={`Trajno obrisati „${name}”, sa svim bojama i fotografijama?`}
          onSuccess={() => router.push("/admin/proizvodi")}
          variant="ghost"
          className="text-sale! sm:ml-auto"
        >
          Obriši
        </ActionButton>
      </div>
      {todo.length > 0 && (
        <p className="mt-3 text-[15px] text-muted">Još nedostaje: {todo.join(", ")}.</p>
      )}
    </Card>
  );
}
