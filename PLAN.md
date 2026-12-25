# Plan: desenarea în WebMeet

Starea e în [status.md](status.md). Review-ul din [review.md](review.md) vine o dată la trei ore sau când îl cere proprietarul. Planul și starea se rescriu cel puțin o dată pe oră cât se lucrează. Scris pe 25 decembrie, 15:35.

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

**Știute și nereparate în 3.0.174:** profilul se completează în mai puține povești din Replay când nu e deschisă o întrebare a interviului (4 din 10, față de 8–9); „Turn auto-draw off.” nu e înțeles după unele mesaje, ca și înainte; „Now Depot as well.” șterge nodul.

## Ce urmează, în ordine

1. **Antrenarea următoare, cu runda în voci reale** (2.173 de conversații; fiecare apel a primit 36 de cereri reale către asistenți ca model de voce). Fără `conv-11`, ca să văd dacă profilul revine. Se judecă pe formulările nevăzute și pe desenele întregi.
2. **Încă date pe formulările nevăzute**, în același fel, pe felurile de cerere cu cele mai multe greșeli: referințe („the other one”, „the second”), două mesaje la rând, liste cu liniuțe, expresii de timp.
3. **Viteza pe telefon.** Măsurat cu procesorul încetinit de 6 ori: 2,1 s în medie, 3,9 s cel mult; două treimi modelul de unelte, o treime cititorul de sintaxă. Întâi profilul pe funcții, apoi buclele cele mai grele în WebAssembly și starea calculată o singură dată pe mesaj.
4. **„Același lucru și pentru X”**: mașina virtuală ține minte ultima editare, iar o operație nouă o repetă pe alt nod. Rezolvă felul de mesaj la care modelul vede prea puțin.
5. **Cuvintele de gramatică scoase din unealta de desen**: unealta întreabă biblioteca `soplang-nlu/lib/words`, de care mașina are deja o copie verificată. Circa 110 cuvinte ies din liste.
6. **Registrul de mulțimi cu etichete** ținut de mașină (pomenite, schimbate, create, găsite, excluse); „toate în afară de X” ca diferență de mulțimi.
7. **Ștergerile**: pagina cere deja acordul înaintea oricărei ștergeri; regulile de ștergere din unealtă ies pe măsură ce nu mai refuză nimic. O singură regulă scrisă de mână a ieșit prea slabă la măsurare (76% din ștergerile cerute recunoscute).

## Ce vreau verificat la următorul review

1. 3.0.174 (`models/review/candidate.zip`, versiunea 14) pe seturile ascunse, față de varianta măsurată la 12:55: ștergerile necerute, forma pusă pe toate nodurile la o cerere de aranjare, „toate în afară de X”.
2. Cele două reguli scoase (ștergerea după o aranjare, „o întrebare nu schimbă nimic”): lipsesc undeva pe seturile ascunse?
3. Ștergerile: e de ajuns fereastra de acord a paginii ca protecție, cu regulile scoase treptat?

## Scăpări cunoscute

- Comutatorul Auto-draw nu se salvează cu desenul.
- Două antrenări aproape identice diferă cu până la 15 puncte pe un set, iar poveștile din Replay cu vreo 8 noduri de la o trecere la alta: o comparație cere seturile generale, nu poveștile.
- Rândurile mai vechi (`runs/allk2/old7`) nu au fost reconstruite cu reparațiile de azi.
