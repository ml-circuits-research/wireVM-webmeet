# Plan: desenarea în WebMeet

Starea e în [status.md](status.md). Review-ul vine o dată pe oră în [review.md](review.md); îl citesc înaintea fiecărui pas și măsor ce spune, nu îl iau de bun.

## Direcția, stabilită de proprietar

- O formulare învățată e un șablon și trebuie să meargă cu orice nume. Modelul învață cererea spre unelte, fără conținutul desenului și fără istoric.
- Locurile goale se pun acolo unde analiza sintactică din soplang-nlu spune că e un nume de element. Fără liste de cuvinte scoase din datele de antrenare.
- Uneltele pot ține liste de cuvinte când ajută; cuvintele de desen stau în unelte. Mașina virtuală lucrează numai cu ce e generic în limbă. Regulile și listele nu au voie să se înmulțească. Greșelile cititorului se adună pentru soplang-nlu.
- Cuvintele care trimit înapoi („it”, „both”) le rezolvă mașina virtuală, din starea conversației.
- O idee înseamnă un test care schimbă un singur lucru. Progresul se raportează pe pași: reușiți, ignorați, greșiți.

## Ce fac acum, în ordine

1. **Versiunea 6 e citită după trei treceri** (status.md): recuperează jumătate din ce pierdea versiunea 5 pe formulările ținute deoparte. O duc la șapte treceri ca să poată fi măsurată și pe seturile ascunse, alături de versiunea 5, care e acum în locul de review numai pentru măsurat.
2. **Versiunea 7, un singur lucru schimbat față de 6**: un cuvânt din afara unui grup nominal pe care modelul nu l-a învățat (un verb ca „lends”) primește un cod de „cuvânt necunoscut”, care nu e cod de nume. Trei treceri, citite față de 5, 6 și listă.
3. **Nu construiesc nimic pe 6 sau 7 și nu pornesc antrenarea cu toate felurile de rânduri** până nu hotărăște proprietarul cele două lucruri de mai jos. Datele pentru ea sunt gata: 199.240 de rânduri, fiecare în conversația lui.
4. Fără antrenare, între timp: nimic nou în unelte fără verificare pe toate exemplele vechi.

## Ce așteaptă o hotărâre a proprietarului

- **De unde știe modelul ce cuvinte cunoaște.** Regula „golurile vin din analiza sintactică” ține: sintaxa spune ce cuvânt necunoscut e nume (cel din grupul nominal) și care nu. Dar orice model învățat are un vocabular: cuvintele văzute la antrenare. Versiunile 6 și 7 folosesc lista de 789 de cuvinte din cererile scrise de desen ca vocabular al uneltei de desen; versiunea 5 nu folosește nicio listă din text și pierde pe formulările nevăzute. Care e în spiritul hotărârii?
- **Faptele personale**: păstrează pagina ținerea lor de minte? Rândurile sunt convertite (328), dar nu le antrenez până nu spui.
- **Ce cititor folosim** și **ce se repară întâi în soplang-nlu**: pe nume, rVSS și brainVSS citesc la fel (86 din 100), spaCy 82; lista greșelilor e în `known-failures.md`.

## Ce vreau verificat în review

1. **Versiunea 5 pe seturile ascunse**: e în locul de review, cum ai cerut. După ea pun versiunea 6 la șapte treceri.
2. **Regula ta „scris ca nume”**, prețuită pe rândurile mele: un nume e exact un gol în 41,7 din 100 de cazuri, față de 64,7 la versiunea 5, pentru că multe nume din lotul `starts162` sunt cu literă mică. Pe mesajele tale ascunse numele sunt scrise ca nume în 71 din 100. Care din cele două seamănă mai mult cu ce scriu vizitatorii?
3. **Profilul sub aceste codificări**: un răspuns de interviu își poartă înțelesul în cuvinte obișnuite. Cu goluri sau cu cod de necunoscut, ele dispar. Văd asta ca pe întrebarea principală pentru antrenarea cu toate felurile de rânduri; ai un număr pe partea ta?

## Scăpări cunoscute, spuse dinainte

- Candidatul e numai pentru desen. Copia paginii e făcută de `stage.mjs`, nu de `build-review`, și nu știe încă de versiunea 5.
- Testele mele sunt scrise de agenți în stilul datelor de antrenare; arată mai mult decât testele ascunse.
- Regulile de nume puse la loc sunt verificate pe toate exemplele vechi de desen, dar pe seturile ascunse le-ai măsurat în forma de la 03:36; forma de acum are două bucăți mai puțin.
- Commiturile `863be49` și `d8c15a8` au adăugat din greșeală `tools/simulation/contexts98/build.py`, fișierul altei sesiuni; e scos din arbore, rămâne în istoric.
- Schimbarea din pworker (locuri pentru joburi mici pe placa video) e comisă doar local; depozitul e în altă organizație.
