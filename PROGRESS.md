# Mavi Star webshop: dnevnik napretka

Svaka faza i odluka se bilježi ovdje, najnovije na vrhu sekcije „Dnevnik”.

## Trenutna faza
**Faza 1 završena, Milestone M1 predan.** Sljedeće: Faze 2 (shop), 3 (nalozi) i 4 (admin) paralelno, nakon odobrenja

Mockup: https://claude.ai/artifact/15zcoBTW8pW5vPLxZu378F (privatno, vidljivo samo vlasniku dok se ne podijeli)

| Faza | Opis | Status |
|---|---|---|
| 0 | Analiza, moduli, tehnologije, pitanja | 🟢 uglavnom gotovo (ostala manja pitanja) |
| 1 | Dizajn: shop (4 ekrana) i admin (4 ekrana) | 🟢 prihvaćeno (mockup v3) |
| 2 | Plan izrade (zadaci po agentima, redoslijed, kriteriji prihvatanja) | 🟢 odobren (v2 sa CI/CD i validacijom) |
| 3 | Izrada | 🟡 F0 ✅, F1 ✅ (M1); F2–F4 čekaju odobrenje |
| 4 | Testiranje, SEO provjera, lansiranje | ⚪ čeka |

## Odluke
| Datum | Odluka | Razlog |
|---|---|---|
| 2026-12-20 | Adresa: Branilaca bb, Sunce 2, 72240 Kakanj; tel. 062 888 929 | Odgovor klijenta |
| 2026-12-20 | Domena se rješava na kraju | Odgovor klijenta |
| 2026-12-20 | Dostava 10 KM, cijela BiH, kurir privremeno EuroExpress (mijenja se u adminu) | Odgovor klijenta |
| 2026-12-20 | Pravila zamjene: tipična (14 dana, etikete…), privremeni tekst | Klijent nema konkretna pravila, mijenja se naknadno |
| 2026-12-20 | Veličine: S–XXL za odrasle, po uzrastu za djecu | Odgovor klijenta |
| 2026-12-20 | Nalozi kupaca: DA, s portalom (narudžbe, praćenje, zahtjevi za zamjenu koje admin odobrava ili odbija) | Odgovor klijenta |
| 2026-12-20 | Kupon kodovi, newsletter, blog, kartično plaćanje: NE na startu | Odgovor klijenta |
| 2026-12-20 | Testne slike: besplatne Unsplash/Pexels fotografije, ne LC Waikiki | Autorska prava; testni sajt može završiti u indeksu |
| 2026-12-20 | Narudžba dozvoljena i bez naloga, uz opciju „Napravi nalog” na checkoutu; ranije narudžbe se povezuju s nalogom nakon potvrde e-maila | Klijent prihvatio prijedlog |
| 2026-12-20 | Testne fotografije u više boja dobijamo programskim bojenjem Unsplash fotografija (licenca dozvoljava izmjene) | Za testiranje varijanti boja; besplatni setovi istog komada u više boja praktično ne postoje |
| 2026-12-20 | Klijent odobrio korištenje dodatnih alata/pluginova po potrebi | Odgovor klijenta |
| 2026-12-20 | Radno vrijeme: pon–sub 09–19 h | Odgovor klijenta (nedjelja pretpostavljeno neradna) |
| 2026-12-20 | Dostava: **Kakanj besplatno** (direktna), ostatak BiH 10 KM (brza pošta) | Odgovor klijenta |
| 2026-12-20 | Od starta svi asortimani: odjeća, obuća, torbe, parfemi, aksesoari | Odgovor klijenta |
| 2026-12-20 | Brendirani artikli NISU originalni: nazivi brendova zabranjeni u nazivima, opisima, SEO-u i feedovima; admin upozorava na zabranjene riječi | Pravni rizik (žigovi) i rizik blokade Google/Meta naloga |
| 2026-12-20 | Kompleti s cijenom paketa + ponavljajuća sedmična akcija: DA, od starta | Izvodljivo bez velikih poteškoća (obračun cijene je čista serverska funkcija) |
| 2026-12-20 | Obuća: standardni brojevi, žene 36–41, muškarci 39–46 | Klijent nije siguran; uređuje se u adminu |
| 2026-12-20 | Fotografije: zasad testne, originali kasnije | Odgovor klijenta |
| 2026-12-20 | Responsive (mobile-first), upravljanje početnom kroz sekcije, statusi povrata, detalji zahtjeva s porukom kupcu, e-mail obavijesti | Runda 3, specifikacija u `docs/01-analiza.md` §11 |
| 2026-12-20 | **E-mail obavezan na checkoutu** | Odgovor klijenta: sve obavijesti idu e-mailom |
| 2026-12-20 | **Bez Figme**: dizajn se potvrđuje na Design platnu, a konačni dizajn je sama aplikacija | Odgovor klijenta |
| 2026-12-20 | Dizajn (shop v2/v3 + admin v2) prihvaćen kao osnova za izradu | Korisnik zatražio plan izrade |
| 2026-12-20 | Svaki push prolazi CI pipeline; deploy (preview/produkcija) samo nakon zelenih provjera, automatski | Zahtjev klijenta |
| 2026-12-20 | Validacija iz jednog izvora (`limits.ts` + zod šeme), usklađena kroz bazu, server i frontend, s testom usklađenosti | Zahtjev klijenta |
| 2026-12-20 | Repo **privatan** (github.com/r1mke/mavi-star). Zaštita grane `main` nije dostupna na GitHub Free za privatne repoe, pa je provodi proces; deploy je i dalje vezan za zelen pipeline | Zahtjev klijenta + ograničenje GitHub plana |

