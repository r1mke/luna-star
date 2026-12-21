# Mavi Star webshop: analiza i prijedlog (v0.4, NACRT: odgovori klijenta, runde 1–3, i analiza Facebooka)

> Status: **čeka dogovor s klijentom.** Ovo je prijedlog. Ništa se ne gradi dok se moduli, izgled i tehnologije ne potvrde.
> Datum: 2026-12-20

---

## 1. Šta znamo o klijentu

| Stavka | Stanje |
|---|---|
| Naziv | Mavi Star (butik odjeće) |
| Lokacija | Branilaca bb, Sunce 2 (nove zgrade ispod zgrade Elektroprivrede), 72240 Kakanj, BiH |
| Telefon | 062 888 929 |
| Domena | Još ne postoji, rješava se pred lansiranje |
| Asortiman | Muška, ženska i dječija odjeća |
| Trenutni kanal prodaje | Samo Facebook stranica |
| Dostava | Na kućnu adresu |
| Plaćanje | Pouzećem (gotovina pri dostavi) |
| Posebno | Zamjena proizvoda |
| Logo | `logo/logo.jpg`: zlatni serifni natpis „Mavi Star” sa četverokrakom zvijezdom na tamnoplavoj (navy) teksturiranoj podlozi. Rezolucija je niska (~430 px, JPG). **Za web nam treba vektorska verzija (SVG/AI/PDF) ili PNG s providnom pozadinom.** |

**Facebook:** automatski pristup je blokiran (Facebook traži prijavu). Proizvode, cijene i opise sa stranice ne mogu automatski preuzeti. Za početni katalog treba izvoz (fotografije + nazivi + cijene + veličine) ili ručni unos kroz admin panel.

---

## 2. Analiza referentnih sajtova

### granoff.ba
- **Platforma:** WordPress + WooCommerce.
- **Header:** gornja traka (telefon, e-mail, „besplatna dostava iznad 149 KM”), logo u sredini, navigacija ODJEĆA / DODACI / AKCIJE % / POSLOVNICE, lagani mega meni sa sličicama podkategorija, a desno nalog, lista želja, korpa i pretraga.
- **Početna:** promo baneri → traka povjerenja (povrat, dostava, sigurnost) → pločice kategorija → „Novi proizvodi” → „Nova kolekcija” → redovi proizvoda po kategorijama.
- **Kartica proizvoda:** slika, naziv, oznaka „Novo”, oznaka popusta (−20%), precrtana stara cijena, boje.
- **Kategorija:** filteri (samo akcija, samo dostupno, raspon cijene, veličina s brojem artikala, boja, tagovi), sortiranje (popularnost, najnovije, cijena).
- **Proizvod:** breadcrumb, izbor boje i veličine, količina, sastav, njega, srodni proizvodi.
- **Footer:** adresa, kontakt, društvene mreže, pravne stranice (uslovi, privatnost, plaćanje, dostava/povrat/reklamacije), radno vrijeme podrške.

### barbosa.ba
- **Platforma:** BigCommerce.
- **Početna:** rotirajuća promo traka („Season sale do 50%”) → hero karusel → „Istaknuti proizvodi” → USP traka → „Najprodavaniji” → „Istaknute kategorije” → blog.
- **Kartica:** zamjena slike na hover, % oznaka, stara i nova cijena, brzi pregled, lista želja.
- **Proizvod:** galerija sa zumom, boja, veličina, stanje zalihe, SKU, sastav/kroj/njega, podijeli, recenzije, srodni proizvodi.
- **SEO:** kratki čitljivi URL-ovi (`/muska-odijela/`, `/muski-sako-5581/`), Product i BreadcrumbList JSON-LD, uvodni tekst na kategorijama s internim linkovima, blog.
- **Slabosti:** ista generička meta deskripcija na svim stranicama, različit prag besplatne dostave (200 vs 250 KM) na dvije stranice.

### Šta preuzimamo, a šta radimo bolje
- ✅ Čist, bijeli, katalog-stil s puno fotografija; jasne oznake popusta; filteri po veličini/boji/cijeni; trust traka.
- ✅ Uvodni SEO tekst na kategorijama, čitljivi URL-ovi na bosanskom, strukturirani podaci.
- ➕ **Bolje:** jedinstveni title/description po stranici, **tabela veličina** i **info o dostavi/zamjeni direktno na stranici proizvoda** (nema ih ni jedan od dva sajta), brža stranica (Core Web Vitals), mobile-first, jasno prikazana zaliha po veličini.

