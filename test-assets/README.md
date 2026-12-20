# Testne fotografije proizvoda

> **Samo za razvoj i testiranje.** Prije lansiranja zamijeniti originalnim fotografijama butika.

- **11 artikala, 37 fotografija** (format 4:5, 1000×1250 px) u `products/<id>/<boja>.jpg`
- `products/manifest.json` sadrži naziv, kategoriju, primjer cijene i varijante boja sa izvorom; koristi ga seed skripta baze.
- Boje označene sa `*` su **sintetičke**: nastale su programskim bojenjem originalne fotografije (originalna boja je uvijek prva).

## Licenca
Sve izvorne fotografije su sa [Unsplash](https://unsplash.com) pod [Unsplash License](https://unsplash.com/license): besplatna komercijalna i nekomercijalna upotreba, **dozvoljene izmjene**, navođenje autora nije obavezno (ali je ovdje zabilježeno). Unsplash+ fotografije nisu korištene. Fotografije s vidljivim logotipima brendova su izbjegnute.

## Artikli
| ID | Naziv | Kategorija | Cijena (primjer) | Boje |
|---|---|---|---|---|
| `m-majica-basic` | Basic pamučna majica | muskarci/majice | 19.90 KM | Bijela, Teget *, Bordo *, Maslinasta * |
| `m-majica-oversize` | Oversize majica | muskarci/majice | 24.90 KM | Bijela, Crna *, Siva *, Bež * |
| `m-dukserica-kapuljaca` | Dukserica s kapuljačom | muskarci/dukserice | 49.90 KM | Bijela, Siva *, Teget *, Bordo * |
| `z-dukserica` | Dukserica okruglog izreza | zene/dukserice | 39.90 KM | Bijela, Puder roza *, Svijetloplava *, Krem * |
| `z-dzemper-pleteni` | Pleteni džemper | zene/dzemperi | 49.90 KM | Rđasta, Senf *, Tamnozelena *, Bež * |
| `z-haljina-midi` | Midi haljina na bretele | zene/haljine | 44.90 KM | Bijela, Crna *, Smaragdna *, Kraljevsko plava * |
| `d-bodi` | Bebi bodi kratkih rukava | djeca/bebe | 14.90 KM | Bijela, Baby roza *, Baby plava *, Žuta * |
| `d-majica` | Dječija pamučna majica | djeca/majice | 12.90 KM | Bijela, Mint *, Plava *, Narandžasta * |
| `m-farmerke-slim` | Slim fit farmerke | muskarci/farmerke | 59.90 KM | Tamnoplava, Plava, Crna |
| `z-jakna-traper` | Traper jakna | zene/jakne | 69.90 KM | Plava |
| `m-jakna-traper` | Muška traper jakna | muskarci/jakne | 79.90 KM | Tamnoplava |

## Izvori
- https://unsplash.com/photos/a-knitted-rust-colored-sweater-with-loose-yarn-e9W-oPLQOp8
- https://unsplash.com/photos/a-pair-of-black-jeans-sitting-on-top-of-a-white-floor-h6PKsr0wDH4
- https://unsplash.com/photos/a-pair-of-blue-jeans-on-a-white-background-9yoXrG6Er_g
- https://unsplash.com/photos/a-pair-of-dark-blue-jeans-on-a-white-background-wNP79A-_bRY
- https://unsplash.com/photos/a-white-shirt-on-a-white-background-4rUYuwJ2vGw
- https://unsplash.com/photos/blue-denim-button-up-jacket-QRN47la37gw
- https://unsplash.com/photos/blue-washed-jacket-hanging-on-white-door-_BDBEP0ePQc
- https://unsplash.com/photos/white-crew-neck-long-sleeve-shirt-7cERndkOyDw
- https://unsplash.com/photos/white-crew-neck-t-shirt-PKdcZz-o6bw
- https://unsplash.com/photos/white-crew-neck-t-shirt-VoXqvbLAPjM
- https://unsplash.com/photos/white-crew-neck-t-shirt-acn5ERAeSb4
- https://unsplash.com/photos/white-hoodie-and-distressed-jeans-kJXGTOY1wLQ
- https://unsplash.com/photos/white-sweetheart-neckline-dress-pHA6KL_HpoE

## Regenerisanje
```bash
python -m venv .venv && ./.venv/Scripts/python -m pip install "rembg[cpu]" scipy pillow numpy
./.venv/Scripts/python -I scripts/ai_alpha.py . originals/10.jpg originals2/b02.jpg originals/02.jpg   # AI maske (rembg/u2net)
./.venv/Scripts/python -I scripts/recolor.py .
```
- `scripts/catalog.json`: artikli, boje (hex) i parametri maske po fotografiji
- `scripts/mask_preview.py`: maske (pravila po svjetlini/zasićenosti, jednolična pozadina, AI alfa iz rembg)
- `scripts/recolor.py`: bojenje (zadržava sjene i nabore), izrezivanje 4:5, manifest
- `.venv/` i `masks/` se ne commitaju.

## Poznata ograničenja
- Nema jakni u više boja ni dječijih dukserica/haljina: na Unsplashu nema dovoljno dobrih fotografija pojedinačnih komada.
- Dukserica s kapuljačom: na rubu manžete desnog rukava moguć je tanak bijeli trag.
