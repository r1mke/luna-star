import { describe, expect, it } from "vitest";

import { UTF8_BOM, toCsv, type CsvCell } from "./csv";

const cell = (value: CsvCell) => toCsv(["h"], [[value]]).slice(UTF8_BOM.length + 3, -2);

describe("toCsv", () => {
  it("writes a BOM, semicolons and CRLF", () => {
    expect(toCsv(["Šifra", "Kom."], [["Čarapa", 2]])).toBe("\uFEFFŠifra;Kom.\r\nČarapa;2\r\n");
  });

  it("formats money with a decimal comma and no thousands separator", () => {
    expect(cell({ feninga: 123450 })).toBe("1234,50");
    expect(cell({ feninga: -505 })).toBe("-5,05");
    expect(cell(null)).toBe("");
  });

  it("quotes separators, quotes and line breaks", () => {
    expect(cell('Majica; "slim"')).toBe('"Majica; ""slim"""');
    expect(cell("a\nb")).toBe('"a\nb"');
  });

  it.each(["=1+1", "+387", "-2", "@SUM(A1)", "\t=1", "\r=1", "  =1", "\u00a0=1", "\uff1d1", "\n1"])(
    "neutralises the formula %j",
    (value) => {
      expect(cell(value).replace(/^"/, "")).toMatch(/^'/);
    },
  );
});
