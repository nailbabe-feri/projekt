---
name: spec-compliance
description: Pregled skladnosti sprememb iz združenega pull requesta s specifikacijami (docs/specs/), uporabniškimi zgodbami (US-xx) in arhitekturnimi odločitvami (docs/adr/). Uporabi, ko uporabnik reče "preveri skladnost", "preglej PR #N glede na spec/ADR", "spec compliance" ali po združitvi PR v main.
---

# Pregled skladnosti PR s specifikacijami in ADR-ji

Cilj: ugotoviti, ali spremembe iz **enega** združenega pull requesta ustrezajo dokumentaciji projekta, in pripraviti kratek povzetek odstopanj. Pregled je **samo za branje**: kode, dokumentacije in issueov ne spreminjaj. Edina datoteka, ki jo ustvariš, je poročilo (korak 6).

Argument: številka PR (npr. `11`). Če je ni, vprašaj uporabnika, ali naj vzameš zadnji združeni PR (`gh pr list --state merged --limit 1`).

## 1. Zberi spremembe

```bash
gh pr view <N> --json number,title,body,headRefName,mergedAt,mergeCommit,files
gh pr diff <N>
```

- Če `gh` ni na voljo: `git log --merges --oneline -20`, poišči merge commit PR in uporabi `git diff <merge>^1 <merge>`.
- Če PR ni združen, to izpiši v poročilo in pregled vseeno opravi na diffu PR.
- Datoteke razdeli na: kodo (`backend/`, `frontend/src/`, `mcp-server/src/`), teste, migracije (`backend/db/migrations/`), dokumentacijo (`docs/`) in konfiguracijo (CI, agent).

## 2. Poišči dokumentacijo, ki velja za PR

1. **Specifikacija:** mapa `docs/specs/NNN-*/`, ki jo PR spreminja ali omenja (naslov, opis PR, ime veje). Preberi `spec.md` (zahteve Z-x, sprejemni kriteriji SK-x, izven obsega), `plan.md` (API, baza, frontend, testni načrt) in `tasks.md`.
2. **Uporabniška zgodba:** US-xx iz glave specifikacije → njeni sprejemni kriteriji v `docs/05-uporabniske-zgodbe.md`.
3. **ADR-ji:** preberi naslove vseh `docs/adr/NNNN-*.md` in izberi tiste, ki zadevajo spremenjena področja. Pomoč pri izbiri:

   | Področje sprememb | ADR |
   |---|---|
   | arhitektura, plasti, nova storitev | 0001, 0003 |
   | baza, migracije, tabele | 0002, 0009 (kategorije) |
   | prijava, žetoni, vloge, zaščita poti | 0004 |
   | fotografije, nalaganje datotek | 0005 |
   | e-pošta | 0006 |
   | rezervacije | 0007 |
   | lokalna baza, Docker Compose | 0008 |
   | MCP strežnik | 0010 |

   Tabela je samo izhodišče: vedno preveri tudi ADR-je, ki so nastali za njo.
4. **Stanje projekta:** razdelek *Posodobitve po prevzemu* v `docs/07-pregled-projekta.md` (PR s funkcionalnostjo mora dodati vrstico).
5. **Podatkovni model:** pri spremembah baze primerjaj z `docs/03-podatkovni-model.md`, vendar **velja migracija**. Razlika med modelom in migracijo je odstopanje samo, če je ne utemeljuje ADR.

Če PR nima specifikacije ali je ta nejasna, ne ugibaj: zahtevo označi kot **❓ ni mogoče presoditi** in navedi, kaj manjka.

## 3. Preveri zahteve iz specifikacije

Za vsako Z-x in SK-x iz `spec.md`:

- poišči implementacijo v diffu ali v obstoječi kodi (`file:vrstica`),
- poišči test, ki jo pokriva (testni načrt v `plan.md` pove, kateri),
- določi stanje: ✅ izpolnjeno · ⚠️ delno · ❌ ni izpolnjeno ali je v nasprotju · ❓ ni mogoče presoditi.

Preveri tudi obratno smer:

- **Izven obsega:** PR ne sme implementirati ničesar, kar specifikacija izrecno izključi.
- **Plan:** končne točke (metoda, pot, statusne kode, oblika odgovora), migracije in strani se ujemajo s `plan.md`. Če se koda razlikuje od plana, preveri, ali je razlika zapisana in utemeljena (`plan.md`, `tasks.md`, opis PR).
- **Uporabniška zgodba:** kriteriji US-xx, ki jih specifikacija vključi v obseg, so izpolnjeni. Kriterij, ki ga specifikacija prestavi v drugo specifikacijo, ni odstopanje.

## 4. Preveri ADR-je

Za vsak izbran ADR preveri, ali spremembe upoštevajo izid odločitve. Primeri odstopanj:

- frontend dostopa do baze ali obide REST API (0001, 0003),
- avtorizacija samo v frontendu, brez preverjanja na backendu (0004),
- datoteke se shranjujejo drugače, kot določa ADR (0005),
- nova tabela kategorij namesto šifranta `category` (0009),
- MCP strežnik dostopa neposredno do baze namesto prek API-ja (0010).

Če PR uvede novo tehnologijo, knjižnico, zunanjo storitev ali spremeni avtentikacijo, podatkovni model ali način namestitve, mora dodati **nov ADR** (skill `write-adr`). Manjkajoč ADR je odstopanje.

