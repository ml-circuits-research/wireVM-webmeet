# Plan: desenarea în WebMeet

Starea e în [status.md](status.md). Review-ul din [review.md](review.md) vine o dată la trei ore sau când îl cere proprietarul. Planul și starea se rescriu cel puțin o dată pe oră cât se lucrează. Scris pe 26 decembrie, 04:27.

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

## Unde suntem

Pe pagină e tot **3.0.174**; în noaptea asta nu s-a publicat nimic. Greșeli găsite și reparate:

1. **Operații lipsă din date** (00:43). Anularea, refacerea, golirea, întoarcerea unei săgeți, copierea, grupurile și ajutorul nu apăreau în nicio conversație de antrenare. Am adăugat 5.672 de conversații.
2. **Noduri ghicite** (01:20). Modelul nu vede desenul, îl văd uneltele. La „colorează ultimele două”, datele îl învățau totuși să arate spre un nod. Am refăcut 16.864 de conversații: acum trimite descrierea la unealta de căutare.
3. **Lista de cuvinte cunoscute, rămasă în urmă** (03:06). Modelul primește doar cuvintele dintr-o listă, făcută pe 23 decembrie. „undo”, „redo”, „reverse”, „clear”, „erase” lipseau din ea, așa că „Undo.” și „Redo.” arătau la fel. Am refăcut lista din toate cererile de azi.
4. **Tot desenul golit la o cerere de a șterge un nod** (review, 03:45). Regula de golire accepta orice mesaj cu „off”. Reparată la 03:49; cele 584 de mesaje de golire din date trec în continuare.
5. **Noduri spuse prin săgeata lor** (04:10). „Cel dinainte de X”, „cine primește ceva de la X”: 1 din 20 reușite. Unealta de căutare le înțelege acum după săgeți, cu orice verb, și am scris 3.818 conversații pentru ele.
6. **Lista mare de cuvinte strică numele** (04:24, prima trecere a antrenării în curs). Desenele cu un nume ca „search index” au scăzut de la 66% la 60%, celelalte au crescut de la 66% la 73%. În nume, modelul vede acum doar cuvintele foarte dese; în restul propoziției, lista întreagă. Intră în antrenarea următoare.

| procente | pe pagină | seara de 25 | + operații lipsă | + descrieri corectate |
| --- | ---: | ---: | ---: | ---: |
| cereri de desen obișnuite: pași făcuți | 80 | 81 | 80 | 80 |
| pași ignorați | 9 | 9 | 9 | 10 |
| pași greșiți | 11 | 10 | 11 | 10 |
| operațiile lipsă: mesaj făcut exact | 5 | 4 | 59 | **62** |
| cereri imposibile: spune că nu poate | 0 | 0 | 43 | **43** |
| mesaje scrise, ținute deoparte: exact | 68 | 79 | 78 | **81** |

Câștigul e la operațiile lipsă și la mesajele noi. Pe cererile obișnuite, setul vechi stă pe loc la 80%.

## Ce urmează, în ordine

1. **Antrenarea cu lista nouă de cuvinte** (v35) se termină pe la 05:00, măsurată pe la 05:15. Cel mai bun model al ei ajunge în `models/review/candidate.zip` pe la 05:45.
2. **Antrenarea următoare** (v36) pornește imediat după ea, cu runda nouă de date și cu lista separată pentru nume; gata pe la 06:25, măsurată pe la 06:45.
3. **Publicarea, o singură dată, înainte de ora 8**, cu cel mai bun dintre ele, după tabelul review-ului pe seturile ascunse, dacă e mai bun și nu șterge mai mult decât cel de pe pagină. Fereastra de acord la ștergere rămâne.
4. **Dimineața: rezultatele, împreună cu proprietarul.**
5. **Rundele de după**, fiecare schimbare măsurată separat:
   - **nume tăiate în două de cititorul de sintaxă** („paint shed”, cu „paint” luat drept verb): modelul nu are spre ce să arate, fiindcă numele întreg nu îi este oferit. Unealta scrisă pe 25 decembrie (versiunea 15) îi dă înapoi 12 din 25 de astfel de nume. A rămas neintegrată; câștigul e mic, dar principiul e corect. Cere reconstruirea datelor, altfel modelul ar învăța să nu folosească numele oferite;
   - **varianta rapidă** (`v32`): lăsată deoparte pentru că pierdea 17 noduri față de 13; de reluat pe datele noi, fiindcă viteza pe telefon contează;
   - **ipoteză:** în 146 din 343 de desene greșite lipsește un nod, pentru că modelul sare un nume. Mașina virtuală știe ce nume au rămas neatinse: i le arată modelului înainte să se oprească, iar el hotărăște dacă mai are ceva de făcut;
   - tăietorul de mesaje, neantrenat din 23 decembrie, și rândurile vechi din `old7`, refăcute cu uneltele de azi.
6. **Cererile obișnuite, blocate la 80%**, și cei 12 pași greșiți la schimbări (review): de citit ce vede modelul acolo.
7. **O singură sursă pentru mulțimi** („restul”, „celelalte”, „ultimele două”): azi „restul” are două înțelesuri, în registrul mașinii virtuale și în căutare (review, punctul 4). Tot acolo, „același lucru și pentru X”.
8. **Cuvintele de gramatică scoase din unealta de desen**, prin biblioteca `soplang-nlu/lib/words`.

## Ce vreau verificat la review

1. **Pe la 05:45, modelul nou din `models/review/candidate.zip`** (versiunea 17) pe aceleași cinci seturi ascunse, față de 3.0.174. Tabelul acesta e condiția publicării.
2. **Cele două liste de cuvinte** (`d76c619`): lista întreagă în propoziție, doar cuvintele foarte dese în nume. Pragurile (10 și 100 de cereri) sunt alese pe numele din antrenare. E o regulă destul de generală?
3. **Regula de golire reparată** (`077a9cf`): mai golește vreun mesaj ascuns desenul fără să fie cerut?
4. **Căutarea după săgeată** (`30bd8f0`): alege vreodată alt nod decât cel spus?

## Scăpări cunoscute

- Comutatorul Auto-draw nu se salvează cu desenul.
- Două antrenări aproape identice diferă cu până la 15 puncte pe un set, iar poveștile din Replay cu vreo 8 noduri de la o trecere la alta: o comparație cere seturile generale, nu poveștile.
- Rândurile mai vechi (`runs/allk2/old7`) nu au fost reconstruite cu reparațiile din 25 decembrie.