## Pitanja za klijenta (otvorena)
1. Logo: postoji li vektorska verzija (SVG/AI/PDF) ili PNG s providnom pozadinom?
2. E-mail za kontakt?

3. Broj artikala i ritam dodavanja novih?
4. Fiskalizacija: rješava se van shopa?
5. Jezik: samo bosanski?


### Odgovoreno
- Adresa/telefon, domena, kurir/dostava, pravila zamjene, veličine, nalozi, dodatne funkcije, fotografije: vidi tabelu „Odluke”.

## Dnevnik

### 2026-12-20: Faza 1 završena, Milestone M1
- **PR #2 (domen)** spojen: 420 testova, pokrivenost src/domain 100% linija i 99% grana.
- **PR #3 (podaci)** spojen: 29 modela, CHECK ograničenja, atomska zaliha, idempotentni seed. Supervizor dodao seed u pipeline i test usklađenosti enum vrijednosti domen ↔ baza. Ukupno 514 unit, 38 integracijskih i 24 E2E testa.
- **Test konkurentnosti:** od 20 istovremenih narudžbi za 1 komad prolazi tačno 1; kod zalihe 5 prolazi tačno 5.
- **Produkcija:** pipeline zelen, a Neon `main` je napunjen (22 kategorije, 136 gradova, 11 artikala, 213 varijanti, 37 fotografija, 3 sniženja, 1 komplet). Health je `ok`, a fotografije se serviraju.
- **M1 provjera** (stvarna baza + stvarni domen):
  - nedjelja: muške majice −20%, haljina −10 KM;
  - utorak: „Akcija utorkom” −30% (dukserica 39,90 → 27,90 KM, džemper 44,90 → 31,40 KM);
  - komplet dukserica + jakna = 95,00 KM, i kad je utorkom jeftiniji od pojedinačnih cijena;
  - dostava Kakanj 0 KM, BiH 10 KM.
- **Git:** autor commitova za ovaj repo je r1mke (`158613619+r1mke@users.noreply.github.com`; ranije je e-mail bio vezan za drugi GitHub nalog, pa je Vercel Hobby blokirao deploy). Odluka korisnika: koristi se samo r1mke.
- **Za kasnije:**
  - tri grada s nepotvrđenim poštanskim brojem (Usora, Istočni Stari Grad, Krupa na Uni);
  - pretraga s č/ć/š/ž/đ (F2);
  - `sslmode=verify-full` u konekciji (upozorenje drajvera pg);
  - provjera kvačica u fontu naslova.

### 2026-12-20: start Faze 1
- Korisnik odobrio Fazu 1. Podijeljena je na dva paralelna agenta s razdvojenim folderima:
  - **Domen** (`src/domain`): novac u feninzima, zaokruživanje na 10 feninga, popusti (najpovoljniji, bez zbrajanja; sedmični po sarajevskom vremenu), kompleti (samo kad su povoljniji za kupca), dostava, state machine narudžbe i zamjene/povrata, rok 14 dana. Cilj: pokrivenost ≥ 90%.
  - **Podaci** (`prisma`, `src/server`, `limits.ts`): kompletna shema, CHECK ograničenja u bazi, test usklađenosti za svaku VarChar kolonu, atomska zaliha s dnevnikom kretanja, test konkurentnosti (20 narudžbi za 1 komad), idempotentni seed (osnovni podaci + testni katalog).
