"use client";

import Image from "next/image";
import { useRef, useState } from "react";

import { cn } from "@/components/ui";
import type { ImageView } from "@/server/catalog/product-view";

type ColorThumb = { id: string; name: string; imageUrl: string | null };

/**
 * Gallery: one main image area that swipes on touch (CSS scroll-snap, no
 * library), keyboard scrollable (focus it and use the arrow keys) and with
 * previous/next buttons. Thumbnails on desktop show the color's images; when
 * a color has a single image they pick colors instead (as in the mockup).
 */
export function ProductGallery({
  images,
  productName,
  colorName,
  colorThumbs,
  selectedColorId,
  onPickColor,
}: {
  images: ImageView[];
  productName: string;
  colorName: string;
  colorThumbs: ColorThumb[];
  selectedColorId: string;
  onPickColor: (colorId: string) => void;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const count = images.length;

  const goTo = (i: number) => {
    const el = scroller.current;
    if (!el) return;
    const next = Math.max(0, Math.min(i, count - 1));
    el.scrollTo({ left: next * el.clientWidth, behavior: "smooth" });
    setIndex(next);
  };

  const onScroll = () => {
    const el = scroller.current;
    if (!el || el.clientWidth === 0) return;
    setIndex(Math.round(el.scrollLeft / el.clientWidth));
  };

  const showImageThumbs = count > 1;
  const showColorThumbs = !showImageThumbs && colorThumbs.length > 1;

  return (
    <div className="flex min-w-0 gap-3.5">
      {(showImageThumbs || showColorThumbs) && (
        <div className="hidden w-[84px] flex-none flex-col gap-3 lg:flex">
          {showImageThumbs
            ? images.map((img, i) => (
                <button
                  key={img.id}
                  type="button"
                  onClick={() => goTo(i)}
                  aria-label={`Slika ${i + 1} od ${count}`}
                  aria-current={i === index ? "true" : undefined}
                  className={cn(
                    "relative aspect-[4/5] overflow-hidden bg-[#EEE] outline-offset-2",
                    i === index && "outline-2 outline-navy",
                  )}
                >
                  <Image src={img.url} alt="" fill sizes="84px" className="object-cover" />
                </button>
              ))
            : colorThumbs.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => onPickColor(c.id)}
                  aria-label={`Boja: ${c.name}`}
                  aria-pressed={c.id === selectedColorId}
                  className={cn(
                    "relative aspect-[4/5] overflow-hidden bg-[#EEE] outline-offset-2",
                    c.id === selectedColorId && "outline-2 outline-navy",
                  )}
                >
                  {c.imageUrl && (
                    <Image src={c.imageUrl} alt="" fill sizes="84px" className="object-cover" />
                  )}
                </button>
              ))}
        </div>
      )}

      <div className="relative min-w-0 flex-1">
        <div
          ref={scroller}
          onScroll={onScroll}
          tabIndex={0}
          role="region"
          aria-roledescription="galerija"
          aria-label={`${productName}, ${colorName}: slike`}
          data-testid="product-gallery"
          className="flex aspect-[4/5] snap-x snap-mandatory [scrollbar-width:none] overflow-x-auto overscroll-x-contain bg-[#EEE] [&::-webkit-scrollbar]:hidden"
        >
          {count === 0 ? (
            <div className="flex w-full shrink-0 items-center justify-center text-sm text-muted">
              Slika uskoro
            </div>
          ) : (
            images.map((img, i) => (
              <div
                key={img.id}
                className="relative w-full shrink-0 snap-center snap-always"
                aria-hidden={i !== index ? true : undefined}
              >
                <Image
                  src={img.url}
                  alt={img.alt || `${productName}, ${colorName}`}
                  fill
                  sizes="(min-width: 1024px) 45vw, 100vw"
                  loading={i === 0 ? "eager" : "lazy"}
                  fetchPriority={i === 0 ? "high" : undefined}
                  className="object-cover"
                />
              </div>
            ))
          )}
        </div>

        {count > 1 && (
          <>
            <button
              type="button"
              onClick={() => goTo(index - 1)}
              disabled={index === 0}
              aria-label="Prethodna slika"
              className="absolute top-1/2 left-2 flex size-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-navy shadow-sm disabled:opacity-0"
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
                <path d="M15 5l-7 7 7 7" />
              </svg>
            </button>
            <button
              type="button"
              onClick={() => goTo(index + 1)}
              disabled={index === count - 1}
              aria-label="Sljedeća slika"
              className="absolute top-1/2 right-2 flex size-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-navy shadow-sm disabled:opacity-0"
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
                <path d="M9 5l7 7-7 7" />
              </svg>
            </button>
            <div
              className="absolute inset-x-0 bottom-3 flex justify-center gap-1.5"
              aria-hidden="true"
            >
              {images.map((img, i) => (
                <span
                  key={img.id}
                  className={cn("size-2 rounded-full", i === index ? "bg-navy" : "bg-white/80")}
                />
              ))}
            </div>
            <p className="sr-only" aria-live="polite">
              Slika {index + 1} od {count}
            </p>
          </>
        )}
      </div>
    </div>
  );
}
