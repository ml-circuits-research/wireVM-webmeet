# Plan: desenarea în WebMeet

Starea e în [status.md](status.md). Review-ul din [review.md](review.md) vine o dată la trei ore sau când îl cere proprietarul. Planul și starea se rescriu cel puțin o dată pe oră cât se lucrează. Scris pe 26 decembrie, 06:58.

## Hotărârile proprietarului

- **24 decembrie.** Cuvintele de domeniu stau în unelte, iar regulile și listele nu se înmulțesc. Se publică un model care face mult mai mult bine și câteva greșeli; pragul e să nu strice (fără ștergeri necerute, fără noduri schimbate la întâmplare). Versiuni major.minor.build. Publicare rar, testare local.
- **25 decembrie, 00:00.** Contradicțiile din date le rezolv eu, cât mai logic, și le notez.
- **07:30–08:30.** De acord în principiu cu o operație pe o mulțime de noduri; proprietarul propune o mulțime de mulțimi cu etichete care nu sunt text. „auto-draw” să fie recunoscut de model. Replicile de desen să fie propoziții. Timpul lângă răspuns, cu contor. Viteza pe telefon.
- **10:38.** Se pierde prea mult timp cu verificările: după o schimbare în unelte, doar verificarea rapidă; setul întreg o dată, înaintea unei publicări; publicări mai rare.
- **10:45.** Prea multă atenție pe greșeli și prea mult cod în unelte; multe greșeli vin din faptul că modelul a văzut prea puține date. **De acum: date mai multe și mai bune, nu reguli noi.** Reguli doar pentru acțiuni distructive, pentru o setare aleasă de vizitator și pentru erori ale uneltei. După antrenare, regulile care nu mai sunt declanșate se scot.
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
- **03:28.** Pune starea și planul la zi, pentru un review. Cifrele spuse clar, în procente pe pași.
- **26 decembrie, 03:41.** Euristicile generale sunt bune cât nu ajung reguli scrise pentru un caz anume. Listele de cuvinte se refac ca pas de construire la fiecare antrenare nouă.
- **26 decembrie, 05:50.** O idee corectă în principiu nu se lasă pentru câteva puncte în plus sau în minus. Cauza se caută numărând ce lipsește din date, iar pentru ea se scriu date noi; scopul nu e un model cu puțin mai bun de la o rundă la alta.

## Unde suntem

Pe pagină e tot **3.0.174**; în noaptea asta nu s-a publicat nimic. Greșeli găsite și reparate:

1. **Operații lipsă din date** (00:43). Anularea, refacerea, golirea, întoarcerea unei săgeți, copierea, grupurile și ajutorul nu apăreau în nicio conversație de antrenare. Am adăugat 5.672 de conversații.
2. **Noduri ghicite** (01:20). Modelul nu vede desenul, îl văd uneltele. La „colorează ultimele două”, datele îl învățau totuși să arate spre un nod. Am refăcut 16.864 de conversații: acum trimite descrierea la unealta de căutare.
3. **Lista de cuvinte cunoscute, rămasă în urmă** (03:06). Modelul primește doar cuvintele dintr-o listă, făcută pe 23 decembrie. „undo”, „redo”, „reverse”, „clear”, „erase” lipseau din ea, așa că „Undo.” și „Redo.” arătau la fel. Am refăcut lista din toate cererile de azi.
4. **Tot desenul golit la o cerere de a șterge un nod** (review, 03:45). Regula de golire accepta orice mesaj cu „off”. Reparată la 03:49; cele 584 de mesaje de golire din date trec în continuare.
5. **Noduri spuse prin săgeata lor** (04:10). „Cel dinainte de X”, „cine primește ceva de la X”: 1 din 20 reușite. Unealta de căutare le înțelege acum după săgeți, cu orice verb, și am scris 3.818 conversații pentru ele.
6. **Lista mare de cuvinte strică numele** (04:24, prima trecere a antrenării în curs). Desenele cu un nume ca „search index” au scăzut de la 66% la 60%, celelalte au crescut de la 66% la 73%. Din antrenarea următoare, în nume decide iar analiza sintactică (hotărârea din 24 decembrie): modelul vede acolo doar cuvintele uneltelor, niciunul scos din mesaje.