---

## 3. Prijedlog vizuelnog identiteta (izveden iz logoa)

| Element | Prijedlog |
|---|---|
| Osnova | Puno bijelog/svijetlo krem prostora, kao na referentnim sajtovima |
| Primarna boja | Tamnoplava (navy) iz logoa, otprilike `#16213A`, za header, footer i dugmad |
| Akcent | Zlatna iz logoa, otprilike `#C9A45C`, samo za detalje (zvjezdica, oznake, hover, linije), štedljivo |
| Akcija/popust | Prigušena crvena ili navy oznaka (dogovor) |
| Naslovi | Elegantni serif u stilu logoa (npr. *Cormorant Garamond* ili *Playfair Display*) |
| Tekst/UI | Čist sans-serif (npr. *Inter* ili *Manrope*) |
| Motiv | Četverokraka zvijezda iz logoa kao ikonica (učitavanje, oznaka „Istaknuto”, favicon) |
| Fotografije | Ujednačene, svijetla pozadina, isti omjer (preporuka 4:5) |

Nakon dogovora oko modula radim **klikabilni mockup početne, kategorije i proizvoda** na kojem potvrdimo izgled prije programiranja.

---

## 4. Moduli

### 4.1 Klijentski dio (shop)
1. **Početna:** hero/baner (iz admina), pločice Žene / Muškarci / Djeca, „Novo”, „Akcija”, „Istaknuto”, trust traka (dostava, pouzeće, zamjena).
2. **Navigacija:** Žene / Muškarci / Djeca s podkategorijama (mega meni), Akcija, Novo, pretraga.
3. **Lista proizvoda (kategorija):** filteri (veličina, boja, cijena, samo akcija, samo dostupno), sortiranje, paginacija. Filtriranje radi server, a stanje se drži u URL-u (dijeljivi linkovi).
4. **Stranica proizvoda:** galerija, boja, veličina sa stanjem zalihe, tabela veličina, sastav i njega, blok dostave/pouzeća/zamjene, srodni proizvodi, dijeljenje (FB/Viber/WhatsApp).
5. **Pretraga** sa prijedlozima.
6. **Korpa:** čuva se u pregledniku, a cijene se uvijek ponovo računaju na serveru.
7. **Narudžba (checkout):** ime, telefon, **e-mail (obavezan)**, adresa, grad, napomena; plaćanje pouzećem; dostava 10 KM na području cijele BiH (prag besplatne dostave se može uključiti u adminu, na startu je isključen). Prijavljeni kupac ima unaprijed popunjene podatke. *(Otvoreno: da li dozvoliti i narudžbu bez naloga, vidi sekciju 9.)*
8. **Potvrda narudžbe** na ekranu i e-mailom (ako kupac upiše e-mail).
9. **Korisnički portal (Moj nalog):** registracija i prijava (e-mail + lozinka, potvrda e-maila, reset lozinke), moje narudžbe sa statusom i brojem pošiljke, adrese, lista želja, zahtjevi za zamjenu.
10. **Zahtjev za zamjenu (iz portala):** kupac bira isporučenu narudžbu i artikal (unutar roka), razlog (iz liste + opis, opcionalno fotografija) i novu veličinu/boju → status *Na čekanju*. Admin odobrava ili odbija uz napomenu, a kupac dobija obavijest e-mailom i u portalu. Detaljan tok je u sekciji 9.
11. **Lista želja** (u pregledniku, bez naloga).
12. **Statičke stranice:** O nama, Kontakt (mapa, Kakanj), Dostava i plaćanje, Zamjena i reklamacije, Uslovi korištenja, Politika privatnosti, Tabela veličina.
13. **Kolačići / GDPR** obavještenje (ako se koristi Meta Pixel / Google Analytics).
14. ~~Newsletter, kupon kodovi, blog~~: **ne na startu** (odluka klijenta); arhitektura ostaje otvorena za kasnije.

