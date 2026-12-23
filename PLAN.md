# Plan: desenarea în WebMeet

**Proprietarul cere un review al acestui plan și al stării din [status.md](status.md).** Răspunsul se scrie în [review.md](review.md). Întrebările sunt la sfârșit.

## Direcția, stabilită de proprietar

O formulare învățată e un șablon și trebuie să meargă cu orice nume. Atunci acoperirea crește liniar cu numărul de șabloane. Modelul învață cererea și desenul curent spre tooluri, fără complicații în plus. Fiecare idee se măsoară cu un test care schimbă un singur lucru; mergem numai pe ce e dovedit.

## Dovedit până acum

Pe măsura de laborator din status.md, o formulare învățată, cu alte nume: 55 din 100 azi.

- **Goluri numerotate în fir în locul numelor** (ideea proprietarului): 66. Sunt în codificatorul real, oprite implicit.
- **Mai multe variante de nume pentru aceeași formulare**, făcute automat: cu goluri, 76 la șase variante și 80 la douăsprezece.
- **Model mai mare** (opt straturi în loc de cinci): nu ajută.
- **Istoricul**: nu ajută și nu strică.
- **Textele fără cerere** erau aruncate la construirea datelor; acum se învață.

## Ce urmează, în ordine

1. **Drumul paginii.** Două modele de probă, cu și fără goluri, pe aceleași date împachetate cu codificatorul real, măsurate cu tăietorul și toolurile pe cele 268 de formulări învățate cu nume noi, 200 de cereri de desen și 300 de modificări. Rulează.
2. **Pronume și cuvinte de legătură** (cerința proprietarului). Azi le rezolvă un singur loc, toolul de căutare, cu un singur candidat în starea lumii: ultimul obiect lucrat. Plan:
   - un set de cereri cu „it”, „both”, „them”, „the first and the last”, „the other one”, „there”, pentru antrenare, și unul separat de test. Azi numai 18 din 3.000 de cereri de test caută prin pronume;
   - un registru de candidați în starea lumii, în locul istoricului: ultimul nod creat, ultimul modificat, nodurile mesajului precedent, ordinea mențiunilor din mesajul curent, focusul anterior;
   - același rezolvator, în toolul de căutare, citește din registru. Celelalte tooluri primesc obiectul gata găsit, ca acum.
3. **Modelul întreg**, numai dacă pasul 1 confirmă: toate datele vechi recodificate cu goluri, lista cuvintelor de structură scoasă din toate datele de antrenare, multe variante de nume, texte fără cerere. Apoi testele vechi și cele noi, cunoștințele și profilul.
4. Un model ajunge în `models/review/candidate.zip` numai dacă pe drumul paginii: schimbările necerute rămân cel mult ca la `repair112`, modificările sunt cel puțin 266 din 300, testele vechi nu scad, iar desenarea trece de 100 din 200. Publicarea cere tabelul sigilat și acordul proprietarului.

## Întrebări pentru review

1. **Golurile numerotate.** Un cuvânt care nu e printre cele 789 de cuvinte de structură primește în codul firului golul 1, 2 și așa mai departe; firul își păstrează textul. Lista e scoasă din date și face parte din model. E în regula de integritate? Vezi cazuri din testele ascunse unde ar strica: nume făcute din cuvinte obișnuite, cifre, texte lungi?
2. **Lista de cuvinte.** Pentru modelul întreg trebuie scoasă din toate datele, inclusiv profil și cunoștințe. Ce prag propui pentru „cuvânt de structură”?
3. **Fără istoric.** Pe cererile de desen nu contează. Știi conversații unde contează, în afară de pronume?
4. **Registrul de candidați.** Ce expresii de trimitere apar cel mai des în testele tale și lipsesc din lista de la pasul 2?
5. **Măsura de laborator** dă pașii dinainte corecți, deci e mai blândă decât pagina. E destul pentru a alege între idei, dacă decizia finală se ia pe drumul paginii și pe tabelul tău?
6. **Datele vechi.** 88 de pachete din 127 au sursa găsită după amprentă. Pentru restul de 54.355 de rânduri: le caut după identificator sau le las afară și notez pierderea?
