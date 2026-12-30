# 004 – Prosti termini storitve – tehnični načrt

Specifikacija: [spec.md](spec.md)

## Pregled rešitve

Nova tabela `availability_slot` hrani začetke prostih terminov posamezne storitve ([ADR 0012](../../adr/0012-prosti-termini-vezani-na-storitev.md)). Backend dobi končni točki za dodajanje in odstranitev termina pod `/api/v1/salons/my-salon/services/:serviceId/slots`. Branje ne potrebuje nove poti: skupna poizvedba `SERVICE_LIST_SQL` vsaki storitvi doda `slots`, zato jih vrneta tako stran storitev kot profil salona.

## Podatkovna baza

Nova migracija **`backend/db/migrations/009_create_availability_slot.sql`** (občutljiva datoteka, potrdi jo človek ob pregledu PR):

```sql
CREATE TABLE availability_slot (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    service_id UUID NOT NULL REFERENCES service(id) ON DELETE CASCADE,
    start_time TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (service_id, start_time)
);
```

- `UNIQUE (service_id, start_time)` prepreči podvojen termin tudi ob sočasnih zahtevah in je hkrati indeks za branje terminov storitve.
- Brez stolpcev `nail_artist_id`, `end_time` in `status` iz podatkovnega modela: ta funkcionalnost jih ne vnaša.

## Backend

| Metoda | Pot | Avtorizacija | Opis |
|---|---|---|---|
| POST | `/api/v1/salons/my-salon/services/:serviceId/slots` | vodja s salonom | Doda prosti termin storitvi |
| DELETE | `/api/v1/salons/my-salon/services/:serviceId/slots/:slotId` | vodja s salonom | Odstrani prosti termin |
| GET | `/api/v1/salons/my-salon/services` (sprememba) | nespremenjeno | Vsaka storitev dobi `slots` |
| GET | `/api/v1/salons/:id` (sprememba) | nespremenjeno | Vsaka storitev dobi `slots` |

Nov kontroler `backend/src/controllers/slot.controller.js` z akcijama `createSlot` in `deleteSlot`. Salon se, kot v 002, določi iz žetona z `findManagerSalon` (izvožen iz `service.controller.js`). Vrstni red preverjanj: 403 → 400 → 404.

### POST `…/services/:serviceId/slots`

Telo: `{ date: 'YYYY-MM-DD', time: 'HH:MM' }`, čas v pasu `Europe/Ljubljana`.

| Koda | Kdaj | Telo |
|---|---|---|
| 201 | termin dodan | `{ message: 'Slot created successfully', slot: { id, start_time } }` |
| 400 | `serviceId` ni UUID | `Invalid service ID` |
| 400 | neveljaven ali neobstoječ datum | `date must be a valid date in YYYY-MM-DD format` |
| 400 | neveljavna ura | `time must be a valid time in HH:MM format` |
| 400 | termin ni v prihodnosti | `Slot must be in the future` |
| 401 / 403 | ni žetona / ni vodja s salonom | middleware / `Only a salon manager with a salon can manage services` |
| 404 | storitev ne obstaja ali ni iz salona vodje | `Service not found` |
| 409 | enak termin že obstaja (`23505`) | `This slot already exists for the service` |
| 500 | druga napaka | `Internal server error` |

Pretvorbo v trenutek in primerjavo z `NOW()` opravi PostgreSQL v istem stavku kot vstavljanje; če pogoj ne velja, stavek ne vrne vrstice (400). Če storitev med preverjanjem in vstavljanjem izgine, kršitev tujega ključa (`23503`) vrne 404.

### DELETE `…/services/:serviceId/slots/:slotId`

En stavek `DELETE … USING service`, ki preveri termin, storitev in salon. 200 `{ message: 'Slot deleted successfully' }`; 400 `Invalid service ID` / `Invalid slot ID`; 404 `Slot not found`; 401, 403 in 500 kot zgoraj.

### Sprememba branja

