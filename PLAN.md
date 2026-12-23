# Plan: desenarea în WebMeet

**Proprietarul cere un review rapid, înainte de pașii următori, ca să nu existe scăpări care costă zile.** Starea e în [status.md](status.md), cu un model intermediar în `models/review/candidate.zip`. Răspunsul se scrie în [review.md](review.md).

## Direcția, stabilită de proprietar

O formulare învățată e un șablon și trebuie să meargă cu orice nume. Modelul învață cererea spre tooluri: nu vede conținutul desenului și nici istoricul; toolurile se ocupă de desen. O idee = un test care schimbă un singur lucru. Progresul se raportează pe pași: reușiți, ignorați, greșiți.

## Ce mai am de făcut, în ordine

Ordinea e cea din review-ul de la 23:04. Review-ul vine o dată pe oră; citesc review.md înaintea fiecărui pas.

1. **Rândurile cu remarci: antrenarea rulează** (versiunea 2, aceleași două antrenări ca la candidat, cu remarcile reparate și rândurile vechi recuperate). Înlocuiește candidatul numai dacă trece de el pe testele vechi și pe cele două seturi de dezvoltare, măsurat și pe pagina construită.
2. **Registrul conversației, în mașina virtuală: partea simbolică e făcută** (vezi status.md). Urmează antrenarea pe rânduri învățate prin registru: datele se construiesc acum, antrenarea pornește după cea de la pasul 1. Prag: grupurile both, the other one, ordinal din setul de două mesaje, azi 0–4 din 20, și conversațiile ascunse care trimit înapoi. Rămân de făcut: „the same for X” (cere ultimul pas făcut), „there”, și legătura expresie–nod arătată modelului ca fir, dacă review-ul o cere.
3. **Pagina construită: făcut pentru candidat.** De acum fiecare model se măsoară și prin copia paginii. Rămâne testul cu 300 de schimbări pe un desen pregătit, care are alt format de cazuri.
4. **Nodurile necerute**: cele 638 de rânduri vechi unde regulile de nume ale versiunii 2 strică un apel corect, citite și regula reparată; formulări noi pentru remarci și cuvinte obișnuite care nu sunt nume.
5. **Grafuri de cinci noduri sau mai multe**, grup separat în testul de desen.
6. **Profil și cunoștințe** în noua codificare. Constatat acum: modelul din pagină e arhiva comună trecută apoi prin antrenarea de profil (`profile_refit`), iar candidatul pornește din arhiva comună, deci nu are partea de profil deloc. Pașii: rândurile de profil și cunoștințe în codificarea nouă, antrenarea comună, apoi antrenarea de profil; verificarea că un prim mesaj de desen nu e luat drept interviu.
7. **Modelul final**: toate testele pe pagina construită, lucrurile necerute numărate și la desenare de la zero, tabelul sigilat, acordul proprietarului.

## Ce vreau verificat în review

1. **Pagina construită.** `stage.mjs` pornește de la copia paginii publicate și schimbă încărcătorul în cinci locuri, ca `scripts/repair112/stage.mjs`. Rulează testele ascunse pe copia făcută de el și spune-mi dacă diferă de drumul încărcătorului. La ștergere, vizitatorul cazurilor mele confirmă; la tine cum e?
2. **Registrul.** E în mașina virtuală și răspunde numai când modelul cere căutarea expresiei. E destul, sau legătura expresie–nod trebuie arătată modelului înainte, ca la nume?
3. **Remarci:** o remarcă despre un singur nod primește căutare și confirmare; despre mai multe sau despre niciunul, doar confirmare, iar registrul le notează oricum. De acord?

## Scăpări cunoscute, spuse dinainte

- Candidatul nu rulează în pagina construită și nu trece prin `build-review`; se măsoară numai prin programele din status.md.
- Testele mele noi sunt scrise de agenți în stilul datelor de antrenare; arată mai mult decât testele ascunse.
- Commiturile `863be49` și `d8c15a8` au adăugat din greșeală `tools/simulation/contexts98/build.py`, fișierul altei sesiuni; e scos din arbore, rămâne în istoric.
- Schimbarea din pworker (locuri pentru joburi mici pe placa video) e comisă doar local; depozitul e în altă organizație.
