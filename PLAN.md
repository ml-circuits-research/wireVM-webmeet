# Plan: desenarea în WebMeet

Starea și toate cifrele sunt în [status.md](status.md). Review-ul din [review.md](review.md) vine o dată la trei ore sau când îl cere proprietarul. Planul și starea se rescriu cel puțin o dată pe oră cât se lucrează. Scris pe 26 decembrie, 14:10.

## Hotărârile proprietarului, în vigoare

- **Publicare.** Se publică un model care face mult mai mult bine și câteva greșeli. Oprește o publicare doar o greșeală distructivă care trece de fereastra de acord sau una deasă pe seturile generale. Un model mai bun la sute de cazuri nu se ține pe loc pentru două erori: se adună toate seturile și se citesc cazurile. Important e să nu inventeze și să nu strice. Rar, cu testare locală; versiuni major.minor.build.
- **Date înaintea regulilor.** Reguli în unelte cât mai puține și compacte: pentru acțiuni distructive, setări alese de vizitator și erori ale uneltei. Euristicile generale sunt bune cât nu ajung scrise pentru un caz. Cuvintele de domeniu stau în unelte, mecanismele generale în mașina virtuală.
- **Cauza se caută numărând** ce lipsește din date, iar pentru ea se scriu date noi. O idee corectă în principiu nu se lasă pentru câteva puncte. Listele de cuvinte se refac la fiecare antrenare.
- **Datele.** Contradicțiile le rezolv eu, logic, și le notez. Orice sursă poate inspira formulările; acord doar pentru o licență neobișnuită folosită întreagă. Pot scrie Opus, Sonnet sau Haiku, dacă ies date bune.
- **Verificările**: rapide după fiecare schimbare, setul întreg o dată, înaintea publicării. Poveștile din Replay sunt demonstrație, nu măsură.
- **soplang-nlu**: erorile și încetinelile le repar fără să întreb, testez și spun după aceea.
- **26 decembrie.** toolVSS și FunctionGemma se reantrenează pe datele mari de acum și se compară. Toate patru modelele au aceleași unelte, iar instrucțiunile celui extern se țin la zi.

## Unde suntem

Pe pagină e **4.1.176**. Modelul nou, **v38**, e gata și stă la verificare.

| procente | 4.1.176, pe pagină | **v38, propus** |
| --- | ---: | ---: |
| toate seturile adunate (4.768 de cazuri): corecte | 74 | **77** |
| întrebări de cunoștințe („What do you know about Rome?”) | 50 | **88** |
| formulări la care pagina greșește, nevăzute la antrenare | 44 | **56** |
| desene întregi corecte | 69 | **70** |
| operații rare (schimbă locurile, anulează, grupează) | 72 | **69** |
| cazuri în care dispare un nod, din toate | 58 cazuri | **50 de cazuri** |

Scade la operațiile rare și la recunoașterea cererilor imposibile (18 din 40 față de 22).

## Ce urmează, în ordine

1. **Versiunea 5.0.177.** Se măsoară acum exact cu uneltele de publicat. Intră în ea: v38; aceleași 74 de unelte la toate modelele; chatul reparat al modelului extern, care pe pagina publicată dă eroare la fiecare mesaj; toolVSS antrenat pe datele noi. Pagina e pregătită pe la 15:00, apoi review și acordul proprietarului.
2. **toolVSS** se antrenează până pe la 14:40, trei treceri. Întrebarea: datele mai multe îl ajută, sau e prea mic? Pe datele lui v37 făcea 57% din desenele întregi, față de 69% la wireVSS.
3. **FunctionGemma** pornește singur după toolVSS: o probă cronometrată, apoi o trecere, dacă durează sub trei ore. Dacă iese bun, intră în „Compare models” la publicarea următoare; fișierul are 292 MB.
4. **Runda 19 de date**, 31 de apeluri, se scrie acum după cauzele numărate: mesaje lungi cu multe săgeți (21% corecte la cinci sau mai multe, față de 87% la mesajele fără săgeți), dictate fără punctuație, capete spuse prin „source / destination”, perechi cu „with”, cuvinte care nu sunt noduri, liste, pași de mărime. De adăugat: schimbul de locuri, anularea și cererile imposibile, unde v38 a scăzut.
5. **Antrenarea v39**: versiunea 20 de execuție, cu **mai multe noduri mutate, alăturate sau copiate deodată**, singurul lucru bun din uneltele vechi ale modelului extern. Uneltele și 709 mesaje sunt gata. Toate conversațiile se construiesc din nou, cam o oră și un sfert, apoi o oră de antrenare.
6. **Ipoteză: numele sărite.** Să i se arate modelului ce nume au rămas neatinse înainte să se oprească; el hotărăște.
7. **Mai târziu:** varianta rapidă pentru telefon pe datele noi; numele tăiate de cititor; cele aproximativ 4.000 de mesaje fără exemple (cereri fără obiect, corecturi); modele externe mai noi în setări; motorul vechi al paginii, scos când nu mai e folosit.

## Ce vreau verificat la review

1. **Modelul v38** din `models/review/candidate.zip`, pe seturile ascunse, față de 4.1.176. În mod special: întrebările de cunoștințe, operațiile rare, redenumirile necerute.
2. **Ștergerile fără cuvânt de ștergere** („make it a hexagon” care șterge): cât de dese sunt pe seturile ascunse? Pagina întreabă înainte să șteargă.
3. **Cererile imposibile**: ce face modelul în loc să spună că nu poate?

## Scăpări cunoscute

- Comutatorul Auto-draw nu se salvează cu desenul.
- Două antrenări aproape identice diferă cu până la 15 puncte pe un set: o comparație cere toate seturile.