### 4.2 Administratorski dio (`/admin`)
1. **Dashboard:** nove narudžbe, promet, najprodavaniji artikli, artikli s malo zalihe.
2. **Proizvodi:** CRUD, varijante (boja × veličina) sa zalihom i SKU-om, više slika (automatska kompresija i WebP/AVIF), status (objavljen/skica), SEO polja (slug, title, description).
3. **Kategorije:** hijerarhija (Žene → Haljine …), slika, SEO tekst, redoslijed.
4. **Sniženja:** % ili fiksni iznos na proizvod, kategoriju ili kolekciju, s datumom od-do (automatski start i kraj).
5. **Istaknuto i baneri:** hero baneri (desktop/mobilni), istaknuti proizvodi, redoslijed sekcija na početnoj, promo traka.
6. **Narudžbe:** statusi *Nova → Potvrđena (telefonom) → Spakovana → Poslana → Isporučena / Odbijena / Otkazana*, štampa otpremnice/adresnice, interna bilješka, historija promjena. Zaliha se rezerviše atomski pri narudžbi i vraća se pri otkazivanju ili odbijanju.
7. **Pošiljke:** kurirska služba, broj za praćenje, otkupnina (iznos pouzeća), evidencija naplaćenih i nenaplaćenih pošiljki.
8. **Zamjene:** zahtjevi kupaca, statusi, povezivanje s originalnom narudžbom, nova pošiljka, korekcija zalihe.
9. **Kupci:** registrovani kupci i kupci iz narudžbi, historija narudžbi i zamjena, oznaka „problematičan kupac” (odbijene pošiljke), blokiranje naloga.
10. **Postavke:** cijena dostave, prag besplatne dostave, kontakt podaci, tekstovi stranica, društvene mreže.
11. **Korisnici admina i uloge:** vlasnik / radnik.
12. **Izvještaji:** prodaja po periodu i kategoriji, izvoz u CSV.

---

## 5. Prijedlog tehnologija

| Sloj | Tehnologija | Zašto |
|---|---|---|
| Framework | **Next.js (App Router) + TypeScript** | Server-side rendering i statičko generisanje (ISR): Google dobija gotov HTML, a stranice se učitavaju brzo. Shop i admin žive u jednoj aplikaciji. |
| Stil | **Tailwind CSS** + vlastite komponente (shadcn/ui za admin) | Brz razvoj, mali CSS, potpuna kontrola nad „clean” izgledom |
| Baza | **PostgreSQL** (Neon ili Supabase, EU/Frankfurt regija) | Pouzdane transakcije za zalihu i narudžbe |
| ORM | **Prisma** | Tipovi, migracije, atomski update zalihe |
| Autentifikacija | **Auth.js** (kupci + admin, odvojene uloge) | Nalozi kupaca za portal i zamjene; lozinke hashirane (argon2/bcrypt), poruke koje ne otkrivaju da li nalog postoji |
| Slike | **Cloudinary** ili **Cloudflare R2** + `next/image` | Automatski WebP/AVIF i responzivne veličine, što je ključno za brzinu |
| E-mail | **Resend** | Potvrde narudžbi, obavijest adminu o novoj narudžbi |
| Rate limit | **Upstash Redis** (fallback u memoriji) | Zaštita checkouta i formi od spama i lažnih narudžbi |
| Hosting | **Vercel** (regija Frankfurt, uz bazu) | Jednostavan deploy, CDN, preview okruženja |
| Monitoring | **Sentry** + Vercel Analytics | Praćenje grešaka i brzine |
| Testovi | Vitest (logika cijena/zalihe), Playwright (checkout tok) | Testiranje kritičnog puta: novac i zaliha |

**Zašto ne WooCommerce ili Shopify?** WooCommerce je brz za start, ali sporiji i teži za fino podešavanje brzine i SEO-a. Shopify ima mjesečnu pretplatu, a pouzeće i lokalni kuriri nisu prirodno podržani. Custom Next.js daje najbolje Core Web Vitals, potpunu kontrolu nad SEO-om i admin panel prilagođen baš ovom toku (pouzeće, potvrda telefonom, zamjene). Procjena troška hostinga na početku: 0–25 USD mjesečno (besplatni nivoi Vercel/Neon/Cloudinary/Resend vjerovatno su dovoljni prvih mjeseci), plus domena.

---

## 6. SEO strategija

**Tehnički SEO**
- Server-rendered HTML, ISR i on-demand revalidacija kad admin promijeni proizvod.
- Čitljivi URL-ovi: `/zene/haljine`, `/proizvod/ljetna-haljina-lan-plava`, uz 301 preusmjerenje ako se slug promijeni.
- Jedinstven `<title>` i meta description po stranici (automatski šablon + ručna izmjena u adminu).
- **Strukturirani podaci (JSON-LD):** `Product` + `Offer` (cijena u BAM, dostupnost), `BreadcrumbList`, `Organization`, **`ClothingStore` / `LocalBusiness`** (Kakanj, radno vrijeme, telefon), `WebSite` + SearchAction.
- `sitemap.xml` (automatski), `robots.txt`, canonical linkovi (filteri ne prave duplikate), Open Graph slike za lijepo dijeljenje na FB/Viberu.
- Core Web Vitals: optimizovane slike, fontovi preko `next/font`, minimalno JS-a na shop strani.
- Branded 404, `lang="bs"`.