- Supervizor je fiksirao zajedničke nazive enum vrijednosti, da se domen i baza poklope.

### 2026-12-20: start izrade, Faza 0
- Plan v2: dodani CI/CD (svaki push → verify → deploy → smoke) i jedinstvena validacija kroz bazu, server i frontend.
- Git repo inicijalizovan, a **privatni** GitHub repo kreiran: https://github.com/r1mke/mavi-star. Dodan projektni `CLAUDE.md` s pravilima za agente.
- Vercel projekat `mavi-star` kreiran i povezan (bez Git auto-deploya; deploy radi pipeline). GitHub varijable `VERCEL_ORG_ID` i `VERCEL_PROJECT_ID` su postavljene, a `SITE_INDEXABLE=false` na svim Vercel okruženjima.
- Pokrenut agent **Temelj** (F0) u izolovanom worktree-u: Next.js, Tailwind tokeni, Prisma + Docker Postgres, kostur validacije s testom usklađenosti, UI primitive, Playwright na 3 veličine ekrana.
- Supervizor pripremio GitHub Actions workflow (verify → deploy → smoke). Ubacuje se nakon pregleda rada agenta.
- Korisnik dodao `VERCEL_TOKEN` (GitHub Secrets) i Neon bazu preko Vercela. Provjereno: secret postoji, `DATABASE_URL` i `DATABASE_URL_UNPOOLED` su na svim okruženjima, regija je **eu-central-1 (Frankfurt)**.
- Korisnik dodao `VERCEL_AUTOMATION_BYPASS_SECRET` (provjereno), pa smoke testovi rade i na zaključanim preview linkovima. Playwright šalje header `x-vercel-protection-bypass` kad je ključ postavljen.
- **Neon grana `preview`** napravljena (neonctl, korisnik odobrio prijavu). Vercel: Production i Development → Neon `main`, Preview → Neon `preview` (`DATABASE_URL` i `DATABASE_URL_UNPOOLED`, provjereno po endpointu).
  - Incident: `vercel env rm … preview` je obrisao varijablu iz **sva tri** okruženja, jer je bila jedan zapis. Odmah je vraćena po okruženju, a produkcija bez baze nije bila ni jednom deployana. Pouka: varijable koje dijele okruženja mijenjati kao rm + add po okruženju.
- **Agent Temelj završio F0** (grana `f0/temelj`): Next.js 16.5, React 19.3, Tailwind 4.3, Prisma 7.10 (stabilna; 8 je tek RC), zod 4.6, Vitest 5, Playwright 1.66. Lokalno: 82 unit + 3 integracijska + 24 E2E testa zelena.
- Supervizorski pregled i ispravke:
  - `/api/health` vraća 503 kad baza nije dostupna;
  - adresa sajta pada na Vercel produkcijsku domenu;
  - Playwright šalje bypass header;
  - dodani `vercel.json` (fra1, bez Git auto-deploya) i GitHub Actions pipeline;
  - migracije se pokreću i za preview granu.
- PR #1: pipeline zelen. Verify je pokrenuo 24 E2E testa, preview deploy je migrirao Neon granu `preview`, a smoke na živom preview linku je prošao 9/9. PR spojen u `main`.
- **Produkcija automatski deployana** kroz pipeline: https://mavi-star.vercel.app. Health je `ok` / db `ok`, `X-Robots-Tag: noindex` je aktivan, a migracije su primijenjene na Neon `main`.
- Za provjeru: agent primjećuje da Cormorant Garamond u headless Chromiumu crta kvačice (č ć š) previsoko. Provjeriti u pravom pregledniku na preview linku.

### 2026-12-20: plan izrade v1
- Napisan `docs/03-plan-izrade.md`:
  - organizacija (supervizor + agenti u zasebnim worktree-ovima, gate typecheck → lint → build → test → provjera uživo);
  - konačni stack;
  - **9 faza (F0–F8)** sa zadacima po agentima, kriterijima prihvatanja i 5 milestone demo verzija;
  - graf paralelizacije, potrebni nalozi za servise, rizici.