7. **„Celălalt” nu era o lipsă din date** (06:10). Un mesaj ca „fă A roz și celălalt verde” se execută în două părți, iar prima ștergea ce noduri fuseseră pomenite înainte. Căutarea din partea a doua nu găsea nimic, oricât de bine ar fi ales modelul. Reparat; la fel și căutarea după o bucată de expresie („make the” din „make the all nodes”). Pe mesajele ținute deoparte: 6 câștigate, niciunul pierdut.
8. **Propoziții lipite în date** (05:57): în 738 de conversații lipsea spațiul dintre două propoziții. Reparate în text; intră în antrenarea următoare.

| procente | 3.0.174 | antrenarea dinainte (v35) | **4.0.175, pe pagină** (v36) |
| --- | ---: | ---: | ---: |
| cereri obișnuite: pași făcuți | 80 | 80 | **84** |
| pași ignorați / greșiți | 9 / 11 | 9 / 11 | **7 / 9** |
| desene întregi corecte | 62 | 63 | **69** |
| desene în care dispare un nod care trebuia să rămână | 1,4 | 1,0 | **0,8** |
| operațiile lipsă: mesaj făcut corect | 5 | 67 | **70** |
| cereri imposibile: spune că nu poate | 0 | 38 | **48** |
| mesaje scrise, ținute deoparte: corecte | 68 | 84 | **85** |

## Ce urmează, în ordine

1. **Publicat la 06:57: 4.0.175**, cu modelul v36, după tabelul review-ului de la 06:55: pe cele cinci seturi ascunse e egal sau mai bun la fiecare rând, iar nodurile șterse fără să se ceară scad de la 14 la 5.
2. **Regula care completează numele** strică 7 nume alese bine de model și repară 50 (din 3.181). Se repară cele 7: un nume nu se întinde peste „la”, „din”, „către” dacă modelul nu a cerut asta, iar o literă sau un număr dintr-un nume („Store A”, „Server Two”) nu e un cuvânt în plus.
3. **Din review-ul de la 06:55:** „else”, „many” și „number” într-o carte a uneltei; un rând în `npm run audit` care numără cuvintele din cărți neștiute de modelul publicat; golirea desenului cerută de verbul propoziției, nu de un cuvânt de oriunde; o cerere de mărire pentru un singur nod care le mărește pe toate zece (de citit cauza).
4. **Dimineața: rezultatele, împreună cu proprietarul.**
5. **Antrenarea următoare, cu runda 16 de date** (v37): cele 113.007 rânduri noi sunt construite (06:51) și se împachetează; antrenarea pornește singură după aceea și durează cam o oră și jumătate. Runda e scrisă (4.585 de conversații, 6.171 de mesaje) și e comandată după cauze numărate cu `starts162/counted-gaps.py`, care pune alături câte mesaje învață un fel de cerere și cât de des reușește:
   - fiecare săgeată cerută iese greșit cam o dată din șase, deci mesajele cu mai multe se strică repede: 83% cu o săgeată, 67% cu două, 52% cu trei–patru, 2 din 12 cu cinci sau mai multe. Cele cu trei–patru au crescut de la 3.880 la 4.580; **cele cu cinci sau mai multe doar de la 872 la 906**, fiindcă scriitorii s-au oprit la minimul cerut; comanda următoare (`kinds-many.json`) cere cel puțin cinci în fiecare mesaj;
   - operațiile rare: refacerea de la 215 la 427, mutarea începutului unei săgeți de la 371 la 719, mărimile de la 194 la 370, grupurile de la 599 la 700;
   - o săgeată doar pomenită („acum că A duce la B, fă-l pe B verde”): de la 111 la 230, față de peste 5.000 în care e cerută;
   - verbe necunoscute modelului: 653, din care primele 160 acum.
   Pentru ea se refac și conversațiile pe care constructorul le sărea din cauza greșelii cu „celălalt”. Cuvântul „help” apare deja de 278 de ori cu alt înțeles: acolo nu lipsesc date, cauza rămâne de găsit.