**Sadržajni i lokalni SEO**
- Uvodni tekst na svakoj kategoriji (npr. „Ženske haljine – online shop Kakanj | Mavi Star”).
- **Google Business Profile** za butik u Kaknju (najveći dobitak za lokalne pretrage: „butik Kakanj”, „ženska odjeća Kakanj”).
- Google Search Console + Merchant Center feed (besplatni Google Shopping listinzi).
- Meta (Facebook/Instagram) katalog feed iz istih podataka, pa se proizvodi mogu tagovati u objavama.
- *(Opcionalno)* blog/lookbook („Kako odabrati veličinu”, „Trendovi sezone”).

---

## 7. Sigurnost i poslovna pravila
- Cijene, popuste, troškove dostave i ukupan iznos računa **isključivo server**. Klijent šalje samo ID artikla, varijantu i količinu.
- Zaliha se umanjuje **atomski** (`UPDATE … WHERE stock >= n`) u istoj transakciji kao kreiranje narudžbe, pa ne može doći do prodaje „u minus”.
- Rate limit na narudžbe, zamjene i kontakt formu, plus honeypot protiv botova.
- Admin: jaka lozinka, opcionalno 2FA, ograničenje pokušaja prijave.
- Escapovanje korisničkog unosa u e-mailovima kroz jedan centralni helper.
- Lažne narudžbe pouzećem su čest problem: status „Potvrđena telefonom” prije slanja i oznaka problematičnih kupaca.

---

## 8. Privremena pravila (placeholder, klijent će ih izmijeniti)

Sve vrijednosti ispod se mijenjaju u adminu (Postavke / Stranice), bez programera.

**Dostava**
- Kurirska služba: *EuroExpress* (privremeno; naziv i link za praćenje se mijenjaju u adminu).
- Cijena: **10 KM**, dostava na području **cijele BiH**.
- Rok isporuke: 1–3 radna dana od potvrde narudžbe.
- Plaćanje: **pouzećem** (gotovinom kuriru).
- Prije slanja narudžbu potvrđujemo telefonom.

**Zamjena** (tipična pravila BiH webshopova)
- Rok: **14 dana** od prijema pošiljke.
- Artikal mora biti nenošen, neopran, s originalnim etiketama i u originalnom pakovanju.
- Ne mijenjaju se: donji veš, kupaći kostimi i čarape (higijenski razlozi), osim uz razlog „Oštećeno” ili „Pogrešan artikal”.
- Trošak dostave kod zamjene zbog veličine ili želje kupca snosi kupac; kod greške butika (pogrešan ili oštećen artikal) trošak snosi butik.
- Sniženi artikli mogu se mijenjati za drugu veličinu istog artikla.
- Napomena: Zakon o zaštiti potrošača u BiH kod prodaje na daljinu daje pravo i na odustanak od kupovine u roku od 14 dana. Konačan tekst treba provjeriti s klijentom ili pravnikom prije lansiranja.

**Veličine**
- Žene i muškarci: **S, M, L, XL, XXL**.
- Djeca: **po uzrastu**, npr. 0–3 mj., 3–6 mj., 6–9 mj., 9–12 mj., 1–2 god., 2–3, 3–4, 4–5, 5–6, 7–8, 9–10, 11–12, 13–14 god. (lista se uređuje u adminu).

**Fotografije za testiranje**
- Fotografije LC Waikikija **ne koristimo**: zaštićene su autorskim pravom, a testni sajt može procuriti u Google indeks. Za testiranje koristimo besplatne fotografije s licencom za komercijalnu upotrebu (Unsplash/Pexels) u sličnom, casual porodičnom stilu. Prije lansiranja ih zamjenjujemo originalnim fotografijama.

---

## 9. Nalozi kupaca i tok zamjene (prijedlog za razradu)

**Statusi zahtjeva za zamjenu**
`Na čekanju → Odobreno → Artikal primljen → Nova pošiljka poslana → Završeno`, uz alternativni ishod `Odbijeno` (s obaveznim razlogom).

