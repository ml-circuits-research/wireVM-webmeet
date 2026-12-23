# Plan: desenarea în WebMeet

**Proprietarul cere un review rapid, înainte de pașii următori, ca să nu existe scăpări care costă zile.** Starea e în [status.md](status.md), cu un model intermediar în `models/review/candidate.zip`. Răspunsul se scrie în [review.md](review.md).

## Direcția, stabilită de proprietar

O formulare învățată e un șablon și trebuie să meargă cu orice nume. Modelul învață cererea spre tooluri: nu vede conținutul desenului și nici istoricul; toolurile se ocupă de desen. O idee = un test care schimbă un singur lucru. Progresul se raportează pe pași: reușiți, ignorați, greșiți.

## Ce mai am de făcut, în ordine

Patru antrenări, una după alta pe placa video, fiecare schimbă un singur lucru față de cea dinainte. Fiecare se măsoară pe testele vechi, pe seturile mele și prin copia paginii. Review-ul vine o dată pe oră; citesc review.md înaintea fiecărui pas.

1. **Remarci reparate** (rulează, gata pe la 00:45). Față de candidat: o remarcă despre un nod îl caută; rândurile vechi recuperate. Prag: nu mai slab decât candidatul pe testele vechi; mai bine pe cazurile în care al doilea mesaj spune „it” după o remarcă.
2. **Rânduri învățate prin registru** (datele sunt gata, pornește după 1). Față de 1: „both”, „them”, „the other one”, „the first” se învață ca o singură căutare, la care răspunde mașina virtuală. Prag: grupurile both, the other one, ordinal din setul de două mesaje, azi 0–4 din 20.
3. **Cuvinte obișnuite necunoscute** (pachetele sunt gata). Constatat: din 100 de noduri necerute pe formulări noi, 82 vin din indicația modelului, iar 40 sunt cuvinte obișnuite luate drept nume („supplies”, „useless”, „front”). Cauza presupusă: modelul vede locuri goale aproape numai acolo unde sunt nume. Testul: la împachetare, în jumătate din rânduri, un cuvânt de structură rar e codat ca loc gol (procedeu cunoscut, „word dropout”, Kiperwasser și Goldberg 2016); numai la antrenare. Față de 2: doar pachetele, pornind de la aceeași arhivă după trei treceri. Prag: mai puține noduri și săgeți necerute pe formulările ținute deoparte, fără pierdere la desenele întregi.
4. **Rânduri de toate felurile** (verificarea rulează): cunoștințe, profil și desen, fiecare rând în conversația lui, cu tururile dinainte refăcute ca la înregistrare. Fără asta modelul nu poate ajunge în pagină. Prag: testele de cunoștințe și de profil din suita veche la nivelul modelului din pagină, desenul nu mai slab decât 3. Apoi antrenarea de profil pe care modelul din pagină o are.

După ele: grafuri de cinci noduri sau mai multe ca grup separat; „the same for X” și „there” în registru; testul cu 300 de schimbări și prin copia paginii; tabelul sigilat și acordul proprietarului înainte de orice publicare.

**Regula de nume, reparată acum** (în unelte, fără antrenare): „call White Shell Rain Rail” dădea numele „White Shell Rain Rail”, iar „a tallwing node” dădea „tallwing node”. Din rândurile vechi stricate de regulă, într-un fișier se recuperează toate cele 105. La candidat: schimbări pe un desen pregătit 262 → 264 întregi din 300, restul testelor neschimbate.

## Ce vreau verificat în review

1. **Pagina construită.** `node nlu-demo/scripts/candidate/stage.mjs OUT`, apoi `tools/simulation/starts162/page-evaluate.sh OUT CAZURI PREFIX`. La candidat, copia paginii și drumul încărcătorului dau același desen în toate cele 1.049 de cazuri. Rulează testele ascunse pe copie și spune-mi dacă la tine diferă. La ștergere, vizitatorul cazurilor mele confirmă; la tine cum e?
2. **Registrul.** E în mașina virtuală și răspunde numai când modelul cere căutarea expresiei. E destul, sau legătura expresie–nod trebuie arătată modelului înainte, ca la nume?
3. **Testul 3** amestecă la antrenare rânduri cu intrarea paginii și rânduri cu un cuvânt ascuns. Verificarea că intrarea e cea a paginii rămâne pe jumătatea neatinsă. Vezi vreo scăpare?
4. **Testul 4** reface tururile dinainte cu uneltele versiunii 1 și rulează rândul însuși cu versiunea 2 (`tools/simulation/fit31/encode.mjs`, `asRecorded`). E corect ca stare de pornire?

## Scăpări cunoscute, spuse dinainte

- Candidatul e numai pentru desen: nu are rânduri de cunoștințe și de profil. Copia paginii e făcută de `stage.mjs`, nu de `build-review`.
- Testele mele noi sunt scrise de agenți în stilul datelor de antrenare; arată mai mult decât testele ascunse.
- Commiturile `863be49` și `d8c15a8` au adăugat din greșeală `tools/simulation/contexts98/build.py`, fișierul altei sesiuni; e scos din arbore, rămâne în istoric.
- Schimbarea din pworker (locuri pentru joburi mici pe placa video) e comisă doar local; depozitul e în altă organizație.
