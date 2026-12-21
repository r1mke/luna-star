/** "Pon–sub: 09–19 h" → schema.org days and times; null when the text is written differently. */
const DAYS = [
  ["pon", "Monday"],
  ["uto", "Tuesday"],
  ["sri", "Wednesday"],
  ["cet", "Thursday"],
  ["pet", "Friday"],
  ["sub", "Saturday"],
  ["ned", "Sunday"],
] as const;

const PATTERN =
  /^([a-zč]{3})\w*\s*[-–]\s*([a-zč]{3})\w*\s*:?\s*(\d{1,2})(?:[:.](\d{2}))?\s*[-–]\s*(\d{1,2})(?:[:.](\d{2}))?\s*h?$/;

export function parseOpeningHours(
  text: string,
): { days: string[]; opens: string; closes: string } | null {
  const match = PATTERN.exec(text.trim().toLowerCase());
  if (!match) return null;
  const [, firstDay, lastDay, fromHour, fromMinute = "00", toHour, toMinute = "00"] = match;
  const day = (name: string) => DAYS.findIndex(([short]) => short === name.replace("č", "c"));
  const [first, last] = [day(firstDay!), day(lastDay!)];
  const [opens, closes] = [
    `${fromHour!.padStart(2, "0")}:${fromMinute}`,
    `${toHour!.padStart(2, "0")}:${toMinute}`,
  ];
  if (first < 0 || last < first || opens >= closes || closes > "24:00") return null;
  return { days: DAYS.slice(first, last + 1).map(([, name]) => name), opens, closes };
}