1. Kupac u portalu otvara *Moje narudžbe → Zatraži zamjenu*. Dugme je vidljivo samo za isporučene narudžbe unutar roka od 14 dana.
2. Bira artikal i količinu, razlog (*Pogrešna veličina / Ne odgovara mi / Oštećeno / Pogrešan artikal / Drugo* + opis), novu veličinu ili boju (prikazuje se samo ono što je na zalihi) i, opcionalno, fotografiju.
3. Admin vidi zahtjev u modulu *Zamjene*. Na **Odobri** sistem atomski rezerviše novu veličinu; na **Odbij** upisuje razlog. Kupac u oba slučaja dobija e-mail.
4. Kurir donosi novi artikal i preuzima stari (ili kupac prvo šalje stari). Admin označava prijem, a zaliha starog artikla se vraća.
5. Odobrena zamjena čuva novi komad **14 dana**. Ako stari artikal ne stigne do tada, zahtjev automatski dobija status *Isteklo*, a komad se vraća na zalihu (dnevna provjera).
6. Ako nova veličina više nije dostupna, admin može ponuditi drugi artikal iste vrijednosti.

**Otvoreno pitanje:** nalog obavezan za svaku narudžbu ili ne?
- **Preporuka:** kupovina dozvoljena i bez naloga, uz kvačicu „Napravi nalog” na checkoutu. Nalog se kasnije može napraviti s istim e-mailom/telefonom i prethodne narudžbe se automatski povezuju (nakon potvrde e-maila). Svaki obavezni korak na checkoutu smanjuje broj narudžbi, a zamjena svejedno ide kroz portal.

---

## 10. Dopune nakon analize Facebooka (runda 2)

Detalji su u `docs/02-facebook-analiza.md`.

- **Navigacija:** Žene · Muškarci · Djeca · Obuća · Torbe · Aksesoari i parfemi · Akcija · Novo
- **Tipovi veličina** (svaka kategorija ima svoj; liste se uređuju u adminu):
  - odjeća: S, M, L, XL, XXL;
  - ženski kompleti: 1, 2, 3;
  - obuća: žene 36–41, muškarci 39–46;
  - djeca po uzrastu: 2–3 do 12–13 god.;
  - bebe po mjesecima;
  - bez veličine: torbe, parfemi, aksesoari.
- **Dostava:** zona *Kakanj* je besplatna (direktna dostava butika); zona *ostatak BiH* je 10 KM (brza pošta). Zonu određuje odabrani grad na checkoutu, a cijenu dostave računa server.
- **Sniženja (prošireno):**
  1. Kampanja: % ili iznos, na artikle/kategorije/sve, s datumom od–do.
  2. **Ponavljajuća akcija:** dan(i) u sedmici, npr. „Akcija utorkom” −30% na odabranu kategoriju.
  3. **Komplet:** skup od 2+ artikla s cijenom paketa. Kad su svi u korpi, server primjenjuje cijenu paketa. Svaki artikl se može kupiti i zasebno.
  4. Oznaka „Posljednji komadi”: automatski kad je zaliha ≤ N (podesivo).
  - Pravilo preklapanja: primjenjuje se **najpovoljniji** popust za kupca, popusti se ne zbrajaju. Ovo je pure funkcija s unit testovima.
- **Zaštita od naziva brendova:** artikli nisu originalni brendirani proizvodi. Admin prilikom unosa upozorava na listu zabranjenih riječi (GUESS, Prada, Louis Vuitton, Gucci, Nike…; lista se uređuje). Google/Meta feedovi i strukturirani podaci nikad ne sadrže polje *brand* osim „Mavi Star”.
- **Poklon bonovi:** na startu samo informativna stranica, online kupovina u kasnijoj fazi.
- **Video:** galerija proizvoda podržava i kratki video.
- **Radno vrijeme:** pon–sub 09–19 h (u footeru, na kontakt stranici i u LocalBusiness JSON-LD).

## 11. Dopune, runda 3

### 11.1 Responsive dizajn
- **Mobile-first** (većina kupaca dolazi s Facebooka, dakle s mobitela). Prijelomne tačke: telefon < 640 px, tablet 640–1024 px, desktop > 1024 px.
- Mobitel: hamburger meni, filteri kategorije u panelu koji klizi s dna, 2 artikla u redu, galerija proizvoda kao swipe, dugme „Dodaj u korpu” uvijek vidljivo na dnu ekrana.
- Admin je također responsive (narudžbe se mogu potvrđivati s mobitela), a tabele se horizontalno pomjeraju.
- Provjera: Playwright testovi na 3 veličine ekrana i Lighthouse mobile ≥ 90.

