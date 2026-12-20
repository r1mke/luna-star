"use client";

import Form from "next/form";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";

import { suggestProducts, type SearchSuggestion } from "@/app/(shop)/pretraga/actions";
import { productHref } from "@/components/product/links";
import { cn } from "@/components/ui";
import { formatKM } from "@/shared/format";
import { LIMITS } from "@/shared/limits";
import { SEARCH_SUGGEST_MIN_CHARS } from "@/shared/schemas/search";

const DEBOUNCE_MS = 250;

/**
 * Search input with suggestions (WAI-ARIA combobox with a listbox popup).
 * Typing fetches up to 6 suggestions (debounced) from a rate-limited server
 * action; ↑/↓ move through them, Enter opens the highlighted product or, with
 * none highlighted, submits to /pretraga?q=…, Esc closes the list.
 * Exported for the header (mounted by the supervisor at merge time).
 */
export function SearchBox({
  defaultValue = "",
  autoFocus = false,
  className,
}: {
  defaultValue?: string;
  autoFocus?: boolean;
  className?: string;
}) {
  const router = useRouter();
  const ids = useId();
  const listId = `${ids}-list`;
  const [value, setValue] = useState(defaultValue);
  const [items, setItems] = useState<SearchSuggestion[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [error, setError] = useState<string | null>(null);
  const request = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  const onType = (next: string) => {
    setValue(next);
    setOpen(true);
    clearTimeout(timer.current);
    const query = next.trim();
    const id = ++request.current;
    if (query.length < SEARCH_SUGGEST_MIN_CHARS) {
      setItems([]);
      setActive(-1);
      return;
    }
    timer.current = setTimeout(async () => {
      try {
        const res = await suggestProducts(query);
        if (id !== request.current) return; // a newer request is on its way
        if (res.ok) {
          setItems(res.items);
          setError(null);
        } else {
          setItems([]);
          setError(res.error);
        }
        setActive(-1);
        setOpen(true);
      } catch {
        if (id === request.current) setItems([]);
      }
    }, DEBOUNCE_MS);
  };

  const expanded =
    open && value.trim().length >= SEARCH_SUGGEST_MIN_CHARS && (items.length > 0 || error !== null);

  const go = (item: SearchSuggestion) => {
    setOpen(false);
    router.push(productHref(item.slug));
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (!expanded) setOpen(true);
      else setActive((a) => (items.length === 0 ? -1 : (a + 1) % items.length));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (expanded) setActive((a) => (a <= 0 ? items.length - 1 : a - 1));
    } else if (e.key === "Enter") {
      if (expanded && active >= 0 && items[active]) {
        e.preventDefault();
        go(items[active]);
      } else {
        setOpen(false);
      }
    } else if (e.key === "Escape") {
      if (expanded) {
        e.preventDefault();
        setOpen(false);
        setActive(-1);
      }
    }
  };

  return (
    <Form action="/pretraga" role="search" className={cn("relative", className)}>
      <label htmlFor={`${ids}-input`} className="sr-only">
        Pretraži proizvode
      </label>
      <div className="flex h-12 items-center border border-[#D9D3C9] bg-white focus-within:border-navy">
        <input
          id={`${ids}-input`}
          name="q"
          type="search"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={expanded}
          aria-controls={listId}
          aria-activedescendant={expanded && active >= 0 ? `${ids}-opt-${active}` : undefined}
          autoComplete="off"
          autoFocus={autoFocus}
          maxLength={LIMITS.SEARCH_QUERY_MAX}
          placeholder="Pretražite, npr. džemper"
          value={value}
          onChange={(e) => onType(e.target.value)}
          onKeyDown={onKeyDown}
          onFocus={() => setOpen(true)}
          onBlur={() => setOpen(false)}
          className="h-full min-w-0 flex-1 bg-transparent px-4 text-base text-navy placeholder:text-muted focus-visible:outline-none [&::-webkit-search-cancel-button]:hidden"
        />
        <button
          type="submit"
          aria-label="Traži"
          className="flex size-11 flex-none items-center justify-center"
        >
          <svg
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            aria-hidden="true"
          >
            <circle cx="11" cy="11" r="7" />
            <path d="M20 20l-4-4" />
          </svg>
        </button>
      </div>

      <ul
        id={listId}
        role="listbox"
        aria-label="Prijedlozi"
        hidden={!expanded}
        className="absolute inset-x-0 top-full z-50 mt-1 max-h-[70dvh] overflow-y-auto border border-line bg-white shadow-lg"
      >
        {error ? (
          <li
            role="option"
            aria-selected={false}
            aria-disabled="true"
            className="px-4 py-3 text-sm text-sale"
          >
            {error}
          </li>
        ) : (
          items.map((item, i) => (
            <li
              key={item.slug}
              id={`${ids}-opt-${i}`}
              role="option"
              aria-selected={i === active}
              // Keep focus in the input so the list doesn't close before the click lands.
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => go(item)}
              onMouseEnter={() => setActive(i)}
              className={cn(
                "flex min-h-14 cursor-pointer items-center gap-3 px-3 py-2",
                i === active && "bg-cream",
              )}
            >
              <span className="relative h-12 w-10 flex-none overflow-hidden bg-[#EEE]">
                {item.imageUrl && (
                  <Image src={item.imageUrl} alt="" fill sizes="40px" className="object-cover" />
                )}
              </span>
              <span className="min-w-0 flex-1 truncate text-sm font-medium">{item.name}</span>
              <span
                className={cn(
                  "text-sm font-bold whitespace-nowrap",
                  item.finalPrice < item.price ? "text-sale" : "text-navy",
                )}
              >
                {formatKM(item.finalPrice)}
              </span>
            </li>
          ))
        )}
      </ul>
    </Form>
  );
}
