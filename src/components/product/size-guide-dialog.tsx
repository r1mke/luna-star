"use client";

import Link from "next/link";
import { useRef } from "react";

import type { SizeGuide } from "@/domain/size-guide";

import { INFO_LINKS } from "./links";

/** "Tabela veličina" link that opens a native modal dialog (focus trap and Esc built in). */
export function SizeGuideDialog({ guide }: { guide: SizeGuide }) {
  const dialog = useRef<HTMLDialogElement>(null);

  return (
    <>
      <button
        type="button"
        onClick={() => dialog.current?.showModal()}
        className="min-h-11 border-b border-navy text-[13px] font-semibold"
        aria-haspopup="dialog"
      >
        Tabela veličina
      </button>
      <dialog
        ref={dialog}
        aria-labelledby="size-guide-title"
        className="m-auto max-h-[85dvh] w-[min(560px,calc(100vw-2rem))] p-0 text-navy backdrop:bg-navy/50"
        onClick={(e) => {
          // Click on the backdrop closes the dialog.
          if (e.target === dialog.current) dialog.current.close();
        }}
      >
        <div className="p-6">
          <div className="flex items-start justify-between gap-4">
            <h2 id="size-guide-title" className="font-serif text-3xl font-semibold">
              Tabela veličina: {guide.title.toLowerCase()}
            </h2>
            <button
              type="button"
              onClick={() => dialog.current?.close()}
              aria-label="Zatvori"
              className="-mt-2 -mr-2 flex size-11 flex-none items-center justify-center"
            >
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                aria-hidden="true"
              >
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
          </div>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="bg-cream">
                  {guide.columns.map((c) => (
                    <th key={c} scope="col" className="px-3 py-2 text-left font-semibold">
                      {c}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {guide.rows.map((row) => (
                  <tr key={row[0]} className="border-b border-line">
                    {row.map((cell, i) =>
                      i === 0 ? (
                        <th key={i} scope="row" className="px-3 py-2 text-left font-semibold">
                          {cell}
                        </th>
                      ) : (
                        <td key={i} className="px-3 py-2">
                          {cell}
                        </td>
                      ),
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-4 text-sm text-muted">{guide.note}</p>
          <Link
            href={INFO_LINKS.sizeGuide}
            className="mt-3 inline-flex min-h-11 items-center text-sm font-semibold underline underline-offset-4"
          >
            Sve tabele veličina
          </Link>
        </div>
      </dialog>
    </>
  );
}
