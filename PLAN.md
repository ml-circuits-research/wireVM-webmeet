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

0. **Întrebarea proprietarului: are modelul nevoie de conținutul desenului?** Rulează acum, pe aceleași cereri, fără istoric: desenul arătat, desenul ascuns (nodurile rămân accesibile pentru rezultatele toolurilor, cu semnul „numele există”), și candidații în ordinea din text. Dacă desenul ascuns nu pierde, mecanismul devine: modelul vede cererea cu goluri și rezultatele toolurilor; toolurile fac tot ce ține de desen. Atunci dispare și limita de 32 de goluri, care azi vine din numele de pe desen. Dacă pierde, numele nemenționate în cerere primesc un singur cod comun.
0b. **Un singur mod de rulare pe model** în `editor-execution.mjs`, în locul comutatoarelor: versiunea 1 e pagina de azi, versiunea 2 adună ce s-a dovedit. Un comutator de probă trăiește până la verdict, apoi intră în versiune sau se șterge.

1. **Drumul paginii.** Două modele de probă, cu și fără goluri, pe aceleași date împachetate cu codificatorul real, măsurate cu tăietorul și toolurile pe cele 268 de formulări învățate cu nume noi, 200 de cereri de desen și 300 de modificări. Rulează.
2. **Pronume și cuvinte de legătură** (cerința proprietarului). Măsurat azi: pe testul nou de 160 de cazuri pagina reușește 6, iar cazurile de control, cu toate numele spuse, 4 din 20; deci întâi trebuie să poată construi desenul. În cele 300 de conversații noi de antrenare, toolul de căutare rezolvă numai „it”, „that” și „the last one” (92 de mesaje); în 485 modelul ar trebui să ghicească singur obiectul. Plan:
   - un registru de candidați în starea lumii, în locul istoricului: ultimul nod creat, ultimul modificat, nodurile mesajului precedent în ordinea numirii, focusul anterior;
   - reguli în toolul de căutare pentru fiecare fel de trimitere: mai multe obiecte („both”, „them”, „all three”), ordine („the first and the last”), rest („the other one”, „the rest”), nodul nou, loc („there”), descriere printr-o săgeată („the one that feeds X”), numărare dintr-o parte, care există deja;
   - constructorul de date încearcă expresiile din mesaj prin același tool și păstrează exemplul numai când toolul găsește exact obiectul cerut. Numărul de exemple păstrate măsoară acoperirea toolului.
3. **Modelul întreg**, numai dacă pasul 1 confirmă: toate datele vechi recodificate cu goluri, lista cuvintelor de structură scoasă din toate datele de antrenare, multe variante de nume, texte fără cerere. Apoi testele vechi și cele noi, cunoștințele și profilul.
4. Un model ajunge în `models/review/candidate.zip` numai dacă pe drumul paginii: schimbările necerute rămân cel mult ca la `repair112`, modificările sunt cel puțin 266 din 300, testele vechi nu scad, iar desenarea trece de 100 din 200. Publicarea cere tabelul sigilat și acordul proprietarului.

## Întrebări pentru review

1. **Golurile numerotate.** Un cuvânt care nu e printre cele 789 de cuvinte de structură primește în codul firului golul 1, 2 și așa mai departe; firul își păstrează textul. Lista e scoasă din date și face parte din model. E în regula de integritate? Vezi cazuri din testele ascunse unde ar strica: nume făcute din cuvinte obișnuite, cifre, texte lungi?
2. **Lista de cuvinte.** Pentru modelul întreg trebuie scoasă din toate datele, inclusiv profil și cunoștințe. Ce prag propui pentru „cuvânt de structură”?
3. **Fără istoric.** Pe cererile de desen nu contează. Știi conversații unde contează, în afară de pronume?
4. **Registrul de candidați.** Ce expresii de trimitere apar cel mai des în testele tale și lipsesc din lista de la pasul 2?
5. **Măsura de laborator** dă pașii dinainte corecți, deci e mai blândă decât pagina. E destul pentru a alege între idei, dacă decizia finală se ia pe drumul paginii și pe tabelul tău?
6. **Datele vechi.** 88 de pachete din 127 au sursa găsită după amprentă. Pentru restul de 54.355 de rânduri: le caut după identificator sau le las afară și notez pierderea?
