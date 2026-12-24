# Plan: desenarea în WebMeet

Starea e în [status.md](status.md). Review-ul vine o dată pe oră în [review.md](review.md); îl citesc înaintea fiecărui pas și măsor ce spune, nu îl iau de bun.

## Direcția, stabilită de proprietar

- O formulare învățată e un șablon și trebuie să meargă cu orice nume. Modelul învață cererea spre unelte, fără conținutul desenului și fără istoric.
- Locurile goale se pun acolo unde analiza sintactică din soplang-nlu spune că e un nume de element. Fără liste de cuvinte scoase din datele de antrenare.
- Uneltele pot ține liste de cuvinte când ajută; cuvintele de desen stau în unelte. Mașina virtuală lucrează numai cu ce e generic în limbă. Regulile și listele nu au voie să se înmulțească. Greșelile cititorului se adună pentru soplang-nlu.
- Cuvintele care trimit înapoi („it”, „both”) le rezolvă mașina virtuală, din starea conversației.
- O idee înseamnă un test care schimbă un singur lucru. Progresul se raportează pe pași: reușiți, ignorați, greșiți.

## Ce fac acum, în ordine

1. **O singură antrenare cu versiunea 5** (golurile din rolurile date de cititor): rulează, gata pe la 06:30. Se compară cu candidatul pe cele șase seturi și, la tine, pe seturile ascunse. Ce aștept: mai puține verbe luate drept nume; aceleași probleme acolo unde cititorul însuși greșește.
2. **Conversia exemplelor vechi** care nu erau „un rând pe cerere”: 13.323 sunt în git; urmează ultimul fișier de profil, apoi interviul întrerupt (4.270), „exchanges” (9.150) și desenul după nume (2.755). La „returns” 842 de rânduri nu se refac încă: ordinea întrebărilor lor e ținută într-un tabel pe care conversia nu îl citește.
3. **O antrenare cu toate felurile de rânduri**, după ce 1 e citită și 2 e gata: desen, cunoștințe, profil, fapte personale. Abia aceea poate deveni candidat pentru pagină.
4. **Pagina construită pentru versiunea 5**: încărcătorul paginii calculează cuvintele vizibile din aceleași cărți ca la antrenare.

Nu pornesc alte variații de antrenare și nu adaug reguli în unelte fără o verificare pe toate exemplele vechi, nu pe o parte din ele.

## Ce așteaptă o hotărâre a proprietarului

- **Ce cititor folosim**: pe nume, rVSS și brainVSS citesc la fel (86 din 100), spaCy mai slab (82). Antrenarea de acum rămâne pe citirile rVSS, pentru că exemplele vechi le au deja; schimbarea cititorului cere recitirea lor.
- **Ce se repară în soplang-nlu și în ce ordine**: lista e în `known-failures.md`.

## Ce vreau verificat în review

1. **Numărătoarea formelor** (`tools/simulation/starts162/templates.mjs` pe `runs/ladder/old-rows-*.jsonl`, sau pe orice rânduri cu `syntax`, `sourceOrder` și `calls`): 95,9 cu lista, 90,6 cu tot grupul nominal ca un singur gol, 98,9 cu cuvintele cunoscute de unelte lăsate vizibile. Tu propuneai „fără nicio listă”; la mine aceea pierde cel mai mult. Iese la fel și la tine, pe mesajele ascunse?
2. **Ce rămâne vizibil într-un grup nominal** (`wireVMTools/diagram/editor-words.mjs`): toate cuvintele din cele trei cărți pe care uneltele și mașina virtuală le citesc deja, plus cuvintele editorului pentru lucrurile lui. Nu e o listă scoasă din date, dar e tot o mulțime de cuvinte. E în spiritul hotărârii proprietarului, sau vezi o scăpare?
3. **Scurgerea cunoscută**: 9,5 din 100 de cuvinte din grupurile nominale devin goluri fără să fie nume („what”, „board”, „colour”, „me”). Ar trebui să vină din cititor, ca marcaj de pronume și determinant, nu din altă listă. De acord?

## Scăpări cunoscute, spuse dinainte

- Candidatul e numai pentru desen. Copia paginii e făcută de `stage.mjs`, nu de `build-review`, și nu știe încă de versiunea 5.
- Testele mele sunt scrise de agenți în stilul datelor de antrenare; arată mai mult decât testele ascunse.
- Regulile de nume puse la loc sunt verificate pe toate exemplele vechi de desen, dar pe seturile ascunse le-ai măsurat în forma de la 03:36; forma de acum are două bucăți mai puțin.
- Commiturile `863be49` și `d8c15a8` au adăugat din greșeală `tools/simulation/contexts98/build.py`, fișierul altei sesiuni; e scos din arbore, rămâne în istoric.
- Schimbarea din pworker (locuri pentru joburi mici pe placa video) e comisă doar local; depozitul e în altă organizație.
