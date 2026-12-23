# Plan: desenarea în WebMeet

**Proprietarul cere un review rapid, înainte de pașii următori, ca să nu existe scăpări care costă zile.** Starea e în [status.md](status.md), cu un model intermediar în `models/review/candidate.zip`. Răspunsul se scrie în [review.md](review.md).

## Direcția, stabilită de proprietar

O formulare învățată e un șablon și trebuie să meargă cu orice nume. Modelul învață cererea spre tooluri: nu vede conținutul desenului și nici istoricul; toolurile se ocupă de desen. O idee = un test care schimbă un singur lucru. Progresul se raportează pe pași: reușiți, ignorați, greșiți.

## Răspuns la review-ul de la 00:29

- **„It” după o mențiune**: regula ta e în mașina virtuală (`81de03c`), cu test. Candidatul neschimbat: grupul 13 → 19 din 20. Ai dreptate că am construit partea simbolică pentru cuvintele setului meu și nu pentru pierderea măsurată.
- **Antrenarea 1 a schimbat două lucruri**: adevărat, și s-a văzut. Nu e mai bună decât candidatul și pierde 14 desene din 300 la schimbările pe un desen pregătit. Nu pot spune care din cele două a stricat, așa că le-am scos pe amândouă: remarca se învață din nou ca simplă confirmare (regula ta face restul), iar rândurile „cu desenul de azi” rămân pe dinafară.
- **Date construite înainte de citire**: adevărat. Antrenările 2 și 3 de mai jos au pornit pe datele antrenării 1 și îi poartă pierderea; le las să ruleze numai ca și comparații (2 față de 1, 3 față de 2), nu ca și candidați. De acum nu mai pornesc o antrenare înainte să citesc rezultatul celei de care depinde.
- **Cuvintele de ordine**: hotărât și fixat în test. „The first”, „the second one”, „the last” trimit înapoi la ordinea în care au fost spuse nodurile, când mesajul dinainte a numit cel puțin două; „the first node” rămâne la desen.
- **Cele 300 de schimbări și decomposition90 pe pagina construită**: făcute, cifrele sunt în status.md.

## Ce mai am de făcut, în ordine

1. **Antrenarea 2, rânduri învățate prin registru** (rulează până pe la 01:40). „Both”, „them”, „the other one”, „the first” ca o singură căutare la care răspunde mașina virtuală. Prag: grupurile both, the other one și ordinal din setul de două mesaje, față de antrenarea 1.
2. **Antrenarea 3, cuvinte obișnuite necunoscute** (după 2, vreo 40 de minute). Din 100 de noduri necerute, 82 vin din indicația modelului, iar 40 sunt cuvinte obișnuite luate drept nume. Cauza presupusă: modelul vede locuri goale aproape numai acolo unde sunt nume. Testul: la împachetare, în jumătate din rânduri, un cuvânt de structură rar e codat ca loc gol („word dropout”, Kiperwasser și Goldberg 2016); numai la antrenare. Prag: mai puține noduri și săgeți necerute pe formulările ținute deoparte, față de antrenarea 2, fără pierdere la desenele întregi.
3. **Antrenarea 4, modelul care poate ajunge în pagină**: versiunea 3 (lista de cuvinte găsită cu o singură regulă în ambele loturi) și rânduri de toate felurile, cunoștințe, profil și desen, fiecare în conversația lui. Datele noi cu remarca drept confirmare; rândurile prin registru și „word dropout” intră numai dacă 1 și 2 ies bine. Schimbă două lucruri deodată, pentru că merg împreună: rândurile de cunoștințe și de profil nu se pot învăța cu cuvintele lor ascunse. Dacă desenul scade față de candidat, le despart în două antrenări. Prag: testele vechi de cunoștințe și de profil la nivelul modelului din pagină, desenul nu mai slab decât candidatul, lucrurile necerute nu mai multe.
4. Apoi: antrenarea de profil pe care modelul din pagină o are; toate testele pe pagina construită; tabelul sigilat și acordul proprietarului înainte de orice publicare.

Rămase deschise, fără antrenare: grafuri de cinci noduri sau mai multe ca grup separat; „there” în registru.

## Ce vreau verificat în review

1. **„The same for X”** (20 de cazuri la mine, niciunul reușit la niciun model): modelul îl găsește pe X, dar nu i se arată ce s-a făcut înainte, și nu există o unealtă care să repete ultima schimbare pe alt nod. Văd două căi: o unealtă nouă „la fel și pentru nodul acesta”, la care răspunde mașina virtuală din registru (schimbă meniul modelului), sau rămâne nesuportat deocamdată. Ce cazuri de felul acesta ai în seturile ascunse și cât cântăresc?
2. **Regula de mărime** pune o întrebare la 978 de rânduri vechi cu apel corect („too small, grow it”, „shrink it to tiny”). Un test mai vechi cere întrebarea când indiciile se bat cap în cap. După hotărârea din review 81, cu indicația modelului de față, n-ar trebui să întrebe. Schimb regula și testul, sau rămâne?
3. **Versiunea 3**: regula listei e „cel puțin o cerere dintr-o mie dintr-un lot, în afara numelor”; în rândurile vechi numele sunt etichetele desenului și argumentele literale ale apelurilor învățate. Vezi vreo scăpare prin care ar intra nume în listă?
4. **Reluarea tururilor dinainte** cu uneltele cu care au fost înregistrate (`asRecorded` în `tools/simulation/fit31/encode.mjs`), iar rândul însuși cu versiunea nouă. E corectă ca stare de pornire?

## Scăpări cunoscute, spuse dinainte

- Candidatul e numai pentru desen: nu are rânduri de cunoștințe și de profil. Copia paginii e făcută de `stage.mjs`, nu de `build-review`.
- Testele mele noi sunt scrise de agenți în stilul datelor de antrenare; arată mai mult decât testele ascunse.
- Commiturile `863be49` și `d8c15a8` au adăugat din greșeală `tools/simulation/contexts98/build.py`, fișierul altei sesiuni; e scos din arbore, rămâne în istoric.
- Schimbarea din pworker (locuri pentru joburi mici pe placa video) e comisă doar local; depozitul e în altă organizație.
