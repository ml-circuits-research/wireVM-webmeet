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
| 8 | **E modelul prea mic?** (întrebarea proprietarului) | trei straturi în plus față de cele cinci, pornite de la zero; aceeași antrenare și aceeași măsură | după 10.000 de pași: 56 din 100, față de 55. Cifra finală urmează. |
| 9 | **Ajută istoricul?** (întrebarea proprietarului: numai cererea spre tooluri) | aceleași cereri, codificate fără mesajele și pașii dinainte; desenul curent rămâne, fiindcă săgețile se leagă de noduri existente | rulează |
| 10 | Goluri numerotate și șase variante de nume împreună | același test ca la 4b | rulează |

Testele 3 și 4 folosesc nume știute dinainte. Arată cel mai bun caz, nu ce ar face pagina.

Ce știm deja fără model: cu nume variate, citirea SOP a aceleiași propoziții e aceeași în toate variantele la 106 din 2.337 de propoziții; cu nume standard, la 1.759 din 2.926. Sintaxa prinde numele exact ca un grup nominal la 66% din nume, dar numai 36% din grupurile nominale sunt nume.

## Oprite

Codurile de cuvinte descoperite și curba pe formulări nevăzute. Ce s-a măsurat acolo: antrenarea mai lungă nu ajută la formulări nevăzute, iar dublarea numărului de formulări aduce cam 5 puncte.

## Ce decide

Numele sunt piedica: forma lor, nu faptul că diferă. Testul 5 nu cere să știm numele dinainte, deci se poate calcula la fel în pagină. Dacă 5 ajunge aproape de testul cu nume standard (86 din 100), intră în model: codificarea din pagină și cea de antrenare se schimbă împreună, cu test de egalitate între ele. Mai multe variante de nume (4b) și textele fără cerere intră oricum în datele următoare.

**Greșeală de procedură, corectată:** amânasem testul 5 pe o presupunere nemăsurată. De acum o idee se măsoară înainte să fie amânată.

## Vreau părerea ta

- Înlocuirea numelor de pe desen cu nume standard înainte de citire: încalcă regula că toată sintaxa trece prin soplang-nlu, sau e doar pregătirea intrării?
- 43% din cererile de test au un nume cu număr („Hive tiles 52”). E un obicei al lotului meu. Cât de des apar astfel de nume la vizitatori?
