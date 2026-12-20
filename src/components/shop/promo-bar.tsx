const ITEMS = [
  "Besplatna dostava u Kaknju",
  "10 KM za cijelu BiH",
  "Plaćanje pouzećem",
  "Zamjena 14 dana",
] as const;

export function PromoBar() {
  return (
    <div className="bg-navy px-4 py-2 text-center text-xs leading-relaxed font-medium text-white sm:text-sm">
      <p>
        {ITEMS.map((item, i) => (
          <span key={item}>
            {i > 0 && (
              <span aria-hidden="true" className="px-1.5 text-gold">
                ·
              </span>
            )}
            <span className="whitespace-nowrap">{item}</span>
            {i < ITEMS.length - 1 && <span className="sr-only">,</span>}{" "}
          </span>
        ))}
      </p>
    </div>
  );
}
