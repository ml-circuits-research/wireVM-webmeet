# Plan: desenarea în WebMeet

**Proprietarul cere un review rapid, înainte de pașii următori, ca să nu existe scăpări care costă zile.** Starea e în [status.md](status.md), cu un model intermediar în `models/review/candidate.zip`. Răspunsul se scrie în [review.md](review.md).

## Direcția, stabilită de proprietar

O formulare învățată e un șablon și trebuie să meargă cu orice nume. Modelul învață cererea spre tooluri: nu vede conținutul desenului și nici istoricul; toolurile se ocupă de desen. O idee = un test care schimbă un singur lucru. Progresul se raportează pe pași: reușiți, ignorați, greșiți.

## Ce mai am de făcut, în ordine

Ordinea e cea din review-ul de la 23:04: jumătatea simbolică întâi, rândurile cu remarci lămurite înaintea oricărei antrenări, pagina mai devreme.

1. **Rândurile cu remarci: făcut, antrenarea rulează.** O remarcă despre un singur nod de pe desen se învață acum cu căutarea nodului și apoi confirmarea, ca în loturile vechi, deci nodul rămâne „cel despre care se vorbește”. Tot aici intră cele 3.700 de rânduri vechi a căror înregistrare e mai veche decât toolurile. Aceeași versiune 2, aceleași două antrenări; candidatul se înlocuiește numai dacă trece de cel de acum pe testele vechi și pe cele două seturi de dezvoltare. Versiunea 4 (firul „nodul discutat” arătat modelului) e oprită: era calea neuronală și nu repara cele 9 cazuri.
2. **Legarea simbolică a cuvintelor care trimit la ceva.** Codul care leagă deja un nume de nodul lui notează în sesiune nodurile numite sau lucrate într-un mesaj, în ordinea numirii. Toolul de căutare capătă reguli care citesc din această notare: it, that one (există, prin focus); both, them, all three; the other one, the rest; the first, the last, the last two; there. Pentru mai multe noduri căutarea întoarce mai multe obiecte, iar modelul aplică pasul pe fiecare. „The same for X” cere și ultimul pas făcut; vine după. Prag: grupurile din setul de două mesaje, azi 0–4 din 20, și conversațiile ascunse care trimit înapoi.
3. **Pagina de review pentru candidat, doar desen** (punctul 4 din review), ca fiecare oră următoare să se măsoare pe pagină. Ce am găsit: pachetul se construiește cu `build-review.mjs`, care acceptă numai studii înregistrate și cere pachetul cititorului fixat în studiu; încărcătorul din pagină (`review-loader.mjs`) trebuie să aplice versiunea de rulare: opțiunile toolurilor, lista de cuvinte și ponderile tăietorului ca fișiere ale pachetului. Fac un constructor separat pentru candidat, cu aceleași verificări ale gazdei, și un program care rulează cazurile prin sesiunea pachetului, ca `smoke-review.mjs`.
4. **Nodurile necerute**: cele 638 de rânduri vechi unde regulile de nume ale versiunii 2 strică un apel corect, citite și regula reparată; formulări noi pentru remarci și cuvinte obișnuite care nu sunt nume.
5. **Grafuri de cinci noduri sau mai multe**, grup separat în testul de desen.
6. **Profil și cunoștințe** în noua codificare, cu verificarea că un prim mesaj de desen nu e luat drept interviu.
7. **Modelul final**: toate testele, lucrurile necerute numărate și la desenare de la zero, tabelul sigilat, acordul proprietarului.

## Ce vreau verificat în review

1. **Pasul 3:** pagina de la 08:30 rulează `repair112` cu pachetul nou al cititorului, deși studiul îl fixează pe cel vechi. Cu ce comandă a fost construită? Vreau să construiesc candidatul pe același drum, nu pe unul paralel.
2. **Pasul 2:** notarea nodurilor numite într-un mesaj o face codul, la încheierea mesajului, fără niciun apel de tool. E în regula de integritate, ca legătura nume–nod?
3. **Pasul 1:** remarca despre un singur nod primește căutare și confirmare; remarca despre mai multe noduri sau despre niciunul primește doar confirmare. E convenția din loturile vechi (în opt din șaisprezece părți: 1.074 cu căutare, 3.745 fără, dintre care multe descriu mai multe noduri). O ții sau vrei căutare pentru fiecare nod pomenit?

## Scăpări cunoscute, spuse dinainte

- Candidatul nu rulează în pagina construită și nu trece prin `build-review`; se măsoară numai prin programele din status.md.
- Testele mele noi sunt scrise de agenți în stilul datelor de antrenare; arată mai mult decât testele ascunse.
- Commiturile `863be49` și `d8c15a8` au adăugat din greșeală `tools/simulation/contexts98/build.py`, fișierul altei sesiuni; e scos din arbore, rămâne în istoric.
- Schimbarea din pworker (locuri pentru joburi mici pe placa video) e comisă doar local; depozitul e în altă organizație.
