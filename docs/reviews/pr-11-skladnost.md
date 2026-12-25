# Skladnost PR #11: feat: objava storitev salona (US-04)

| Polje | Vrednost |
|---|---|
| Datum pregleda | 2026-12-25 |
| PR | #11, združen 2026-12-07 (merge commit `958f14b`) |
| Specifikacija | docs/specs/002-storitve-salona/spec.md |
| Zgodba | US-04 (kriterija 1 in 2; 3 in 4 sta izven obsega) |
| Pregledani ADR-ji | 0001, 0002, 0003, 0004, 0009 |
| Izid | ⚠️ manjša odstopanja (samo dokumentacija) |

## Povzetek

PR doda tabelo `service`, končni točki `GET`/`POST /api/v1/salons/my-salon/services`, stran `/dashboard/services` in prikaz storitev na profilu salona. Vse zahteve (Z-1–Z-8) in sprejemni kriteriji (SK-1–SK-10) specifikacije 002 so izpolnjeni, izbrani ADR-ji so upoštevani, nič izven obsega ni implementirano. Edino odstopanje je razlika med podatkovnim modelom in migracijo, ki je ne utemeljuje noben ADR.

Pregled je bil opravljen z branjem kode v stanju merge commita; testi ob pregledu niso bili ponovno pognani (CI v PR: lint, build in test uspešni).

## Odstopanja

| # | Mesto v kodi | Zahteva / ADR | Odstopanje | Predlagan popravek |
|---|---|---|---|---|
| 1 | `backend/db/migrations/008_create_service.sql:1-11` | `docs/03-podatkovni-model.md` § 3.8 Service; ADR 0009 | Tabela nima stolpcev `description`, `currency`, `is_active`, `updated_at` in indeksa na `category_id`. ADR 0009 utemelji samo šifrant kategorij. Izpustitev stolpcev je utemeljena v `plan.md` (*Podatkovna baza*), izpustitev indeksa nikjer. | Popravek dokumentacije, ne kode: v § 3.8 dodati opombo o dejanskih stolpcih in indeksu s povezavo na migracijo 008 in `plan.md` 002. |

## Ni mogoče presoditi

Ni.

## Preverjene zahteve

- **Z-1 ✅, Z-4 ✅, SK-1 ✅, SK-6 ✅:** salon se določi iz žetona (`service.controller.js:12-20`), 403 pred validacijo (`:85-88`), 401 v `authenticateToken` (`salon.routes.js:12-13`); testi `service.controller.test.js:26-60`, `salon.routes.test.js:30-40`.
- **Z-2 ✅, SK-2–SK-5 ✅:** `service.controller.js:41-66`, `:109-111`, `frontend/src/lib/services.ts:29-65`; testi `service.controller.test.js:62-175`, `services.test.ts:26-86`.
- **Z-3 ✅, Z-5 ✅:** `services.tsx:160-180` (vnos ob napaki ostane), `:76-80` (storitev takoj v seznamu); ročno preverjeno (`tasks.md` T9).
- **Z-6 ✅, Z-7 ✅, SK-7 ✅, SK-8 ✅:** `service.controller.js:6-10`, `salon.controller.js:239-243`, `salon-profile.tsx:142-148`, `service-list.tsx:8-24`; testi `salon.controller.test.js` (`getSalonProfile`), `services.test.ts:6-24`.
- **Z-8 ✅, SK-10 ✅:** brez `UNIQUE` v migraciji 008; test `service.controller.test.js:177-188`.
- **SK-9 ✅:** `service.controller.js:77-80`, `:108-114`, `services.tsx:101-105`; testi `service.controller.test.js:190-199`, `:227-235`.
- **Plan ✅:** poti, statusne kode, oblika odgovorov, migracija in stran se ujemajo s `plan.md`.
- **ADR ✅:** frontend dostopa do podatkov samo prek REST API (0001, 0003), PostgreSQL z migracijo (0002), avtorizacija na backendu (0004), `category_id → category` (0009). Vrstica v `docs/07-pregled-projekta.md` je dodana.

## Opombe

- Vlogi *nail artist* in *vodja brez salona* (SK-6) v `tasks.md` T9 nista ročno preverjeni in nista označeni kot nepreverjeni, čeprav T9 to predvideva. Skupni primer (poizvedba ne vrne salona → 403) pokriva unit test.
- Nova storitev se doda na konec seznama in se razvrsti šele po ponovnem nalaganju (`services.tsx:78`). Z-6 predpisuje razvrstitev samo za profil salona, zato to ni odstopanje; zabeleženo je tudi v `tasks.md` T9.
- Cena nad 99.999.999,99 je zavrnjena s sporočilom, ki meje ne omenja (`service.controller.js:4`, `:57`). Meja je utemeljena v `plan.md`, v `spec.md` je ni.
- SK-4 v specifikaciji 001 nima opombe, da ga za razdelek *Storitve in cenik* nadomesti 002; to piše samo v 002.
