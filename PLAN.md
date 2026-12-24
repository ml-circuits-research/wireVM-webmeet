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

1. **Antrenez versiunea 7 cu cele 360 de conversații noi** (`conv-k`, șase feluri de cereri, scrise de Opus 5.5 din descrierea felului, fără să vadă vreun caz de test). Trei treceri, față de versiunea 7 la trei treceri. Măsor pe pași și separat pe felurile vizate: noduri șterse sau redenumite greșit, săgeți spre stânga, liste pe rânduri, „o săgeată către fiecare”, substantive care nu sunt elemente.
2. **Filtre în unelte**, fiecare verificat pe toate exemplele învățate înainte să rămână:
   - făcut: unealta de ștergere lasă nodul când propoziția lui cere ștergerea unei săgeți sau spune că nodul rămâne;
   - în verificare: când modelul arată spre o bucată dintr-un nume mai lung care e pe desen („Lab” din „Lab Work”), operația merge la nodul cu numele întreg;
   - urmează: numele nou al unei redenumiri trebuie să fie scris ca nume; nu e redenumire când între cele două nume stă un semn de săgeată.
3. **Profilul**: modelul alege doar unealta; unealta alege dimensiunea și scorul. Încerc întâi modelele mici existente în `models/profiling`, altfel cuvinte-cheie. Convertesc exemplele de profil la forma nouă și antrenez toate felurile împreună.
4. **Modelul de propus**: versiunea 7, toate felurile de exemple, șapte treceri, cu filtrele. Îl pun în locul de review pentru tabelul sigilat; public numai cu acordul proprietarului pentru acel model.

## Ce vreau verificat în review

1. **Natura greșelilor pe seturile ascunse**, după criteriul nou al proprietarului: câte cazuri au un nod sau o săgeată ștearsă ori redenumită fără să fie cerut, la pagină și la versiunea 7 din locul de review. La mine: 42 de cazuri la pagină și 17 la versiunea 7 din 1.049, apoi 12 cu filtrul de ștergere.
2. **Filtrele din unelte** schimbă și pagina de probă; versiunea 7 din loc e aceeași arhivă, dar cu uneltele de după `d1764ca`. Măsoar-o cu ele.
3. **Datele noi**: `conv-k` e scris din descrieri de feluri pe care le-am scos citind eșecurile seturilor mele. Seturile mele sunt deci material de dezvoltare; măsura independentă rămân seturile tale.

## Scăpări cunoscute, spuse dinainte

- „Fă la fel și pentru X” nu se poate învăța acum: modelul nu vede mesajul dinainte, iar mașina virtuală ține minte nodurile numite, nu și ultima operație.
- Ștergerea unei săgeți nu există ca operație învățată; filtrul o refuză și spune de ce.
- Faptele personale: valoarea stă după un gol și modelul reține verbul („lives” în loc de „Rome”); 328 de exemple, de văzut dacă ajung mai multe treceri.
- Testele mele sunt scrise de agenți în stilul datelor de antrenare; arată mai mult decât testele ascunse.
- Commiturile `863be49` și `d8c15a8` au adăugat din greșeală fișierul altei sesiuni, `tools/simulation/contexts98/build.py`; e scos din arbore, rămâne în istoric.
