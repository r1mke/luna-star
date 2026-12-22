# Mavi Star webshop: dnevnik napretka

Svaka faza i odluka se bilježi ovdje, najnovije na vrhu sekcije „Dnevnik”.

## Trenutna faza
**Izrada, talas 2:** portal kupca i zamjene (F3.3–3.4) + admin panel (F4)

Mockup: https://claude.ai/artifact/15zcoBTW8pW5vPLxZu378F (privatno, vidljivo samo vlasniku dok se ne podijeli)

| Faza | Opis | Status |
|---|---|---|
| 0 | Analiza, moduli, tehnologije, pitanja | 🟢 uglavnom gotovo (ostala manja pitanja) |
| 1 | Dizajn: shop (4 ekrana) i admin (4 ekrana) | 🟢 prihvaćeno (mockup v3) |
| 2 | Plan izrade (zadaci po agentima, redoslijed, kriteriji prihvatanja) | 🟢 `docs/03-plan-izrade.md` v2, u primjeni |
| 3 | Izrada | 🟡 F0–F4 spojeni u `main`; F5 (e-mailovi, PR #9) i F6 (SEO, `f6/seo`) čekaju spajanje; F7 u toku; F8 čeka |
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
| 2026-12-21 | Zamjena s drugačijom cijenom: admin vidi upozorenje, razlika se rješava ručno | Odgovor klijenta |
| 2026-12-21 | Odbijen zahtjev: kupac može poslati novi unutar 14 dana | Odgovor klijenta |
| 2026-12-21 | Donji veš, kupaći i čarape: zahtjev samo uz razlog „Oštećeno” ili „Pogrešan artikal” | Odgovor klijenta |
| 2026-12-21 | Odobrena zamjena čuva komad 14 dana; ako artikal ne stigne, zahtjev ističe i komad se automatski vraća na zalihu | Odgovor klijenta |
| 2026-12-21 | Butik je odustao od web shopa. Projekat se završava kao **portfolio** rad, s novim logom u istim bojama | Odluka vlasnika projekta |
| 2026-12-21 | Svi podaci butika su izmišljeni: naziv **Luna Star**, adresa „Demo ulica 1, 72240 Kakanj”, telefon 060 000 000, bez Facebook linka; na vrhu sajta traka „Demo projekat za portfolio” | Odluka vlasnika projekta |

## Pitanja za klijenta (otvorena)
1. Logo: postoji li vektorska verzija (SVG/AI/PDF) ili PNG s providnom pozadinom?
2. E-mail za kontakt?

3. Broj artikala i ritam dodavanja novih?
4. Fiskalizacija: rješava se van shopa?
5. Jezik: samo bosanski?


### Odgovoreno
- Adresa/telefon, domena, kurir/dostava, pravila zamjene, veličine, nalozi, dodatne funkcije, fotografije: vidi tabelu „Odluke”.

## Dnevnik

### 2026-12-21: novi logo
- Originalni logo butika više se ne koristi. Novi znak: četverokraka zvijezda čiji gornji krak prelazi u kuku vješalice, natpis velikim slovima (Cormorant Garamond), iste boje.
- Vektorski fajlovi u `public/brand/`, komponenta `Logo`; zamijenjeni zaglavlje, podnožje, admin, ikonica i slika za dijeljenje.

### 2026-12-22: filteri i sortiranje na pretrazi
- Pretraga koristi iste filtere, sortiranje i stranice kao kategorije (veličina, boja, cijena, akcija, dostupno), nad svim pogođenim proizvodima (do 500).
- Novo sortiranje „Najrelevantnije” (zadano samo na pretrazi) i brzi izbor glavne kategorije s brojem pogodaka (`?kategorija=`).
- `listingHref` čuva parametre stranice (`/pretraga?q=…`); unit, integracijski i E2E testovi dodani.

### 2026-12-21: izmišljeni podaci (portfolio)
- Naziv Luna Star u kodu, seedu, e-mailovima, metapodacima i logu; adresa i telefon izmišljeni, Facebook link uklonjen, karta bez oznake.
- Demo traka u zaglavlju i napomena u podnožju i e-mailovima. Grad Kakanj i dostavna zona ostaju.
- Migracija `20261221220000_portfolio_shop_data` mijenja postojeće baze, ali samo redove koji još imaju stare seed vrijednosti.
- Interni nazivi (`mavistar.cart.v1`, nazivi baza, Cloudinary folder `mavi-star`, paket) ostali su, jer se ne vide na sajtu.
- Otvoreno: naziv, adresa, telefon i Facebook link su i dalje od stvarnog butika.

### 2026-12-21: Faza 7, sigurnost i pristupačnost (prvi dio)
- Rate limit može dijeliti brojače preko Upstasha; bez ključeva, ili ako Upstash ne radi, broji u memoriji kao do sada. E-mail i IP adrese se šalju samo kao hash. Isprobano samo s lažnim odgovorima, jer nalog još ne postoji.
- Content-Security-Policy na svim stranicama. `script-src` dozvoljava inline skripte, jer unaprijed generisane stranice ne mogu nositi nonce; skripte, okviri i veze prema drugim sajtovima su blokirani.
- Novi E2E `quality.spec.ts`: WCAG A/AA (axe), blokiran sadržaj, greške u konzoli i horizontalni skrol na stranicama shopa, naloga i admina, na 3 veličine ekrana.
- Pregledano: svaka admin akcija i ruta provjerava ulogu.
- `npm audit`: 3 nalaza, svi u alatu `prisma` za komandnu liniju (paket `effect`), ne u kodu koji poslužuje sajt. Čeka se ispravka u Prismi.
- **Ostaje za F7:** brzina ≥ 90 na proizvodu i početnoj, Upstash ključevi, opcionalno Sentry.

### 2026-12-21: Faza 6, SEO, feedovi i brzina
- `sitemap.xml`, canonical i slika za dijeljenje na svim javnim stranicama; strukturirani podaci za butik (adresa, radno vrijeme), proizvod (cijena u KM, dostupnost, dostava, povrat) i putanju kategorija.
- Feed za Google Merchant i Meta katalog: `/feed/proizvodi.xml`, jedna stavka po boji i veličini. `brand` je uvijek „Mavi Star”, a artikli sa zabranjenom riječi se izostavljaju.
- Promjena adrese (sluga) proizvoda ili kategorije: stara adresa trajno vodi na novu (308). Nepostojeći proizvod i kategorija sada stvarno vraćaju 404 (ranije 200).
- Stranica proizvoda učitava 37 % manje JavaScripta (1.065 → 673 KB). Lighthouse lokalno, mobilni: proizvod 65 → 73, početna 80 → 84, kategorija 89 → 94; pristupačnost 100.
- **Cilj iz plana (brzina ≥ 90) još nije dostignut** na proizvodu i početnoj. SEO ocjena je niska dok je indeksiranje namjerno isključeno; mjeri se ponovo kod lansiranja.

### 2026-12-21: Faza 5, e-mail obavijesti
- PR #8 (portal i admin) spojen u `main` uz odobrenje klijenta.
- 16 obavijesti: narudžba (primljena, potvrđena, poslana, isporučena, otkazana), zamjena/povrat (primljen, odobren s rokom, odbijen, istekao, poslano, isplaćeno), nalog (potvrda, lozinka, dobrodošlica) i dvije obavijesti osoblju.
- Šalju se nakon odgovora stranice, pa ne usporavaju narudžbu, a greška u slanju ne obara akciju. Svaki pokušaj se bilježi uz narudžbu.
- Admin → **E-mail obavijesti** (samo vlasnik): izmjena teksta s pregledom uživo, uključi/isključi, početni tekst, testno slanje. Potvrda e-maila i nova lozinka se ne mogu isključiti.
- Početni tekstovi su u `src/emails/templates.ts`. Baza čuva samo izmjene butika (`customized`).
- Odstupanje od plana: bez biblioteke React Email. Tekst uređuje butik kao običan tekst, pa ga jedan mali renderer pretvara u HTML i escapuje.
- Bez e-maila: „Spakovana”, „Odbijena pošiljka” i povrat koji osoblje evidentira direktno na narudžbi.
- **Prije produkcije:** `RESEND_API_KEY` i `EMAIL_FROM` (samo za Production okruženje), verifikovana domena, te adresa za obavijesti osoblju u Postavkama.

### 2026-12-21: talas 2 završen (F3.3–3.4 i F4)
- Portal, Admin-A i Admin-B pregledani i spojeni na `f4/integracija`.
- Dodato pri spajanju: pravilo za higijenske artikle, automatski istek odobrene zamjene (dnevni cron `/api/cron/exchange-expiry`, status „Isteklo”), uklonjeni duplikati (datumi, praćenje, iznosi u KM, brojanje vraćenih komada).
- Ispravljeno: integracijski testovi više se ne preskaču tiho; greška u logu na potvrdi narudžbe; narudžbe prijavljenih kupaca sada se vežu za nalog.
- Provjere: 1006 unit, 168 integracijskih, E2E na 3 veličine ekrana.
- **Prije produkcije:** `CRON_SECRET` i `CLOUDINARY_*` u Vercel env varijablama. Bez `CRON_SECRET` rezervacije ne ističu, bez Cloudinaryja nema uploada slika.
- Odgođeno: fotografija uz zahtjev, zamjena oštećenog za isti artikal (čeka odluku), cijena po varijanti u adminu, 301 za promijenjene slugove (F6), čišćenje nesačuvanih slika.

### 2026-12-21: talas 2 pokrenut
- Talas 1 je spojen u `main` (PR #6, CI zelen). PR #7 (hover na kartici ne mijenja boju) je spojen u `main` 21.12.
- Agenti talasa 2 su 20.12. prekinuti prije nego što su napisali kod. Okruženja su popravljena (instalacija, migracije, seed), a agenti ponovo pokrenuti:
  - **Portal** (`f3/portal`): narudžbe, zahtjevi za zamjenu/povrat, adrese, lista želja, podaci;
  - **Admin-A** (`f4/admin-a`): layout, pregled, narudžbe, zamjene i povrati, kupci, izvještaji, postavke;
  - **Admin-B** (`f4/admin-b`): proizvodi i zaliha, slike, kategorije, sniženja, kompleti, početna, zabranjene riječi.
- Zajednički E2E helperi (`e2e/helpers/auth.ts`): prijava kupca i admina, direktan pristup bazi.
- Odgođeno: fotografija uz zahtjev za zamjenu (čeka modul za upload iz Admin-B).

### 2026-12-20: Faze 2–4, talas 1
- Korisnik odobrio nastavak razvoja.
- Supervizor napisao zajedničke module (PR #5, 528 unit testova):
  - `getPricingContext()` (popusti, kompleti, stablo kategorija, keširano);
  - `getShopSettings()` i centralni `CACHE_TAGS`;
  - korpa u localStorage (samo ID i količina, nikad cijena);
  - `rateLimit()` (in-memory; Upstash u F7, isti potpis).
- Lokalni `.env` za glavni folder (Docker baza `mavistar`, migrirana i napunjena).
- Pokrenuta 4 agenta u odvojenim worktree-ovima, svaki sa svojom bazom (`mavistar_shopa`, `_shopb`, `_shopc`, `_auth`) i zajedničkim pravilima:
  - **Shop-A** (`f2/shop-a`): layout, megameni, mobilni meni, početna iz sekcija, kartica proizvoda, kategorije s filterima i sortiranjem po stvarnoj (sniženoj) cijeni, /akcija, /novo;
  - **Shop-B** (`f2/shop-b`): stranica proizvoda (boja → slike, veličine, SKU i URL; swipe galerija; fiksno dugme na mobitelu; komplet), pretraga neosjetljiva na č/ć/š/ž/đ s prijedlozima;
  - **Shop-C** (`f2/shop-c`): korpa sa serverskim cijenama, checkout (e-mail obavezan, grad → zona, honeypot, rate limit), `placeOrder` u jednoj transakciji s atomskom zalihom, zaštita od promjene cijene i potvrda bez IDOR-a; info stranice;
  - **Auth** (`f3/auth`): registracija s potvrdom e-maila, prijava i reset lozinke s generičkim porukama, povezivanje ranijih gost-narudžbi, admin uloge i zaštita `/admin`, CLI za kreiranje vlasnika, e-mail transport (Resend/dev) i centralni escape.
- Sljedeći talas (nakon pregleda): portal kupca i zamjene (F3.3–3.4), admin moduli (F4).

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
