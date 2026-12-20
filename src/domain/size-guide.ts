/**
 * Size guide ("Tabela veličina") per size system, keyed by the size system
 * name from the database. Static, approximate body measurements in cm.
 * TODO(F4): make these tables editable in the admin panel (stored per size system).
 */
export interface SizeGuide {
  title: string;
  /** Column headers; the first column is the size label. */
  columns: readonly string[];
  rows: readonly (readonly string[])[];
  note: string;
}

const CLOTHING: SizeGuide = {
  title: "Odjeća",
  columns: ["Veličina", "Grudi (cm)", "Struk (cm)", "Bokovi (cm)"],
  rows: [
    ["S", "86–90", "68–72", "92–96"],
    ["M", "91–96", "73–78", "97–102"],
    ["L", "97–102", "79–84", "103–108"],
    ["XL", "103–108", "85–92", "109–114"],
    ["XXL", "109–116", "93–100", "115–122"],
  ],
  note: "Mjere su orijentacione. Ako ste između dvije veličine, odaberite veću.",
};

const GUIDES: Record<string, SizeGuide> = {
  "Odjeća S–XXL": CLOTHING,
  "Kompleti 1–3": {
    title: "Kompleti",
    columns: ["Veličina", "Odgovara", "Grudi (cm)"],
    rows: [
      ["1", "S–M", "86–96"],
      ["2", "M–L", "91–102"],
      ["3", "L–XL", "97–108"],
    ],
    note: "Kompleti su rastezljivog kroja; veličina pokriva dvije standardne.",
  },
  "Obuća žene 36–41": {
    title: "Ženska obuća",
    columns: ["EU broj", "Dužina stopala (cm)"],
    rows: [
      ["36", "22,5–23,0"],
      ["37", "23,1–23,7"],
      ["38", "23,8–24,4"],
      ["39", "24,5–25,0"],
      ["40", "25,1–25,7"],
      ["41", "25,8–26,4"],
    ],
    note: "Izmjerite stopalo od pete do najdužeg prsta, navečer, stojeći.",
  },
  "Obuća muškarci 39–46": {
    title: "Muška obuća",
    columns: ["EU broj", "Dužina stopala (cm)"],
    rows: [
      ["39", "24,5–25,0"],
      ["40", "25,1–25,7"],
      ["41", "25,8–26,4"],
      ["42", "26,5–27,0"],
      ["43", "27,1–27,7"],
      ["44", "27,8–28,4"],
      ["45", "28,5–29,0"],
      ["46", "29,1–29,7"],
    ],
    note: "Izmjerite stopalo od pete do najdužeg prsta, navečer, stojeći.",
  },
  "Djeca po uzrastu": {
    title: "Djeca",
    columns: ["Uzrast", "Visina (cm)"],
    rows: [
      ["2–3 god.", "92–98"],
      ["3–4 god.", "98–104"],
      ["4–5 god.", "104–110"],
      ["5–6 god.", "110–116"],
      ["6–7 god.", "116–122"],
      ["7–8 god.", "122–128"],
      ["8–9 god.", "128–134"],
      ["9–10 god.", "134–140"],
      ["10–11 god.", "140–146"],
      ["11–12 god.", "146–152"],
      ["12–13 god.", "152–158"],
    ],
    note: "Birajte prema visini djeteta, ne samo prema godinama.",
  },
  "Bebe po mjesecima": {
    title: "Bebe",
    columns: ["Uzrast", "Visina (cm)"],
    rows: [
      ["0–3 mj.", "50–62"],
      ["3–6 mj.", "62–68"],
      ["6–9 mj.", "68–74"],
      ["9–12 mj.", "74–80"],
      ["12–18 mj.", "80–86"],
      ["18–24 mj.", "86–92"],
    ],
    note: "Birajte prema visini bebe, ne samo prema mjesecima.",
  },
};

/** The guide for a size system, or null when it has none (e.g. "Bez veličine"). */
export function sizeGuideFor(sizeSystemName: string): SizeGuide | null {
  return GUIDES[sizeSystemName] ?? null;
}
