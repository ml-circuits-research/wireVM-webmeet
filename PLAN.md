# Plan: desenarea în WebMeet

Starea e în [status.md](status.md). Review-ul din [review.md](review.md) vine o dată la trei ore sau când îl cere proprietarul. Planul și starea se rescriu cel puțin o dată pe oră cât se lucrează. Scris pe 26 decembrie, 03:26.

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
- **23:45.** Erorile și încetinelile din soplang-nlu le pot repara fără să întreb; testez, nu stric nimic și spun după aceea.

## Unde suntem

Pe pagină: **wireVSS 3.0.174** (25 decembrie, 15:33). Modelul antrenat pe toate datele de ieri e mai bun la ce măsuram: 672 de desene întregi din 1.049, față de 649, și tot atâtea ștergeri greșite (10).

**Golul găsit la 00:43.** Modelul are unelte pentru anulare, refacere, golire, întoarcerea unei săgeți, alt capăt pentru o săgeată, schimbarea locurilor, așezarea lângă alt nod, copiere, mărimi în cifre, grupuri și ajutor, dar în cele 47.338 de conversații scrise nu era niciuna dintre ele. Nici seturile de măsură nu le aveau, așa că tabelele nu arătau nimic. Pe un set nou, scris de Opus și necitit de mine:

| 325 de mesaje cu aceste operații | 3.0.174 | modelul de ieri noapte |
| --- | ---: | ---: |
| făcute exact cum se cere | 15 | 14 |
| au distrus un nod | 40 | 39 |

Greșeala e a mea: runda de 50.000 de mesaje trebuia să acopere toate acțiunile de desen, iar eu am pornit de la felurile de cereri din rundele vechi, fără să le compar cu lista de unelte.

**A doua greșeală, găsită la 01:20.** Modelul nu vede desenul, îl văd doar uneltele. Totuși, la „colorează-l pe cel verde” sau „șterge ultimele două”, datele îl învățau să arate direct spre un nod, adică să ghicească. Sunt 16.864 de conversații din 51.633, unele cu ștergeri. Acum modelul e învățat să trimită descrierea la unealta de căutare, care o rezolvă pe desen.

**A treia, găsită la 03:06.** Modelul nu primește toate cuvintele, ci doar pe cele dintr-o listă; restul ajung la el drept „cuvânt necunoscut” sau „un nume”. Lista era din 23 decembrie. Lipseau „undo”, „redo”, „reverse”, „clear”, „erase”, „arrange”, „spiral”: pentru model, „Undo.” și „Redo.” erau același mesaj. Am refăcut-o din cele 53.010 cereri de azi, cu 1.248 de cuvinte noi.

## Ce urmează, în ordine

1. **Antrenarea cu descrierile corectate** (în lucru): după prima trecere, 1.548 de mesaje nevăzute făcute exact din 1.918, față de 1.501. Se oprește după a doua trecere, pe la 03:42.
2. **Antrenarea cu lista nouă de cuvinte**, pornită din ea, trei treceri, gata pe la 05:15.
3. **Publicarea, o singură dată, înainte de ora 8**, cu cel mai bun dintre modele, dacă nu pierde nimic din ce știa. Dacă antrenările nu reușesc, se publică modelul de ieri noapte.
4. **Dimineața: rezultatele, împreună cu proprietarul.**
5. **Ștergerile necerute.** Ștergerea cerută limpede trece, restul prin acordul vizitatorului.
6. **Formulările nevăzute**: pe 1.918 mesaje scrise și ținute deoparte, modelul de ieri noapte face exact 1.510. Slabe rămân listele, cererile amestecate și cele cu multe editări.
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
