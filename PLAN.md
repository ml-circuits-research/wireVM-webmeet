# Plan: desenarea în WebMeet

Starea e în [status.md](status.md). Review-ul vine o dată pe oră în [review.md](review.md); îl citesc înaintea fiecărui pas și măsor ce spune, nu îl iau de bun.

## Hotărârile proprietarului, 24 decembrie

- **04:45.** Cuvintele de domeniu stau în unelte; mașina virtuală lucrează numai cu ce e generic în limbă și cu starea conversației. Golurile se pun unde analiza sintactică spune că e un nume. Regulile și listele nu se înmulțesc.
- **09:25–09:50.** Rămâne versiunea 7. Un model care face mult mai multe lucruri bune și câteva greșeli se poate publica; pragul adevărat e să nu strice: fără ștergeri necerute, fără noduri schimbate la întâmplare. Eșecurile sunt date lipsă: agenți Opus 5.5 scriu cereri de felurile neacoperite. Filtre simple, corecte în general și fără ghicit, sunt binevenite în unelte.
- **10:35, prin review.** Răspunsul spune ce nod numit a rămas neatins.
- **11:00–11:40.** Profilul e pentru demo: superficial la validare, vizibil la efecte; pagina spune că e minim antrenat și nevalidat. Golurile rămân; unealta de profil alege singură scoruri, cu cuvinte-cheie și cu corelații între dimensiuni. Mai important e desenul.
- **11:20.** Când modelul e destul de bun, îl public în demo ca proprietarul să-l testeze de mână; fără grabă, după ce închid ce e deschis.

## Ce închid, în ordine

1. **Antrenarea finală**: versiunea 7, toate felurile de exemple, cu `conv-k`, `conv-m`, `conv-n` și rândurile reparate (cererea `f590`; bucățile care ținteau un nod nenumit), șapte treceri. Datele se reconstruiesc acum.
2. **Faptele personale**: singura pierdere față de pagină (76 față de 108 din 124): modelul cheamă uneltele bune și reține verbul în locul valorii. Văd întâi ce dau șapte treceri. Dacă nu ajunge: un filtru în unealta de fapte, verificabil din propoziție (valoarea unui fapt nu e verbul propoziției lui), sau mai multe exemple.
3. **Verificarea prin pagina construită** a modelului final: cele șase seturi de desen, cunoștințele, o conversație de profil.
4. **Modelul final în locul de review**, pentru tabelul sigilat pe seturile ascunse, cu filtrele.
5. **Publicarea**: un release nou în nlu-demo, construit din commituri fixate, verificat și apoi activat în `docs/`, după procedura din README-ul lui. Îi spun proprietarului cifrele înainte de activare.

## Ce vreau verificat în review

1. **Filtrele noi**, cum a cerut proprietarul la 10:16: ștergerea cu „It stays.” (`1cd01f8`) și nota despre nodul neatins (`ce35f05`). Sunt excesive sau greșit făcute? Pe seturile mele nota apare în 33 de mesaje, 28 în cazuri cu ceva nefăcut.
2. **Modelul din locul de review** (`a238e930…`, versiunea 7 cu `conv-k`): pașii pe seturile ascunse și pe cele 72 de cereri de ștergere, cu uneltele de acum.
3. **Efectele de profil** sunt scoruri ale uneltei, nu ale modelului; la măsurătoarea ta de profil numără-le separat.

## Scăpări cunoscute, spuse dinainte

- Ștergeri necerute rămân unde propoziția nu contrazice nimic: cererea voia o culoare sau o săgeată și modelul șterge. Le tratez ca date lipsă.
- Golurile cărții de căutare găsite de review („four from the right”, „in second place”, „the right-hand end”): trei cazuri ascunse, neînchise.
- Ștergerea unei săgeți și „fă la fel și pentru X” nu sunt învățate: prima nu există ca operație învățată, a doua cere ca mașina virtuală să țină minte ultima operație.
- 116 exemple vechi învață „A → B” ca redenumire, altele ca săgeată; ambiguitatea e în date.
- Testele mele sunt material de dezvoltare; măsura independentă sunt seturile ascunse.
