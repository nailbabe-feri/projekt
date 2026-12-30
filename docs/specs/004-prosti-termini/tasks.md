# 004 – Prosti termini storitve – naloge

Načrt: [plan.md](plan.md)

- [x] **T1 – Migracija `009_create_availability_slot.sql`** (SK-1, SK-4)
  - Datoteke: `backend/db/migrations/009_create_availability_slot.sql` (nova)
  - Preverjanje: `node scripts/migrate.js` v `backend/` na prazni lokalni bazi
- [x] **T2 – Dodajanje in odstranitev termina na backendu** (SK-1–SK-6, SK-9)
  - Datoteke: `backend/src/controllers/slot.controller.js` (nova), `backend/src/controllers/service.controller.js`, `backend/src/routes/salon.routes.js`, `backend/tests/slot.controller.test.js` (nova), `backend/tests/salon.routes.test.js`
  - Preverjanje: `npm run lint` in `npm test` v `backend/`
- [x] **T3 – Termini v seznamu storitev in na profilu salona** (SK-7, SK-8)
  - Datoteke: `backend/src/controllers/service.controller.js`, `backend/tests/service.controller.test.js`
  - Preverjanje: `npm run lint` in `npm test` v `backend/`
- [x] **T4 – API klient in pomožne funkcije za termine** (SK-1–SK-3, SK-5, SK-7)
  - Datoteke: `frontend/src/lib/api.ts`, `frontend/src/lib/api.test.ts`, `frontend/src/lib/slots.ts` (nova), `frontend/src/lib/slots.test.ts` (nova)
  - Preverjanje: `npm run lint` in `npm test` v `frontend/`
- [x] **T5 – Prikaz in upravljanje terminov** (SK-1–SK-5, SK-7–SK-9)
  - Datoteke: `frontend/src/components/slot-list.tsx` (nova), `frontend/src/components/slot-manager.tsx` (nova), `frontend/src/components/service-list.tsx`, `frontend/src/pages/(auth)/services.tsx`
  - Preverjanje: `npm run lint`, `npm test` in `npm run build` v `frontend/`
- [x] **T6 – Podatkovni model MCP strežnika** (SK-7)
  - Datoteke: `mcp-server/src/data-model.ts`, `mcp-server/src/server.ts`, `mcp-server/src/server.test.ts`, `mcp-server/README.md`
  - Preverjanje: `npm run lint`, `npm test` in `npm run build` v `mcp-server/`
- [x] **T7 – E2E-test** (SK-1, SK-5, SK-7, SK-8)
  - Datoteke: `e2e/tests/07-prosti-termini.spec.ts` (nova), `README.md`
  - Preverjanje: `npm run lint` in `npm run typecheck` v `e2e/`; test izvede CI
- [x] **T8 – Preverjanje SQL in API-ja na pravi bazi** (SK-1–SK-8)
  - Začasna lokalna baza PostgreSQL, vse migracije, tekoč backend
  - Rezultat (2026-12-30, PostgreSQL 18, zahteve HTTP na tekoč backend): migracije 001–009 uspejo na prazni bazi; dodajanje pozimi in poleti 201 s pravilnim zamikom (10:00 → 09:00Z oziroma 08:00Z); podvojen termin 409, enak čas pri drugi storitvi 201; preteklost, 30. februar in 25:00 → 400; brez žetona 401, stranka 403, drug vodja 404; po odstranitvi termina ni več v seznamu; pretekli termin v bazi ni v odgovoru
  - Vmesnik v brskalniku ni bil ročno preverjen (avtonomni način); pokriva ga E2E-test v CI
- [x] **T9 – Dokumentacija**
  - Datoteke: `docs/07-pregled-projekta.md`, `docs/03-podatkovni-model.md`, `docs/adr/0012-prosti-termini-vezani-na-storitev.md` (nova)
- [x] **T10 – Končno preverjanje**
  - lint, testi in build po AGENTS.md, `npm run lint:quality` v korenu
  - `npm run lint:quality` javi štiri napake kompleksnosti v datotekah, ki jih ta sprememba ne ureja (`salon.controller.js`, `user.controller.js`, `dashboard.tsx`); v spremenjenih datotekah napak ni
