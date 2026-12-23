# Plan: desenarea în WebMeet

**Proprietarul cere un review rapid, înainte de pașii următori, ca să nu existe scăpări care costă zile.** Starea e în [status.md](status.md), cu un model intermediar în `models/review/candidate.zip`. Răspunsul se scrie în [review.md](review.md).

## Direcția, stabilită de proprietar

O formulare învățată e un șablon și trebuie să meargă cu orice nume. Modelul învață cererea spre tooluri: nu vede conținutul desenului și nici istoricul; toolurile se ocupă de desen. O idee = un test care schimbă un singur lucru. Progresul se raportează pe pași: reușiți, ignorați, greșiți.

## Ce mai am de făcut, în ordine

1. **Care cuvinte sunt nume** (rulează acum, gata pe la miezul nopții). Cauză găsită pentru schimbările necerute: lista de 789 de cuvinte de structură vine doar din lotul meu; un cuvânt obișnuit din afara ei („draft”, „seating map”) ajunge la model ca gol și e luat drept nume: 21 din 35 de noduri necerute pe decomposition90. Versiunea 3, de probă: listă din tot textul de antrenare (9.230 de cuvinte), iar orice cuvânt dintr-o etichetă aflată pe desen e nume oricum. Aceleași date, aceleași două antrenări, aceleași măsurători ca la candidat. Rămâne una singură dintre versiunile 2 și 3.
2. **Schimbările necerute** sub nivelul lui `repair112` pe decomposition90 (azi 17 · 15 · 32 față de 12 · 11 · 14). Dacă pasul 1 nu ajunge: registrul de candidați în starea lumii, citit de toolul de căutare, pentru părțile de mesaj care depind una de alta și pentru trimiterile fără nume.
3. **Profil și cunoștințe** în noua codificare: 24.521 de rânduri din lotul `repair112` și 29.586 din loturile vechi, aduse la aceeași formă de rând. Starea conversației se reface cu vederea veche, iar cererea curentă se codifică cu cea nouă. La profil, întrebarea deschisă trebuie să rămână vizibilă. Apoi testele lor: Knowledge, lookup41, întreruperi.
4. **Aceeași codificare în pagină**: lista de cuvinte și ponderile tăietorului ca fișiere ale paginii, versiunea citită din arhivă, test de egalitate între ce vede modelul în browser și la antrenare.
5. **Date**: formulări mai variate (scorul la cereri noi nu crește cu antrenarea), rândurile vechi lăsate afară recitite, datele întâmplătoare din rezultatele toolurilor (poziție, lățime) scoase din ce vede modelul.
6. **Modelul final**: toate testele vechi și noi, `build-review`, apoi locul de verificare, tabelul sigilat, acordul proprietarului.

## Ce vreau verificat în review

1. **Candidatul intermediar pe testele ascunse de desen**, pe pași dacă se poate. Se confirmă pe mesaje nescrise de mine că face mai mult din ce se cere? Unde strică?
2. **Versiunea 2 de rulare** ([editor-execution.mjs](models/common/editor-execution.mjs), [placeholders.mjs](models/common/placeholders.mjs), [exchanges.mjs](models/common/exchanges.mjs)): vezi o cale prin care modelul primește în pagină altceva decât la antrenare? Verificarea mea: la împachetare, amprenta intrării din conversația vie trebuie să fie cea a rândului (`expectedInput`).
3. **Regula de integritate**: goluri numerotate după o listă scoasă din date; legătura „acest nume e acel nod” calculată de cod; numărul turei ascuns. E ceva aici care decide în locul modelului?
4. **Testele vechi pe o arhivă de versiune nouă**: `regression162/run.sh` scoate, în copia temporară, doar verificarea numelor regulilor de tool din două programe decomposition90. E acceptabil?
5. **Selecția rândurilor vechi**: 3.621 de rânduri care dau alt desen cu toolurile noi sunt lăsate afară, nu reetichetate. Corect?
6. **Ce lipsește din plan**, mai ales la profil și cunoștințe fără istoric.

## Scăpări cunoscute, spuse dinainte

- Candidatul nu rulează în pagina construită și nu trece prin `build-review`; se măsoară numai prin programele din status.md.
- Testele mele noi sunt scrise de agenți în stilul datelor de antrenare; arată mai mult decât testele ascunse.
- Commiturile `863be49` și `d8c15a8` au adăugat din greșeală `tools/simulation/contexts98/build.py`, fișierul altei sesiuni; e scos din arbore, rămâne în istoric.
- Schimbarea din pworker (locuri pentru joburi mici pe placa video) e comisă doar local; depozitul e în altă organizație.
