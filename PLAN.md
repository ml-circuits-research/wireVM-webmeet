# Plan: desenarea în WebMeet

Starea e în [status.md](status.md). Review-ul din [review.md](review.md) vine o dată la trei ore sau când îl cere proprietarul. Planul și starea se rescriu cel puțin o dată pe oră cât se lucrează. Scris pe 26 decembrie, 05:27.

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

| procente | pe pagină | seara de 25 | + operații și descrieri | + lista nouă de cuvinte |
| --- | ---: | ---: | ---: | ---: |
| cereri de desen obișnuite: pași făcuți | 80 | 81 | 80 | 80 |
| pași ignorați | 9 | 9 | 10 | 9 |
| pași greșiți | 11 | 10 | 10 | 11 |
| operațiile lipsă: mesaj făcut exact | 5 | 4 | 62 | **67** |
| cereri imposibile: spune că nu poate | 0 | 0 | **43** | 38 |
| mesaje scrise, ținute deoparte: exact | 68 | 79 | 81 | **83** |

Câștigul e la operațiile lipsă și la mesajele noi. Pe cererile obișnuite, setul vechi stă pe loc la 80%.

## Ce urmează, în ordine

1. **Antrenarea cu lista nouă de cuvinte** (v35) e gata: media celor trei treceri e în `models/review/candidate.zip` de la 05:27. Față de pagină: 67% la operațiile lipsă (5%), 83% la mesajele noi (68%), 63% desene întregi (62%).
2. **Antrenarea următoare** (v36), cu runda nouă de date și cu numele decise de sintaxă, merge de la 05:09; gata pe la 06:35, măsurată pe la 06:50. O păstrez doar dacă o întrece pe prima.
3. **Publicarea, o singură dată, înainte de ora 8**, cu cel mai bun dintre ele, după tabelul review-ului pe seturile ascunse, dacă e mai bun și nu șterge mai mult decât cel de pe pagină. Fereastra de acord la ștergere rămâne.
4. **Dimineața: rezultatele, împreună cu proprietarul.**
5. **Runda 16 de date, comandată după cauze numărate** (în scriere de la 05:50, 65 de fișiere a câte 80 de conversații, `kinds-causes.json` și `kinds-contrast.json`). `starts162/counted-gaps.py` pune alături câte mesaje învață un fel de cerere și cât de des reușește pe mesaje ținute deoparte:
   - fiecare săgeată cerută are cam 17% șanse să iasă greșit, așa că mesajele cu mai multe se strică repede: 83% cu o săgeată, 67% cu două, 52% cu trei–patru, 2 din 12 cu cinci sau mai multe. Mesajele cu cinci sau mai multe sunt 872 din 94.000;
   - „celălalt”, „ceilalți”: 1.848 de mesaje, 20 din 35 reușite;
   - operații cu sub 700 de mesaje: refacere, grupuri, copiere, mutarea unui capăt de săgeată, mărimi, ajutor (săgeata simplă are 27.500);
   - o săgeată doar pomenită („acum că A duce la B, fă-l pe B verde”): 111 mesaje, față de 5.488 în care e cerută sau schimbată;
   - verbe necunoscute modelului: 653, din care primele 160 acum.
   Cuvântul „help” apare deja de 278 de ori cu alt înțeles: acolo nu lipsesc date, cauza e alta și rămâne de găsit.
6. **Rundele de după**, fiecare schimbare măsurată separat:
   - **etichete greșite în datele deja scrise.** Din 45 de eșecuri citite, la 5 textul sau eticheta noastră e discutabilă. Mesajele învățate pe care modelul le greșește și după trei treceri sunt primele de verificat;
   - **nume tăiate în două de cititorul de sintaxă** („paint shed”, cu „paint” luat drept verb): modelul nu are spre ce să arate, fiindcă numele întreg nu îi este oferit. Unealta scrisă pe 25 decembrie (versiunea 15) îi dă înapoi 12 din 25 de astfel de nume. A rămas neintegrată; câștigul e mic, dar principiul e corect. Cere reconstruirea datelor, altfel modelul ar învăța să nu folosească numele oferite;
   - **varianta rapidă** (`v32`): lăsată deoparte pentru că pierdea 17 noduri față de 13; de reluat pe datele noi, fiindcă viteza pe telefon contează;
   - **ipoteză:** în 146 din 343 de desene greșite lipsește un nod, pentru că modelul sare un nume. Mașina virtuală știe ce nume au rămas neatinse: i le arată modelului înainte să se oprească, iar el hotărăște dacă mai are ceva de făcut;
   - tăietorul de mesaje, neantrenat din 23 decembrie, și rândurile vechi din `old7`, refăcute cu uneltele de azi.
7. **Cererile obișnuite, blocate la 80%**, și cei 12 pași greșiți la schimbări (review): de citit ce vede modelul acolo.
8. **O singură sursă pentru mulțimi** („restul”, „celelalte”, „ultimele două”): azi „restul” are două înțelesuri, în registrul mașinii virtuale și în căutare (review, punctul 4). Tot acolo, „același lucru și pentru X”.
9. **Cuvintele de gramatică scoase din unealta de desen**, prin biblioteca `soplang-nlu/lib/words`.

## Ce vreau verificat la review

1. **Acum, modelul nou din `models/review/candidate.zip`** (versiunea 17, media lui v35) pe aceleași cinci seturi ascunse, față de 3.0.174. Tabelul acesta e condiția publicării.
2. **Cuvintele arătate în nume** (`770405e`): doar cele ale uneltelor; restul e ascuns de citirea sintactică. Ce se pierde față de o listă scoasă din mesaje?
3. **Regula de golire reparată** (`077a9cf`): mai golește vreun mesaj ascuns desenul fără să fie cerut?
4. **Căutarea după săgeată** (`30bd8f0`): alege vreodată alt nod decât cel spus?

## Scăpări cunoscute

- Comutatorul Auto-draw nu se salvează cu desenul.
- Două antrenări aproape identice diferă cu până la 15 puncte pe un set, iar poveștile din Replay cu vreo 8 noduri de la o trecere la alta: o comparație cere seturile generale, nu poveștile.
- Rândurile mai vechi (`runs/allk2/old7`) nu au fost reconstruite cu reparațiile din 25 decembrie.
