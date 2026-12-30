# Prosti termini so vezani na storitev namesto na nail artista

## Kontekst in problem

[Podatkovni model](../03-podatkovni-model.md) predvideva entiteto `AvailabilitySlot`, vezano na nail artista (`nail_artist_id`), s shranjenim koncem in stanjem termina. Issue [#17](https://github.com/nailbabe-feri/projekt/issues/17) in [specifikacija 004](../specs/004-prosti-termini/spec.md) zahtevata, da proste termine objavi vodja salona pri posamezni storitvi. Povezave med storitvami in artisti v sistemu še ni, zato iz termina artista ni mogoče sklepati, kateri storitvi je namenjen. Odločiti se je treba, na kaj je termin vezan in kako je shranjen njegov čas.

## Obravnavane možnosti

* Termin je vezan na storitev (`availability_slot.service_id`).
* Termin je vezan na nail artista po podatkovnem modelu, storitev pa se določi prek nove povezave `ServiceArtist`.
* Termin ima obe povezavi, `nail_artist_id` pa je do uvedbe povezave z artisti prazen.

## Izid odločitve

Izbrana možnost: **termin je vezan na storitev**, ker neposredno ustreza zahtevi in ne potrebuje povezovanja storitev z artisti, ki je ločen kriterij US-04. Prazen stolpec `nail_artist_id` bi bil podatek, ki ga nihče ne vnaša.

Shrani se samo začetek (`TIMESTAMPTZ`); konec izhaja iz trajanja storitve. Uporabnik vnese datum in uro, backend ju razume kot čas v pasu `Europe/Ljubljana`, ker so vsi saloni v Sloveniji. Stolpca za stanje ni, dokler ni rezervacij ([ADR 0007](0007-rezervacije-potrjuje-backend.md)).

## Posledice

* Dobro: ena majhna tabela, izbris storitve ali salona izbriše tudi termine.
* Dobro: datum in ura pomenita isto vodji in stranki, tudi če je naprava v drugem časovnem pasu.
* Slabo: sistem ne prepozna prekrivanja terminov iste osebe; to bo mogoče šele z vezavo na artista (4. kriterij US-04).
* Slabo: rezervacije (US-05) bodo zahtevale novo migracijo, ki terminu doda artista in stanje, ter odločitev o že objavljenih terminih brez artista.
