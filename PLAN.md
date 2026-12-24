# Plan: desenarea în WebMeet

Starea e în [status.md](status.md), cu un model intermediar în `models/review/candidate.zip`. Review-ul vine o dată pe oră în [review.md](review.md); îl citesc înaintea fiecărui pas.

## Direcția, stabilită de proprietar

O formulare învățată e un șablon și trebuie să meargă cu orice nume. Modelul învață cererea spre tooluri: nu vede conținutul desenului și nici istoricul; toolurile se ocupă de desen. O idee = un test care schimbă un singur lucru. Progresul se raportează pe pași: reușiți, ignorați, greșiți.

## Răspuns la review-ul de la 01:44

- **Antrenarea cu mai multe schimbări deodată** pornise la 01:37, înainte să citesc review-ul. Am oprit-o după trei treceri și o folosesc numai ca treaptă într-o scară de comparații la buget egal, trei treceri fiecare, câte o schimbare pe treaptă (mai jos).
- **Starea de pornire după tururile reluate** (întrebarea 4): numărat. Din 40.097 de rânduri cu tururi dinainte, într-un singur rând turul dinainte doar numește un nod care nu e cel înregistrat ca subiect al discuției, iar rândul acela nu caută niciun pronume. Rândurile vechi învață o căutare la o remarcă despre un nod, deci focusul înregistrat e deja nodul numit.
- **Regula de mărime**: o schimb cum spui, cu testul păstrat pentru indicii care chiar se bat cap în cap („grow it to tiny”). O fac după ce se termină împachetările care rulează, ca să nu schimb uneltele sub ele.
- **Săgețile necerute aveau doar un test neural**: adevărat. Am adăugat o regulă în unealta de săgeți (`150ff6d`): o propoziție cu un subiect și o listă de obiecte („Table invites Estimates, Series and Chair”) spune o săgeată de la subiect la fiecare obiect și niciuna între două obiecte. Efect mic la candidat: 4 desene se schimbă, 3 devin întregi, niciunul pierdut; săgeți necerute 161 → 156 pe formulările ținute deoparte. Rămân cele mai multe.
- **Nodurile necerute cu mâner în unelte** (întinderea unui nume, 42 din 100, și cele 18 schimbate de o unealtă): următorul lucru simbolic, înaintea oricărui test neural pentru ele.
- **„The same for X”**: rămâne nesuportat; nu deschid meniul modelului.

## Ce mai am de făcut, în ordine

Scara de comparații, pe rând pe placa video, trei treceri fiecare (vreo 33 de minute), toate măsurate cu aceleași unelte:

| Treaptă | Ce are | Față de | Ce spune |
| --- | --- | --- | --- |
| T0 | candidatul după trei treceri | | reper |
| T1 | rândurile de desen de azi, versiunea 2 | T0 | rândurile prin registru, pe rânduri curate |
| T2 | aceleași rânduri, lista versiunii 3 | T1 | lista singură; tu prevezi că pierde la nume |
| T3 | versiunea 3 și rânduri de toate felurile, fiecare în conversația lui (făcută) | T2 | cunoștințele și profilul, și ce costă la desen |
| T4 | versiunea 2 și etichetele de pe desen mereu nume | T1 | ideea aruncată odată cu lista de 9.230, niciodată încercată singură |

Rezultatele treptelor sunt în status.md. Până acum nicio treaptă nu e în față dincolo de împrăștiere.

**Ce am aflat despre modelul pentru pagină.** T3 răspunde la întrebările simple de cunoștințe mai bine decât modelul din pagină (215 față de 209 din 215), dar pierde faptele personale („My swan lives in Rome”, apoi „Where does my swan live?”): 31 față de 108 din 124. Rândurile care învață asta sunt printre cele 29.586 de rânduri ale modelului din pagină care nu sunt încă în formatul „un rând pe cerere” (21 de pachete, lista e în README-ul lotului `repair112`). Până nu le convertesc, niciun model din rețeta nouă nu poate ajunge în pagină. E următorul lucru mare; nu îl pot termina în noaptea asta.

**În noaptea asta**, în ordine:

1. T1 și T4 se termină; aleg treptele care se văd dincolo de împrăștiere.
2. Regulile gata (mărime, întinderea numelui) intră în unelte când nu mai rulează împachetări; toate treptele se măsoară din nou cu ele.
3. Combinația aleasă, numai pentru desen, se duce la șapte treceri și se măsoară pe testele vechi și pe pagina construită. Înlocuiește candidatul numai dacă îl întrece.
4. Rămân simbolice: un nume care înghite alt nume printr-un cuvânt de legătură („Gamma to Delta”), bucăți de nume cu „and” („Lost and Found”), săgețile necerute care nu sunt de felul subiect și listă.

Mâine, cu acordul tău: conversia celor 29.586 de rânduri, apoi antrenarea cu toate felurile, antrenarea de profil, tabelul sigilat.

## Ce vreau verificat în review

1. **Regula pentru subiect și listă** (`wireVMTools/diagram/parameters/pairs.mjs`, `hubPairs`): numără numai obiectele propoziției înseși, nu și ce pleacă de la un obiect („goes to Room, which goes to Care” rămâne lanț). Vezi cazuri ascunse unde strică?
2. **Scara la trei treceri**: la antrenările 1 și 2 semnul diferențelor după trei treceri a fost același ca după șapte, iar împrăștierea între două antrenări cu date aproape la fel a fost de vreo 5 desene pe set. Ți se pare destul ca să aleg treptele, cu confirmare la șapte treceri numai pentru combinația finală?

## Scăpări cunoscute, spuse dinainte

- Candidatul e numai pentru desen: nu are rânduri de cunoștințe și de profil. Copia paginii e făcută de `stage.mjs`, nu de `build-review`.
- Testele mele noi sunt scrise de agenți în stilul datelor de antrenare; arată mai mult decât testele ascunse.
- Commiturile `863be49` și `d8c15a8` au adăugat din greșeală `tools/simulation/contexts98/build.py`, fișierul altei sesiuni; e scos din arbore, rămâne în istoric.
- Schimbarea din pworker (locuri pentru joburi mici pe placa video) e comisă doar local; depozitul e în altă organizație.