- Upozorenje: za slanje pravih e-mailova kupcima treba domena, pa je preporuka kupiti je prije Faze 5.

### 2026-12-20: runda 3 (responsive, početna, povrat, zamjene, e-mailovi)
- Mockup v3:
  - shop: hamburger meni i filteri iza dugmeta na mobitelu. **Popravljena greška:** klasa za skrivanje na mobitelu nije pobjeđivala inline `display:flex`;
  - A1: status **Povrat** nakon isporuke, zahtjevi „zamjena/povrat” s panelom **Detalji** (kupac, kontakt, adresa, statistika, prethodne narudžbe, napomena kupca), poruka kupcu (obavezna kod odbijanja, s validacijom) i interna bilješka;
  - **A4 Početna stranica** (novo): redoslijed sekcija strelicama, uključivanje/isključivanje, oznake „Zakazano” i „Automatski”, živa shema stranice.
- Specifikacija dopunjena (`docs/01-analiza.md` v0.4, sekcija 11): responsive pravila, sekcije početne, statusi narudžbe i povrat, detalji zahtjeva, e-mail obavijesti.
- Korisnik pitao za Figmu: dat odgovor i preporuka, čeka odluku.

### 2026-12-20: mockup shop v2 i admin panel v1
- Odluke runde 2 upisane (tabela „Odluke”), `docs/01-analiza.md` je sada v0.3 (sekcija 10: navigacija, tipovi veličina, dvije zone dostave, prošireni modul sniženja s pravilom „najpovoljniji popust”, zaštita od naziva brendova).
- **Shop v2:**
  - u mockup ubačene testne fotografije (19 slika);
  - navigacija proširena (Obuća, Torbe, Aksesoari);
  - slogan „Vaš stil, naš izbor.” u hero sekciji;
  - traka „Besplatna dostava u Kaknju · 10 KM za cijelu BiH”;
  - baner „Akcija utorkom”;
  - kartice proizvoda s tačkicama boja;
  - stranica proizvoda: klik na boju mijenja fotografiju, šifru i zalihu po veličini, plus blok „Kompletiraj izgled” s cijenom paketa;
  - radno vrijeme pon–sub 09–19 h u footeru.
- **Admin v1 (3 ekrana):**
  - A1 *Pregled*: KPI (nove narudžbe, promet, pouzeće za naplatu, malo zalihe), tabela narudžbi s filterima i tokom statusa Nova → Potvrđena (pozvano) → Poslana → Isporučena, zona dostave, zahtjevi za zamjenu s Odobri/Odbij (odobrenje rezerviše zalihu).
  - A2 *Proizvod*: osnovno, tip veličina, matrica zalihe boja × veličina (+/−, crveno = rasprodano, žuto = posljednji komad), fotografija po boji, istaknuto, SEO s pregledom kako izgleda na Google-u, **upozorenje na nazive brendova** (npr. upiši „Guess” u naziv).
  - A3 *Sniženja*: lista (kampanja, sedmična, kategorija, komplet, posljednji komadi) i forma s tabovima Kampanja / Sedmična akcija (izbor dana) / Komplet (artikli + cijena paketa, živi izračun uštede).
- **Sljedeće:** povratna informacija → plan izrade (faze, zadaci po agentima, kriteriji prihvatanja).

### 2026-12-20: analiza Facebook stranice (preko Edge ekstenzije)
- Korisnik povezao Edge. Otvorena stranica MaviStar i pročitano **49 objava** i **83 fotografije**, samo čitanje. Imena kupaca nisu bilježena. Tab je zatvoren nakon čitanja.
- Ključni nalazi (detalji u `docs/02-facebook-analiza.md`):
  - Asortiman je širi od odjeće: **obuća, torbe i ruksaci, parfemi, aksesoari, termo veš, bebi program, poklon bonovi**.
  - Više sistema veličina: S–XL, **kompleti 1/2/3**, obuća (brojevi), djeca **2–3 do 12–13 god.**
  - Akcije: vremenske kampanje, popust na kategoriju, **sedmična „Akcija utorkom”**, posljednji komadi, **kompleti s cijenom paketa**.
  - Dostava: direktna u Kaknju + brza pošta za BiH, pa trebaju **dvije zone dostave**.
  - Slogan „MAVI STAR – Vaš stil, naš izbor!”.
  - ⚠️ Torbe s logotipima poznatih brendova: rizik za feedove i žigove, pitanje za klijenta.
