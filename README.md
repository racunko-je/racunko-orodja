# racunko-orodja

Odprta koda za brezplačna orodja na [racunko.je](https://racunko.je): izračun davkov in prispevkov za normirane s.p. v letu 2026 in UPN QR plačilni nalog s sklicem SI00.

Paket je čist TypeScript brez odvisnosti in brez omrežnih klicev. Deluje v brskalniku in v Node.js.

> **Informativni izračun, ni davčno svetovanje.** Zneski so ocena po pravilih, veljavnih za leto 2026. Za svoj primer preverite odločbe FURS in ZZZS ali se posvetujte z računovodjo.

## Namestitev

Paket še ni objavljen na npm. Do takrat ga namestite iz Gita:

```bash
npm install github:racunko-je/racunko-orodja
```

## Kaj izračuna

### Normiranci 2026 (`racunko-orodja/normiranci`)

- **Normirani odhodki**: polni s.p. 80 % prihodkov do 60.000 € (največ 48.000 €), nad tem 0 %. Popoldanski s.p. 80 % do 12.500 €, 40 % od 12.500 € do 30.000 € (največ 17.000 €).
- **Dohodnina**: 20 % do davčne osnove 72.000 € (popoldanski 33.000 €), 35 % nad tem. Vrne tudi mesečno akontacijo.
- **Prispevki za polni s.p.**: minimalni prispevki 651,04 €, v prvem letu 465,78 € (−50 % PIZ), v drugem 539,89 € (−30 % PIZ). Vsaka postavka (zavarovanec in delodajalec posebej) se zaokroži na cent, kot na mesečnih preglednicah FURS.
- **Zavarovalna osnova po 145. členu ZPIZ-2**: iz prihodkov in plačanih prispevkov preteklega leta, (dobiček + prispevki) × 0,75 / mesece, omejena na 60 % do 350 % povprečne plače (1.521,62 € do 8.876,11 €).
- **Popoldanski s.p.**: pavšalni prispevki 113,01 € na mesec.
- **Opozorila**: prag za DDV (60.000 €), višji davčni razred in približno opozorilo za prag normiranstva (120.000 €, popoldanski 50.000 €). Glej omejitve spodaj.

### UPN QR in sklic (`racunko-orodja/upn-qr`)

- Besedilo UPN QR: 19 polj, kontrolna vsota v bajtih ISO-8859-2, znesek v centih na 11 mest, rok plačila v obliki DD.MM.LLLL, skrajšana besedilna polja (33 oziroma 42 znakov).
- Kodiranje ISO-8859-2 (Latin-2) za šumnike.
- Sklic SI00 iz številke računa (`R-2026-001` → `SI00 2026-001`). Model SI00 nima kontrolne številke. Brez številk vrne `SI99`.

Slike QR paket ne riše. Besedilo pretvorite v kodo QR s svojo knjižnico. Standard zahteva različico 15, binarni način, popravljanje napak M in ECI 4 (ISO-8859-2).

## Primeri

```ts
import { calculateNormiranec2026 } from "racunko-orodja/normiranci";

const r = calculateNormiranec2026({
  annualRevenueEur: 60_000,
  type: "polni", // ali "popoldanski"
  firstTimeRelief: "none", // "year1" | "year2"
  previousYear: { revenueEur: 85_000, annualContributionsEur: 7_400 },
});

r.annualIncomeTax; // 2400
r.monthlyContributions; // 1154.94, iz zavarovalne osnove 2.775 €
r.netMonthlyIncome;
```

```ts
import { buildUpnQrPayload, buildUpnReference } from "racunko-orodja/upn-qr";

buildUpnReference("R-2026-042"); // "SI00 2026-042"

const payload = buildUpnQrPayload({
  amountEur: 1234.56,
  invoiceNumber: "R-2026-042",
  dueDate: "2026-05-15",
  recipientIban: "SI56 1910 0000 0123 438",
  recipientName: "Podjetje d.o.o.",
  recipientAddress: "Slovenska cesta 1",
  recipientCityLine: "1000 Ljubljana",
});
// null, če IBAN, znesek ali sklic niso veljavni
```

Vse funkcije so na voljo tudi iz korena paketa (`import { … } from "racunko-orodja"`).

## Pravni viri

- **ZDoh-2**, Zakon o dohodnini.
- **ZPZR**, Zakon o pravici do zimskega regresa ter prenovi ugotavljanja davčne osnove z upoštevanjem normiranih odhodkov, in novela **ZPZR-A**: normirani odhodki, stopnje in pragi od leta 2026.
- **ZPIZ-2**, Zakon o pokojninskem in invalidskem zavarovanju, 145. člen: zavarovalna osnova samozaposlenih.
- **ZDDV-1**, Zakon o davku na dodano vrednost: prag za identifikacijo za DDV.
- **UPN QR**, [tehnični standard UPN QR, različica 1.1](https://www.zbs-giz.si/wp-content/uploads/2021/10/EN_Tehnicni_standard_UPN_QR.pdf), Združenje bank Slovenije (ZBS).

Preverjeno decembra 2026 z uradnimi viri:

- Normirani odhodki, stopnje dohodnine in pragi: [SPOT, davek od dohodka iz dejavnosti](https://spot.gov.si/sl/teme/davek-od-dohodka-iz-dejavnosti).
- Prispevki polnega s.p.: [mesečne preglednice FURS za samozaposlene](https://www.fu.gov.si/davki_in_druge_dajatve/podrocja/prispevki_za_socialno_varnost/osnove_za_placilo_ter_zneski_prispevkov_za_socialno_varnost/). Izračun se do centa ujema z zneski pri najnižji (651,04 €) in najvišji osnovi (3.607,57 €).
- Olajšava za prvič samozaposlene (50 % in 30 % PIZ): [ZPIZ](https://www.zpiz.si/cms/content2019/samozaposlene-osebe).
- Pavšalni prispevki popoldanskega s.p.: [obvestilo FURS za leto 2026](https://www.fu.gov.si/fileadmin/Internet/Davki_in_druge_dajatve/Podrocja/Prispevki_za_socialno_varnost/Opis/Pavsalni_prispevki_2026.docx).
- Prag za DDV: [FURS, identifikacija za DDV](https://www.fu.gov.si/poslovni_dogodki_podjetja/identifikacija_za_ddv/).
- Kontrolna vsota UPN QR: primer iz priloge 1 standarda ZBS je med testi.

Zneski veljajo za leto 2026. Interventni zakon ZIURS, ki bi pragove zvišal, je bil na referendumu 6. decembra 2026 zavrnjen, zato za leto 2026 veljajo pravila ZPZR. Za drugo leto je treba posodobiti konstante v `NORMIRANCI_2026`.

**Omejitve**:

- Prispevki so se med letom 2026 spreminjali. Po preglednicah FURS je minimum za polni s.p. januarja znašal 614,83 € (še stara osnova), februarja 648,85 € (stari OZP), od marca 651,04 €. Popoldanski s.p. je od januarja do marca plačeval 110,11 €, od aprila 113,01 €. Izračun uporablja zneske od aprila dalje za vse leto.
- Opozorilo za prag normiranstva primerja samo letošnje prihodke. Zakon po noveli ZPZR-A presoja povprečje prihodkov dveh preteklih let, prag pa je 120.000 €, 85.000 € ali 50.000 €, odvisno od zavarovanja v teh letih.
- Izračun ne upošteva olajšav pri dohodnini (splošna olajšava, vzdrževani člani) in drugih dohodkov.

## Razvoj

```bash
npm install
npm run check   # prettier, tipi, testi, preizkus zgrajenega paketa
npm run build   # ESM in tipi v dist/
```

Za teste je potreben Node.js 22.18 ali novejši (zaradi neposrednega zagona TypeScripta).

## English

`racunko-orodja` is the logic behind the free tools on racunko.je, a Slovenian invoicing app. It has no dependencies and makes no network calls.

- **`racunko-orodja/normiranci`** estimates 2026 income tax and social contributions for Slovenian flat-rate sole proprietors (normirani s.p.), both full-time (polni) and side-business (popoldanski). It covers the 80 %/40 % flat-rate expenses, the 20 %/35 % income tax brackets, the ZPIZ-2 Article 145 insurance base with its 60 % to 350 % bounds, and first- and second-year contribution relief. The eligibility-threshold warning is a simplification; see "Omejitve".
- **`racunko-orodja/upn-qr`** builds the text payload for the Slovenian UPN QR payment code, the ISO-8859-2 encoding it requires, and SI00 payment references from invoice numbers. Rendering the QR image is left to you.

This is an estimate, not tax advice. Released under the MIT licence.
