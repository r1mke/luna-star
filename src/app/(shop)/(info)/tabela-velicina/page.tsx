import type { Metadata } from "next";
import Link from "next/link";

import { InfoPage } from "../_components/info-page";

export const metadata: Metadata = {
  title: "Tabela veličina",
  description:
    "Tabela veličina za žensku i mušku odjeću (S–XXL), obuću (36–46) i dječiju odjeću po uzrastu, s mjerama u centimetrima.",
  alternates: { canonical: "/tabela-velicina" },
};

type Table = { id: string; caption: string; head: string[]; rows: string[][] };

const TABLES: Table[] = [
  {
    id: "zene",
    caption: "Žene: odjeća",
    head: ["Veličina", "Obim grudi (cm)", "Obim struka (cm)", "Obim bokova (cm)"],
    rows: [
      ["S", "84–88", "66–70", "92–96"],
      ["M", "88–92", "70–74", "96–100"],
      ["L", "92–98", "74–80", "100–106"],
      ["XL", "98–104", "80–86", "106–112"],
      ["XXL", "104–110", "86–92", "112–118"],
    ],
  },
  {
    id: "muskarci",
    caption: "Muškarci: odjeća",
    head: ["Veličina", "Obim grudi (cm)", "Obim struka (cm)"],
    rows: [
      ["S", "88–94", "76–82"],
      ["M", "94–100", "82–88"],
      ["L", "100–106", "88–94"],
      ["XL", "106–112", "94–100"],
      ["XXL", "112–118", "100–106"],
    ],
  },
  {
    id: "obuca",
    caption: "Obuća (žene 36–41, muškarci 39–46)",
    head: ["EU broj", "Dužina stopala (cm)"],
    rows: [
      ["36", "23,0"],
      ["37", "23,7"],
      ["38", "24,3"],
      ["39", "25,0"],
      ["40", "25,7"],
      ["41", "26,3"],
      ["42", "27,0"],
      ["43", "27,7"],
      ["44", "28,3"],
      ["45", "29,0"],
      ["46", "29,7"],
    ],
  },
  {
    id: "djeca",
    caption: "Djeca i bebe: po uzrastu",
    head: ["Uzrast", "Visina djeteta (cm)"],
    rows: [
      ["0–3 mj.", "56–62"],
      ["3–6 mj.", "62–68"],
      ["6–9 mj.", "68–74"],
      ["9–12 mj.", "74–80"],
      ["1–2 god.", "80–92"],
      ["2–3 god.", "92–98"],
      ["3–4 god.", "98–104"],
      ["4–5 god.", "104–110"],
      ["5–6 god.", "110–116"],
      ["7–8 god.", "122–128"],
      ["9–10 god.", "134–140"],
      ["11–12 god.", "146–152"],
      ["13–14 god.", "158–164"],
    ],
  },
];

function SizeTable({ table }: { table: Table }) {
  return (
    <section aria-labelledby={`tabela-${table.id}`}>
      <h2 id={`tabela-${table.id}`}>{table.caption}</h2>
      {/* Scrolls sideways on narrow screens instead of overflowing the page. */}
      <div
        className="mt-4 overflow-x-auto border border-line"
        tabIndex={0}
        role="region"
        aria-label={`${table.caption}, tabela`}
      >
        <table className="w-full min-w-md border-collapse text-left text-sm">
          <thead className="bg-cream">
            <tr>
              {table.head.map((h) => (
                <th key={h} scope="col" className="px-4 py-3 font-bold">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {table.rows.map(([label, ...cells]) => (
              <tr key={label} className="border-t border-line">
                <th scope="row" className="px-4 py-3 font-semibold">
                  {label}
                </th>
                {cells.map((c, i) => (
                  <td key={i} className="px-4 py-3 whitespace-nowrap">
                    {c}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export default function SizeChartPage() {
  return (
    <InfoPage
      title="Tabela veličina"
      lead="Izmjerite se krojačkim metrom preko donjeg veša i uporedite mjere s tabelom."
    >
      <h2>Kako se izmjeriti</h2>
      <ul>
        <li>
          <strong>Grudi</strong>: oko najšireg dijela grudi, metar drži vodoravno.
        </li>
        <li>
          <strong>Struk</strong>: oko najužeg dijela struka.
        </li>
        <li>
          <strong>Bokovi</strong>: oko najšireg dijela bokova.
        </li>
        <li>
          <strong>Stopalo</strong>: od pete do najdužeg prsta, stojeći.
        </li>
      </ul>
      <p>
        Ako ste između dvije veličine, odaberite veću. Mjere su orijentacione i mogu se malo
        razlikovati zavisno od kroja. Ako veličina ne odgovara, artikal možete{" "}
        <Link href="/zamjena-i-povrat">zamijeniti u roku od 14 dana</Link>.
      </p>
      {TABLES.map((t) => (
        <SizeTable key={t.id} table={t} />
      ))}
    </InfoPage>
  );
}