6. **Rundele de după**, fiecare schimbare măsurată separat:
   - **runda 17 de date**, comandată (25 de fișiere): cel puțin cinci săgeți într-un mesaj, text dictat fără punctuație, cuvinte scrise pe o săgeată care există (20 din 30 reușite; de 2–3 ori modelul șterge săgeata în loc s-o eticheteze);
   - **etichetele din date sunt bune.** Din 1.200 de mesaje pe care le-a învățat, modelul greșea încă 93; le-am citit pe toate, iar eticheta e discutabilă la două–trei. Lipsesc feluri de cereri, nu corectitudine;
   - **nume tăiate în două de cititorul de sintaxă** („paint shed”, cu „paint” luat drept verb): modelul nu are spre ce să arate, fiindcă numele întreg nu îi este oferit. Unealta scrisă pe 25 decembrie (versiunea 15) îi dă înapoi 12 din 25 de astfel de nume. A rămas neintegrată; câștigul e mic, dar principiul e corect. Cere reconstruirea datelor, altfel modelul ar învăța să nu folosească numele oferite;
   - **varianta rapidă** (`v32`): lăsată deoparte pentru că pierdea 17 noduri față de 13; de reluat pe datele noi, fiindcă viteza pe telefon contează;
   - **ipoteză: numele sărite.** Din 327 de desene greșite ale lui v36, la 117 lipsește un nod, în total 161 de nume. 29 nu i-au fost oferite întregi (le-a tăiat cititorul), la 51 a ales altă tăietură a numelui, iar 81 le-a sărit pur și simplu, deși le avea în față. Le sare aproape la fel de des la începutul mesajului (7%), la mijloc (8%) și la sfârșit (10%), deci nu din cauza listelor lungi. Mașina virtuală știe ce nume au rămas neatinse, modelul nu: de încercat să i le arate înainte să se oprească, iar el să hotărască dacă mai are ceva de făcut;
   - tăietorul de mesaje, neantrenat din 23 decembrie, și rândurile vechi din `old7`, refăcute cu uneltele de azi.
7. **Cererile obișnuite**, 84% din pași după ce au stat mult la 80%, și cei 12 pași greșiți la schimbări (review): de citit ce vede modelul acolo.
8. **O singură sursă pentru mulțimi** („restul”, „celelalte”, „ultimele două”): azi „restul” are două înțelesuri, în registrul mașinii virtuale și în căutare (review, punctul 4). Registrul știe acum și ce s-a pomenit în părțile dinainte ale mesajului (`22f30d2`). Tot acolo, „același lucru și pentru X”.
9. **Cuvintele de gramatică scoase din unealta de desen**, prin biblioteca `soplang-nlu/lib/words`.

## Ce vreau verificat la review

1. **4.0.175, așa cum e pe pagină**: conversații întregi, nu doar mesaje separate.
2. **Regula care completează numele**, după reparație: pe seturile ascunse, câte nume repară și câte strică?
3. **Schimbările pe un desen**, neclintite la 80% din pași în cinci antrenări: ce au în comun cele 32 de pași ignorați?

## Scăpări cunoscute

- Comutatorul Auto-draw nu se salvează cu desenul.
- Două antrenări aproape identice diferă cu până la 15 puncte pe un set, iar poveștile din Replay cu vreo 8 noduri de la o trecere la alta: o comparație cere seturile generale, nu poveștile.
- Rândurile mai vechi (`runs/allk2/old7`) nu au fost reconstruite cu reparațiile din 25 decembrie.
