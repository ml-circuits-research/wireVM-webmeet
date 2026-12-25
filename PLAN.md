# Plan: desenarea în WebMeet

Starea e în [status.md](status.md). Review-ul din [review.md](review.md) vine o dată la trei ore sau când îl cere proprietarul. Planul și starea se rescriu cel puțin o dată pe oră cât se lucrează. Scris pe 25 decembrie, 17:00.

## Hotărârile proprietarului

- **24 decembrie.** Cuvintele de domeniu stau în unelte, iar regulile și listele nu se înmulțesc. Se publică un model care face mult mai mult bine și câteva greșeli; pragul e să nu strice (fără ștergeri necerute, fără noduri schimbate la întâmplare). Versiuni major.minor.build. Publicare rar, testare local.
- **25 decembrie, 00:00.** Contradicțiile din date le rezolv eu, cât mai logic, și le notez.
- **07:30–08:30.** De acord în principiu cu o operație pe o mulțime de noduri; proprietarul propune o mulțime de mulțimi cu etichete care nu sunt text. „auto-draw” să fie recunoscut de model. Replicile de desen să fie propoziții. Timpul lângă răspuns, cu contor. Viteza pe telefon.
- **10:38.** Se pierde prea mult timp cu verificările: după o schimbare în unelte, doar verificarea rapidă; setul întreg o dată, înaintea unei publicări; publicări mai rare.
- **10:45.** Prea multă atenție pe greșeli și prea mult cod în unelte; multe greșeli vin din faptul că modelul a văzut prea puține date. **De acum: date mai multe și mai bune, nu reguli noi.** Reguli doar pentru acțiuni distructive, pentru o setare aleasă de vizitator și pentru erori ale uneltei. După antrenare, regulile care nu mai sunt declanșate se scot.
- **12:40.** Fără grabă cu publicarea: proprietarul testează spre seară. Aleg varianta cea mai bună și o public în după-amiaza asta.
- **13:00.** Din propunerile review-ului de la 12:55 se iau cele care au sens. Reguli în unelte cât mai puține și mai compacte, cu sprijin de la mașina virtuală. Datele, documentația despre cum se fac lucrurile, construirea și arhitectura se țin în ordine.
- **13:10.** Felul unui cuvânt și forma lui de bază se fac ca extensie separată în soplang-nlu, fără să fie atins ce există acolo.
- **14:16.** Semantic-goal a fost ceva mai mare, care a eșuat: biblioteca de cuvinte se face doar pentru ce avem nevoie, refolosibilă, în soplang-nlu, fără amestec cu semantic-goal și fără dublură în mașina virtuală.
- **15:05.** Nu se pierde vremea cu finețuri: poveștile din Replay sunt bune pentru demonstrație, nu o măsură. O greșeală oprește o publicare doar dacă e distructivă și trece de fereastra de acord, sau dacă e deasă pe seturile generale.
- **15:10.** Date mai bune și antrenare mai bună, ca o parte din greșeli să se rezolve singure: Opus 5.5 scrie date pe formulările nevăzute, cu stiluri de vorbire luate din corpusuri reale. Timp pentru performanță. Se repară greșelile știute, performanța și formulările necunoscute.
- **16:46.** Pentru feluri de formulare mă pot inspira din orice sursă care se potrivește; acordul e necesar doar pentru o sursă cu licență neobișnuită folosită întreagă. Scopul: cât mai multă diversitate reală în datele de antrenare. Regula e în `AGENTS.md`.

## Unde suntem

Pe pagină: **wireVSS 3.0.174** (25 decembrie, 15:33). Față de 2.2.173, pe seturile de dezvoltare:

| Ce se măsoară | 2.2.173 | 3.0.174 |
| --- | ---: | ---: |
| Desene întregi corecte, din 1.049 | 621 | 649 |
| Formulări nevăzute corecte, din 3.000 | 1.623 | 1.840 |
| „Toate nodurile”: toate schimbate, din 6 cereri | 0 | 6 |
| Noduri cu o formă spusă la plural, din 30 | 15 | 25 |
| Noduri care trebuiau să rămână și au dispărut, din 1.049 cazuri | 12 | 15 |

Întrebările despre desen primesc acum răspuns în propoziții. Seturile ascunse ale review-ului nu au fost rulate pe această arhivă înainte de publicare.

**Știute și nereparate în 3.0.174:** profilul se completează în mai puține povești din Replay când nu e deschisă o întrebare a interviului (4 din 10, față de 8–9; cauza găsită: povestirile la persoana întâi nu aveau etichete de profil, acum le au); pe seturile ascunse ale review-ului, 14 noduri șterse necerut, față de 9, și trei schimbări „pe toate nodurile” unde se cerea altceva; „Turn auto-draw off.” nu e înțeles după unele mesaje, ca și înainte.

## Ce urmează, în ordine

1. **Varianta rapidă pe toate datele** (`runs/v28`, în rând pe placa video, gata pe la 18:25): pașii unei cereri se calculează incremental și exact; datele includ cele 4.091 de conversații în voci reale și povestirile la persoana întâi cu etichete de profil. Dacă iese cel puțin la nivelul lui 3.0.174 pe desenele întregi și pe formulările nevăzute, se publică. Pe pagina construită local, cu procesorul încetinit de 6 ori, cea mai lungă așteptare scade de la 11,3 s la 4,8 s, iar mediana de la 3,3 s la 2,3 s.
2. **Perechea curată** (`runs/v26` fără variantă, `runs/v27` cu ea, aceleași date): cât costă varianta în acuratețe.
3. **Ștergerile necerute** (review 16:05: 14 noduri pe seturile ascunse, față de 9). Pagina cere acordul înaintea oricărei ștergeri. Pasul următor: o ștergere cerută limpede (nodul e obiectul unui verb de ștergere) trece fără întrebare; restul trec prin acord, iar măsurătorile numără ce ar fi oprit acordul. Înlocuiește patru reguli de ștergere.
4. **Cititorul de sintaxă**, o treime până la jumătate din așteptare: operațiile lui pe vectori rulează ca bucle JavaScript în soplang-nlu. Măsurat și notat acolo; mutarea lor în nucleul WebAssembly nu schimbă rezultatele, dar e cod al cititorului.
5. **„Același lucru și pentru X”**: mașina virtuală ține minte ultima editare, iar o operație nouă o repetă pe alt nod.
6. **Cuvintele de gramatică scoase din unealta de desen**: unealta întreabă biblioteca `soplang-nlu/lib/words`, de care mașina are o copie verificată.
7. **Registrul de mulțimi cu etichete** ținut de mașină; „toate în afară de X” ca diferență de mulțimi.

## Ce vreau verificat la următorul review

1. 3.0.174 (`models/review/candidate.zip`, versiunea 14) pe seturile ascunse, față de varianta măsurată la 12:55: ștergerile necerute, forma pusă pe toate nodurile la o cerere de aranjare, „toate în afară de X”.
2. Cele două reguli scoase (ștergerea după o aranjare, „o întrebare nu schimbă nimic”): lipsesc undeva pe seturile ascunse?
3. Ștergerile: e de ajuns fereastra de acord a paginii ca protecție, cu regulile scoase treptat?

## Scăpări cunoscute

- Comutatorul Auto-draw nu se salvează cu desenul.
- Două antrenări aproape identice diferă cu până la 15 puncte pe un set, iar poveștile din Replay cu vreo 8 noduri de la o trecere la alta: o comparație cere seturile generale, nu poveștile.
- Rândurile mai vechi (`runs/allk2/old7`) nu au fost reconstruite cu reparațiile de azi.