### 11.2 Upravljanje početnom stranicom (admin → „Početna stranica”)
- Početna je **lista sekcija**: admin mijenja redoslijed (strelice, kasnije drag & drop), uključuje i isključuje sekcije i uređuje sadržaj.
- Tipovi sekcija:
  - promo traka (rotirajuće poruke);
  - hero baner (1–5 slajdova, posebna fotografija za desktop i mobitel, tekst, dugme, period od–do);
  - kategorije;
  - mreža proizvoda (izvor: *novo*, *na akciji*, *istaknuto*, *kategorija* ili *ručni izbor*; broj artikala);
  - akcijski baner;
  - kompleti;
  - traka povjerenja.
- Svaka sekcija može imati **period prikaza od–do**.
- **Akcijski baner je povezan sa sniženjem:** vidljiv je samo dok sniženje traje (npr. „Akcija utorkom” samo utorkom), bez ručnog uključivanja.
- Dugme „Pregled kao kupac” prikazuje izgled prije spremanja.
- Tehnički: konfiguracija sekcija se čuva u bazi. Spremanje u adminu odmah osvježava keširanu početnu (on-demand revalidacija), a početak i kraj akcije dodatno okida cron.

### 11.3 Statusi narudžbe i povrat
`Nova → Potvrđena (pozvano) → Spakovana → Poslana → Isporučena`, nakon čega su mogući `Djelimično vraćena` i `Vraćena`.
Ostali ishodi: `Otkazana` (prije slanja), `Odbijena pri preuzimanju` (kupac nije preuzeo paket; zaliha se vraća, a kupac dobija oznaku).
- **Povrat** se evidentira po artiklu: količina, razlog, stanje robe (vraća se na zalihu ili otpis), iznos za povrat novca i način povrata (gotovina u butiku ili uplata na račun). Novac se vraća van sistema, a sistem bilježi da je povrat isplaćen.
- Kupac iz portala bira **Zamjena** ili **Povrat** u istom obrascu (pravo na odustanak od 14 dana po Zakonu o zaštiti potrošača BiH).
- Svaka promjena statusa ide u historiju narudžbe: ko, kada, iz kojeg u koji status.
- Prelazi između statusa su definisani u jednoj pure funkciji (dozvoljeni prelazi + unit testovi), pa nije moguć npr. prelaz iz „Nova” direktno u „Isporučena”.

### 11.4 Detalji zahtjeva za zamjenu/povrat (admin)
- **Kupac:** ime i prezime, telefon, e-mail, adresa, kupac od, broj narudžbi i ukupna potrošnja, broj ranijih zamjena i odbijenih pošiljki, lista prethodnih narudžbi s linkovima.
- **Zahtjev:** originalna narudžba, artikal, stara i nova veličina ili boja, dostupnost na zalihi, razlog i napomena kupca, fotografija ako je kupac priloži.
- **Odluka:** *Poruka kupcu* je obavezna kod odbijanja, a opcionalna kod odobrenja; šalje se e-mailom i vidi u portalu. *Interna bilješka* je vidljiva samo adminu.
- Odobrenje zamjene atomski rezerviše novu veličinu.

### 11.5 E-mail obavijesti
| Događaj | Kupcu | Adminu |
|---|---|---|
| Nova narudžba | ✅ potvrda prijema s pregledom | ✅ odmah |
| Potvrđena / Poslana (s brojem pošiljke i linkom za praćenje) / Isporučena | ✅ | |
| Otkazana | ✅ s razlogom | |
| Zahtjev za zamjenu/povrat primljen | ✅ | ✅ |
| Zahtjev odobren / odbijen | ✅ s porukom admina | |
| Nova pošiljka (zamjena) poslana / povrat novca isplaćen | ✅ | |
| Nalog: potvrda e-maila, reset lozinke, dobrodošlica | ✅ | |
- Brendirani HTML šabloni (logo, boje). Tekstovi se uređuju u adminu (*E-mail obavijesti*), a svaka obavijest se može isključiti.
- Slanje preko Resend-a. Svaki poslani e-mail se bilježi uz narudžbu (log), a korisnički unos se escapuje kroz centralni helper.
- **Odluka:** e-mail je **obavezan** na checkoutu. SMS/Viber su mogući u kasnijoj fazi.

## 12. Otvorena pitanja za klijenta
Vidi sekciju „Pitanja” u `PROGRESS.md` (vodi se ažurno).
