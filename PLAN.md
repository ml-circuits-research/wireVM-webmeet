# Plan: desenarea în WebMeet

Numai ce urmează și de ce. Ce am măsurat: [status.md](status.md). Răspunsul celeilalte sesiuni: [review.md](review.md).

## Direcția, stabilită de proprietar pe 23 decembrie

O formulare învățată e un șablon și trebuie să meargă cu orice nume. Când asta funcționează, acoperirea crește liniar: fiecare șablon adăugat e o formulare acoperită. Avem ce ne trebuie: sintaxa, toolurile, datele. Nu urmărim acum formulări nevăzute, coduri de cuvinte sau modele noi.

## Măsura

Pornesc de la modelul public și antrenez pe cererile de desen din lotul `starts162`, cu primele trei variante de nume ale fiecărei cereri scrise. Măsor **aceleași cereri scrise, cu alte nume**: câte ies cu toți pașii corecți, pașii dinainte fiind dați corect. Antrenez până când cererile antrenate sunt învățate. [Cod](tools/simulation/starts162/memorise.py), [felul greșelilor](tools/simulation/starts162/errors.py).

## Ipoteze, pe rând

| Nr. | Întrebarea | Testul | Verdict |
| --- | --- | --- | --- |
| 1 | Poate modelul să-și învețe exemplele? | 500 de exemple, până la capăt | **da**: 500 din 500 |
| 2 | Cât reușește azi o formulare învățată, cu alte nume? | numele variate din lot | **55 din 100** (1.651 din 3.000) |
| 3 | Ce s-ar câștiga cu nume standard, mereu aceleași 16? (ideea proprietarului) | aceleași cereri cu nume standard | **86 din 100** (2.565) |
| 4 | Contează că numele e simplu, sau că e mereu același? | aceleași cereri cu nume dintr-un cuvânt, multe și diferite | **forma numelui: 80 din 100** (2.389); același nume mai aduce 6 |
| 4b | Ajută mai multe variante de nume pentru aceeași formulare? Ele se fac automat, fără scris. | 1, 3 și 6 variante antrenate, același test | **da**: 34, 54 și peste 65 din 100; continui cu 12 și 24 |
| 5 | **Goluri numerotate în fir în locul numelor** (ideea proprietarului): rămân cuvintele care fac structura, nu datele întâmplătoare ale frazei | Citirea și textul rămân, deci toolul citește numele adevărat din fir. În codul firului, primul nume din mesaj e golul 1, următorul golul 2; același nume are același număr oriunde revine, și pe desen, și în istoric. Cuvintele de structură se scot din date: cele care revin în cel puțin trei cereri scrise, în afara locurilor pentru nume, 789 de cuvinte. Se calculează la fel în pagină. [Cod](tools/simulation/starts162/placeholder.py) | **ajută: 66 din 100** (1.992 din 3.000), față de 55. Pe feluri de nume: un cuvânt cu majusculă 91, mai multe cuvinte 78, fără majusculă 72, cu număr 55. Rămâne întinderea numelui. |
| 6 | Vede modelul cum e scris un cuvânt? Azi nu vede majuscula și cifra. | opt numere pe fir despre scriere | scos din coadă, ca să ruleze întâi 5 și 8 |
| 7 | Doi vectori, unul pentru șablon și unul pentru nume (ideea proprietarului) | după 5: numai dacă locul gol pierde ceva ce numele aducea | după 5 |
| 8 | **E modelul prea mic?** (întrebarea proprietarului) | trei straturi în plus față de cele cinci, pornite de la zero; aceeași antrenare și aceeași măsură | **nu aici e limita**: 57 din 100 față de 55, cât zgomotul |
| 9 | **Ajută istoricul?** (întrebarea proprietarului: numai cererea spre tooluri) | aceleași cereri, codificate fără mesajele și pașii dinainte; desenul curent rămâne | **nu ajută și nu strică**: 55 din 100 în ambele |
| 10 | Goluri numerotate și șase variante de nume împreună | același test ca la 4b | **se adună: 76 din 100**, față de 54 fără niciuna |
| 11 | Până unde urcă mai multe variante? | goluri numerotate, 12 variante din 24 | rulează |
| 12 | Dau golurile din codificatorul real același câștig ca în experiment? | aceleași cereri împachetate pe drumul adevărat, apoi aceeași măsură | se împachetează |
| 13 | Câștigul se vede și pe drumul paginii, cu tăietorul și toolurile? | ponderile de probă, pe cele 268 de formulări învățate cu nume noi, 200 de cereri de desen și 300 de modificări | după 12 |

Testele 3 și 4 folosesc nume știute dinainte. Arată cel mai bun caz, nu ce ar face pagina.

Ce știm deja fără model: cu nume variate, citirea SOP a aceleiași propoziții e aceeași în toate variantele la 106 din 2.337 de propoziții; cu nume standard, la 1.759 din 2.926. Sintaxa prinde numele exact ca un grup nominal la 66% din nume, dar numai 36% din grupurile nominale sunt nume.

## Oprite

Codurile de cuvinte descoperite și curba pe formulări nevăzute. Ce s-a măsurat acolo: antrenarea mai lungă nu ajută la formulări nevăzute, iar dublarea numărului de formulări aduce cam 5 puncte.

## Ce decide

Golurile numerotate și mai multe variante de nume sunt dovedite pe măsura de laborator. Înainte de un model pentru pagină: testul 13, pe drumul paginii. Dacă se confirmă, urmează modelul întreg: toate datele vechi recodificate cu goluri, lista de cuvinte de structură scoasă din toate datele de antrenare, nu doar din lotul meu, textele fără cerere și testele vechi. Din datele vechi, 88 de pachete din 127 (178.773 de rânduri) au sursa găsită după amprentă; restul de 54.355 de rânduri trebuie căutate după identificator.

## Vreau părerea ta

- **Lista de cuvinte în codificator.** Comentariul din `wires.mjs` spunea că codificatorul nu primește niciun dicționar. Lista de 789 de cuvinte de structură e scoasă din datele de antrenare și face parte din model, ca tabelul învățat. Vezi o problemă cu regula de integritate?
- **Istoricul.** Pe cererile de desen nu ajută. Știi un caz din testele tale ascunse unde contează?
- **Numele cu număr** („Hive tiles 52”): 43 din 100 de cereri din testul meu. Cât de des apar la vizitatori?
