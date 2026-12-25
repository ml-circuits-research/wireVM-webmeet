# Plan: desenarea în WebMeet

Starea e în [status.md](status.md). Review-ul din [review.md](review.md) vine o dată la trei ore sau când îl cere proprietarul. Planul și starea se rescriu cel puțin o dată pe oră cât se lucrează. Scris pe 26 decembrie, 00:41.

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
- **17:38.** 50.000 de mesaje variate, pe toate acțiunile de desen, mai ales cazurile rare („toate în afară de X” etc.), scrise de agenți; eu doar supraveghez.
- **21:59.** Se poate scrie și cu Sonnet sau Haiku, ca să rămână din abonament; important e ca datele să fie bune.
- **23:29.** Se publică o singură dată, la sfârșitul rundei de antrenare din noaptea asta, dacă modelul e mai bun. Până la 8 dimineața proprietarul nu verifică nimic; atunci se discută rezultatele.

## Unde suntem

Pe pagină: **wireVSS 3.0.174** (25 decembrie, 15:33). În pregătire: **3.1.175**, cu un model antrenat pe toate datele, inclusiv cele 53.210 de mesaje scrise ieri. Pe seturile de dezvoltare:

| Ce se măsoară | 3.0.174 | 3.1.175 |
| --- | ---: | ---: |
| Desene întregi corecte, din 1.049 | 649 | 672 |
| Negații făcute exact, din 89 | 48 | 58 |
| Mesaje din povești care completează profilul, din 110 | 9 | 23 |
| Auto-draw spus pe nume, din 24 | 21 | 24 |
| Noduri care trebuiau să rămână și au fost șterse | 10 | 10 |
| Întrebări care schimbă desenul, din 24 | 1 | 0 |

Modelul e media ponderilor celor trei treceri ale antrenării. A fost ales dintre cinci variante chiar pe aceste seturi, deci pe mesaje cu totul noi avantajul poate fi mai mic. Seturile ascunse ale review-ului nu au fost rulate pe el.

Intră în aceeași publicare: cititorul de sintaxă mai rapid (cu 10–36% în browser, aceleași citiri) și trei răspunsuri reparate, în care vizitatorul citea mesaje interne sau nimic.

## Ce urmează, în ordine

1. **Varianta rapidă pe toate datele** (`runs/v32`), gata pe la 02:00. Ia locul modelului de mai sus numai dacă răspunde vizibil mai repede și nu pierde la desene și la ștergeri. Pe date mai puține pierdea 39 de desene din 1.049.
2. **Publicarea, o singură dată**, după această alegere, cu verificările din browser făcute pe pagina care se publică.
3. **Dimineața: rezultatele, împreună cu proprietarul.**
4. **Ștergerile necerute.** La 10 mesaje de dezvoltare se șterge un nod care trebuia să rămână; patru greșesc la fel la toate antrenările, deci sunt de căutat în date („Remove the last two.”, „Colour the two of them green.”). Ștergerea cerută limpede trece, restul prin acordul vizitatorului.
5. **Formulările nevăzute.** Pe proba antrenării au urcat de la 1.947 la 2.123 din 3.000. Din cele 261 de cereri ale setului separat, 109 nu ieșeau la niciuna din șase antrenări de dinainte; se numără din nou cu modelul nou. La 21 modelul nu primește numele întreg; versiunea 15 de execuție dă înapoi jumătate și cere o antrenare.
6. **Viteza.** Modelul reia toată secvența la fiecare pas; numai varianta rapidă ocolește asta. Dacă nu ajunge destul de bună, de încercat o antrenare mai lungă a ei.
7. **„Același lucru și pentru X”**: mașina virtuală ține minte ultima editare, o operație nouă o repetă.
8. **Cuvintele de gramatică scoase din unealta de desen**, prin biblioteca `soplang-nlu/lib/words`; registrul de mulțimi cu etichete.

## Ce vreau verificat la următorul review

1. Modelul nou (`models/review/candidate.zip`) pe seturile ascunse, față de 3.0.174: ștergerile necerute, forma pusă pe toate nodurile la o cerere de aranjare, „toate în afară de X”.
2. Cele două reguli scoase (ștergerea după o aranjare, „o întrebare nu schimbă nimic”): lipsesc undeva pe seturile ascunse?
3. Ștergerile: e de ajuns fereastra de acord a paginii ca protecție, cu regulile scoase treptat?

## Scăpări cunoscute

- Comutatorul Auto-draw nu se salvează cu desenul.
- Două antrenări aproape identice diferă cu până la 15 puncte pe un set, iar poveștile din Replay cu vreo 8 noduri de la o trecere la alta: o comparație cere seturile generale, nu poveștile.
- Rândurile mai vechi (`runs/allk2/old7`) nu au fost reconstruite cu reparațiile din 25 decembrie.
