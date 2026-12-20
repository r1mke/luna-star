/**
 * Bosnian validation messages, used by every zod schema on client and server.
 *
 * Importing this module registers a global zod error map, so built-in checks
 * (min, max, email, …) produce Bosnian messages without per-schema overrides.
 * `src/shared/schemas/*` import it, so any code that uses a shared schema gets
 * Bosnian messages automatically.
 */
import { z } from "zod";

/** Bosnian plural for "znak" (character): 1 znak, 2–4 znaka, 5+ znakova. */
export function charactersWord(n: number): string {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return "znak";
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return "znaka";
  return "znakova";
}

export const MESSAGES = {
  required: "Obavezno polje",
  invalid: "Neispravan unos",
  invalidEmail: "Neispravna e-mail adresa",
  invalidUrl: "Neispravna web adresa",
  invalidPhone: "Neispravan broj telefona (npr. 062 123 456)",
  invalidName: "Unesite ispravno ime (samo slova, razmak, crtica i apostrof)",
  invalidOption: "Odaberite jednu od ponuđenih opcija",
  invalidNumber: "Unesite broj",
  invalidSettingKey: "Ključ smije sadržavati samo mala slova, brojeve, tačku, crticu i donju crtu",
  maxChars: (n: number) => `Najviše ${n} ${charactersWord(n)}`,
  minChars: (n: number) => `Najmanje ${n} ${charactersWord(n)}`,
  maxNumber: (n: number | bigint) => `Najviše ${n}`,
  minNumber: (n: number | bigint) => `Najmanje ${n}`,
} as const;

/** Global zod error map producing Bosnian messages. */
export const bsErrorMap: z.core.$ZodErrorMap = (issue) => {
  switch (issue.code) {
    case "invalid_type":
      if (issue.input === undefined || issue.input === null) return MESSAGES.required;
      if (issue.expected === "number" || issue.expected === "int") return MESSAGES.invalidNumber;
      return MESSAGES.invalid;
    case "too_small":
      if (issue.origin === "string") {
        return Number(issue.minimum) <= 1
          ? MESSAGES.required
          : MESSAGES.minChars(Number(issue.minimum));
      }
      if (issue.origin === "array" || issue.origin === "set") {
        return Number(issue.minimum) <= 1 ? MESSAGES.required : MESSAGES.minNumber(issue.minimum);
      }
      return MESSAGES.minNumber(issue.minimum);
    case "too_big":
      if (issue.origin === "string") return MESSAGES.maxChars(Number(issue.maximum));
      return MESSAGES.maxNumber(issue.maximum);
    case "invalid_format":
      if (issue.format === "email") return MESSAGES.invalidEmail;
      if (issue.format === "url") return MESSAGES.invalidUrl;
      return MESSAGES.invalid;
    case "invalid_value":
      return MESSAGES.invalidOption;
    default:
      return MESSAGES.invalid;
  }
};

z.config({ customError: bsErrorMap });

export { z };