## 5. Pravila presoje

- Vsako odstopanje mora imeti **dokaz**: točno mesto v kodi (`pot:vrstica`) in točno zahtevo (`spec.md` Z-3 / SK-2, US-04, ADR 0004). Brez obeh to ni odstopanje.
- Ne izmišljuj zahtev. Kar ni zapisano v specifikaciji, zgodbi ali ADR-ju, ni odstopanje. To vključuje slog kode, ki ga pokrivajo linterji in konvencije v AGENTS.md. Opažanje lahko navedeš v razdelku *Opombe*.
- Če dokumenta nasprotujeta drug drugemu (npr. spec in ADR) ali je zahteva dvoumna, to označi z ❓ in navedi oba vira.
- Predlagan popravek naj bo konkreten in majhen: kaj spremeniti in kje. Če je pravi popravek dokumentacija (spec ali ADR ne opisuje dejanske odločitve), to povej.

## 6. Poročilo

Shrani v `docs/reviews/pr-<N>-skladnost.md` in ga v celoti izpiši uporabniku. Bodi jedrnat (največ ~60 vrstic). Oblika:

```markdown
# Skladnost PR #<N>: <naslov PR>

| Polje | Vrednost |
|---|---|
| Datum pregleda | YYYY-MM-DD |
| PR | #<N>, združen YYYY-MM-DD (merge commit `abc1234`) |
| Specifikacija | docs/specs/NNN-…/spec.md |
| Zgodba | US-xx |
| Pregledani ADR-ji | 0004, 0009, … |
| Izid | ✅ skladno · ⚠️ manjša odstopanja · ❌ odstopanja |

## Povzetek
2–4 stavki: kaj PR naredi in ali je skladen.

## Odstopanja
| # | Mesto v kodi | Zahteva / ADR | Odstopanje | Predlagan popravek |
|---|---|---|---|---|
| 1 | `backend/src/...:42` | spec 002 SK-3 | … | … |

## Ni mogoče presoditi
| # | Zahteva | Zakaj ne | Kaj bi bilo treba dopolniti |
|---|---|---|---|

## Preverjene zahteve
Z-1 ✅, Z-2 ✅, SK-1 ✅ (`backend/tests/...`), … — v eni ali dveh vrsticah.

## Opombe
Neobvezno: opažanja, ki niso odstopanja od dokumentacije.
```

Prazen razdelek pusti z »Ni.«

## 7. Na koncu

- Uporabniku povej izid in pot do poročila.
- Če so odstopanja, za **vsako** odstopanje predlagaj issue po spodnji predlogi (več povezanih odstopanj v isti datoteki lahko združiš v en issue). Issue ustvari z `gh issue create --title "…" --body-file <začasna datoteka>` **samo, če uporabnik to izrecno potrdi**, in mu nato daj povezavo.
- Poročila ne commitaj. Commit naredi uporabnik. Poročilo je v issueu povezano s potjo na veji `main`, zato uporabnika opozori, naj ga commita in združi.

### Predloga za issue

Naslov: `<tip>: <kratek opis odstopanja>`, kjer je tip `fix` (koda ne ustreza dokumentaciji) ali `docs` (dokumentacija ne opisuje dejanskega stanja).

```markdown
## Odstopanje

<1–3 stavki: kaj se razlikuje in zakaj je to odstopanje.>

| Polje | Vrednost |
|---|---|
| Najdeno pri | pregledu skladnosti PR #<N> (<naslov PR>), združen YYYY-MM-DD |
| Poročilo | [`docs/reviews/pr-<N>-skladnost.md`](<repo-url>/blob/main/docs/reviews/pr-<N>-skladnost.md), odstopanje #<k> |
| Resnost | ❌ koda ne ustreza zahtevi · ⚠️ neusklajena dokumentacija |
| Specifikacija / zgodba | `docs/specs/NNN-…/spec.md` Z-x / SK-x, US-xx (ali –) |
| ADR | ADR NNNN – <naslov> (ali –) |

## Dokazi

- **Koda:** [`pot/do/datoteke:vrstice`](<repo-url>/blob/<merge-sha>/pot/do/datoteke#Lx-Ly) – <kaj je tam>
- **Dokumentacija:** [`docs/…:vrstice`](<repo-url>/blob/<merge-sha>/docs/…#Lx-Ly) – <kaj zahteva, kratek citat>
- **Utemeljitev (če obstaja):** <npr. plan.md:29 – kaj utemelji in česa ne>

## Predlagan popravek

- [ ] <konkreten korak: datoteka in sprememba>
- [ ] <naslednji korak, če je potreben>

Kaj se **ne** spremeni: <npr. koda in migracija ostaneta enaki>.

## Sprejemni kriterij

<Kdaj je issue rešen, preverljivo: npr. »§ 3.8 v docs/03-podatkovni-model.md navaja stolpce iz migracije 008 in povezavo na plan.md 002«.>
```

`<repo-url>` je `gh repo view --json url --jq .url`, `<merge-sha>` pa celoten SHA merge commita PR (`mergeCommit.oid` iz koraka 1). Relativne povezave v issueih ne delujejo, zato vedno uporabi polne. Povezave na kodo in dokumentacijo kažejo na merge commit, da ostanejo veljavne tudi po kasnejših spremembah. Polja, ki ne veljajo, zapiši kot `–`, ne izpusti jih.
