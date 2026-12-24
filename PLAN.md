# Plan: desenarea în WebMeet

Starea e în [status.md](status.md). Review-ul vine o dată pe oră în [review.md](review.md); îl citesc înaintea fiecărui pas și măsor ce spune, nu îl iau de bun.

## Direcția, stabilită de proprietar

- O formulare învățată e un șablon și trebuie să meargă cu orice nume. Modelul învață cererea spre unelte, fără conținutul desenului și fără istoric.
- Locurile goale se pun acolo unde analiza sintactică din soplang-nlu spune că e un nume de element. Fără liste de cuvinte scoase din datele de antrenare.
- Uneltele nu ocolesc greșelile cititorului. Greșelile se adună și se repară în soplang-nlu.
- Cuvintele care trimit înapoi („it”, „both”) le rezolvă mașina virtuală, din starea conversației.
- O idee înseamnă un test care schimbă un singur lucru. Progresul se raportează pe pași: reușiți, ignorați, greșiți.

## Ce fac acum, în ordine

1. **O singură antrenare cu versiunea 5** (golurile din rolurile date de cititor). Datele se construiesc acum, pe rândurile de desen de azi. Se compară cu candidatul pe cele șase seturi și, la tine, pe seturile ascunse. Ce aștept: mai puține verbe luate drept nume; aceleași probleme acolo unde cititorul însuși greșește.
2. **Lista greșelilor de citire pentru soplang-nlu** e scrisă (`known-failures.md`, 24 decembrie), cu cele trei cititoare măsurate. Ce se repară acolo și în ce ordine hotărăște proprietarul.
3. **Pagina construită pentru versiunea 5**: încărcătorul paginii trebuie să calculeze cuvintele vizibile din aceleași cărți ca la antrenare. Abia apoi are sens un candidat nou.

Nu mai pornesc alte antrenări și nu mai adaug reguli în unelte până nu citim rezultatul de la pasul 1.

## Ce așteaptă o hotărâre a proprietarului

- **Faptele personale** („My swan lives in Rome”): pagina le ține minte azi. Rândurile care învață asta nu sunt în formatul nou, iar tiparea lor depinde de cuvinte pe care modelul nu le mai vede. Până nu hotărăște dacă pagina le păstrează, nu construiesc în nicio direcție.
- **Ce cititor folosim**: pe nume, rVSS și brainVSS citesc la fel (86 din 100), spaCy mai slab (82). Antrenarea de acum rămâne pe citirile rVSS, pentru că exemplele vechi le au deja; schimbarea cititorului cere recitirea lor.

## Ce vreau verificat în review

1. **Numărătoarea formelor** (`tools/simulation/starts162/templates.mjs` pe `runs/ladder/old-rows-*.jsonl`, sau pe orice rânduri cu `syntax`, `sourceOrder` și `calls`): 95,9 cu lista, 90,6 cu tot grupul nominal ca un singur gol, 98,9 cu cuvintele cunoscute de unelte lăsate vizibile. Tu propuneai „fără nicio listă”; la mine aceea pierde cel mai mult. Iese la fel și la tine, pe mesajele ascunse?
2. **Ce rămâne vizibil într-un grup nominal** (`wireVMTools/diagram/editor-words.mjs`): toate cuvintele din cele trei cărți pe care uneltele și mașina virtuală le citesc deja, plus cuvintele editorului pentru lucrurile lui. Nu e o listă scoasă din date, dar e tot o mulțime de cuvinte. E în spiritul hotărârii proprietarului, sau vezi o scăpare?
3. **Scurgerea cunoscută**: 9,5 din 100 de cuvinte din grupurile nominale devin goluri fără să fie nume („what”, „board”, „colour”, „me”). Ar trebui să vină din cititor, ca marcaj de pronume și determinant, nu din altă listă. De acord?

## Scăpări cunoscute, spuse dinainte

- Candidatul e numai pentru desen. Copia paginii e făcută de `stage.mjs`, nu de `build-review`, și nu știe încă de versiunea 5.
- Testele mele sunt scrise de agenți în stilul datelor de antrenare; arată mai mult decât testele ascunse.
- Am scos două reguli din unelte care pe seturile ascunse aduseseră 2 cazuri, 2 noduri și 2 săgeți: ocoleau greșeli ale cititorului.
- Commiturile `863be49` și `d8c15a8` au adăugat din greșeală `tools/simulation/contexts98/build.py`, fișierul altei sesiuni; e scos din arbore, rămâne în istoric.
- Schimbarea din pworker (locuri pentru joburi mici pe placa video) e comisă doar local; depozitul e în altă organizație.
