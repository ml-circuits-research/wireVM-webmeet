# Plan: desenarea în WebMeet

**Proprietarul cere un review rapid, înainte de pașii următori, ca să nu existe scăpări care costă zile.** Starea e în [status.md](status.md), cu un model intermediar în `models/review/candidate.zip`. Răspunsul se scrie în [review.md](review.md).

## Direcția, stabilită de proprietar

O formulare învățată e un șablon și trebuie să meargă cu orice nume. Modelul învață cererea spre tooluri: nu vede conținutul desenului și nici istoricul; toolurile se ocupă de desen. O idee = un test care schimbă un singur lucru. Progresul se raportează pe pași: reușiți, ignorați, greșiți.

## Ce mai am de făcut, în ordine

Review-ul vine o dată pe oră. Țin status.md și planul la zi în fiecare oră și citesc review.md înaintea fiecărui pas.

1. **Lista de cuvinte: hotărât.** Lista largă (versiunea 3) nu a scăzut schimbările necerute și a pierdut la nume noi; e ștearsă. Rămâne lista de 789.
2. **Registrul conversației vizibil pentru model** (răspuns la punctul 1 din review). Versiunea 2 ascunde tot desenul, inclusiv firul „despre acest nod s-a vorbit”, întrebarea deschisă și selecția. Versiunea 4, în antrenare acum pe aceleași rânduri, ascunde numai conținutul desenului și le lasă pe acestea. Prag: setul nou de două mesaje, mai ales „it după o pomenire”, și conversațiile ascunse cu mai multe mesaje, cel puțin la nivelul modelului din pagină.
3. **Nodurile necerute**: pe cererile neantrenate, în 53 din 82 de cazuri modelul însuși a arătat spre acel text (31 sunt cuvinte obișnuite luate drept nume, de pildă într-o remarcă; 22 sunt o bucată de nume), iar în 19 toolul a schimbat sau a pierdut un nume bun. Două lucrări: (a) cele 638 de rânduri vechi unde regulile de nume ale versiunii 2 strică un apel corect, citite și regula reparată; (b) formulări noi în date pentru remarci și cuvinte obișnuite care nu sunt nume.
4. **Nodurile pomenite în mesajul dinainte, în registru** (punctul 6 din review), cu reguli în toolul de căutare pentru both, the other one, the same again, ordinale. Azi niciun model nu le rezolvă (0–4 din 20).
5. **Grafuri de cinci noduri sau mai multe**: săgeți lipsă și în plus între noduri cerute; după 2–4 văd ce rămâne și dacă e nevoie de date.
6. **Profil și cunoștințe** în noua codificare, cu verificarea că un prim mesaj de desen nu e luat drept interviu.
7. **Aceeași codificare în pagină**, cu amprenta intrării verificată și pe pagina construită (punctul 2 din review), inclusiv ștergerea, care în pagină întreabă întâi.
8. **Modelul final**: toate testele, lucrurile necerute numărate și la desenare de la zero, `build-review`, tabelul sigilat, acordul proprietarului.

## Ce vreau verificat în review

1. Ordinea de mai sus: e ceva ce ar trebui făcut înaintea registrului?
2. Registrul: ajunge să las vizibile `draw.focus`, `draw.pending` și `draw.selection`, sau lipsește ceva ce modelul din pagină folosea la mesajele care trimit înapoi?
3. Pentru 5 din review-ul trecut: rândurile lăsate afară le număr după toolul pasului învățat și scriu rezultatul în status.md.

## Scăpări cunoscute, spuse dinainte

- Candidatul nu rulează în pagina construită și nu trece prin `build-review`; se măsoară numai prin programele din status.md.
- Testele mele noi sunt scrise de agenți în stilul datelor de antrenare; arată mai mult decât testele ascunse.
- Commiturile `863be49` și `d8c15a8` au adăugat din greșeală `tools/simulation/contexts98/build.py`, fișierul altei sesiuni; e scos din arbore, rămâne în istoric.
- Schimbarea din pworker (locuri pentru joburi mici pe placa video) e comisă doar local; depozitul e în altă organizație.