- Neusklađeno radno vrijeme: 09–19 (profil) / 09–18 (objave).

### 2026-12-20: testne fotografije u više boja
- Dva web-fetch agenta pretražila Unsplash (19 + 20 kandidata). Preuzeto 29 fotografija, a nakon pregleda zadržano 13 izvora (izbačene vjenčanice, gomile odjeće, logotipi brendova, loši kadrovi).
- Napisan pipeline `test-assets/scripts/`: maska komada → bojenje uz očuvanje sjena i nabora → izrez 4:5 (1000×1250) → `manifest.json`.
  - Pravila po svjetlini i boji nisu bila dovoljna za 3 fotografije (sjene, pozadina sličnog tona). Za njih je uveden **rembg** (open-source AI uklanjanje pozadine, model u2net) u izoliranom `.venv`.
- Rezultat: **11 artikala, 37 fotografija**. 8 artikala ima 4 boje, farmerke 3 prave boje, dvije jakne po jednu (za test „artikal bez izbora boje”). Pokrivene kategorije: žene, muškarci, djeca.
- Dokumentacija s izvorima i licencom: `test-assets/README.md`.
- Facebook preko Chrome ekstenzije: pokušano, ali ekstenzija nije povezana (čeka korisnika).

### 2026-12-20: mockup v1 (Faza 1)
- Napravljen klikabilni mockup na Design platnu sa 4 ekrana:
  1. **Početna**: promo traka, header, hero, pločice Žene/Muškarci/Djeca, „Novo u ponudi”, baner akcije, traka povjerenja, footer s adresom i logom.
  2. **Kategorija (Žene)**: breadcrumb, SEO uvodni tekst, podkategorije, filteri (veličina, boja, cijena, akcija, dostupno), sortiranje, mreža proizvoda, paginacija. Filteri veličine i akcije rade.
  3. **Proizvod**: galerija, cijena/popust, boja, veličine sa zalihom (rasprodane precrtane), tabela veličina, dodavanje u korpu, blok dostava/pouzeće/zamjena, opis, sastav, srodni proizvodi.
  4. **Moj nalog → zamjena**: detalji narudžbe, forma za zamjenu (artikal, razlog, nova veličina, napomena) i potvrda sa statusima.
- Vizuelni smjer: bijela osnova, navy `#16213A`, zlatni akcent `#B8914A` (samo dekoracija), crvena `#A3302A` za popuste; fontovi Cormorant Garamond (naslovi) i Manrope (tekst); zvjezdica iz logoa kao motiv.
- Fotografije su privremeni obojeni okviri (slike se mogu prevući na platno). Nazivi i cijene artikala su samo primjeri.
- **Sljedeće:** povratna informacija na dizajn → mockup admin panela → plan izrade.

### 2026-12-20: odgovori klijenta, runda 1
- Upisane odluke (tabela „Odluke”), a `docs/01-analiza.md` ažuriran na v0.2:
  - nova sekcija 8: privremena pravila za dostavu, zamjenu, veličine i fotografije;
  - nova sekcija 9: nalozi kupaca i tok zamjene sa statusima.
- „Dostava 10km” je protumačeno kao **10 KM** (cijena dostave).
- **Sljedeće:** klikabilni mockup (početna, kategorija, proizvod, portal/zamjena).

### 2026-12-20: start, Faza 0
- Pregledan logo (`logo/logo.jpg`): navy podloga, zlatni serifni natpis, četverokraka zvijezda. Niska rezolucija, treba vektorska verzija.
- Pokušan pristup Facebook stranici: blokirano (traži prijavu). Iz naslova je izvučen samo „MaviStar | Kakanj”.
- Analizirani referentni sajtovi (paralelni web-fetch agenti):
  - granoff.ba: WooCommerce; mega meni, filteri po veličini/boji/cijeni, besplatna dostava iznad 149 KM.
  - barbosa.ba: BigCommerce; hover zamjena slike, JSON-LD, čitljivi URL-ovi, blog.
- Napisan dokument `docs/01-analiza.md`: analiza, vizuelni prijedlog, moduli (shop + admin), tehnologije, SEO strategija, sigurnosna pravila.
- Prijedlog stacka: Next.js + TypeScript + Tailwind + PostgreSQL/Prisma + Vercel (Frankfurt).
- **Sljedeće:** odgovori na pitanja → potvrda modula → mockup dizajna.
