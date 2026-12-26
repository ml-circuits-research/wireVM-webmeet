# Plan: desenarea în WebMeet

Starea e în [status.md](status.md). Review-ul din [review.md](review.md) vine o dată la trei ore sau când îl cere proprietarul. Planul și starea se rescriu cel puțin o dată pe oră cât se lucrează. Scris pe 26 decembrie, 07:51.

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

Pe pagină e **4.0.175**, publicată la 06:57, singura publicare din noaptea asta.

| procente | 3.0.174 | antrenarea dinainte (v35) | **4.0.175, pe pagină** (v36) |
| --- | ---: | ---: | ---: |
| cereri obișnuite: pași făcuți | 80 | 80 | **84** |
| pași ignorați / greșiți | 9 / 11 | 9 / 11 | **7 / 9** |
| desene întregi corecte | 62 | 63 | **69** |
| desene în care dispare un nod care trebuia să rămână | 1,4 | 1,0 | **0,8** |
| operațiile lipsă: mesaj făcut corect | 5 | 67 | **70** |
| cereri imposibile: spune că nu poate | 0 | 38 | **48** |
| mesaje scrise, ținute deoparte: corecte | 68 | 84 | **85** |

**Reparate după publicare, încă nu pe pagină:**

1. **„Șterge toate liniile” ștergea toate nodurile.** Căutarea citea doar „șterge toate”, nu expresia întreagă. Greșeala e și pe pagină, dar acolo vizitatorul e întrebat înainte de orice ștergere.
2. **Ce era deja făcut oprea restul mesajului.** La „fă Kiln roșu și restul albastre”, dacă nodul Kiln era deja roșu, restul rămânea neatins.
3. **„Tot restul”, „toate celelalte”** sunt înțelese ca nodurile rămase.
4. **Regula care completează numele** nu mai strică niciun nume din cele 3.181 numărate (înainte strica 7).
5. **„De două ori mai mare”** era citit ca două mărimi.

Pe toate seturile cifrele rămân practic aceleași: seturile nu conțin aproape deloc astfel de formulări. Câștigul l-am văzut pe vreo 60 de cereri scrise anume.

## Ce urmează, în ordine

1. **De discutat cu proprietarul dimineața:** publicăm reparațiile acum, ca 4.0.176, sau împreună cu modelul următor?
2. **Modelul următor (v37)** se antrenează din 07:09, până pe la 08:40. A primit runda 16 de date: 4.585 de conversații. Se măsoară pe toate seturile și se compară cu 4.0.175; dacă e mai bun, merge la review.
3. **Runda 17 de date**, 60 de fișiere, în lucru de la 07:41. E comandată din ce lipsește, numărat pe greșelile lui 4.0.175:
   - redenumiri spuse fără cuvântul „rename”: 10 din cele 26 de schimbări greșite; „replace” și „shorten” nu apar deloc în date;
   - săgeți spuse începând cu capătul lor: 6 din 26; cam 150 de mesaje din 43.954;
   - mărimi schimbate cu o treaptă sau de câteva ori: 98 și 39 de mesaje;
   - noduri legate cu alte verbe („chain”, „string”): 106 mesaje, iar modelul a șters nodurile în loc să le lege;
   - „A cu B, B cu C”: 5 mesaje; un nod legat de toate celelalte; cel puțin cinci săgeți într-un mesaj; text dictat;
   - „ia X și fă-l …”: 4 mesaje din 99.398; modelul citește „ia” drept „scoate” și șterge nodul;
   - toate săgețile deodată: 3 mesaje cer ștergerea lor, niciunul întoarcerea lor.
4. **Antrenarea de după**, cu runda 17, lista de cuvinte refăcută și conversațiile cu „tot restul” (186) reconstruite cu uneltele reparate.
5. **Ipoteză: numele sărite.** Din 327 de desene greșite, la 117 lipsește un nod. Jumătate din numele lipsă (81 din 161) i-au fost oferite modelului și nu le-a folosit. De încercat să i se arate ce nume au rămas neatinse înainte să se oprească; el hotărăște dacă mai are ceva de făcut.
6. **Un singur apel pentru mai multe săgeți** (versiunea 19 de execuție, gata pe ramura `arrows-to-rows`, cu teste). „Leagă Harbour de toate celelalte” cerea câte un apel pentru fiecare nod, iar modelul făcea 3 săgeți din 7. Acum căutarea dă mulțimea, iar unealta face săgețile; la fel pentru „întoarce toate săgețile”. Nu ajută modelul de pe pagină: intră cu antrenarea de la punctul 4. Din datele scrise, 153 de rânduri enumerau astfel de săgeți una câte una; acum 11.
7. **Din review:** golirea desenului cerută de verbul propoziției, nu de un cuvânt de oriunde; „many” și „number” într-o carte a uneltei; mărirea unui nod care le mărește pe toate zece (pe 12 cereri scrise de mine nu s-a repetat).
8. **Mai târziu:** numele tăiate în două de cititor; varianta rapidă pentru telefon, pe datele noi; tăietorul de mesaje, neantrenat din 23 decembrie; rândurile vechi din `old7`; o singură sursă pentru mulțimi; cuvintele de gramatică scoase din unealta de desen.

## Ce vreau verificat la review

1. **4.0.175, așa cum e pe pagină**: conversații întregi, nu doar mesaje separate.
2. **Reparațiile de după publicare** (`6e0ddb7`), pe seturile ascunse: mai ales mulțimi de săgeți („toate săgețile în afară de…”) și „tot restul”. Strică ceva?
3. **Schimbările pe un desen**, neclintite la 80% din pași în cinci antrenări: ce au în comun cele 32 de pași ignorați?

## Scăpări cunoscute

- Comutatorul Auto-draw nu se salvează cu desenul.
- Două antrenări aproape identice diferă cu până la 15 puncte pe un set, iar poveștile din Replay cu vreo 8 noduri de la o trecere la alta: o comparație cere seturile generale, nu poveștile.
- Rândurile mai vechi (`runs/allk2/old7`) nu au fost reconstruite cu reparațiile din 25 decembrie.
