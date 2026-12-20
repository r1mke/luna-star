# Mavi Star webshop: plan izrade (v2)

> Datum: 2026-12-20 · Osnova: `docs/01-analiza.md` (v0.4), `docs/02-facebook-analiza.md`, mockup https://claude.ai/artifact/15zcoBTW8pW5vPLxZu378F
> Status: **čeka odobrenje** prije početka Faze 0.

---

## 1. Kako radimo (organizacija)

### Uloge
| Ko | Uloga |
|---|---|
| **Ti (vlasnik projekta)** | Odobravaš planove i milestone demo verzije, otvaraš naloge za servise, daješ sadržaj (tekstovi, fotografije, cijene) |
| **Claude (supervizor)** | Piše specifikaciju svakog zadatka, pokreće agente, pregleda njihov kod, pokreće provjere, spaja (merge) gotov rad, vodi `PROGRESS.md` |
| **Agenti (izvršioci)** | Svaki dobija jedan jasno ograničen zadatak i radi u **zasebnoj git grani/worktree-u**, pa ne mogu jedan drugom pokvariti rad |

### Tok jednog zadatka
1. **Specifikacija:** supervizor piše zadatak: cilj, fajlovi u nadležnosti agenta, šta ne smije dirati, kriteriji prihvatanja.
2. **Izrada:** agent radi u svojoj grani i piše testove za svoju logiku.
3. **Kontrola kvaliteta (gate):** `typecheck → lint → build → testovi → provjera uživo`. Bez prolaza nema spajanja.
4. **Pregled:** supervizor radi code review (sigurnost, ispravnost, pravila iz `CLAUDE.md`). Ako treba, vraća zadatak agentu s konkretnim primjedbama.
5. **Provjera uživo:** supervizor pokreće aplikaciju i prolazi stvarni tok u pregledniku (npr. narudžbu od korpe do admina).
6. **Spajanje** u `main` s opisnom porukom i zapis u `PROGRESS.md`.

### Pravila za sve agente (idu u projektni `CLAUDE.md`)
- Cijene, popuste, dostavu i ukupan iznos računa **isključivo server**. Klijent šalje samo ID artikla, varijantu i količinu.
- Zaliha se mijenja **atomski** (`updateMany … where stock >= n`) unutar transakcije, nikad kao „pročitaj pa upiši”.
- Poslovna pravila su u **pure funkcijama** u `src/domain/*` s unit testovima. Handleri su tanki: parsiranje → domen → I/O.
- Svaki javni endpoint koji piše ili šalje ima rate limit. Admin rute provjeravaju ulogu na serveru.
- Server Components dohvataju podatke, a filteri i paginacija žive u URL-u.
- Svaka ruta ima `loading.tsx` (skeleton istog rasporeda) i `error.tsx`, plus brendirana 404 stranica.
- Nazivi brendova (lista zabranjenih riječi) nikad ne ulaze u feedove ni JSON-LD.

### CI/CD: svaki push prolazi pipeline i automatski se deploya
```
push (bilo koja grana) ──► GitHub Actions
   1. quality : npm ci → prisma generate → typecheck → lint → unit/integracijski testovi (Postgres servis) → build
   2. e2e     : Postgres servis → migrate + seed → Playwright (mobitel / tablet / desktop)
   3. deploy  : SAMO ako su 1 i 2 zeleni
        grana ≠ main → Vercel PREVIEW (link se upisuje u PR kao komentar)
        main         → prisma migrate deploy (produkcijska baza) → Vercel PRODUCTION
   4. smoke   : kratki Playwright test na upravo deployanom linku (stranica radi, nema 500)
```
- **Vercel ne deploya sam:** automatski Git deploy je isključen (`vercel.json → git.deploymentEnabled: false`), pa deploy radi isključivo pipeline. **Ništa što padne na provjerama ne može doći na sajt.**
- **Zaštita grane `main`:** promjene ulaze samo kroz Pull Request sa zelenim provjerama; nema force-pusha ni direktnog pusha. Repo je **privatan**, a GitHub Free za privatne repozitorije ne nudi tehničku zaštitu grana. Zato to pravilo provodi supervizor (merge isključivo `gh pr merge` nakon zelenog CI-ja). **Deploy je svejedno tehnički blokiran** bez zelenih provjera, jer je u istom pipelineu. Uz GitHub Pro zaštita se može uključiti i na GitHubu.
- **Baza po okruženju:** lokalno Docker Postgres; CI ima svoj privremeni Postgres; preview i produkcija koriste Neon. Kasnije svaki PR dobija svoju Neon granu baze.
- **Do lansiranja** produkcija radi na `*.vercel.app` adresi s `noindex` (robots + `X-Robots-Tag`), da Google ne indeksira testni sajt.
- Tajne (Vercel token, URL baze) su u GitHub Secrets i Vercel Environment Variables, nikad u kodu.

