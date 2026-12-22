# Mavi Star webshop: pravila projekta

Webshop butika Mavi Star (Kakanj, BiH). Specifikacija: `docs/01-analiza.md`. Plan i faze: `docs/03-plan-izrade.md`. Dnevnik: `PROGRESS.md`.
Jezik UI-ja i poruka grešaka je **bosanski** (latinica, sa č ć š ž đ). Kod, nazivi varijabli i komentari su na engleskom.

## Stack
Next.js (App Router) + TypeScript (strict) · Tailwind CSS v4 · Prisma + PostgreSQL · Auth.js · zod · react-hook-form · Vitest · Playwright · Resend · Cloudinary · Upstash · Vercel (fra1).

## Struktura
```
src/app/(shop)/      javni shop (Server Components)
src/app/admin/       admin panel
src/app/api/         rute (samo gdje server action ne odgovara)
src/domain/          PURE poslovna logika (cijene, popusti, dostava, statusi). Bez I/O, bez Prisme.
src/server/          I/O: baza (Prisma), e-mail, upload, rate limit; poziva domain
src/shared/          kod dijeljen klijent/server: limits.ts, schemas/ (zod), format.ts
src/components/ui/   osnovne UI komponente
src/emails/          e-mail tekstovi (templates.ts) i renderer u HTML/tekst
prisma/              shema, migracije, seed
e2e/                 Playwright testovi
```

## Neprekršiva pravila
1. **Server je izvor istine za novac i stanje.** Cijene, popuste, dostavu i ukupan iznos računa server. Klijent šalje samo ID-eve i količine.
2. **Jedna validacija za sve slojeve.** Ograničenja su samo u `src/shared/limits.ts`. Svaki ulaz ima zod šemu u `src/shared/schemas/`, koju koriste i forma (zodResolver) i server (`schema.parse` prije bilo čega). Prisma kolone (`@db.VarChar(n)`, CHECK ograničenja) moraju odgovarati limitima; test usklađenosti to provjerava. Kod nove ili izmijenjene šeme ažuriraj sva tri sloja.
3. **Atomske izmjene zalihe:** `updateMany({ where: { id, stock: { gte: n } } })` unutar `$transaction`, nikad „pročitaj pa upiši”.
4. **Tanki handleri:** parse → `src/domain` → I/O. Poslovno pravilo u komponenti ili handleru je greška.
5. **Autorizacija na serveru** za svaku admin akciju i rutu (provjera uloge), ne samo skrivanje u UI-ju.
6. **Auth ne otkriva postoji li nalog** (generičke poruke). Javni endpointi koji pišu ili šalju imaju rate limit.
7. **Korisnički unos se escapuje** na izlazu (e-mail HTML) kroz jedan helper.
8. **Nazivi brendova** (lista u bazi `BannedWord`) nikad ne ulaze u feedove ni JSON-LD; `brand` je uvijek naziv shopa „Luna Star” (portfolio verzija, `SITE_NAME`).
9. **Tajne samo u env varijablama** (`src/env.ts` ih validira). Nikad u kodu, testovima ni logovima.
10. Svaka ruta ima `loading.tsx` (skeleton istog rasporeda) i `error.tsx`. Filteri i paginacija žive u URL `searchParams`, a server gradi upit.
11. **Mobile-first**: svaka stranica mora raditi na 390 px, 768 px i 1440 px. Dodirne površine ≥ 44 px, kontrast WCAG AA.

## Dizajn tokeni (iz potvrđenog mockupa)
navy `#16213A` (primarna), gold `#B8914A` (samo dekoracija, nikad tekst na bijelom), sale `#A3302A`, cream `#F6F1E9`, muted tekst `#5D6475`, linije `#ECE7DF`. Naslovi: Cormorant Garamond 500/600. Tekst: Manrope 400–700. Motiv: četverokraka zvijezda iz logoa. Cijene: `39,90 KM` (`formatKM` iz `src/shared/format.ts`).

## Kvalitet: gate prije svakog commita koji ide na PR
`npm run check` = typecheck → lint → unit testovi → build. Za UI promjene i `npm run test:e2e`.
Poslovna logika u `src/domain` mora imati unit testove. Ne briši i ne preskači testove da bi gate prošao.

## Git
- Rad ide na granama `fN/<kratak-opis>`, u `main` samo kroz PR sa zelenim CI-jem. Nema force-pusha.
- Commit poruke: konvencionalni prefiks (`feat:`, `fix:`, `chore:`, `test:`, `docs:`), kratko i opisno.
- Agent ne pusha i ne merge-a. To radi supervizor nakon pregleda.
