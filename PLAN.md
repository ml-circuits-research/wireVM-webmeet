# Plan: desenarea în WebMeet

Starea e în [status.md](status.md). Review-ul din [review.md](review.md) vine o dată la trei ore sau când îl cere proprietarul. Planul și starea se rescriu cel puțin o dată pe oră cât se lucrează. Scris pe 26 decembrie, 13:10.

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

- **26 decembrie, 11:26–11:36.** Un model mai bun la sute de cazuri nu se ține pe loc pentru două erori: se adună toate seturile și se citesc cazurile. Numărul de noduri din povești e subiectiv; important e ca modelul să nu inventeze și să nu strice.
- **26 decembrie, 11:33.** toolVSS și modelul de apeluri (FunctionGemma) se reantrenează pe datele mari de acum și se compară.
- **26 decembrie, în jur de 13:00.** Toate modelele din pagină, și cel extern (apiLLM), au aceleași unelte; instrucțiunile celui extern se aduc la zi.

## Unde suntem

Pe pagină e **4.1.176** (modelul v37), de la 11:43.

| procente | 3.0.174 | 4.0.175 | **4.1.176, pe pagină** |
| --- | ---: | ---: | ---: |
| cereri obișnuite: pași făcuți corect | 80 | 84,1 | **84,2** |
| desene întregi corecte | 62 | 69 | **69** |
| desene în care dispare un nod care trebuia să rămână | 1,4 | 0,8 | **0,7** |
| operațiile rare: mesaj făcut corect | 5 | 70 | **72** |
| mesaje scrise, ținute deoparte: corecte | 68 | 85 | **86** |

**Întrebările de cunoștințe („What do you know about Rome?”) aproape că nu mai erau învățate.** În cele 844.934 de exemple ale modelului de pe pagină sunt 6.604 cu unealta de cunoștințe, toate în setul vechi, `old7`; în cele 645.694 scrise de atunci, niciunul. Trei cauze, trei reparații: 1.669 de întrebări adunate și scrise azi dau 7.018 exemple pentru v38 (202 întrebări ținute deoparte); 61 de cuvinte noi văzute de model („inhabitants”, „habitat”); unealta răspunde cu o propoziție întreagă („The capital of France is Paris.”) sau spune „I have nothing on record about helium”.

**O cauză găsită prin numărare: 10% din mesajele scrise nu au ajuns niciodată la antrenare.** Din cele 98.749 de mesaje de dinainte de runda 17, 9.950 nu au dat niciun exemplu: 5.169 de conversații lipseau cu totul, iar 2.490 erau tăiate la mijloc. Construirea datelor execută fiecare mesaj prin uneltele adevărate și îl lasă afară dacă rezultatul nu e cel scris de autor. Deci o formulare pe care unealta o înțelege greșit dispare și din date, iar modelul nu o vede niciodată. În runda 17, scrisă anume pe formulările la care greșește modelul, dispărea un sfert.

| mesaje cu exemple de antrenare | înainte | acum |
| --- | ---: | ---: |
| runda 17, scrisă pe greșelile lui 4.0.175 (5.767 de mesaje) | 74% din conversații | 87% |
| mesajele pierdute din rundele dinainte (12.749) | 3.002 | 7.815 |

**Greșeli adevărate ale uneltelor găsite așa**, reparate, pe pagină de la 11:43: „Step 1 to Step 4” făcea două noduri, nu patru; „toate în afară de X. Și dă-i lui X alt nume” schimba sau ștergea și nodul X; „fiecare dintre stele” însemna toate nodurile; „toate nodurile care nu sunt legate de X” însemna toate nodurile; un nume de mai multe cuvinte ales bine de model era corectat greșit. Pe seturile de verificare cifrele rămân la fel: ele nu conțin astfel de formulări.

## Ce urmează, în ordine