`SERVICE_LIST_SQL` dobi stolpec `slots`: polje `[{ id, start_time }]` s termini `start_time > NOW()`, naraščajoče, oziroma `[]`. `createService` v odgovoru vrne `slots: []`, da ima storitev povsod isto obliko.

## Frontend

- `src/lib/api.ts`: tipa `ServiceSlot { id; start_time }` in `CreateSlotPayload { date; time }`, `SalonService.slots`, funkciji `createServiceSlot` in `deleteServiceSlot`.
- `src/lib/slots.ts` (novo): `formatSlot` (npr. *»pet., 15. 1. 2027, 10:00«*), `currentSalonDateTime`, `sortSlots`, `validateSlotForm`; vse v pasu `Europe/Ljubljana`.
- `src/components/service-list.tsx`: pod vsako storitvijo privzeto `SlotList`, stran storitev pa prek `renderSlots` vstavi upravljanje.
- `src/components/slot-list.tsx` (novo): seznam terminov, prazno stanje in po želji gumb za odstranitev.
- `src/components/slot-manager.tsx` (novo): `SlotList` z odstranjevanjem in obrazec *Datum*, *Ura*, *»Dodaj termin«*; napake pri poljih, napaka API-ja pod obrazcem.
- `src/pages/(auth)/services.tsx`: po dodajanju ali odstranitvi posodobi termine storitve v stanju strani.

Profil salona (`salon-profile.tsx`) se ne spremeni, ker že uporablja `ServiceList`.

## MCP strežnik in E2E

- `mcp-server/`: nova tabela v viru `nailbabe://data-model`, opisi orodij, ki vračajo storitve, omenijo `slots`. Novih orodij ni.
- `e2e/tests/07-prosti-termini.spec.ts`: vodja doda termina, enega odstrani, stranka vidi preostalega.

## Testni načrt

| Test | Datoteka | Pokriva |
|---|---|---|
| `createSlot`: 201 s parametri, 400 (ID, datum, ura, preteklost), 403, 404, 409, 500 | `backend/tests/slot.controller.test.js` | SK-1–SK-4, SK-6, SK-9 |
| `deleteSlot`: 200 s parametri, 400, 403, 404, 500 | `backend/tests/slot.controller.test.js` | SK-5, SK-6, SK-9 |
| novi poti imata prvi handler `authenticateToken` | `backend/tests/salon.routes.test.js` | SK-6 |
| poizvedba storitev vrne samo prihodnje termine; nova storitev vrne `slots` | `backend/tests/service.controller.test.js` | SK-7, SK-8 |
| klienta uporabljata pravo pot, metodo, telo in žeton | `frontend/src/lib/api.test.ts` | SK-1, SK-5 |
| oblikovanje, razvrščanje in validacija, tudi poleti in čez polnoč | `frontend/src/lib/slots.test.ts` | SK-2, SK-3, SK-7 |
| celoten tok vodje in stranke (izvede CI) | `e2e/tests/07-prosti-termini.spec.ts` | SK-1, SK-5, SK-7, SK-8 |

## Tveganja in alternative

- **Čas kot ISO niz s pasom namesto `date` in `time`:** pretvorbo bi moral opraviti brskalnik, ki je lahko v drugem pasu. Pretvorba v bazi je ena sama in upošteva poletni čas. Ura, ki je ob premiku na poletni čas ne obstaja (02:00–03:00), se premakne za eno uro naprej; za termine salona to ni pomembno.
- **Ločen `GET` za termine:** zavrnjen, ker bi profil potreboval zahtevo za vsako storitev.
- **Vrstni red namestitve:** `SERVICE_LIST_SQL` potrebuje novo tabelo. Job `deploy` migracije izvede pred namestitvijo backenda; lokalno je treba pognati `node scripts/migrate.js`. Frontend (Netlify) je lahko objavljen pred novim backendom (Render), zato odgovor brez `slots` obravnava kot storitev brez terminov.
- **Veliko terminov pri eni storitvi:** seznam ni omejen. Če bo to težava, se omeji prikaz.
