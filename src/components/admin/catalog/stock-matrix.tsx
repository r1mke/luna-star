"use client";

import { useState } from "react";

import {
  addProductColorAction,
  addVariantAction,
  applyStockChangesAction,
  moveProductColorAction,
  removeProductColorAction,
  removeVariantAction,
} from "@/app/admin/(panel)/proizvodi/actions";
import { Button, cn } from "@/components/ui";
import { LIMITS } from "@/shared/limits";

import { ActionButton, MoveButtons, useRunAction } from "./action-button";
import { SelectField, TextField } from "./fields";
import { Card } from "./page-shell";

type Color = { id: string; name: string; hex: string };
type Variant = { id: string; colorId: string; sizeId: string; sku: string; stock: number };
/** `base` is the stock the admin saw when typing: the change is always `value - base`. */
type Edit = { base: number; text: string };

function editedDelta(edit: Edit): number | null {
  if (!/^\d{1,6}$/.test(edit.text.trim())) return null;
  const value = Number(edit.text);
  return value <= LIMITS.STOCK_MAX ? value - edit.base : null;
}

/** Colour × size stock table. Saving sends only the differences, never absolute numbers. */
export function StockMatrix({
  productId,
  colors,
  allColors,
  sizes,
  variants,
}: {
  productId: string;
  colors: Color[];
  allColors: Color[];
  sizes: { id: string; label: string }[];
  variants: Variant[];
}) {
  const [edits, setEdits] = useState<Record<string, Edit>>({});
  const [note, setNote] = useState("");
  const [newColor, setNewColor] = useState("");
  const { pending, run } = useRunAction();

  const known = new Set(variants.map((v) => v.id));
  const entries = Object.entries(edits).filter(([id]) => known.has(id));
  const invalid = entries.some(([, edit]) => editedDelta(edit) === null);
  const changes = entries.flatMap(([variantId, edit]) => {
    const delta = editedDelta(edit);
    return delta ? [{ variantId, delta }] : [];
  });
  const available = allColors.filter((c) => !colors.some((used) => used.id === c.id));

  function edit(variant: Variant, text: string) {
    setEdits((prev) => ({
      ...prev,
      [variant.id]: { base: prev[variant.id]?.base ?? variant.stock, text },
    }));
  }

  return (
    <Card title="Boje, veličine i zaliha">
      {colors.length === 0 ? (
        <p className="mb-5 text-muted">Dodajte prvu boju; veličine se dodaju automatski.</p>
      ) : (
        <>
          <div className="relative -mx-4 overflow-x-auto px-4 sm:-mx-6 sm:px-6">
            <table className="w-full border-collapse text-left text-[15px]">
              <caption className="sr-only">Zaliha po boji i veličini</caption>
              <thead>
                <tr className="border-b border-line">
                  <th scope="col" className="py-2 pr-4 font-semibold">
                    Boja
                  </th>
                  {sizes.map((size) => (
                    <th
                      key={size.id}
                      scope="col"
                      className="px-2 py-2 font-semibold whitespace-nowrap"
                    >
                      {size.label}
                    </th>
                  ))}
                  <th scope="col" className="py-2 pl-2">
                    <span className="sr-only">Akcije</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {colors.map((color, i) => (
                  <tr key={color.id} className="border-b border-line align-top">
                    <th scope="row" className="py-3 pr-4 font-normal">
                      <span className="flex min-h-11 items-center gap-2 whitespace-nowrap">
                        <span
                          aria-hidden="true"
                          className="size-5 rounded-full border border-line"
                          style={{ backgroundColor: color.hex }}
                        />
                        {color.name}
                      </span>
                    </th>
                    {sizes.map((size) => {
                      const variant = variants.find(
                        (v) => v.colorId === color.id && v.sizeId === size.id,
                      );
                      const name = `${color.name} ${size.label}`;
                      return (
                        <td key={size.id} className="px-2 py-3">
                          {variant ? (
                            <StockCell
                              name={name}
                              variant={variant}
                              edit={edits[variant.id]}
                              onEdit={(text) => edit(variant, text)}
                            />
                          ) : (
                            <ActionButton
                              action={addVariantAction}
                              input={{ productId, colorId: color.id, sizeId: size.id }}
                              label={`Dodaj veličinu ${name}`}
                              variant="ghost"
                              className="w-16 px-0!"
                            >
                              +
                            </ActionButton>
                          )}
                        </td>
                      );
                    })}
                    <td className="py-3 pl-2">
                      <span className="flex justify-end">
                        <MoveButtons
                          action={moveProductColorAction}
                          input={{ productId, colorId: color.id }}
                          name={color.name}
                          first={i === 0}
                          last={i === colors.length - 1}
                        />
                        <ActionButton
                          action={removeProductColorAction}
                          input={{ productId, colorId: color.id }}
                          confirm={`Ukloniti boju „${color.name}” sa svim veličinama i fotografijama?`}
                          label={`Ukloni boju ${color.name}`}
                          variant="ghost"
                          className="text-sale!"
                        >
                          Ukloni
                        </ActionButton>
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {invalid && (
            <p role="alert" className="mt-4 text-sm text-sale">
              Zaliha mora biti cijeli broj od 0 do {LIMITS.STOCK_MAX}.
            </p>
          )}
          <div className="my-5 space-y-4">
            <TextField
              className="max-w-xl"
              label="Napomena uz promjenu zalihe"
              placeholder="npr. nova isporuka"
              value={note}
              onValue={setNote}
              max={LIMITS.NOTE_MAX}
            />
            <Button
              disabled={pending || invalid || changes.length === 0}
              onClick={() =>
                run(
                  () => applyStockChangesAction({ productId, note, changes }),
                  () => {
                    setEdits({});
                    setNote("");
                  },
                )
              }
            >
              {pending ? "Čuvam…" : "Sačuvaj zalihu"}
            </Button>
          </div>
        </>
      )}
      <div className="flex flex-wrap items-end gap-3 border-t border-line pt-5">
        <SelectField
          className="min-w-52 flex-1 sm:max-w-xs"
          label="Nova boja"
          value={newColor}
          onValue={setNewColor}
          placeholder="Odaberite boju"
          options={available.map((c) => ({ value: c.id, label: c.name }))}
        />
        <ActionButton
          action={addProductColorAction}
          input={{ productId, colorId: newColor }}
          disabled={newColor === ""}
          onSuccess={() => setNewColor("")}
        >
          Dodaj boju
        </ActionButton>
      </div>
    </Card>
  );
}

function StockCell({
  name,
  variant,
  edit,
  onEdit,
}: {
  name: string;
  variant: Variant;
  edit: Edit | undefined;
  onEdit: (text: string) => void;
}) {
  const delta = edit ? editedDelta(edit) : 0;
  return (
    <div className="w-16">
      <input
        aria-label={`Zaliha ${name}`}
        title={variant.sku}
        inputMode="numeric"
        value={edit?.text ?? String(variant.stock)}
        onChange={(e) => onEdit(e.target.value)}
        aria-invalid={delta === null ? true : undefined}
        className={cn(
          "min-h-11 w-full rounded-sm border bg-white px-2 text-center text-base",
          delta === null ? "border-sale" : delta !== 0 ? "border-navy font-bold" : "border-line",
          variant.stock === 0 && !edit && "text-sale",
        )}
      />
      {delta ? (
        <p className="mt-1 text-center text-xs font-semibold">
          {delta > 0 ? `+${delta}` : `−${-delta}`}
          {edit && edit.base !== variant.stock && (
            <span className="block font-normal text-muted">sada {variant.stock}</span>
          )}
        </p>
      ) : (
        <ActionButton
          action={removeVariantAction}
          input={{ id: variant.id }}
          confirm={`Ukloniti veličinu „${name}”?`}
          label={`Ukloni veličinu ${name}`}
          variant="ghost"
          className="w-full px-0! text-xs! font-normal! text-muted!"
        >
          ukloni
        </ActionButton>
      )}
    </div>
  );
}