1. **v38 se antrenează din 12:48**, trei treceri; estimat gata pe la 13:50, măsurat pe la 14:45. Dacă e mai bun la adunarea tuturor seturilor, devine versiunea 5.0.177 și intră la review.
2. **Datele lui v38**: 608.149 de exemple. Toate conversațiile, cele vechi și cele noi, au trecut prin aceleași unelte, câte cinci variante de nume. Până acum exemplele veneau din construiri diferite și se contraziceau: aceeași cerere avea uneori două răspunsuri.
3. **Ce primește modelul nou în plus** (versiunea 19 de execuție): un singur apel pentru mai multe săgeți sau pentru o mulțime găsită deja („both”, „them”); numele rupte de cititor, oferite și întregi (cam 2% din mesaje: „Tenor sax 35” ajungea „sax 35”); textele de scris pe săgeți care nu sunt nume („at least once”).
4. **Antrenare**: probă scurtă, trei treceri pornind de la v37, medie, măsurare pe toate seturile, review. Din `old7` (199.240 de exemple vechi) intră numai conversațiile cu profil sau cunoștințe, 77.634 de exemple: datele noi au 1.880 de exemple cu o notă de profil, cele vechi 30.668, iar fără ele modelul poate uita profilul. Restul lui `old7`, desene care nu au fost reconstruite cu uneltele de azi, rămâne afară. Dacă e mai bun: versiunea 5.0.
5. **Ce nu se poate construi nici acum** (circa 4.000 de mesaje): descrieri pe care căutarea nu le citește („cel mai nou”, „cutia cu trei săgeți”, „ce alimentează X”), schițe de poveste care nu desenează nimic, ștergeri spuse fără un cuvânt de ștergere (rămân afară dinadins). De reparat doar ce e frecvent, cu reguli generale.
6. **Ipoteză: numele sărite.** Jumătate din numele lipsă din desenele greșite (81 din 161) i-au fost oferite modelului și nu le-a folosit. De încercat să i se arate ce nume au rămas neatinse înainte să se oprească; el hotărăște.
7. **Aceleași unelte la toate modelele.** Modelul extern avea pe pagină o listă veche, de 94 de unelte. Acum primește exact cele 74 ale modelelor locale, cu instrucțiuni noi, și trece prin aceeași execuție. Merge în pagina de probă, cu un furnizor simulat; pe 14 cereri ale mele, date unui model Claude, toate au ieșit corect. Tot aici s-a găsit că, pe pagina publicată, în chat modelul extern nu răspunde deloc (eroare internă la fiecare mesaj); repararea intră în versiunea următoare.
8. **De la modelul extern merită luat un singur lucru: mutarea, alăturarea și copierea mai multor noduri deodată.** Uneltele de azi `draw-move`, `draw-shift`, `draw-place` și `draw-copy` să accepte o mulțime găsită, cum fac deja culoarea și mărimea. Lista rămâne la 74. Are nevoie de exemple noi, deci intră în antrenarea de după v38.
9. **Comparație cerută de proprietar.** toolVSS, antrenat pe exemplele lui v37, după trei treceri: 57% din desene întregi corecte (wireVSS 69%), 88% din modificări (92%). După v38 primește încă trei treceri pe datele noi (pornesc singure, aprox. 45 de minute); dacă rămâne pe la 60%, e prea mic. FunctionGemma: după aceea, o trecere, aprox. 4 ore; în pagină are nevoie de codul care îl pornește, iar fișierul lui are 292 MB.
   **Din review:** redenumiri necerute; săgeți între două noduri spuse prin poziție („al doilea din dreapta”); culoarea cu majusculă, care pe 40 de propoziții ale mele a mers.
10. **Mai târziu:** numele tăiate în două de cititor; varianta rapidă pentru telefon, pe datele noi; tăietorul de mesaje; rândurile vechi din `old7`; o singură sursă pentru mulțimi; cuvintele de gramatică scoase din unealta de desen.

## Ce vreau verificat la review

1. **Modelul v38**, când ajunge în `models/review/candidate.zip` (estimat 14:45): seturile ascunse față de 4.1.176.
2. **Cele 7 cazuri cu noduri pierdute ale lui v37**: ce fel de greșeală e fiecare, fără a cita textul? Un nod străin șters, un mesaj ambiguu, o corectare în vorbire („șterge A, ba nu, B”)?
3. **Excepțiile**: „toate în afară de X”, urmate de altă schimbare pentru X. Mai e vreo formulare în care X primește schimbarea celorlalte?
4. **Schimbările pe un desen**: ce au în comun cei 32 de pași ignorați?

## Scăpări cunoscute

- Comutatorul Auto-draw nu se salvează cu desenul.
- Două antrenări aproape identice diferă cu până la 15 puncte pe un set, iar poveștile din Replay cu vreo 8 noduri de la o trecere la alta: o comparație cere seturile generale, nu poveștile.
- Rândurile mai vechi (`runs/allk2/old7`) nu au fost reconstruite cu reparațiile din 25 decembrie.
