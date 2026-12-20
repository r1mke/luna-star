"use client";

import { useId, useMemo, useState, type KeyboardEvent, type Ref } from "react";

import { cn } from "@/components/ui";
import type { CityOption } from "@/server/cities";

/** Lower-case, without diacritics (Žepče → zepce, Đ → d) for forgiving search. */
export function foldText(value: string): string {
  return value.toLowerCase().replace(/đ/g, "d").normalize("NFD").replace(/\p{M}/gu, "");
}

const MAX_OPTIONS = 50;

export function filterCities(cities: readonly CityOption[], query: string): CityOption[] {
  const q = foldText(query.trim());
  if (!q) return cities.slice(0, MAX_OPTIONS);
  const starts: CityOption[] = [];
  const contains: CityOption[] = [];
  for (const c of cities) {
    const name = foldText(c.name);
    if (name.startsWith(q) || c.postalCode.startsWith(q)) starts.push(c);
    else if (name.includes(q)) contains.push(c);
  }
  return [...starts, ...contains].slice(0, MAX_OPTIONS);
}

export const cityLabel = (c: CityOption) => `${c.name} (${c.postalCode})`;

/**
 * Searchable city picker (ARIA 1.2 combobox with a listbox popup). The value
 * is the city id; the server looks the city up again to decide the zone.
 */
export function CitySelect({
  id,
  cities,
  value,
  onChange,
  onBlur,
  errorId,
  kakanjFree,
  inputRef,
}: {
  id: string;
  cities: readonly CityOption[];
  value: string;
  onChange: (cityId: string) => void;
  onBlur?: () => void;
  errorId?: string;
  /** Show "Besplatna dostava" next to KAKANJ-zone cities. */
  kakanjFree: boolean;
  /** Lets react-hook-form focus the field on a validation error. */
  inputRef?: Ref<HTMLInputElement>;
}) {
  const listId = useId();
  const selected = useMemo(() => cities.find((c) => c.id === value) ?? null, [cities, value]);
  const [query, setQuery] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);

  const text = query ?? (selected ? cityLabel(selected) : "");
  const options = useMemo(() => filterCities(cities, query ?? ""), [cities, query]);

  function choose(city: CityOption) {
    onChange(city.id);
    setQuery(null);
    setOpen(false);
  }

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (!open) setOpen(true);
      else setActive((a) => Math.min(a + 1, options.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, 0));
    } else if (e.key === "Enter") {
      if (open && options[active]) {
        e.preventDefault();
        choose(options[active]);
      }
    } else if (e.key === "Escape") {
      setOpen(false);
      setQuery(null);
    }
  }

  return (
    <div className="relative">
      <input
        ref={inputRef}
        id={id}
        type="text"
        role="combobox"
        autoComplete="off"
        aria-autocomplete="list"
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={open && options[active] ? `${listId}-${active}` : undefined}
        aria-invalid={errorId ? true : undefined}
        aria-describedby={errorId}
        placeholder="Upišite naziv grada ili poštanski broj"
        value={text}
        onChange={(e) => {
          setQuery(e.target.value);
          setActive(0);
          setOpen(true);
          if (value) onChange("");
        }}
        onFocus={() => setOpen(true)}
        onClick={() => setOpen(true)}
        onBlur={() => {
          // Let a click on an option land first.
          setTimeout(() => {
            setOpen(false);
            setQuery(null);
          }, 150);
          onBlur?.();
        }}
        onKeyDown={onKeyDown}
        className={cn(
          "min-h-11 w-full rounded-sm border border-line bg-white px-3 text-base text-navy",
          "placeholder:text-muted focus-visible:border-navy",
          errorId && "border-sale",
        )}
      />
      {open && (
        <ul
          id={listId}
          role="listbox"
          aria-label="Gradovi"
          className="absolute z-20 mt-1 max-h-72 w-full overflow-auto border border-line bg-white shadow-lg"
        >
          {options.length === 0 ? (
            <li className="px-3 py-3 text-sm text-muted" role="presentation">
              Nema rezultata. Provjerite naziv ili poštanski broj.
            </li>
          ) : (
            options.map((c, i) => (
              <li
                key={c.id}
                id={`${listId}-${i}`}
                role="option"
                aria-selected={c.id === value}
                className={cn(
                  "flex min-h-11 cursor-pointer items-center justify-between gap-3 px-3 text-sm",
                  i === active && "bg-cream",
                )}
                onMouseDown={(e) => e.preventDefault()}
                onMouseEnter={() => setActive(i)}
                onClick={() => choose(c)}
              >
                <span>
                  {c.name} <span className="text-muted">{c.postalCode}</span>
                </span>
                {kakanjFree && c.zone === "KAKANJ" && (
                  <span className="text-xs font-semibold">Besplatna dostava</span>
                )}
              </li>
            ))
          )}
        </ul>
      )}
    </div>
  );
}
