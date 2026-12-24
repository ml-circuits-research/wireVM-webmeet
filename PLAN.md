# Plan: desenarea în WebMeet

Starea e în [status.md](status.md). Review-ul vine o dată pe oră în [review.md](review.md); îl citesc înaintea fiecărui pas și măsor ce spune, nu îl iau de bun.

## Hotărârile proprietarului, 24 decembrie

De la 04:45:

- Cuvintele de domeniu stau în unelte; mașina virtuală lucrează numai cu ce e generic în limbă și cu starea conversației. Golurile se pun unde analiza sintactică spune că e un nume. Regulile și listele nu se înmulțesc.

De la 09:25–09:50, răspunsuri la întrebările mele:

1. **Vocabularul**: rămâne versiunea 7. Sintaxa hotărăște ce e nume; cuvintele pe care modelul le cunoaște rămân la vedere.
2. **Profilul**: golurile rămân peste tot. Unealta de profil alege singură dimensiunea și scorul, cu un model mic sau cu cuvinte-cheie. E pentru demo; fără resurse mari.
3. **Publicarea**: un model care face mult mai multe lucruri bune și câteva greșeli se poate publica. Pragul adevărat: fără greșeli catastrofale (ștergeri necerute, noduri schimbate la întâmplare).
4. **Eșecurile sunt date lipsă**: agenți Opus 5.5 scriu cereri de felurile neacoperite; la modelul următor se vede dacă exact acele feluri scad. Filtre în unelte sunt bune pentru planuri aberante.
5. **Filtre simple și corecte în general, fără ghicit**, sunt binevenite și la alte operații decât ștergerea.

## Ce fac acum, în ordine

Citit (status.md): cele trei filtre din unelte aduc cel mai mult azi (modificări pe desen existent: 260 → 271 întregi din 300; cazuri distructive 17 → 10). Datele noi `conv-k` mișcă în direcția bună felurile vizate, dar pe total e egalitate la trei treceri, cu o scădere la conversațiile în două mesaje.

1. **Versiunea 7 cu `conv-k` la șapte treceri** (rulează): rămân câștigurile pe felurile vizate, e zgomot scăderea de la două mesaje? Dacă e cel puțin la nivelul versiunii 7, intră în locul de review.
2. **Vocabularul călătorește cu modelul.** Azi cuvintele vizibile se recalculează din cărțile uneltelor la fiecare rulare, deci orice cuvânt adăugat într-o unealtă schimbă pe tăcute ce vede un model deja antrenat. Le scriu în arhiva modelului la antrenare și le citesc de acolo la rulare; pachetele de antrenare cu vocabular diferit nu se mai pot amesteca.
3. **Alt rând de date pentru ce a ieșit la iveală**: liste „în ordine” fără săgeți necerute, al doilea mesaj cu „celălalt”, „al doilea dintre ele”, „it” după o săgeată tastată, ștergeri exact ale celor numite. Tot cu Opus 5.5, din descrieri de feluri.
4. **Profilul**: modelul alege doar unealta; unealta alege dimensiunea și scorul, cu ponderile de termeni care există în `models/profiling` (cuvinte-cheie pe dimensiune, învățate în decembrie). Efort mic, cum a cerut proprietarul.
5. **Modelul de propus**: versiunea 7, toate felurile de exemple, șapte treceri, cu filtrele. Public numai cu tabelul sigilat și acordul proprietarului pentru acel model.

## Ce vreau verificat în review

1. **Filtrele pe seturile ascunse**: versiunea 7 din locul de review, cu uneltele de după `ba24cba` (numele întreg are prioritate; o redenumire cere un nume). La mine nu strică niciun desen. Din cele 10 redenumiri greșite pe care le-ai numărat, câte mai rămân?
2. **Întrebarea după o căutare reușită** (rândul 1 din tabelul tău): n-am pus filtrul, fiindcă refuzul întrebării nu face și schimbarea. Dacă poți măsura ce face modelul după refuz, spune-mi.
3. **Golurile cărții de căutare** (rândul 4: „four from the right”, „in second place”, „the right-hand end”): le adaug după ce vocabularul călătorește cu modelul, altfel cuvintele noi schimbă ce vede modelul din loc.

## Scăpări cunoscute, spuse dinainte

- Antrenarea cu `conv-k` amestecă pachete făcute cu două seturi de cuvinte vizibile (opt cuvinte rare diferă); arhiva versiunii 7 din locul de review vede aceleași opt cuvinte altfel decât la antrenare. Efect măsurat: 5 exemple din 215.352.
- 116 exemple vechi învață „A → B” ca redenumire, iar altele ca săgeată. E o ambiguitate în date, nu am atins-o.
- „Fă la fel și pentru X” nu se poate învăța acum: modelul nu vede mesajul dinainte, iar mașina virtuală ține minte nodurile numite, nu și ultima operație.
- Ștergerea unei săgeți nu există ca operație învățată; filtrul o refuză și spune de ce. O ștergere greșită se poate anula din pagină („undo”).
- Testele mele sunt scrise de agenți în stilul datelor de antrenare și le-am citit eșecurile; măsura independentă sunt seturile ascunse.
