# 004 – Prosti termini storitve

| | |
|---|---|
| **Uporabniška zgodba** | US-04 – Objava storitev in terminov ([docs/05-uporabniske-zgodbe.md](../../05-uporabniske-zgodbe.md)), issue [#17](https://github.com/nailbabe-feri/projekt/issues/17) |
| **Vloge** | vodja salona (objava in odstranitev terminov), prijavljen uporabnik (ogled terminov na profilu salona) |
| **Stanje** | osnutek (avtonomni način, potrdi ga pregled PR) |

## Opis

Vodja salona želi pri vsaki storitvi objaviti proste termine (datum in ura), da stranke takoj vidijo, kdaj je salon za to storitev na voljo. Po [specifikaciji 002](../002-storitve-salona/spec.md) storitve obstajajo, terminov pa v sistemu ni. Ta specifikacija doda vnos in odstranitev terminov na strani storitev ter njihov prikaz na profilu salona.

## Obseg

**Vključeno:**
- dodajanje prostega termina (datum in ura) obstoječi storitvi na strani `/dashboard/services`, tudi takoj po ustvarjanju storitve,
- odstranitev prostega termina,
- prikaz prihodnjih prostih terminov pri vsaki storitvi na profilu salona (`/salon/:id`),
- prazno stanje pri storitvi brez prostih terminov,
- nova tabela za proste termine.

**Izven obsega:**
- rezervacija termina in stanje termina, npr. zaseden (US-05, US-06),
- vezava termina na nail artista, delovne ure in preverjanje prekrivanja terminov artista (4. kriterij US-04) – storitve še niso povezane z artisti (3. kriterij US-04),
- urejanje storitve in urejanje obstoječega termina (termin se odstrani in doda znova),
- ponavljajoči se termini in vnos več terminov naenkrat,
- iskanje salonov po prostih terminih.

## Funkcionalne zahteve

- **Z-1:** Vodja salona lahko storitvi svojega salona doda prosti termin z datumom in uro. Datum in ura se razumeta po slovenskem času, ne glede na časovni pas naprave.
- **Z-2:** Sistem zavrne termin brez veljavnega datuma ali ure, termin, ki ni v prihodnosti, in termin, ki pri isti storitvi že obstaja.
- **Z-3:** Vodja salona lahko odstrani prosti termin storitve svojega salona.
- **Z-4:** Termine lahko dodaja in odstranjuje samo vodja salona, in to samo pri storitvah svojega salona.
- **Z-5:** Vodja na strani storitev pri vsaki storitvi vidi njene prihodnje termine; dodan ali odstranjen termin se v seznamu pozna takoj.
- **Z-6:** Profil salona pri vsaki storitvi prikaže njene prihodnje proste termine po času naraščajoče. Pretekli termini niso prikazani. Če terminov ni, je pri storitvi izpisano *»Ni prostih terminov«*.

## Sprejemni kriteriji

- **SK-1:** Ko vodja pri storitvi izbere prihodnji datum in uro ter klikne *»Dodaj termin«*, potem API vrne 201, termin pa se prikaže pri tej storitvi in ostane tudi po osvežitvi strani.
- **SK-2:** Ko vodja odda termin brez datuma ali ure oziroma z neveljavno vrednostjo (npr. 30. februar, 25:00), potem API vrne 400 in termin ni shranjen, obrazec pa pri manjkajočem polju prikaže napako.
- **SK-3:** Ko vodja odda termin, ki ni v prihodnosti, potem API vrne 400 in termin ni shranjen.
- **SK-4:** Ko vodja isti storitvi doda termin z enakim datumom in uro kot obstoječi termin, potem API vrne 409 in termin ni podvojen; enak termin pri drugi storitvi je sprejet.
- **SK-5:** Ko vodja pri terminu klikne gumb za odstranitev, potem API vrne 200, termin izgine s strani storitev in s profila salona.
- **SK-6:** Ko termin dodaja ali odstranjuje neprijavljen uporabnik, potem API vrne 401; ko to poskuša stranka, nail artist ali vodja brez salona, vrne 403; ko vodja poskuša pri storitvi drugega salona, vrne 404. Podatki se ne spremenijo.
- **SK-7:** Ko stranka odpre profil salona, potem pri vsaki storitvi vidi njene prihodnje proste termine z datumom in uro po slovenskem času, razvrščene naraščajoče, brez preteklih terminov.
- **SK-8:** Ko storitev nima prihodnjih terminov, potem je pri njej izpisano *»Ni prostih terminov«*.
- **SK-9:** Ko pri dodajanju ali odstranjevanju pride do napake strežnika, potem API vrne 500 s sporočilom `Internal server error`, stran pa pri storitvi prikaže sporočilo o napaki.

## Odprta vprašanja

Vprašanja so nastala v avtonomnem načinu; do odgovora velja navedena predpostavka.

- **Kdo objavi termin?** US-04 govori o nail artistu, issue in njegov komentar pa o vodji salona. *Predpostavka:* vodja salona, termin je vezan na storitev ([ADR 0012](../../adr/0012-prosti-termini-vezani-na-storitev.md)).
- **Ali se termini smejo prekrivati?** *Predpostavka:* da, zavrnjen je samo enak začetek pri isti storitvi. V salonu lahko dela več artistov hkrati, termin pa artista še ne pozna.
- **Vnos ob ustvarjanju storitve?** Issue omenja ustvarjanje ali urejanje storitve, urejanja pa v aplikaciji ni. *Predpostavka:* storitev se najprej ustvari, nato se ji v seznamu na isti strani takoj dodajo termini.
- **Pretekli termini?** *Predpostavka:* ne prikazujejo se ne stranki ne vodji, v bazi pa ostanejo.