### Validacija: jedan izvor istine za bazu, server i frontend
| Sloj | Šta radi | Kako |
|---|---|---|
| **Zajednička pravila** | Sva ograničenja (dužine, formati, rasponi) | `src/shared/limits.ts` (konstante) + `src/shared/schemas/*.ts` (zod šeme: checkout, nalog, proizvod, varijanta, sniženje, zamjena/povrat, postavke) |
| **Frontend** | Trenutna povratna informacija u formi | Iste zod šeme preko `react-hook-form` + `zodResolver`; poruke na bosanskom iz jednog mjesta |
| **Server** | **Autoritativna** provjera svakog zahtjeva | Svaka server akcija/ruta prvo radi `schema.parse()`. Klijentskoj validaciji se nikad ne vjeruje. |
| **Poslovna pravila** | Zaliha, aktivan popust, rok 14 dana, dozvoljeni prelaz statusa | Samo na serveru, u `src/domain/*` (pure funkcije s testovima); frontend ih samo prikazuje |
| **Baza** | Posljednja linija odbrane | Prisma tipovi + `@db.VarChar(n)` jednaki limitima, **CHECK** ograničenja (zaliha ≥ 0, cijena > 0, popust 1–90%, količina > 0), UNIQUE (SKU, slug, e-mail), strani ključevi |
| **Test usklađenosti** | Da se slojevi ne raziđu | Automatski test poredi limite iz `limits.ts` s dužinama kolona u Prisma shemi; integracijski test potvrđuje da baza odbija neispravne redove čak i kad se zaobiđe aplikacija |

---

## 2. Tehnologije (konačno)
| Sloj | Izbor |
|---|---|
| Aplikacija | Next.js (App Router) + TypeScript + Tailwind CSS · shadcn/ui samo u adminu |
| Baza | PostgreSQL (Neon, regija Frankfurt) + Prisma |
| Autentifikacija | Auth.js: kupci (e-mail + lozinka, potvrda e-maila) i admin (uloge vlasnik/radnik) |
| Slike | Cloudinary (upload iz admina, automatski WebP/AVIF) + `next/image` |
| E-mail | Resend + React Email šabloni |
| Rate limit | Upstash Redis (+ in-memory rezerva) |
| Hosting | Vercel (funkcije u regiji `fra1`, uz bazu) |
| Monitoring | Sentry + Vercel Analytics |
| Testovi | Vitest (domen), Playwright (E2E na mobile/tablet/desktop) |
| CI | GitHub Actions: isti gate kao lokalno, na svaki PR |

---

## 3. Faze

Oznake obima: **S** = mali, **M** = srednji, **L** = veliki. Agenti označeni istim slovom ne rade istovremeno na istim fajlovima.

### Faza 0: temelj projekta · obim S · *jedan agent, sekvencijalno*
| # | Zadatak | Agent |
|---|---|---|
| 0.1 | Git repo, Next.js + TS + Tailwind, ESLint/Prettier, struktura foldera (`src/app/(shop)`, `src/app/admin`, `src/domain`, `src/server`, `src/emails`) | Temelj |
| 0.2 | Validacija env varijabli (zod), `.env.example`, Docker Compose (lokalni Postgres), Vitest i Playwright konfiguracija | Temelj |
| 0.2b | **CI/CD pipeline** (quality → e2e → deploy → smoke), `vercel.json` bez auto-deploya, zaštita grane `main`, `noindex` do lansiranja | Supervizor |
| 0.2c | Kostur validacije: `src/shared/limits.ts`, `src/shared/schemas/`, bosanske poruke grešaka, test usklađenosti (aktivira se u F1) | Temelj |
| 0.3 | Dizajn tokeni iz mockupa (boje, fontovi Cormorant + Manrope preko `next/font`, razmaci), osnovne UI komponente (Button, Input, Badge, Price, Skeleton) | Temelj |
| 0.4 | Projektni `CLAUDE.md` s pravilima iz §1 | Supervizor |

**Kriteriji prihvatanja:** `npm run check` (typecheck+lint+build+test) prolazi lokalno i u CI-ju. Push grane daje zeleni pipeline i **automatski preview link**, a merge u `main` automatski deploya produkciju (`*.vercel.app`, noindex). Namjerno pokvaren test blokira deploy (provjereno).

