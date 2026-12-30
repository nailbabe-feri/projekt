# Issue-je rešuje agent Pullfrog, o združitvi odloča lastna preverba merge-policy

## Kontekst in problem

Agent naj samodejno reši odprt issue, odpre PR in ga po uspešnem pregledu združi. Pri tem ne sme ocenjevati lastnega dela, porabiti neomejeno poskusov ali brez človeka združiti večjih in občutljivih sprememb. GitHub avtorju PR ne dovoli odobritve, Pullfrog pa PR odpre in pregleda z istim botom, zato običajno pravilo »ena obvezna odobritev« ne loči manjših popravkov od sprememb, ki jih mora potrditi človek. V Pullfrogovi dokumentaciji tudi ni omejitve števila popravkov.

## Obravnavane možnosti

* Pullfrog z lastnim workflowom `merge-policy`, ki odloča po tipu, velikosti, datotekah in rezultatu pregleda.
* Pullfrogova vgrajena samodejna združitev.
* Obvezna človeška odobritev vseh PR.
* Copilot kot pregledovalec.

## Izid odločitve

Izbrana možnost: **Pullfrog in lastna preverba `merge-policy`**. Vgrajena samodejna združitev zahteva Pullfrogovo odobritev, ki je na lastnem PR ni mogoče oddati; obvezna človeška odobritev bi izničila samodejno združevanje manjših popravkov; Copilot zahteva dodatno naročnino.

* Pregled je ločen zagon z drugim modelom, rezultat je check `pullfrog-approval`.
* `merge-policy` je commit status in edina obvezna preverba zanke. Obvezen ni neposredno `pullfrog-approval`, ker ga na začasni veji Merge Queue nihče ne objavi in bi se vrsta ustavila.
* `agent-fix` šteje poskuse z oznakami v komentarjih PR, dovoli dva in nato doda `needs-human`. Popravek zahteva s komentarjem `@pullfrog`, ker Pullfrog izbiro modela prebere pri omembah, ne pa pri neposrednem zagonu workflowa. Pullfrogovi samodejni popravki so izklopljeni, da števca ne obidejo.
* Oba workflowa se prožita ob koncu Pullfrogovega zagona (`workflow_run`), ker se `check_run` na commitih, povezanih z GitHub Actions, po dokumentaciji ne sproži. Skripti se vedno prebereta iz `main`, zato ju PR ne more spremeniti zase.
* Seznam občutljivih datotek je samo v `CODEOWNERS`.
* Repozitorij je v organizaciji, ker je Merge Queue na voljo za javne repozitorije organizacij.

## Posledice

* Dobro: manjši popravki gredo v `main` brez človeka, večji in občutljivi nikoli.
* Dobro: pravila so v kodi in imajo teste.
* Slabo: zanka potrebuje osebni žeton `AGENT_LOOP_TOKEN`, ki ga je treba varovati in obnavljati.
* Slabo: samodejna združitev na `main` sproži produkcijski deploy, zato je kakovost odvisna od testov in pregleda.
* Slabo: definicija `merge-policy` pri dogodkih `pull_request`, `pull_request_review` in `merge_group` pride iz veje PR. Dogodka `pull_request_target` ne uporabljamo, ker ga GitHub na javnih repozitorijih privzeto blokira. Zato se pravilo po koncu CI in Pullfrogovega zagona (`workflow_run`) vedno izračuna še z različico iz `main`. To ni popolna zaščita pred namerno zlorabo. Pravilo *Require review from Code Owners* ni vklopljeno, ker edina lastnica svojih PR ne bi mogla potrditi.
