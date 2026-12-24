# Plan: desenarea în WebMeet

Starea e în [status.md](status.md). Review-ul vine o dată pe oră în [review.md](review.md); îl citesc înaintea fiecărui pas și măsor ce spune, nu îl iau de bun.

## Hotărârile proprietarului, 24 decembrie

- **04:45.** Cuvintele de domeniu stau în unelte; mașina virtuală lucrează numai cu ce e generic în limbă și cu starea conversației. Golurile se pun unde analiza sintactică spune că e un nume. Regulile și listele nu se înmulțesc.
- **09:25–09:50.** Rămâne versiunea 7. Un model care face mult mai multe lucruri bune și câteva greșeli se poate publica; pragul adevărat e să nu strice: fără ștergeri necerute, fără noduri schimbate la întâmplare. Eșecurile sunt date lipsă: agenți Opus 5.5 scriu cereri de felurile neacoperite. Filtre simple, corecte în general și fără ghicit, sunt binevenite în unelte.
- **10:35, prin review.** Răspunsul spune ce nod numit a rămas neatins.
- **11:00–11:40.** Profilul e pentru demo: superficial la validare, vizibil la efecte; pagina spune că e minim antrenat și nevalidat. Golurile rămân; unealta de profil alege singură scoruri, cu cuvinte-cheie și cu corelații între dimensiuni. Mai important e desenul.
- **12:25.** Publică acum, perfect sau nu; nimic nou înainte de publicare. Reparațiile vin după. **Făcut la 12:34**: wireVSS `starts162` e pe pagină.

## Ce urmează, în ordine

1. **Săgeata desenată a doua oară.** La „Remove the arrow between A and B” ștergerea nodului e refuzată corect, dar modelul mai cere și o săgeată, care se desenează peste cea existentă. Filtru în unealta de săgeți: o săgeată care există deja între aceleași două noduri nu se mai desenează, afară de cazul în care cererea cere încă una. Verific pe toate exemplele învățate de săgeți.
2. **Nota „I did nothing for X”** apare și la o remarcă sau la o întrebare despre nod (12 din 30 pe seturile ascunse, după review). O scot acolo unde mesajul nu cere nimic pentru nod.
3. **Filtrul „It stays.”** nu închide cele 2 cazuri ascunse: mesajele cer ceva și pentru alt nod. Îl lărgesc numai dacă rămâne fără ghicit.
4. **Antrenarea finală** (pe GPU): cu `conv-n` și rândurile reparate, șapte treceri. Dacă e mai bună pe aceleași seturi, al doilea release.
5. **Faptele personale despre un animal** („My nightingale lives in Rome.”: 76 față de 108 din 124). Animalul ajunge gol ca un nume. Exemple noi sau un filtru în unealta de fapte (valoarea unui fapt nu e verbul propoziției).
6. **Cuvinte necunoscute și sinonime.** Număr întâi ce cuvinte fără vector apar în cazurile greșite. Valorile (culori, forme, mărimi) merg în cărțile uneltelor. Verbele și expresiile merg ca listă de acoperit către Opus 5.5, care scrie conversații întregi cu ele. Înlocuirea mecanică din dicționar o măsor separat, ca ipoteză, cu o singură antrenare.
7. **Abținerea unde modelul e nesigur.** Pașii greșiți stau unde probabilitatea deciziilor e mică (mediană 0,74 față de 0,994 la pașii buni). De încercat: sub un prag, partea de mesaj nu se execută și răspunsul o spune.

## Ce vreau verificat în review

1. **Modelul de pe pagină** (`d6169b05…`, în locul de review): tabelul pe seturile ascunse și pe cele 72 de cereri de ștergere, cu uneltele de la `63e98ed`. A fost publicat înaintea acestui tabel, la cererea proprietarului.
2. **Pagina publică**: ce vede un vizitator la desen, la cunoștințe, la profil.
3. **Efectele de profil** sunt scoruri ale uneltei, nu ale modelului; la măsurătoarea de profil se numără separat.

## Scăpări cunoscute, spuse dinainte

- Ștergeri necerute rămân unde propoziția nu contrazice nimic: cererea voia o culoare sau o săgeată și modelul șterge. Le tratez ca date lipsă.
- Golurile cărții de căutare găsite de review („four from the right”, „in second place”, „the right-hand end”): trei cazuri ascunse, neînchise.
- Ștergerea unei săgeți și „fă la fel și pentru X” nu sunt învățate: prima nu există ca operație învățată, a doua cere ca mașina virtuală să țină minte ultima operație.
- 116 exemple vechi învață „A → B” ca redenumire, altele ca săgeată; ambiguitatea e în date.
- Testele mele sunt material de dezvoltare; măsura independentă sunt seturile ascunse.