### Faza 1: model podataka i poslovna logika · obim L · *kritična faza, supervizor detaljno pregleda*
| # | Zadatak | Agent |
|---|---|---|
| 1.1 | Prisma shema: Category (stablo), SizeSystem/Size, Color, Product, Variant (boja × veličina, zaliha, SKU), ProductImage (po boji), Discount (kampanja/sedmična/kategorija), Bundle + BundleItem, ShippingZone + City, User/Customer, Address, Order, OrderItem (snimak cijene), OrderStatusEvent, ExchangeRequest, Return/ReturnItem, EmailTemplate, EmailLog, HomepageSection, Setting, BannedWord | Domen |
| 1.2 | `domain/pricing`: najpovoljniji popust (bez zbrajanja), sedmična akcija po danu, detekcija kompleta u korpi, zaokruživanje KM | Domen |
| 1.3 | `domain/shipping`: zona iz grada (Kakanj = 0 KM, BiH = 10 KM, iz postavki) | Domen |
| 1.4 | `domain/order-status` i `domain/exchange-status`: dozvoljeni prelazi (state machine) | Domen |
| 1.5 | `server/stock`: atomska rezervacija i vraćanje zalihe (narudžba, otkazivanje, odbijanje, zamjena, povrat) | Domen |
| 1.6 | Seed skripta: kategorije, sistemi veličina, gradovi BiH, postavke + **11 testnih artikala / 37 fotografija** iz `test-assets/products/manifest.json` | Domen |

**Kriteriji prihvatanja:** ≥ 90% pokrivenost testovima za `src/domain`. Test konkurentnosti: 20 istovremenih narudžbi za zadnji komad daje tačno 1 uspješnu. Seed puni bazu bez grešaka.
**🎯 Milestone M1 (demo):** izvještaj s testovima + pregled baze s testnim katalogom.

### Faza 2: shop za kupce · obim L · *3 agenta paralelno nakon Faze 1*
| # | Zadatak | Agent |
|---|---|---|
| 2.1 | Layout: header s megamenijem, mobilni meni, footer, promo traka; početna iz `HomepageSection` (sve vrste sekcija, raspored od–do) | Shop-A |
| 2.2 | Lista kategorije: filteri (veličina, boja, cijena, akcija, dostupno) i sortiranje u URL-u, server-side, paginacija, mobilni panel s filterima | Shop-A |
| 2.3 | Stranica proizvoda: galerija (swipe), izbor boje mijenja slike i zalihu, veličine sa stanjem, tabela veličina, blok kompleta, srodni artikli, fiksno dugme na mobitelu | Shop-B |
| 2.4 | Pretraga s prijedlozima (Postgres full-text) | Shop-B |
| 2.5 | Korpa (localStorage, a cijene uvijek osvježava server), checkout (e-mail obavezan, zona dostave, pouzeće, opcija „Napravi nalog”), potvrda narudžbe. Kreiranje narudžbe u jednoj transakciji sa zalihom. | Shop-C |
| 2.6 | Statičke stranice (dostava i plaćanje, zamjena i povrat, uslovi, privatnost, tabela veličina, poklon bonovi, kontakt s mapom), branded 404, skeletoni | Shop-C |

**Kriteriji prihvatanja:** E2E test „početna → kategorija → proizvod → korpa → narudžba” prolazi na 3 veličine ekrana. Manipulacija cijenom u zahtjevu nema efekta (test). Lighthouse mobile ≥ 90 na početnoj i proizvodu.
**🎯 Milestone M2 (demo):** shop na Vercel preview linku, s testnim katalogom, koji možeš otvoriti na telefonu.

### Faza 3: nalozi kupaca i portal · obim M · *paralelno s Fazom 4*
| # | Zadatak | Agent |
|---|---|---|
| 3.1 | Registracija i prijava, potvrda e-maila, reset lozinke, generičke poruke (ne otkrivaju postoji li nalog), rate limit | Nalozi |
| 3.2 | Povezivanje ranijih narudžbi gosta s nalogom nakon potvrde e-maila | Nalozi |
| 3.3 | Portal: moje narudžbe i statusi, praćenje pošiljke, adrese, lista želja | Nalozi |
| 3.4 | Obrazac **zamjena/povrat**: rok 14 dana, izbor artikla, razlog, nova veličina (samo dostupne), opcionalna fotografija; prikaz statusa i poruke admina | Nalozi |

**Kriteriji prihvatanja:** E2E „narudžba kao gost → registracija → narudžba vidljiva u portalu → zahtjev za zamjenu”. Zahtjev nakon 14 dana je odbijen na serveru.

