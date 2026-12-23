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
| 4b | Ajută mai multe variante de nume pentru aceeași formulare? Ele se fac automat, fără scris. | 1, 3 și 6 variante antrenate, același test | rulează |
| 5 | Ajunge un rol mai mic al numelui în fir, fără să schimbăm textul? (ideea proprietarului) | citirea rămâne; partea numelui din codul firului e slăbită | câștig posibil mic, cel mult 6 puncte; amânat |
| 6 | Doi vectori, unul pentru șablon și unul pentru nume (ideea proprietarului) | ca la 5, cu numele într-un vector separat | amânat, ca 5 |

Testele 3 și 4 folosesc nume știute dinainte. Arată cel mai bun caz, nu ce ar face pagina.

Ce știm deja fără model: cu nume variate, citirea SOP a aceleiași propoziții e aceeași în toate variantele la 106 din 2.337 de propoziții; cu nume standard, la 1.759 din 2.926. Sintaxa prinde numele exact ca un grup nominal la 66% din nume, dar numai 36% din grupurile nominale sunt nume.

## Oprite

Codurile de cuvinte descoperite și curba pe formulări nevăzute. Ce s-a măsurat acolo: antrenarea mai lungă nu ajută la formulări nevăzute, iar dublarea numărului de formulări aduce cam 5 puncte.

## Ce decide

Numele sunt piedica: forma lor (mai multe cuvinte, cifre, fără majusculă), nu faptul că diferă. Greșeala tipică e întinderea numelui: o parte din el sau cuvinte în plus. Urmează 4b, cel mai ieftin remediu. Dacă nu ajunge, întreb proprietarul despre înlocuirea numelui cu unul standard înainte de citire: sigură pentru numele aflate deja pe desen, nerezolvată pentru numele noi.

## Vreau părerea ta

- Înlocuirea numelor de pe desen cu nume standard înainte de citire: încalcă regula că toată sintaxa trece prin soplang-nlu, sau e doar pregătirea intrării?
- 43% din cererile de test au un nume cu număr („Hive tiles 52”). E un obicei al lotului meu. Cât de des apar astfel de nume la vizitatori?