### Faza 4: admin panel · obim L · *2 agenta paralelno*
| # | Zadatak | Agent |
|---|---|---|
| 4.1 | Admin auth i uloge, layout s menijem (responsive), dashboard (KPI, malo zalihe) | Admin-A |
| 4.2 | Narudžbe: lista s filterima, detalj, promjena statusa prema state machine-u, historija, štampa otpremnice, broj pošiljke, evidencija pouzeća | Admin-A |
| 4.3 | Zamjene i povrati: lista, panel kupca (podaci, statistika, prethodne narudžbe), odobri/odbij s porukom (obavezna kod odbijanja) i internom bilješkom, povrat po artiklu, zaliha | Admin-A |
| 4.4 | Proizvodi: CRUD, matrica boja × veličina, upload slika po boji (Cloudinary), SEO polja, **upozorenje na nazive brendova**, istaknuto | Admin-B |
| 4.5 | Kategorije (stablo, SEO tekst), sistemi veličina, boje | Admin-B |
| 4.6 | Sniženja: kampanja, sedmična, kategorija, kompleti, posljednji komadi; pregled aktivnih i zakazanih | Admin-B |
| 4.7 | Početna stranica: sekcije, redoslijed, uključi/isključi, period prikaza, pregled kao kupac; revalidacija keša | Admin-B |
| 4.8 | Kupci, postavke (zone dostave, kontakt, radno vrijeme, tekstovi), izvještaji + CSV izvoz | Admin-A |

**Kriteriji prihvatanja:** svaka admin ruta odbija neprijavljenog korisnika i korisnika bez uloge (test). E2E „admin potvrdi → pošalje → isporuči → evidentira povrat” sa ispravnom zalihom na kraju.
**🎯 Milestone M3 (demo):** kompletan tok narudžbe od kupca do admina, i obrnuto (zamjena).

### Faza 5: e-mail obavijesti · obim M · *nakon 2.5 i 4.2*
| # | Zadatak | Agent |
|---|---|---|
| 5.1 | React Email šabloni u stilu brenda: narudžba (primljena, potvrđena, poslana s praćenjem, isporučena, otkazana), zamjena/povrat (primljen, odobren, odbijen, poslano, novac vraćen), nalog (potvrda, reset, dobrodošlica) | E-mail |
| 5.2 | Okidači na događaje i obavijesti adminu (nova narudžba, novi zahtjev); `EmailLog` uz narudžbu; centralni escape korisničkog unosa | E-mail |
| 5.3 | Admin ekran „E-mail obavijesti”: uređivanje teksta, uključi/isključi, testno slanje | E-mail |

**Kriteriji prihvatanja:** svaka promjena statusa šalje tačno jedan e-mail (test s lažnim transportom). HTML injekcija u imenu kupca je escapovana (test).

### Faza 6: SEO i performanse · obim M
| # | Zadatak | Agent |
|---|---|---|
| 6.1 | Metadata po stranici (šabloni + ručna izmjena), canonical za filtere, Open Graph slike, `lang="bs"` | SEO |
| 6.2 | JSON-LD: Product/Offer (BAM), BreadcrumbList, Organization, ClothingStore/LocalBusiness (adresa, pon–sub 09–19), WebSite + SearchAction | SEO |
| 6.3 | `sitemap.xml` (dinamički), `robots.txt`, 301 preusmjerenja kod promjene sluga | SEO |
| 6.4 | Google Merchant Center feed i Meta katalog feed (bez naziva brendova; brand = „Mavi Star”) | SEO |
| 6.5 | Performanse: ISR + on-demand revalidacija, slike, fontovi, minimalan JS na shopu | SEO |

**Kriteriji prihvatanja:** Rich Results test prolazi za proizvod i lokalni biznis. Lighthouse SEO = 100 i Performance ≥ 90 (mobile). Feed prolazi validaciju.

### Faza 7: sigurnost, testiranje, dostupnost · obim M · *QA agent + supervizor*
| # | Zadatak | Agent |
|---|---|---|
| 7.1 | Rate limit na sve javne write endpointe, honeypot, security headeri (CSP), provjera admin autorizacije | QA |
| 7.2 | Kompletan E2E paket (kupac, portal, admin) na 3 veličine ekrana | QA |
| 7.3 | Pristupačnost (WCAG 2.1 AA): kontrast, tastatura, labele | QA |
| 7.4 | Sigurnosni pregled cijele aplikacije i pre-ship checklist | Supervizor |

**Kriteriji prihvatanja:** svi E2E testovi zeleni; nijedan nalaz ozbiljnosti „important” iz sigurnosnog pregleda nije otvoren.
**🎯 Milestone M4:** kandidat za lansiranje na staging linku.

### Faza 8: lansiranje · obim S · *zajedno s tobom*
| # | Zadatak |
|---|---|
| 8.1 | Domena (npr. mavistar.ba) + DNS + Vercel produkcija + produkcijska baza (Neon) i backup |
| 8.2 | Resend: verifikacija domene za slanje e-mailova (SPF/DKIM) |
| 8.3 | Unos stvarnog asortimana i fotografija (klijent kroz admin, uz kratko uputstvo) i brisanje testnih podataka |
| 8.4 | Google Search Console + sitemap, **Google Business Profile** (Kakanj), Merchant Center, Meta katalog |
| 8.5 | Cookie obavještenje i analitika, finalni tekstovi pravila (dostava, zamjena/povrat, privatnost) |
| 8.6 | Uputstvo za admin panel (PDF ili stranica) i kratka obuka |

**🎯 Milestone M5:** sajt je javno dostupan.

---

## 4. Redoslijed i paralelizacija
```
F0 Temelj ──► F1 Domen ──┬─► F2 Shop (A, B, C paralelno) ──┐
                         ├─► F4 Admin (A, B paralelno) ─────┼─► F5 E-mail ─► F6 SEO ─► F7 QA ─► F8 Lansiranje
                         └─► F3 Nalozi ─────────────────────┘
```
- Faze 2, 3 i 4 rade se **paralelno** nakon Faze 1. Najviše 3–4 agenta istovremeno, svaki u svom worktree-u i sa svojim folderima.
- Spajanje ide redom kako zadaci prolaze pregled. Konflikte rješava supervizor.
- Nakon svakog milestonea dobijaš demo link i kratak izvještaj, a sljedeća faza kreće tek nakon tvog OK-a.

---

## 5. Šta mi treba od tebe prije početka
| Šta | Zašto | Kada |
|---|---|---|
| ✅ **GitHub** (r1mke, CLI prijavljen) | Kod, CI, PR pregledi | Faza 0 |
| ✅ **Vercel** (CLI prijavljen) | Preview i produkcijski deploy | Faza 0 |
| **Vercel token** u GitHub Secrets (`VERCEL_TOKEN`) | Da pipeline smije deployati | Faza 0 |
| **Neon** nalog (Postgres) | Baza; razvoj može krenuti i s lokalnim Postgresom | Faza 1 |
| **Cloudinary** nalog | Upload slika iz admina | Faza 4 |
| **Resend** nalog | E-mailovi (do verifikacije domene šalju se samo na tvoju adresu) | Faza 5 |
| **Upstash** nalog | Rate limit | Faza 7 (do tada in-memory) |
| **Sentry** nalog (opcionalno) | Praćenje grešaka | Faza 7 |

Sve ove usluge imaju besplatne pakete dovoljne za početak. Naloge praviš ti, a ključeve (API keys) upisuješ u `.env.local` i u Vercel postavke. Ja ih ne unosim niti ih vidim u razgovoru.

⚠️ **Domena:** pravi e-mailovi kupcima (potvrde narudžbi) zahtijevaju verifikovanu domenu. Ako se domena kupi tek na kraju, sve do tada e-mailovi se testiraju samo na tvojoj adresi. Preporuka: kupiti domenu najkasnije prije Faze 5.

---

## 6. Rizici i kako ih smanjujemo
| Rizik | Mjera |
|---|---|
| Lažne narudžbe pouzećem | Status „Potvrđena telefonom”, oznaka problematičnog kupca, rate limit, honeypot |
| Prodaja „u minus” (dva kupca, zadnji komad) | Atomska rezervacija zalihe + test konkurentnosti |
| Nazivi brendova → blokada Google/Meta | Lista zabranjenih riječi, upozorenje u adminu, feedovi bez polja brend |
| Agenti se međusobno sudaraju | Odvojeni worktree-ovi, jasno podijeljeni folderi, supervizor spaja |
| Spor sajt na mobitelu | Lighthouse ≥ 90 kao uslov prihvatanja, optimizacija slika |
| Pravni tekstovi | Šabloni na osnovu prakse BiH webshopova; klijent ili pravnik ih potvrđuje prije lansiranja |

---

## 7. Odmah sljedeće (nakon tvog odobrenja)
1. Ja: privatni GitHub repo `mavi-star`, Vercel projekat, Faza 0.
2. Ti: Vercel token u GitHub Secrets (uputstvo dobijaš kad repo bude spreman).
3. Ja: prvi zeleni pipeline → demo prazne stranice s brendom na preview linku.
3. Ja: Faza 1 → Milestone M1.
