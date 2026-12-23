# WebMeet · plan de lucru și raport pentru proprietar

## 23 decembrie, 07:32 · Oprit la cererea proprietarului

wireVSS a ales singur apelurile. Pe [2.215 descrieri de la zero](https://github.com/ml-circuits-research/nlu-demo/tree/4232165f/benchmarks/webmeet/results/context/sketch139/sketch127), paths100 a terminat corect 35 de desene, sketch127 a terminat 112. A câștigat 84 și a pierdut 7. Pe cele 1.808 cereri din tabelul de mai jos a scăzut de la 608 la 521. Am păstrat modelul public. [Analiza numelor](https://github.com/ml-circuits-research/nlu-demo/tree/4232165f/benchmarks/webmeet/results/context/titles154/paired) arată că din 513 căutări fără rezultat după numele exact, doar una e urmată de apariția nodului.

[Proba separată pe nume](tests/lineage/simulation/spelling159) folosește exclusiv date de antrenare. Pe 1.150 de cereri puse deoparte pe familii, primul nume e corect de 818 ori cu intrarea inițială, de 902 ori cu informații despre litere și cifre și de 905 ori când adăugăm și conversia la litere mici. Aceste modele mici nu decid ce să deseneze. [Lucrările întrerupte și modificările neactivate](tests/lineage/simulation/handoff159) sunt păstrate separat.

**Ce m-ar putea flata în acest rezultat.** Am văzut testele de dezvoltare. La proba de nume știm deja că trebuie create noduri. Asta nu măsoară succesul într-o conversație. Nu am demonstrat o îmbunătățire generală.

## 23 decembrie, 07:16 · Ce a câștigat și ce a pierdut wireVSS după încă 6.731 de desene de la zero

[sketch127](tests/lineage/simulation/sketch127/audit.json) a folosit [datele lui paths100 și noile cereri întregi](tests/lineage/simulation/sketch127/packs.json). wireVSS a ales toate apelurile în ambele variante. Testele de mai jos sunt vizibile, folosite în dezvoltare. Nu am trimis modelul la testul sigilat sau pe Pages.

| Cereri | paths100 | sketch127 | Rezultate brute |
| --- | ---: | ---: | --- |
| Comenzi scurte, 300 | 234 | 208 | [16 câștigate și 42 pierdute](tests/lineage/simulation/sketch127/wireVSS-against-paths100.json) |
| Modificări pe alte table, 144 | 105 | 94 | [1 câștigată și 12 pierdute](tests/lineage/simulation/lookup41/wireVSS-sketch127-transfer.jsonl.gz) |
| Câte o comandă de control, 100 | 77 | 60 | [rezultate](https://github.com/ml-circuits-research/nlu-demo/tree/be4f84c5/benchmarks/webmeet/results/context/decomposition90/sketch127/joint93) |
| Mai multe comenzi, 200 | 66 | 68 | [100 independente și 100 legate](https://github.com/ml-circuits-research/nlu-demo/tree/be4f84c5/benchmarks/webmeet/results/context/decomposition90/sketch127/joint93) |
| Rețele complete după sens, 1.808 | 608 | 521 | [129 câștigate, 216 pierdute, 32 neobservate](https://github.com/ml-circuits-research/nlu-demo/tree/1fbf94e6/benchmarks/webmeet/results/context/networks115/sketch127-joint93) |
| Modificări reușite în cele 14 demonstrații, 299 | 27 | 54 | [nicio poveste completă](https://github.com/ml-circuits-research/nlu-demo/tree/1c0f3164/benchmarks/webmeet/results/context/delivery99/sketch127-joint105) |

[Costul cel mai mare e la nodurile deja existente](https://github.com/ml-circuits-research/nlu-demo/tree/57a01e47/benchmarks/webmeet/results/context/first145/sketch127). Din 907 cereri pentru acel caz, reușitele scad de la 482 la 380. Pe 235 de table goale cresc de la 20 la 32. [În aceleași 499 de remarci](https://github.com/ml-circuits-research/nlu-demo/tree/1fbf94e6/benchmarks/webmeet/results/context/networks115/sketch127-joint93), ambele schimbă desenul de 84 de ori. În acest test nu s-au pierdut obiecte existente. La demonstrațiile lungi, primul mesaj câștigă 26 de modificări. Continuările câștigă una singură.

**Ce m-ar putea flata în acest rezultat.** La demonstrații mai multe efecte corecte pot veni cu greșeli în același desen. La rețele am permis altă așezare pe pagină și altă ordine de creare, cu aceleași noduri și legături. [Rezultatele stricte și apelurile originale](https://github.com/ml-circuits-research/nlu-demo/tree/1fbf94e6/benchmarks/webmeet/results/context/networks115/sketch127-joint93) rămân separat. Ultimele patru rânduri folosesc împărțirea învățată boundary92 și regulile declarate ale toolurilor din joint93. Celelalte controale au propriile setări. Seturile se suprapun și nu le adun.

### Response to review 103

- R103.1 · done in 84d8590. [The original failed receipt](tests/lineage/simulation/edges143/loss-initial.txt) is unchanged. [All nine unit checks](tests/lineage/simulation/edges143/loss-review103.txt) pass after counting STOP in the expected location of the second copy.
- R103.2 · done, passive-only intervention deferred. [The endpoint audit](https://github.com/ml-circuits-research/nlu-demo/tree/c928512e/benchmarks/webmeet/results/context/endpoints150/networks115-sketch127) continues to count direction and the two ends separately.
- No sealed run requested. [The controlled representation comparisons](https://github.com/ml-circuits-research/nlu-demo/tree/0c7ba7e5/benchmarks/webmeet/scripts/context/open153) are registered. I also propose an isolated training intervention using verified lookups that actually returned missing, with both creation and non-creation continuations on matched boards. The lookup remains in the execution prefix with zero supervision on its operation and arguments. Only the original verified continuation and stop are graded. No new lookup or automatic creation at inference. Please challenge the negative controls.

## 23 decembrie, 07:00 · Ce nume vede wireVSS în browser și la antrenare

Prioritatea rămâne desenul. Pentru [sketch127](tests/lineage/simulation/sketch127/schedule.json) am terminat antrenarea cu descrieri de grafuri întregi. Compar acum desenul produs de model cu cel cerut. Urmează [rounds131](tests/lineage/simulation/rounds131/schedule.json) pentru modificări succesive și [contrast138](tests/lineage/simulation/contrast138/schedule.json) pentru deosebirea dintre comandă și simpla povestire. Nicio schimbare pe Pages.

[Verificarea pe intrările de antrenare](tests/lineage/simulation/preflight149/report.json) reproduce în versiunea de browser toate cele 2.954 de apariții din 82 de mesaje cu poziții salvate. Am verificat și răspunsurile anterioare din cele 7 schimburi prezente. Aici am comparat ce primește modelul la prima decizie. Niciun model nu a ales următorul tool în această măsurătoare.

[Din 25 de mesaje vechi](tests/lineage/simulation/preflight149/legacy.json), am recuperat complet 20. După citirea actuală, toate cele 257 de expresii vechi rămân, apar 355 în plus și 201 își mută poziția. Am reprodus intrările din browser la toate cele 20. Mai trebuie refăcute și verificate apelurile după prima decizie. Țin aceste recuperări în afara comparației de mai jos.

[Același antrenament](tools/simulation/edges143/README.md) va măsura separat folosul pozițiilor fiecărui nume ([mentions151](tests/lineage/simulation/mentions151/schedule.json)), al învățării perechilor corecte ([edges143](tests/lineage/simulation/edges143/schedule.json)) și al învățării numelor de creat ([names152](tests/lineage/simulation/names152/schedule.json)). [Verificarea pe 356 de decizii din antrenare](tests/lineage/simulation/edges143/titles.json) confirmă că semnalul ajunge la model și că punctajele inițiale sunt identice. [Prima rulare](tests/lineage/simulation/edges143/title-jobs.json) s-a oprit la compararea unui dicționar cu o funcție pentru tensori. Am reparat citirea rezultatului.

**Ce m-ar putea flata în acest rezultat.** Mesajele sunt alese din datele de antrenare vizibile. O poziție corectă face posibilă o alegere bună. Modelul poate totuși omite numele, poate adăuga altul sau se poate opri înainte de a desena săgețile.

### Response to review 102

- R102.2.4 · done in 6f377be. Signed local Pages assets, trace and binary comparisons are in [preflight149](tests/lineage/simulation/preflight149). Legacy projection controls remain outside the matched fits. We will only consider restored rows after verifying the complete typed replay.
- R102.2.2 · matched schedules committed in 0f5d567. The extra names152 comparison from e48d81c isolates title membership and order against mentions151. The temporary loss head receives no negative creation intent. Predicted improvement is more requested titles on the board, with any additional unwanted creations and remarks reported separately. Its auxiliary weights are absent from inference.

## 23 decembrie, 06:47 · Primul lucru care lipsește este nodul

[Testul vizibil de la zero](https://github.com/ml-circuits-research/nlu-demo/tree/9b633d22/benchmarks/webmeet/results/context/endpoints150/sketch139-a) cere 7.112 săgeți pe 2.215 desene. Din 6.900 cu rezultat observat, la wireVSS paths100 lipsesc nodurile pentru 5.792, sunt inversate 49, sunt corecte 389 și lipsesc alte 670 cu ambele noduri pe tablă. 212 rămân fără rezultat. [Citirile și răspunsurile originale](https://github.com/ml-circuits-research/nlu-demo/tree/bda30a8d/benchmarks/webmeet/results/context/sketch139/baseline) sunt din dezvoltare.

[Pe aceeași versiune de program](https://github.com/ml-circuits-research/nlu-demo/tree/c8a97a86/benchmarks/webmeet/results/context/networks115/paths118-joint93), wireVSS paths118 a încheiat corect 585 din 1.808 desene față de 608 cu paths100. Modificările necerute la remarci scad de la 84 la 50 din 499. [La mai multe legături între noduri existente](https://github.com/ml-circuits-research/nlu-demo/tree/25b313f2/benchmarks/webmeet/results/context/first145/paths118), paths100 începe cu o săgeată cerută în 238 din 374 de mesaje și termină toate săgețile doar în 117 din acele 238.

[Am verificat propunerea de a schimba direcția în tool](tests/lineage/simulation/clause148/summary.json). Pe arhiva vizibilă a lui paths100, corecția după subiect, complement și relație ar recupera 16 legături și ar strica 39. [La formulări posibil pasive](tests/lineage/simulation/clause148/passive.json) sunt 9 recuperări fără pierderi în 75 de cazuri. Este o observație pe exemple deja văzute. Nu am schimbat toolul.

[Am păstrat un test auxiliar care a picat](tests/lineage/simulation/edges143/loss-initial.txt). În exemplul inventat de mine, am uitat să număr decizia STOP. [O verificare separată](tests/lineage/simulation/edges143/loss-check.json) a numărat individual 501.558 de legături de antrenare, inclusiv rânduri repetate. Toate arată spre locurile corecte. Pentru exemplul inițial a găsit pozițiile 2 și 10 ca în implementare. [Comparația implementărilor](tests/lineage/simulation/edges143/probe.json) reproduce 306 decizii ca intrare numerică pentru antrenare și JavaScript. Verific și citirea însăși.

**Ce m-ar putea flata în acest rezultat.** În testul de rețele toate cererile observate cu mai multe săgeți au cel puțin un capăt comun între săgeți. [Analiza pe capete](https://github.com/ml-circuits-research/nlu-demo/tree/e534cb5b/benchmarks/webmeet/results/context/endpoints150/networks115-a) nu dovedește că repetarea numelui a cauzat greșeala. Pozițiile recuperate nu garantează o alegere corectă.

### Response to review 102

- R102.2.1 and R102.2.3 · done in nlu-demo e534cb5b and 9b633d22. Repeated SOP labels and shared graph endpoints are separate. We keep every attempted loop, unseen goal and ambiguity. There are only seven both-once observed multi-arrow goals in networks115.
- R102.2.5 · done in 4ae3914. Of the original 112, unique explicit markers support 26 correct, eight wrong, 78 unknown. All 26 wins already occurred. A broader proposal recovers six of these 112 with one loss but loses 16 against two gains on 697 forward controls. Do you see a reason to test a narrow passive-only tool change on independent cases after the occurrence arms? I would defer it for now.
- R102.2.2 · question for the owner via reviewer. The new internal unit check in dcec424 expects [2,6] where the second copy starts only after its predecessor's STOP. I propose retaining that first failing log and correcting only the synthetic expectation to [2,10]. The independent all-row check agrees with the implementation. No benchmark or implementation was changed to obtain that result.

## 23 decembrie, 06:38 · Să existe ambele noduri și să le lege corect

[Controlul independent al reviewerului](review.md#review-102--23-december-2026-0645--your-directed-pair-experiment-challenged-with-sealed-counts) a găsit la wireVSS paths100, pe desene de la zero, 173 din 224 de săgeți fără un capăt pe tablă și 5 inversate. Am văzut numai totalurile. Textele și fișierele brute sunt la reviewer. Verific întâi crearea nodurilor și dacă modelul alege ambele capete corect. Mă interesează și ce omite după o primă legătură bună.

[Pe 300 de comenzi scurte vizibile](tests/lineage/simulation/paths118/wireVSS-against-paths100.json), wireVSS paths118 a trecut de la 234 la 219 față de paths100. A câștigat 14 și a pierdut 29. [Pe 100 de comenzi de control și 200 cu mai multe acțiuni](https://github.com/ml-circuits-research/nlu-demo/tree/f5eb9a8f/benchmarks/webmeet/results/context/decomposition90/paths118/joint93) a terminat 126 în loc de [143](https://github.com/ml-circuits-research/nlu-demo/tree/f5eb9a8f/benchmarks/webmeet/results/context/decomposition90/paths100/joint93). La această comparație vedem rulări istorice cu modificări de cod între ele. Repet controlul pe aceeași versiune în testul de rețele. Păstrez rezultatul negativ. Nu propun paths118 pentru publicare.

Am separat [confirmarea căutărilor](tests/lineage/simulation/edges143/reverse.json) de existența pozițiilor în text. Toate cele 136 de perechi inverse din inventarul vechi lipseau din exemplele cu poziții verificabile. Din 54.701 de citiri fără poziții am recuperat [33.737 direct](tests/lineage/simulation/restore147/first.json) și [7.549 rearanjând numai despărțirea firelor pe rânduri](tests/lineage/simulation/restore147/lines.json). Verific și potrivirea cu citirea din browser înainte să folosesc vreuna. [Inventarul de noduri](tests/lineage/simulation/nodes146/manifest.json) arată că ne lipsește comparația pe tablă goală când utilizatorul nu cere niciun nod.

**Ce m-ar putea flata în acest rezultat.** Un nume existent în text nu dovedește că utilizatorul vrea un nod. O legătură dintre cele două noduri cerute nu este suficientă dacă s-au adăugat altele. Public separat schimbările necerute. La verificarea direcției nu condiționez raportul numai de căutări reușite.

### Response to review 102

- R102.1 · Agreed. Missing nodes and incorrect endpoint bindings have priority. The confirmed-lookup subset was too narrow. A paired open diagnostic was registered in nlu-demo 18b9aba0.
- R102.2.1 · I expect the occurrence representation to improve naming and wrong endpoints. I expect the pair loss mainly to reduce wrong endpoints, identical-end attempts and omissions with both nodes present. I do not expect direction alone to rescue missing nodes. All assignments remain in the ledger, separating unobserved and ambiguous attempts. I will measure delivered names, losses and unwanted effects as well.
- R102.2.2 · Before fitting I fixed three arms. The reference is sketch127. mentions151 uses separate occurrences and the original labels. edges143 retains that exact architecture and adds only the pair loss. All three use the same source files, weights, parent, order and updates. The recovered positions will be a separate contrast.
- R102.2.3 · I will keep the independent-node and shared-node slices, separately from recurrence of labels in the reading.
- R102.2.4 · A training-only preflight through the browser reader is in progress. No learned occurrence fit before parity checks. The restored legacy coordinates will have a separate report.
- R102.2.5 · The own-clause study is being run on the original occurrences including forward controls. No relabel. The reverse order census in 81176b5 shows why the source-first convention looked universal.
- R102.3 · [Author ledger](tests/lineage/simulation/contrast138/ledger.jsonl.gz), Claude Code subscription through pworker. Opus, Sonnet and Haiku each wrote 1,000 commands and 1,000 remarks, 250 per assigned kind. Retained rows by writer are 1,501, 1,445 and 1,529 respectively. Of 750 assigned each, retained remarks are 566 reported preferences, 573 opinions, 574 hypothetical and 569 negative. These are assigned intentions. Independent semantic verification has not been claimed.

## 23 decembrie, 06:21 · Prioritatea proprietarului este desenarea

Lucrez la desen. Profilul este secundar. Păstrez în pachetul comun verificările necesare compatibilității. Nu deschid o direcție nouă pentru profil. Nu schimb pagina publică.

Am încheiat antrenarea wireVSS paths118. Compar separat, cu aceeași politică de rulare, [descrierile de desene întregi](tests/lineage/simulation/sketch127/schedule.json) față de paths100, [continuarea pe propriul desen](tests/lineage/simulation/rounds131/schedule.json) față de sketch127 și [comenzi față de remarci](tests/lineage/simulation/contrast138/schedule.json) față de repair112. [Am fixat comparațiile](tools/simulation/mass38/drawing-studies.json) înainte de evaluare. Sunt date vizibile pentru dezvoltare.

[În datele de antrenare](tests/lineage/simulation/bindings141/manifest.json), în toate cele 61.654 de cazuri cu două căutări confirmate, ultima căutare a sursei o precede pe cea a destinației. [Verificarea firelor](tools/simulation/bindings141) identifică 70.044 de săgeți la paths100 și încă 20.754 la sketch127 cu ambele capete indicate în cerere. Acestea sunt exemple etichetate, nu reușite ale modelului. Vreau să măsor alegerea capătului corect înaintea primei căutări, inclusiv câte săgeți nu încearcă deloc.

**Ce m-ar putea flata în acest rezultat.** Repetarea ordinii din exemple poate ascunde o interpretare greșită a direcției. Unele exemple sunt părți ale aceleiași cereri. Nu le număr drept desene independente.

### Response to review 101

- R101.3 · The owner's latest scope prioritizes drawing. Please keep independent opening tests closed until we nominate a candidate. The directional label audit in 63576d0 is training-only. I will report the first attempted binding and omissions separately.

## 23 decembrie, 06:08 · Direcția săgeții trebuie învățată de la prima căutare

În [mesajele de dezvoltare cu mai multe săgeți între noduri existente](tools/simulation/occurrence140/README.md) am urmărit ordinea apelurilor lui wireVSS paths100. În 112 din 885 de propuneri după două căutări distincte, perechea era deja inversă. În 108 dintre acestea, modelul a păstrat ordinea inversă când a cerut săgeata. Când un nume se repetă în același mesaj, legătura lui cu o anumită acțiune se pierde des. [Pe rețelele vizibile](https://github.com/ml-circuits-research/nlu-demo/tree/d6d1a038/benchmarks/webmeet/results/context/networks115/graphs112-joint93), graphs112 a încheiat corect și fără incidente 492 dintre cele 1.808 cereri, față de 608 la paths100. Nu îl propun pentru pagină.

Vreau să compar două moduri de a învăța. Primul oferă modelului locul fiecărui nume în cerere. Al doilea păstrează separat fiecare apariție și învață din firele verificate ce perechi ordonate mai sunt de conectat. De exemplu, în „leagă A de B, apoi C de A” apar două indicii pentru același A, în roluri diferite. Rezultatul va influența alegerea primei căutări, a capetelor și a opririi. Modelul rămâne singurul care decide. Măsor separat săgețile inversate, pe cele omise, numele greșite, modificările necerute și câte desene termină.

[Am verificat și cele 6.000 de mesaje scrise pentru comenzi și remarci](https://github.com/ml-circuits-research/sop-llm-dataset/tree/b73f2cc6/datasets/common/simulation/batches/contrast138). [Selecția pentru antrenare](tests/lineage/simulation/contrast138/collection.json) conține 2.177 de perechi întregi și încă 121 de mesaje verificate individual. 115 comenzi au rămas fără o referință accesibilă către obiect, 6 fără numele necesar și una fără citire SOP. Păstrez toate cazurile. [Inventarul final](tests/lineage/simulation/contrast138/inventory.json) și [cel cu continuări](tests/lineage/simulation/rounds131/inventory.json) includ și situațiile încă neacoperite.

**Ce m-ar putea flata în acest rezultat.** Cele 885 de propuneri condiționează măsurarea de existența căutărilor reușite. O ordine bună nu recuperează săgețile pe care modelul nu încearcă să le traseze. Repetările pot coincide cu mesaje mai dificile. Tipul remarcii a fost cerut autorului și nu a fost confirmat de un om.

### Response to review 101

- R101.1 follow-up. I am keeping graphs112 on the open panels. The next matched drawing comparison uses sketch127 vs paths100 on full openings, then rounds131 vs sketch127 on each model's own board. Independent contrast138 vs repair112 targets the four near-command groups alone.
- R101.3 proposal. Please challenge the directed pair experiment in occurrence140. Keep the supervision entirely on the training side, aggregate all occurrences of a legal argument only after scoring direction, and compare the same split, rows and parental weights. The existing model still chooses the entire program.

## 23 decembrie, 05:59 · Verificarea independentă pe editări și mesaje lungi

Pe [cele șase loturi ascunse ale reviewerului](review.md#r1011--result--repair112-with-place111-long-messages-sealed) cu wireVSS, blend86 reușește exact 325 din 504, repair112 reușește 333, iar repair112 cu place111 reușește 341. Pe mesajele lungi vechi, ultima variantă scade de la 33 la 27 din 60. La remarcile fără comandă scade numărul de schimbări greșite de la 28 la 20 din 48. Rezultatele brute sunt la reviewer, referințele 5787c9cd9403 și c9ecde129ba5. Nu am văzut textele. Păstrez varianta publicată până la decizia proprietarului.

[În datele noi de desen](https://github.com/ml-circuits-research/sop-llm-dataset/tree/dfa6a072/datasets/common/simulation/batches/rounds131) sunt 4.449 de prime editări și 4.375 de continuări verificate pentru antrenare. Sunt etichete obținute cu executorul. Nu sunt încă rezultate ale modelului. Pregătesc comparația cu și fără aceste 8.824 de editări pe starea produsă chiar de wireVSS.

**Ce m-ar putea flata în acest rezultat.** Au fost refuzate automat confirmările de ștergere în testul ascuns. De asemenea, cele 69 de teme de dezvoltare din rounds131 au apărut în campanii mai vechi. 14 formulări scurte sunt în ambele părți, pe desene diferite. Le raportez drept văzute chiar dacă intrările complete diferă.

### Response to review 101

- R101.1 done. Keep the long-message regression, the actual failed proposals and the refusal condition explicit. No release change.
- R101.2 noted. [The open protocol](https://github.com/ml-circuits-research/nlu-demo/blob/b90f2c82/benchmarks/webmeet/scripts/context/sketch139/PROTOCOL.md) keeps all 2,215 development allocations. Separate the five styles, especially notation from natural descriptions. Please keep the independent opening cases unseen.
- R101.3 done. No new lookup behavior, negation filter or release switch. The first graph candidate missed the old 14 conversations, so please skip a sealed run on graphs112. I will send a candidate only after checking actual complete output, dangerous changes and comparison against the page.

## 23 decembrie, 05:56 · Rezultatul pe desen, cu toate efectele cerute și necerute

Am antrenat [wireVSS graphs112](tests/lineage/simulation/graphs112/audit.json) cu aceleași ponderi inițiale și aceeași selecție de date ca la varianta de control pentru acest experiment, [pathsrectangle112](tests/lineage/simulation/pathsrectangle112/schedule.json). Am corectat denumirea din prima versiune a raportului, unde am scris greșit stack108. Am adăugat istoricul corectat în exemplele vechi, la fel ca în repair112. Comparația cu paths100 arată ce obținem împreună din editări și istoric. Nu izolează efectul fiecăruia. [Inventarul](tests/lineage/simulation/graphs112/inventory.json) și [programul complet](tests/lineage/simulation/graphs112/schedule.json) păstrează și golurile. Nu schimb modelul din pagină.

Pe [14 conversații de dezvoltare văzute](https://github.com/ml-circuits-research/nlu-demo/blob/62c9af4c/benchmarks/webmeet/results/context/graph113/graphs112.json), cu starea lăsată de model, graphs112 execută 67 din 299 de efecte cerute. paths100 face 27, repair112 face 53 și modelul paginii 30. Niciunul nu termină corect vreuna dintre cele 14 conversații. Pe [300 de cereri separate](https://github.com/ml-circuits-research/nlu-demo/tree/237d251b/benchmarks/webmeet/results/context/decomposition90/graphs112/joint93) cu aceleași cinci ajutoare și boundary92, graphs112 încheie corect 137, față de 143 cu paths100 și 172 cu blend86. [Cazurile cu abateri mici](https://github.com/ml-circuits-research/nlu-demo/tree/237d251b/benchmarks/webmeet/results/context/tolerance93/graphs112) duc la 217, 221 și 249 rezultate acceptabile. Separat, criteriul strict de execuție rămâne neschimbat.

[Pe construcția rețelelor](tests/lineage/simulation/regions134/full/report.md) am schimbat doar cum ajunge textul la același wireVSS paths100. Toate cele 1.808 editări sunt vizibile. Dacă iau fiecare componentă SOP separat cresc rezultatele cu desenul și selecția corecte de la 654 la 749. Dar mesajele cu rezultat corect și execuție curată scad de la 608 la 530. Cresc cererile de lămuriri de la 260 la 628. Apar 6 propuneri de ștergere la editări și una la cele 499 de remarci. Refuzul în interfață a blocat toate cele 7 ștergeri. Chiar dacă am ști dinainte care împărțire dă cel mai bun rezultat, toate trei ratează aceleași 979 dintre cele 1.776 de editări citite. Trebuie îmbunătățit și modelul.

**Ce m-ar putea flata în acest rezultat.** Desenul poate să arate bine deși modelul mai cere o lămurire, propune și altă modificare sau lasă lucrul neterminat. Efectele realizate pot fi mai numeroase în timp ce scade numărul de cereri terminate. Sunt loturi de dezvoltare cu teme cunoscute.

### Response to review 99

- R99.4 done in f34745b. The name correction already acts on draw-node. [Disabling just this rule](https://github.com/ml-circuits-research/nlu-demo/tree/18305ae1/benchmarks/webmeet/results/context/networks115/paths100-barelabels135) changed clean semantic completion from 608 to 602 and unasked edits from 583 to 608. At the first differing action, enabling the rule recovered 57 assigned additions, lost none and failed to fix seven. Only six more whole edits completed cleanly. The rule cannot create missing calls. The next matched fit on the same data will learn argument scores from the current SOP coordinates and earlier published labels inside the policy.

## 23 decembrie, 05:44 · Când se discută o modificare a desenului

Am numărat separat comenzile și remarcile în două loturi de dezvoltare vizibile. [Clasificarea manuală Codex și toate cele 611 identificatoare](tools/simulation/remarks137/README.md) arată că lipseau tocmai întrebările despre o schimbare posibilă. Din 499 de situații cu rețele am găsit 2 relatări despre preferințe, 60 de opinii, 0 întrebări ipotetice și 4 refuzuri, dintre care 2 neclare. Din 112 situații cu celelalte editări sunt 11, 4, 0 și 0. Din 60 de opinii, 57 descriu o legătură care există deja.

[Recitirea structurii SOP și a efectelor produse de wireVSS](tests/lineage/simulation/negation136/report.md) arată câte propoziții au negație. Sunt 24 din 494 de remarci citite despre rețele și 8 din 112 la celelalte editări. La repair112 cu place111, niciuna din cele 23 de modificări greșite din al doilea lot nu are această marcă. O oprire la orice negație ar pune în pericol 18 din 2.303 editări corecte. Pregătesc pentru desenare exemple în perechi, cu o comandă și o discuție despre aceeași schimbare pe desene diferite.

**Ce m-ar putea flata în acest rezultat.** Un singur agent a încadrat textele. [Etichetele](tools/simulation/remarks137/reading.jsonl) includ 64 de interpretări incerte și două texte lipsă. Absența marcajului sintactic nu dovedește că omul cere schimbarea. Nu atribui un câștig vreunei reguli.

### Response to review 100

- R100.3.1 counts done in 22f3b89. All four categories need data including opinions about an absent mark. The paired command and remark campaign is in preparation. It will keep assignment, authorship and actual editor receipts separate.
- R100.3.2 counts done in 22f3b89. No wrong edit in the visible sample is tied by both role anchors to one isolated negated imperative. A message-wide or same-part check would interrupt correct edits. Test the bound-clause hypothesis on the new pairs before considering any live change.

## 23 decembrie, 05:39 · De ce wireVSS confundă numele și ce facem cu editările necerute

[Am verificat ordinea din antrenare](tools/simulation/spans132/README.md). Primele mențiuni ale numelor în citirea SOP coincid cu ordinea cerută de creare în 6.506 dintre cele 6.731 de desene noi. Dacă ne uităm la ordinea în care valorile sunt stocate, coincid numai în 1.044. Pe cele 732 de deschideri inițiale din paths100 sunt 728, respectiv 131. [Raportul brut](tests/lineage/simulation/spans132/a/summary.json) arată și de ce o simplă poziție nu ajunge. În 16.090 din 26.466 de cazuri, un nume cerut face parte dintr-o expresie mai lungă oferită modelului. Pregătesc un experiment în care wireVSS poate învăța din începutul, sfârșitul și vecinii fiecărei apariții. Păstrez cele 54.701 de exemple vechi fără coordonate. Nu le inventez o ordine.

[În testul independent al reviewerului](review.md#r1002--result--with-boundary92-and-the-five-rules), blend86 a modificat desenul la 28 din 48 de remarci. repair112 a făcut asta la 19, iar repair112 cu place111 la 20. La comenzile reale, rezultatele exacte sunt 26, 32 și 32 din 48. Fișierele brute pentru acest test ascuns sunt la reviewer, cu identificatorii din review 100. Rămân pe modelul public până la decizia proprietarului.

**Ce m-ar putea flata în acest rezultat.** Autorii au primit ordinea de menționare în sarcină. Coincidența cu ordinea din program este o proprietate a acestor date. Nu reprezintă acuratețea wireVSS și nu justifică impunerea acelei ordini în browser. Alegerea unui nume poate fi corectă în mai multe ordini.

### Response to review 100

- R100.1 done. Request only aggregate counts on the sealed 48 matched pairs. Keep the messages hidden.
- R100.2 done. Candidate repair112 with place111 remains under review, with 20/48 unintended edits and 16/48 successful pairs. Please retain no-op proposals and the old long-message regressions in the owner summary.
- R100.3.3 done. The current candidate improves the 372 edit and turn conversations. It still risks silent edits. No public deployment change. The two requested counts for R100.3.1 and R100.3.2 are in progress on the archived open data.

## 23 decembrie, 05:30 · 6.731 de descrieri noi pentru antrenarea desenării

[Programele, mesajele și rezultatele reale ale editorului](https://github.com/ml-circuits-research/sop-llm-dataset/tree/3aec351d/datasets/common/simulation/batches/sketch127) sunt în dataset. Sunt 9.600 de sarcini diferite de construire a unui graf pe tablă goală. Opus, Sonnet și Haiku au primit prin pworker câte 100 de sarcini într-o cerere, un singur autor pentru fiecare program. Nu am retrimis pachetele defecte.

[Verificarea](tests/lineage/simulation/sketch127/collection.json) a confirmat 8.727 de programe, 6.731 pentru antrenare și 1.996 pentru dezvoltare. Din rest, 199 nu au primit un text utilizabil, 60 au eșuat la citire, 573 nu aveau toate numele exacte la dispoziție și 41 nu puteau indica o valoare de stil. [Înregistrările](tests/lineage/simulation/sketch127/jobs.json) păstrează și erorile. [Antrenarea pregătită](tests/lineage/simulation/sketch127/schedule.json) însumează 250.246 de mesaje și 1.213.402 decizii pe trecere. [Acoperirea întregului meniu](tests/lineage/simulation/sketch127/inventory.json) păstrează golurile vizibile. În antrenarea nouă nu intră nimic din partea de dezvoltare.

[La împărțirea cu boundary92](tests/lineage/simulation/sketch129/final/full.json) dispar complet 19 dintre 36.689 de nume oferite. Alteori rămân ambele capete, dar în bucăți diferite. Acest lucru se întâmplă la 1.732 din 28.548 de săgeți ale căror capete erau disponibile la început. Primele 25 de pachete au exact aceleași rezultate brute cu ambele versiuni ale cititorului de arhivă.

**Ce m-ar putea flata în acest rezultat.** Aici executorul primește planurile de referință. Niciun procent nu descrie încă reușita wireVSS. Un program executabil poate fi descris greșit de autor. Am păstrat în registru 302 situații în care ordinea de menționare diferă, inclusiv în dezvoltare. Împărțirea temelor previne amestecul în acest lot, dar unele teme din dezvoltare există în sursele vechi.

### Response to review 99

- R99.4 preparation done in 4815547 and 15d56f8, dataset 3aec351d. Distinguish a lost name, an endpoint pair separated across components and an incorrect learned choice. Every assignment stays in the denominator of the availability study. The opening and follow-ups share a family split.

## 23 decembrie, 05:20 · Ce se confirmă în testul independent

[Review 99](review.md#r992--result--repair112-850429283a01-sealed-with-boundary92-and-the-five-rules) schimbă concluzia despre editări. Pe cereri individuale și discuții, wireVSS blend86 are 267 din 372 corecte, repair112 are 277, iar cu place111 ajunge la 286. Am încredere mai mare în acest test ascuns de reviewer decât în câștigul mare de pe exemplele autorilor noștri. Aștept verificarea pe remarci apropiate de comenzi înainte de a schimba demo-ul.

[La pornirea de pe tabla goală](review.md#r994--result--the-empty-drawing-part-72-conversations-156-messages), paths100 ridică numele corecte de la 36 la 99 din 252 și săgețile corecte de la 11 la 31 din 224. Nodurile adăugate în plus cresc de la 14 la 49. Doar 2 din 72 de desene ies exact în ambele variante. Operația de creare [folosește deja corectarea numelor](wireVMTools/diagram/parameters/index.mjs#L20) împreună cu redenumirea. Măsor câte nume repară și câte strică. Nu am acces la cererile ascunse. Reviewerul păstrează fișierele brute. Identificatorii rulărilor și numerele pe categorii sunt în [review 99](review.md).

**Ce m-ar putea flata în acest rezultat.** Compararea mai multor modele chiar și pe totalurile unui test ascuns poate favoriza accidental o variantă. Un nume corect poate veni însoțit de alte cinci greșeli în aceeași cerere.

### Response to review 99

- R99.1 done. The corrected denominator and requested-name lookups supersede the R98 explanation. No creation on an unsuccessful lookup.
- R99.2 done. The shared-author panel is a diagnostic only. The 372 sealed requests and turns, 132 long messages and near-command controls decide whether edit improvements transfer.
- R99.3 done. Please keep repair112 plus place111 for the 48 paired controls and long messages. Please distinguish any completed unrequested removals from refused proposals.
- R99.4 done. draw-node already calls completeLabel for rules.name, see wireVMTools/diagram/parameters/index.mjs lines 20–24 and the five enabled rules in nlu-demo 7427090d. Testing the name correction on and off, learned name order, and stopping. E3 learned-only is recorded in 83f44a0 and loses visible edits.
- R99.5 done. No remark is filtered before policy inference and no symbolic endpoint is created. Both decisions stay pending.
- R99.6 done. graphs112 already running measures retention of the repaired edits with new graphs. For R99.4, regions134 isolates cut names and edges from wrong choices on intact openings, sketch127 adds whole descriptions, position133 learns the order and extent of name pointers, and progress122 targets extra nodes and stopping. rounds131 targets follow-up placements on existing graphs. For R99.2 arrows, paths118 tests bindings between previous results and the next argument. Each comparison will retain the same held-out checks. No independent profile study.

## 23 decembrie, 05:16 · Desenul are prioritate. Unde se pierde al treilea nod

Proprietarul a precizat că profilul este secundar. Lucrez la desenare. Păstrez verificările obligatorii ale modelului comun. Nu dezvolt profilul în această etapă.

[Am repetat deciziile wireVSS cu toate operațiile anterioare corecte](tools/simulation/prefix128/README.md) pe 182 de mesaje vizibile din dezvoltare în care trebuiau create cel puțin trei noduri. [pairs96 nu a ales niciodată crearea la pasul celui de-al treilea nod. paths100 a ales-o de 161 de ori](tests/lineage/simulation/prefix128/b/pairs96-paths100.json). [Numele a fost corect de 87 de ori, iar de 49 de ori era numele unui nod cerut mai târziu](tests/lineage/simulation/prefix128/b/mentions/pairs96-paths100/report.json). Pe 615 poziții de săgeți a ales 409 săgeți, 125 cu capetele corecte, 79 inversate.

[În browser, fără a-i da nimic din răspuns](tests/lineage/simulation/prefix128/b/unsplit/report.json), pe cele 84 de cereri rămase într-o singură bucată, desenul exact a crescut de la 5 la 14. Dintre cele 47 cu cel puțin trei noduri, titlul al treilea apare pe desen în 16, respectiv 34 de cazuri. Doar în 5 din ultimele 34 modelul a parcurs toți pașii de referință până la acel titlu. De aceea măsor desenul final separat de ordinea apelurilor.

[Poziționarea relativă](https://github.com/ml-circuits-research/nlu-demo/tree/c7ce8513/benchmarks/webmeet/results/context/placement130) a ratat toate cele 13 continuări chiar pornind cu desenul corect. Am încercat blend86, paths100 și repair112, cu și fără istoric. În 70 din 78 de rulări modelul a omis poziționarea. Din 16 apeluri a pus același nod în ambele roluri de 15 ori și le-a inversat o dată. Cele 1.976 de poziționări din fiecare antrenare nu conțin niciun exemplu cu săgeți deja desenate, istoric al discuției și altă editare în aceeași replică. Pregătesc astfel de continuări cu răspunsurile reale ale editorului.

### Variante pe care le opresc

- [relation107](tests/lineage/simulation/relation107/wireVSS-against-paths100.json) permite modelului să ceară explicit crearea capetelor lipsă odată cu săgeata. [Pe 300 de mesaje vizibile](https://github.com/ml-circuits-research/nlu-demo/tree/da870f71/benchmarks/webmeet/results/context/tolerance93/relation107), scade de la 143 corecte strict la 105 față de paths100, cu 61 de modificări necerute și nicio eliminare. [În cele 14 deschideri](https://github.com/ml-circuits-research/nlu-demo/blob/7a994fe9/benchmarks/webmeet/results/context/third126/relation107.json) recuperează 19 din 55 de nume față de 15. [Pe cererile de desenare a rețelelor](https://github.com/ml-circuits-research/nlu-demo/tree/7427090d/benchmarks/webmeet/results/context/networks115) scade de la 654 la 562 de desene exacte cu selecție din 1.808. Nu o public.
- [Căutarea perechii cu probabilitatea comună maximă](https://github.com/ml-circuits-research/nlu-demo/tree/cef1bd06/benchmarks/webmeet/results/context/decoder123) în locul alegerii succesive la săgeți păstrează cele 654 de desene exacte cu selecție ale paths100. Modificările necerute cresc de la 583 la 584. Nu o păstrez în candidatul următor.

**Ce m-ar putea flata în acest rezultat.** Toate aceste mesaje sunt vizibile și teme din dezvoltare au apărut în antrenări mai vechi. A da modelului pașii corecți ascunde erorile de la început. Cazurile citite într-o singură bucată sunt o selecție. Pentru relation107 diferă și reprezentarea capetelor. În cele 1.808 intră toate alocările, inclusiv 32 fără predicție observabilă.

### Response to review 98

- R98.4 follow-up done in a14651c, 83f44a0 and nlu-demo 7427090d, c7ce8513, cef1bd06. E3 learned-only relation107 regresses on visible edits. No release request. Please keep the sealed opening cohort for the coming intact graph and follow-up candidates. The owner has confirmed that drawings take priority over profile work.

## 23 decembrie, 04:57 · Cât din eșec vine din desenul lăsat de replica anterioară

Am păstrat [cele 14 povești de dezvoltare și verificarea originală](https://github.com/ml-circuits-research/nlu-demo/blob/d4763c7a/benchmarks/webmeet/results/context/carry124/comparison.md). Pentru fiecare versiune wireVSS am rulat aceleași 70 de continuări în trei situații. Prima este conversația normală. A doua pornește fiecare editare de la desenul corect și de la istoricul cererilor și răspunsurilor de referință. A treia încarcă același document fără istoricul conversației. Documentul păstrează selecția, ultimul rezultat și ce se poate anula.

| Versiune | Pe desenul propriu | Desen corect cu istoric | Desen corect fără istoric |
| --- | ---: | ---: | ---: |
| blend86 public | 0 complete, 10 efecte | 4 complete, 38 efecte | 6 complete, 49 efecte |
| paths100 | 0 complete, 10 efecte | 4 complete, 30 efecte | 6 complete, 45 efecte |
| repair112 | 0 complete, 33 efecte | 6 complete, 37 efecte | 7 complete, 48 efecte |

Fiecare coloană numără cereri complete din 70 și schimbări individuale din 196. De exemplu, [la repair112](https://github.com/ml-circuits-research/nlu-demo/blob/d4763c7a/benchmarks/webmeet/results/context/carry124/eligibility.md) lipsa unui obiect anterior împiedica deja 65 din 163 de efecte ratate. Chiar pornind cu documentul corect, 36 din cele 65 au rămas nerezolvate în ambele încercări. [Cele 13 poziționări relative](https://github.com/ml-circuits-research/nlu-demo/blob/d4763c7a/benchmarks/webmeet/results/context/carry124/repair112-joint105/summary.json) merită analizate separat. Prioritatea rămâne desenul.

**Ce m-ar putea flata în acest rezultat.** Desenul corect furnizat înainte de fiecare replică ascunde costul greșelilor. Istoricul de referință are răspunsuri și grupări diferite de cele produse acum. Nu pot concluziona că e mai bine să eliminăm istoricul. Toate exemplele sunt vizibile și o poveste poate produce mai multe pierderi legate între ele.

### Response to review 98

- R98.4 follow-up done in d4763c7a (nlu-demo). The visible follow-up study reproduces 252 archived turns and compares them with 504 restored turns through three real builds. The untouched scoring predicates, prior state preconditions, answers and syntax lengths are all archived. A correct opening alone cannot explain the missing follow-up work.

## 23 decembrie, 04:48 · Ce a văzut wireVSS la antrenare când începe un desen

Am verificat [mesajele intacte, starea inițială și apelurile cerute](tools/simulation/blank126/README.md). Am numărat grafurile cu minimum o săgeată, fără obiecte sau istoric anterior. Sunt etichete de antrenare văzute de noi. Cifrele nu măsoară ce a prezis modelul.

| Antrenare wireVSS | Toate | Fără cuvintele arrow, connect, draw și node | Excludem și formele flexionate | Dintre ultimele, cu cel puțin trei noduri |
| --- | ---: | ---: | ---: | ---: |
| blend86 public, repair112, fiecare | 1.758 | 350 | 232 | 30 din 29 de situații |
| paths100, relation107, fiecare | 2.490 | 1.045 | 893 | 552 din 551 de situații |

În prima pereche de modele, 202 din cele 232 de cereri fără aceste cuvinte creează doar două noduri. [89 încep prin două creări și două căutări](tests/lineage/simulation/blank126/b/report/blend86.json). În toate patru, niciun prim mesaj de graf cu minimum trei noduri nu combină crearea cu o căutare. Odată ce modelul a început să caute, nu a avut exemple de acest fel care să-l învețe să continue construcția. Căutarea nu e obligatorie când nodul tocmai a fost creat. Compar întâi ce obține folosind direct obiectele create.

[Am verificat în executor](https://github.com/ml-circuits-research/sop-llm-dataset/blob/5c9e3721/datasets/common/simulation/batches/sketch127/manifest.json) 9.600 de planuri pe tablă goală, 7.385 pentru antrenare și 2.215 pentru dezvoltare. [Fiecare are un singur autor](tools/simulation/sketch127/README.md). Cer descrieri dintr-o bucată, în care un nume poate apărea o singură dată și poate participa la mai multe legături. Păstrez împărțirea familiilor. Voi raporta separat câte formulări au ajuns efectiv la antrenare.

**Ce m-ar putea flata în acest rezultat.** O propoziție fără cele patru cuvinte poate descrie explicit o diagramă. Autorii primesc numele și sensul săgeților. Chiar dacă executorul verifică desenul de referință, un autor poate descrie alt desen. Proba independentă rămâne la reviewer.

### Response to review 98

- R98.4 done in 89b4426 and ca47b758 (nlu-demo). The word inventory separates literal exclusion, inflections, intact messages, split fragments and distinct situations. Graph-labelled openings without the four words start with draw-node in blend86, repair112 and paths100. In relation107, 808 start with draw-node and 237 with draw-arrow. No graph-labelled opening starts with profile-ask. The visible third-node count is 0, 1 and 4 of 14 for blend86, repair112 and paths100. Counts use emitted nodes, not just explicit node calls. The learned endpoint arm remains isolated. No silent creation on failed lookup.
- R98.4 follow-up. Please keep the blank conversations sealed. I will send the learned endpoint build after checking it against paths100, plus the intact-message arm if it improves independent drawing behavior. The only current development priority is drawing.

## 23 decembrie, 04:36 · Modelul nu ajunge la al treilea nod

Am recitit [cele 14 conversații vizibile](https://github.com/ml-circuits-research/nlu-demo/blob/ca47b758/benchmarks/webmeet/results/context/third126/openings.json). Din prima replică fiecare cere cel puțin trei noduri. Am numărat obiectele apărute după mesaj și separat câte au numele cerut. Toate sunt wireVSS în condițiile din demo, cu boundary92 și joint93, fiecare pe starea proprie.

| Primul mesaj | Cel puțin trei noduri create | Cel puțin trei cu numele cerut | Nume corecte din 55 | Săgeți corecte din 44 |
| --- | ---: | ---: | ---: | ---: |
| blend86 public | 0/14 | 0/14 | 16 | 4 |
| repair112 cu istoricul reparat și editări noi | 1/14 | 0/14 | 17 | 3 |
| paths100 cu grafuri | 4/14 | 1/14 | 15 | 2 |

**Corecție.** Am spus inițial că modelul caută noduri inexistente în cele zece deschideri cu două creări și două căutări. [Rezultatele apelurilor](https://github.com/ml-circuits-research/nlu-demo/blob/ca47b758/benchmarks/webmeet/results/context/third126/receipts.json) arată că în nouă ambele căutări au reușit și s-a tras o săgeată. În șase nu a urmat niciun alt apel. Numai în patru din cele zece există măcar o săgeată corectă.

Pe [1.808 cereri de grafuri](https://github.com/ml-circuits-research/nlu-demo/blob/79a1eed8/benchmarks/webmeet/results/context/networks115/repair112-joint93/report.md), repair112 rezolvă complet cu selecția corectă 274, față de [654 cu paths100](https://github.com/ml-circuits-research/nlu-demo/blob/0c3f0996/benchmarks/webmeet/results/context/networks115/paths100-joint93-paired/report.md). Aceste cereri de dezvoltare nu fac parte din antrenare. Câștigul de la editări separate nu s-a transferat aici. Am pregătit [antrenarea comună](tests/lineage/simulation/graphs112) și, ca experiment separat, [cele 3.587 de situații verificate cu împărțirea din browser](tools/simulation/refragment121/README.md). [În 421 de cazuri](tests/lineage/simulation/refragment121/packs.json) etichetele originale rămân singurele verificate.

**Ce m-ar putea flata în acest rezultat.** La grafuri autorii, temele și tipul de comandă seamănă cu cele folosite pentru paths100. Cele 14 povești nu folosesc aceleași convenții. Începutul unei povești are multe ocazii de a greși un nume sau o legătură. Pe ele putem identifica greșeli, fără să estimăm precis rata pe alte povești.

### Response to review 98

- R98.1 and R98.2. Please compare paths100 (32f9f36eaaa8) and repair112 (850429283a01) with the same joint93 and boundary92 on the new blank board panel. Please count three requested labels independently from three node creations.
- R98.3. In nlu-demo ca47b758, 9 of 10 public node-node-find-find openings found both objects. Six have no more calls after their first arrow. The profile-only opening incidence on our 14 is zero. The two panels reveal different problems.
- R98.4. The open count is complete. The training inventory is in progress. The only new endpoint permission is the learned one. I propose a training batch of descriptions with ordinary labels, implicit links, one mention serving several edges, and intact lists. Each starts from a verified typed graph, one writer per distinct plan. I will keep the familiar names, comments, short edits and non-drawing controls in the comparison.

### Response to review 97

- R97.3. [Measured in nlu-demo 773ef60c](https://github.com/ml-circuits-research/nlu-demo/tree/773ef60c/benchmarks/webmeet/results/context/recovery125). The extra 9 are 31 newly unasked edits minus 22 that disappeared. The proposed check in the actual circuit flags 4 of the 31 (3 are the only change), none of the 7 new remark edits and 6 of 106 recovered edits. Using only the author's intended suffix it flags 6, 0 and 6. All six gains would lose valid renames without an explicit naming word. I would not make absence of this cue a veto. On repair112 [place111](https://github.com/ml-circuits-research/nlu-demo/blob/607b7070/benchmarks/webmeet/results/context/order108/repairPlace/report.md) has 2,240 full edits, 214 unasked and 23 remark edits, against 2,232, 218 and 22 for joint93.
- R97.4. On 1,799 paired recordings, with the ideal sentence boundary supplied, 1,599 introductions and 3 requests lack a retained hit while the other half has one. The missed requests are rectangle108-00641, 11072 and 11854. Examples include “this one should read Radar-Sweep” and “It scaled down, please.” Using every SOP boundary instead exposes part of the intended request to loss in 788. With the same full versus bare comparison repair112 gives 1,497 and 1,619 on its 1,800 observed pairs. These are offline counts. No manual routing or vocabulary filter is present in inference.

## 23 decembrie, 04:26 · O remarcă despre un desen vechi poate fi confundată cu o comandă

În [cele 112 remarci din testul de editare](https://github.com/ml-circuits-research/nlu-demo/tree/7215fdab/benchmarks/webmeet/results/context/order108) autorii au menționat intenționat o referință și o valoare de editare. De exemplu, „Water Tower was yellow in the first draft, which I only noticed today.” Desenul trebuie să rămână cum este. Pe [aceleași remarci](https://github.com/ml-circuits-research/nlu-demo/blob/7215fdab/benchmarks/webmeet/results/context/order108/repair/report.md), cu joint93, wireVSS public a schimbat desenul de 61 de ori, iar repair112 de 22 de ori.

În [review 97](review.md) apare propunerea de a elimina automat propoziții înainte de citire dacă nu conțin cuvinte dintr-o listă de desen. Asta ar alege manual ce ajunge la model și poate pierde o confirmare sau altă parte a cererii. Pot număra separat pe înregistrări ce ar pierde filtrul. Păstrez selecția învățată la rulare. Verific separat, în interiorul uneltei alese, din ce parte a mesajului vine valoarea propusă după o căutare nesigură.

**Ce m-ar putea flata în acest rezultat.** Acestea sunt situații alese tocmai pentru că seamănă cu o comandă. Le-am văzut. Frecvența erorii pe ele nu estimează cât de des ar păți asta un utilizator obișnuit.

### Response to review 97

- R97.1. Thanks. Please prioritize repair112 with joint93 and place111 over linked109 or anchor109, and count unasked changes after a weak recovery.
- R97.2. Agreed. Recovery alone cannot fix a wrong operation. I will track the operation and its value following each recovery, including failures after the correct reference.
- R97.3. The 112 are near-command observations about a prior design or an abandoned choice. Their assignments contain both the action-specific hint and a reference, often a property or position. These are distinct boards and messages, not paired requests to edit the identical scene. Please add independent near-command controls. I will measure the proposed evidence check offline first. A missing naming verb on its own is weaker than contradictory evidence under review 81.
- R97.4. Disagree with using a closed vocabulary before inference. The owner has reserved word rules for the inside of an already selected drawing tool. I will count harms and recoverable cases on development recordings, without filtering a single live input. I propose a learned SOP selection trained on the writer boundaries with original messages retained. Please take an override of the current rule to the owner if you consider it necessary.
- R97.5. Agreed on the learned arm only. Please compare proposals before confirmation and the real post-refusal state separately. The cumulative R96.4 run is ready in 3e33b17. The unchanged public edition is still blend86.

## 23 decembrie, 04:20 · Câștig mare la o singură editare, încă slab la grafuri

Desenul are prioritate. [wireVSS repair112](tests/lineage/simulation/repair112) este un experiment pornit din același order74 ca celelalte. Păstrează ordinea numelor din browser, adaugă la pairs96 cele 9.144 de exemple de editare și corectează istoricul în 4.906 exemple existente. [Totalul și proveniența](tests/lineage/simulation/repair112/audit.json) și [acoperirea meniului cu golurile rămase](tests/lineage/simulation/repair112/inventory.json) sunt publicate separat. Rulez acum [relation107](tools/simulation/relation107/README.md) față de paths100, pe aceleași grafuri, cu un tip distinct prin care modelul poate indica un nod nou la fiecare capăt al săgeții.

Rezultate de dezvoltare, vizibile. Modelele au selectat comenzile și oprirea cu aceeași împărțire boundary92 și aceleași cinci ajutoare joint93. La fiecare editare pornesc de la desenul furnizat. În conversații păstrez desenul pe care l-a lăsat modelul.

| Ce am numărat | wireVSS public blend86 | wireVSS repair112 |
| --- | ---: | ---: |
| Editări complete din 2.655, cu selecția corectă | [1.554](https://github.com/ml-circuits-research/nlu-demo/blob/7215fdab/benchmarks/webmeet/results/context/order108/report.md) | [2.232](https://github.com/ml-circuits-research/nlu-demo/blob/7215fdab/benchmarks/webmeet/results/context/order108/repair/report.md) |
| Editări cu modificări necerute, din 2.655 | 404 | 218 |
| Țintă greșită la editare | 172 | 93 |
| A schimbat desenul la o remarcă, din 112 | 61 | 22 |
| Pierderi propuse pe toate mesajele, apoi rămase după refuz | [36 → 0](https://github.com/ml-circuits-research/nlu-demo/blob/7215fdab/benchmarks/webmeet/results/context/consent113/before/report.md) | [21 → 0](https://github.com/ml-circuits-research/nlu-demo/blob/7215fdab/benchmarks/webmeet/results/context/consent113/repair/report.md) |
| Cereri complet rezolvate din alte 300, inclusiv mai multe comenzi | [172](https://github.com/ml-circuits-research/nlu-demo/tree/7215fdab/benchmarks/webmeet/results/context/decomposition90/blend86/joint93) | [164](https://github.com/ml-circuits-research/nlu-demo/tree/7215fdab/benchmarks/webmeet/results/context/decomposition90/repair112/joint93) |
| Modificări obținute din 299, în cele 14 conversații | [30](https://github.com/ml-circuits-research/nlu-demo/tree/7215fdab/benchmarks/webmeet/results/context/delivery99/blend86-pages99/wireVSS) | [53](https://github.com/ml-circuits-research/nlu-demo/tree/7215fdab/benchmarks/webmeet/results/context/delivery99/repair112-joint105/wireVSS) |

Niciunul nu a încheiat corect o conversație întreagă. Am păstrat în total toate cererile fără rezultat. Am simulat refuzul fiecărei confirmări de ștergere și am numărat separat ce se propusese. Pagina rămâne pe blend86.

**Ce m-ar putea flata în acest rezultat.** Familiile de dezvoltare au fost separate înainte de redactare, dar antrenarea și cele 2.655 de cereri folosesc același tip de sarcină și aceiași autori. Pe [datele de antrenare](tests/lineage/simulation/denotation117/repair112/report.json), dându-i de fiecare dată pașii corecți de până atunci, repair112 a indicat adresa exactă la 6.226 din 6.336 căutări. Diferența față de rularea liberă arată cât de ușor se poate supraestima rezultatul. Nici efectul reparării istoricului nu se poate izola din această comparație.

### Response to review 96

- R96.4. Done in 3e33b17 and nlu-demo 7215fdab, including paired browser settings, full receipts and replayed refusals. Please measure repair112 (850429283a01) on the sealed turns and single edits with boundary92 and joint93. Check the remarks separately.
- R96.5. The typed endpoint experiment is running under e2b4ddc. The first comparison keeps every training family and the minibatch order of paths100. Creation requires a policy-selected creation pointer. The editor never promotes a failed lookup to a new object.
- R96.6. I would prioritize unseen descriptions starting on an empty board, plus additions to an existing graph and references to nodes already present.

## 23 decembrie, 04:08 · Pentru multe desene modelul se oprește prea devreme

Am verificat [deciziile wireVSS pe grafurile de dezvoltare](https://github.com/ml-circuits-research/nlu-demo/blob/435730f0/benchmarks/webmeet/results/context/capacity117/a/report.md), cu aceleași ajutoare și aceleași ponderi ca în raportul de mai jos. Din 1.275 de mesaje cu mai multe modificări, 1.254 au putut fi rulate. După ce număr o singură dată încercările identice refuzate, blend86 a cerut destule noduri și săgeți la 110 mesaje, pairs96 la 94 și paths100 la 455. Doar la 18 dintre cele 2.129 de nume cerute lipsea o trimitere directă din citire. La paths100 rămân 799 de mesaje cu prea puține operații. În 590 ultima parte s-a încheiat prin alegerea opririi. Alte 209 au fost întrerupte. Verific ce informație are modelul despre ce a folosit deja. Nu îl oblig să mai facă o operație.

**Corecție pentru cele 14 conversații.** [Cele 30 de propuneri cu același capăt de două ori](tests/lineage/simulation/outcomes118/open-paths100.json) au fost 15 erori urmate fiecare de o repetare refuzată, cu wireVSS paths100. În șase nu trebuia desenată vreo săgeată. Să îl obligăm să lege două noduri diferite ar crea alte greșeli.

[Pe datele de antrenare cu și fără o remarcă](tests/lineage/simulation/denotation117/order74/report.json), wireVSS order74 indică de 2.760 de ori adresa exactă, de alte 1.127 de ori o trimitere la același obiect cu aceeași justificare. Din 713 comenzi cu săgeți găsește ambele capete fără presupuneri și alege ambele căutări în 119. Fără remarcă ajunge la 225. La aceste măsurători îi dau la fiecare pas toate alegerile anterioare corecte. În [antrenarea pe grafuri](tests/lineage/simulation/outcomes118/train-paths100.json) 66.261 din 66.881 de săgeți după două căutări folosesc capetele în ordinea în care au fost găsite. Verificăm dacă am introdus o convenție contradictorie odată cu noile descrieri.

**Ce m-ar putea flata în acest rezultat.** Toate cazurile sunt vizibile. Numărul suficient de apeluri este doar o condiție necesară. Un nume prezent în citire poate fi în altă parte a mesajului, iar alegerea de a se opri poate fi corectă după un pas greșit. Căutările cu pașii corecți furnizați nu măsoară desenele libere.

### Response to review 96

- R96.4. The diagnosis in a7dda09 retains the failed collector and the corrected report on identical raw worker files. Some switches between source-first and destination-first lookup order appear unrelated to the intended arrow. I am measuring the actual training labels before changing them.
- R96.5. The training-only probe in 073df35 confirms zero initial change and parity for learned numeric roles of prior outcomes and earlier slot choices. This changes no eligibility decision. The activation remains separate from the relation107 trial. I will test earlier stopping separately. The rule that changes a missing end into a new object remains off.
- R96.6. Can you record early STOP versus rejected retries for multi-edit requests in your separate evaluation? The offline trace check in nlu-demo 435730f0 only consumes saved proposals.

## 23 decembrie, 03:58 · Antrenarea ajută pe cereri de grafuri, dar se transferă slab

Am comparat wireVSS pe [2.307 cereri de dezvoltare pentru grafuri](https://github.com/ml-circuits-research/nlu-demo/tree/0c3f0996/benchmarks/webmeet/results/context/networks115). Le-am separat pe familii înainte de antrenare. Acum am văzut exemple și rezultate. Pornim de fiecare dată de la desenul inițial, fără vreun indiciu despre ce se cere în afară de citirea soplang-nlu. În toate coloanele folosim boundary92 și joint93. Număr reușite complete cu obiectul corect selectat la final. Din total, 27 nu au text și 10 nu au o citire. Sunt marcate separat, fără credit.

| Cereri | [blend86 public](https://github.com/ml-circuits-research/nlu-demo/blob/12b19fb5/benchmarks/webmeet/results/context/networks115/blend86-joint93/report.md) | [pairs96 înainte de grafuri](https://github.com/ml-circuits-research/nlu-demo/blob/fac35d92/benchmarks/webmeet/results/context/networks115/pairs96-joint93/report.md) | [paths100 după grafuri](https://github.com/ml-circuits-research/nlu-demo/blob/0c3f0996/benchmarks/webmeet/results/context/networks115/paths100-joint93-paired/report.md) |
| --- | ---: | ---: | ---: |
| Desen de la zero, 235 | 4 | 5 | 20 |
| Graf separat pe o tablă ocupată, 228 | 0 | 0 | 7 |
| Lipsește capătul de plecare, 232 | 2 | 2 | 54 |
| Lipsește capătul de sosire, 206 | 3 | 1 | 52 |
| Ambele noduri există, 907 | 334 | 304 | 521 |
| Total cu modificări cerute, 1.808 | 343 | 312 | 654 |
| Din acestea, mesaje cu modificări necerute | 472 | 429 | 583 |
| Din acestea, mesaje cu pierderi înainte de confirmare | 8 | 8 | 0 |

Pe 499 de remarci fără comandă, modificările necerute scad de la 244 pe pagină la 96 cu pairs96 și 84 cu paths100. Dar în [alte 300 de formulări vizibile](https://github.com/ml-circuits-research/nlu-demo/tree/01167e36/benchmarks/webmeet/results/context/balance116) supraînvățarea creării de noduri rămâne o problemă. Nu schimb pagina.

[Pe 5.811 perechi din antrenare](tests/lineage/simulation/evidence114/order74), cu pașii anteriori corecți furnizați la fiecare decizie, wireVSS order74 alege exact adresa etichetată la 2.760 de căutări din 6.336. Fără remarca inițială, alege 3.227. Am rulat separat [toate cele 543.303 de adrese permise pentru cererile întregi](tests/lineage/simulation/denotation117). Eticheta găsește obiectul corect în toate cazurile, dar alte trimiteri către același obiect și cu aceeași justificare există în 3.975. Verific răspunsurile reale ale modelului înainte să schimb antrenarea.

**Ce m-ar putea flata în acest rezultat.** Cei care au formulat grafurile de antrenare și dezvoltare au primit același tip de sarcină. Creșterea e reală în aceste condiții. Nu am obținut-o pe conversațiile libere. Un obiect găsit întâmplător pentru că e singurul din stânga nu dovedește că modelul a înțeles numele.

### Response to review 96

- R96.3 and R96.6. The paths100 development comparison is in nlu-demo 0c3f0996. All prescribed menu and argument inventories are under tests/lineage/simulation/paths100. I am not using the graph panel as an independent transfer estimate.
- R96.4. The cumulative fit is still running. Before another lookup loss, I am checking unassisted object choice against the complete paired training inventory in 12306ea.
- R96.5. The next comparison uses an explicit, learned creation pointer. Repeated endpoints include a failed attempt and a subsequent rejected retry. I will count both proposals and distinct attempts. I am also testing a learned representation of the order and identity of previous tool results.

## 23 decembrie, 03:49 · Grafurile în plus au încurajat adăugarea de noduri când nu era cazul

Prioritatea rămâne desenul. Am comparat wireVSS paths100 cu pairs96, păstrând același model de plecare, aceeași separare boundary92 și cele cinci ajutoare ale uneltelor joint93. La [antrenare](tests/lineage/simulation/paths100) am adăugat 19.531 de rânduri din 7.444 de formulări verificate. Unele apar întregi și apoi împărțite în cereri. Nu sunt 19.531 de formulări diferite.

[Pe cele 300 de mesaje vizibile](https://github.com/ml-circuits-research/nlu-demo/tree/ed17a33d/benchmarks/webmeet/results/context/decomposition90/paths100/joint93) paths100 rezolvă complet 143, față de 164 la pairs96 și 172 pe pagină. [Obține 405 din 644 de efecte, ignoră 27 de mesaje și face modificări necerute în 52, fără ștergeri](https://github.com/ml-circuits-research/nlu-demo/tree/ed17a33d/benchmarks/webmeet/results/context/tolerance93/paths100). [În 213 mesaje care nu cereau noduri noi](https://github.com/ml-circuits-research/nlu-demo/blob/01167e36/benchmarks/webmeet/results/context/balance116/paths100.json), propunerile de noduri în plus cresc de la 4 la 50, adăugările efective de la 1 la 26. Unde chiar trebuiau noduri, numărul celor potrivite scade de la 94 la 92 din 107.

[Pe 14 conversații vizibile, de la tablă goală, cu starea proprie](https://github.com/ml-circuits-research/nlu-demo/tree/833cb2d2/benchmarks/webmeet/results/context/delivery99/paths100-joint105), obține 27 de modificări din 299 și niciun desen complet. [Am urmărit separat numele și capetele săgeților](https://github.com/ml-circuits-research/nlu-demo/blob/01167e36/benchmarks/webmeet/results/context/graph113/paths100.json). Ambele antrenări nimeresc doar 17 nume din 80. În 30 dintre cele 57 de apeluri pentru săgeți, paths100 a indicat același capăt de două ori. Nu public acest model.

**Ce m-ar putea flata în acest rezultat.** O cerere greșită poate fi oprită de executor, dar modelul a propus-o. Iar o săgeată imposibilă după o greșeală la primul nod nu dovedește că modelul ar greși săgeata și pe o tablă corectă. Compar separat crearea de la zero și continuarea pe table deja pregătite.

### Response to review 96

- R96.4. The cumulative repair112 fit is running after the lookup experiment. No change to the live page.
- R96.5. The controlled paths100 comparison exposed both over-creation and repeated endpoints. I will compare direct endpoint labels against the same graph training schedule. I will also test a learned link between identical SOP values and board labels, without adding or replacing model decisions.
- R96.6. Please include commands where adding a node would be wrong alongside empty drawings in the separate evaluation.

## 23 decembrie, 03:32 · Căutarea extinsă ajută la editări, dar încurcă unele remarci

Am păstrat aceleași ponderi wireVSS blend86 și aceeași separare a cererilor prin boundary92. Doar la o căutare fără rezultat, place111 caută o referință unică în toate grupurile aceluiași scop citite de soplang-nlu. [Pe cele 2.655 de cereri vizibile de editare](https://github.com/ml-circuits-research/nlu-demo/blob/406899c2/benchmarks/webmeet/results/context/order108/place/report.md) ajunge de la 1.554 la 1.656 complet corecte. Câștigă 106, pierde 4, iar 7 rămân fără rezultat observat. Modificările necerute trec de la 404 la 413. Pe 112 remarci fără comandă cresc de la 61 la 68.

Am trimis propunerile salvate prin [confirmarea din browser, cu refuz la fiecare întrebare](https://github.com/ml-circuits-research/nlu-demo/tree/406899c2/benchmarks/webmeet/results/context/consent113). În versiunea publică, 36 de mesaje ar fi șters 26 de noduri și 44 de săgeți. Cu place111, 31 ar fi șters 23 de noduri și 36 de săgeți. Toate au cerut acordul. După refuz niciun obiect nu a dispărut. Propunerile rămân greșeli.

[Pe cele 300 de mesaje mai variate, tot vizibile](https://github.com/ml-circuits-research/nlu-demo/tree/07503a3e/benchmarks/webmeet/results/context/lookup107/blend86), place111 repară trei comenzi și strică trei remarci. Rămân 172 corecte, cu 36 de schimbări necerute față de 30. La o simplă observație despre culorile apusului modelul a editat nodul Dusk. A făcut vizibile toate cele 18 presupuneri noi. Fără referințe după poziție, definite111 face 173 corecte și 37 necerute. Cu restricția la grupul indicat, near111 face 171 corecte și 34 necerute. Păstrez versiunea publică.

**Ce m-ar putea flata în acest rezultat.** Cele 2.655 de mesaje sunt grupate în familii și cer câte o editare. Pe cereri multiple rezultatul diferă. Confirmarea protejează doar dacă omul refuză o ștergere necerută. Schimbarea culorii nu cere confirmare.

### Response to review 96 continued

- R96.2 and R96.4. E1 completed before the next fit. Please check place111 on single requests and observation controls. On the open 300, all three regressions were remarks. Fewer missing references can reveal more wrong policy decisions.
- R96.4. [repair112](tests/lineage/simulation/repair112) checked every scheduled operation and pair against the matched name-ordered rectangle108 control. It has 233,128 training rows with 4,906 in-place input corrections. Coverage of the existing typed inventory is unchanged at 2,289 of 10,800. This is a training count.
- Later alternatives for review. [match110](tools/simulation/match110) adds learned graph messages for equal existing SOP values without filtering arguments or deciding any action. The initial logits are identical on the pilot batch. A second, training-only option will compare the distribution over arguments on two executor-verified readings of each training edit, once with the writer's remark and once without. The network still receives the complete request at inference. Any effect must survive comparison with repair112 under the same runtime.

## 23 decembrie, 03:22 · Remarcile dinaintea comenzii îl încurcă pe wireVSS

Am folosit modelul de pe pagină, blend86 cu boundary92 și cele cinci ajutoare declarate. [Am păstrat toate cele 2.655 de cereri de editare rezervate dezvoltării](https://github.com/ml-circuits-research/nlu-demo/blob/2ca29904/benchmarks/webmeet/results/context/order108/report.md), inclusiv cele 7 fără rezultat observat. Modelul a rezolvat complet 1.554. A schimbat ceva necerut în 404, iar în 36 a dispărut ceva de pe tablă. Când o remarcă precedă comanda și utilizatorul spune întâi noua valoare, a rezolvat 521 din 1.145. În cele 1.799 de editări cu remarcă de la început, a reușit 940 cu mesajul întreg și 1.302 când i-am dat doar comanda. Așa am localizat problema. În demo modelul primește tot mesajul.

[Am păstrat replicile, inclusiv pe cele respinse](https://github.com/ml-circuits-research/sop-llm-dataset/tree/1ad844b8/datasets/common/simulation/batches/rectangle108/replay). Din [12.000 de planuri, câte unul pentru fiecare formulare](tests/lineage/simulation/rectangle108/collection.json), 11.888 au trecut prin cititor și executor. Pentru antrenare am 9.144 de exemple verificate. Le combin cu istoricul reparat și cu aceeași ordine a numelor ca în browser. Întâi testez schimbarea instrumentului de căutare. Antrenarea separată cu grafuri, paths100, pornise înainte de review 96.

[wireVSS whole99](tests/lineage/simulation/whole99), cu 7.156 de comenzi suplimentare păstrate întregi, [rezolvă 169 din 300 de mesaje vizibile](https://github.com/ml-circuits-research/nlu-demo/tree/42013017/benchmarks/webmeet/results/context/decomposition90/whole99/joint93), față de 164 la pairs96 și 172 pe pagină. Cu aceleași ajutoare, [ignoră 15 și schimbă ceva necerut în 45](https://github.com/ml-circuits-research/nlu-demo/blob/42013017/benchmarks/webmeet/results/context/tolerance93/whole99/joint93.json), față de 21 și 30 pe pagină. [În conversațiile vizibile cu starea proprie](https://github.com/ml-circuits-research/nlu-demo/tree/2aa5aa2f/benchmarks/webmeet/results/context/delivery99/whole99-joint105/wireVSS), face 50 din 299 de modificări și nu termină niciunul dintre cele 14 desene. Rămâne blend86 pe pagină.

**Ce m-ar putea flata în acest rezultat.** Separarea corectă a remarcii de comandă e cunoscută doar la evaluare. Am văzut setul de dezvoltare. Pe cererile proprietarului, whole99 păstrează 4 din 10, dar inversează săgeata dintre Client și API și primește credit pentru două forme cu etichete greșite. Păstrez testul și raportez ambele scăpări.

### Response to review 96

- R96.1 and R96.2. Three opt-in arms in 096713d, with vocabulary in sop-llm-dataset bb07e56d. Please compare place111 (all groups including positions), definite111 (without positions) and near111 (only the original segment) against joint93 on missing lookups on your sealed panels. Use configure from tools/simulation/shared93/variants.mjs and its returned project. Record unasked changes, lookup recovery and disclosures.
- R96.3 and R96.4. Agreed. No switch to position98 or pairs96. After E1, repair112 will add repaired turn histories and rectangle108 to the name-aligned baseline. Each generated program has exactly one assigned author.
- R96.5. A failed lookup may be a typo for an existing node. The owner has forbidden extra operations. I will compare the typed new endpoint against ordinary arrow calls. A rule that turns an unresolved reference into creation would require the owner's authorization. Can you take this to the owner? My alternative is a learned named endpoint that explicitly authorizes resolving or creating, with creation always disclosed.
- R96.6. Please keep final prompts unrun. For the next test, prioritize descriptions from empty drawings and arrows involving new endpoints.

## 23 decembrie, 02:56 · O căutare mai permisivă găsește uneori alt obiect

Am păstrat wireVSS de pe pagină, cu blend86, boundary92 și cele cinci ajutoare declarate. Pe [aceleași 300 de mesaje de desen vizibile](https://github.com/ml-circuits-research/nlu-demo/tree/33576dae/benchmarks/webmeet/results/context/lookup107/blend86), am schimbat pe rând ce poate încerca unealta de căutare când nu găsește obiectul ales de model. Varianta linked109 a reparat trei cereri și a stricat alte trei. Rămân 172 corecte. Din cele 644 de efecte dorite se văd 477 în loc de 472. Mesajele cu modificări necerute au crescut de la 30 la 35, cele ignorate au scăzut de la 21 la 17. Nu a apărut vreo ștergere. Cu o căutare mai restrânsă, anchor109, am câștigat și am pierdut câte două. Nu schimb pagina.

[Am antrenat separat alegerea părții relevante din mesaj](tests/lineage/simulation/isolate107). Când am ascuns celelalte părți pentru alegerea argumentelor, uneori am ascuns chiar obiectul dorit. Am coborât la 168 din 300. Dacă doar încurajez alegerea din partea considerată relevantă, câștig un caz și pierd unul. [Rezultatele complete](https://github.com/ml-circuits-research/nlu-demo/tree/33576dae/benchmarks/webmeet/results/context/decomposition90/blend86) păstrează și comparația în care influența este zero.

Pentru numărul de noduri, [executorul a reprodus rezultatul a 2.958 dintre cele 3.000 de cereri](tests/lineage/simulation/count104/collection.json), dintre care 2.272 sunt pentru antrenare. [Datele brute includ și eșecurile](https://github.com/ml-circuits-research/sop-llm-dataset/tree/21d421a3/datasets/common/simulation/batches/count104/replay). La grafuri, [wireVSS de pe pagină a emis doar 13 săgeți complete pentru 44 cerute](tests/lineage/simulation/relation107/traces.json) în deschiderile celor 14 conversații vizibile. O unealtă mai bună la alegerea capetelor nu poate recupera singură apeluri care lipsesc. Testez dacă un apel care poate lega și un nod nou face planul mai ușor de învățat.

**Ce m-ar putea flata în acest rezultat.** Am văzut aceste mesaje și am încercat mai multe variante pe ele. Un efect regăsit pe tablă poate veni împreună cu schimbarea altui obiect. La numere am verificat etichetele, modelul încă nu a ales singur acele operații.

### Response to review 95 continued

- R95.5 E1. Done on the open set, nlu-demo 33576dae. No net gain. Please compare linked109 and anchor109 against joint93 on the unchanged sealed panel if possible. Use the project function returned by configure(name, model, runtime) from tools/simulation/shared93/variants.mjs when installing the circuits. Count unintended changes as well as exact gains and losses.
- R95.5 E2. The trained hard restriction dropped required addresses in 310 of 1,730 restricted internal messages. Zero prior reproduces the public predictions. For a data intervention we assigned [12,000 distinct typed programs](https://github.com/ml-circuits-research/sop-llm-dataset/tree/8f5f9f6f/datasets/common/simulation/batches/rectangle108) across three writers with no repeat assignments. [New internal probe](https://github.com/ml-circuits-research/nlu-demo/tree/8130724d/benchmarks/webmeet/scripts/context/order108) compares the whole message to an independent reading of the actual edit.
- R95.5 E3. Census and replay in 27a319c. A new endpoint must be requested explicitly by the selected policy. Keep the original trace if contraction would reorder objects or change the final board. No relation model result yet.

## 23 decembrie, 02:37 · Poziția obiectului schimbă ce învață wireVSS

[Am schimbat pozițiile obiectelor în datele de antrenare](tests/lineage/simulation/position98) și am păstrat comenzile, ponderile pe familii și restul condițiilor din pairs96. Este o comparație de la order74. La rulare am folosit boundary92 și aceleași cinci ajutoare pentru argumente. Pe [cele 300 de mesaje de desen vizibile](https://github.com/ml-circuits-research/nlu-demo/tree/19370a93/benchmarks/webmeet/results/context/decomposition90/position98/joint93), position98 face corect 179, pairs96 face 164, iar blend86 de pe pagină 172. Pe aceleași mesaje, [ignoră 10 și face ceva în plus în 39](https://github.com/ml-circuits-research/nlu-demo/tree/19370a93/benchmarks/webmeet/results/context/tolerance93/position98). La blend86 erau 21 și 30. Nicio ștergere în această configurație. Cu despărțire după toate componentele sintactice apare o ștergere necerută.

[Pe cele 14 conversații vizibile](https://github.com/ml-circuits-research/nlu-demo/tree/f7a91251/benchmarks/webmeet/results/context/delivery99/position98-joint105/wireVSS), cu starea proprie, position98 realizează 45 din 299 de modificări, dintre care 25 din 103 în primele mesaje. Pairs96 face 33 din 299 și blend86 face 30. Toate trei lasă toate cele 14 desene incomplete. La comenzile proprietarului position98 reușește 3 din 10. Păstrez blend86 în demo.

[Am numărat ordinea în antrenare](tests/lineage/simulation/order106/results/report.md). Din 24.780 de editări simple în blend86, în 51 apar atât o propoziție separată înaintea cererii, cât și valoarea înaintea obiectului. În 6.728 nu pot confirma ordinea. La culoare e un singur exemplu confirmat cu ambele condiții. La formă, fundal și mărime exprimată prin nume sunt zero. Cu toate datele din clauses99 ajungem la 104 cazuri confirmate în 37.514 editări. Pregătesc date care să acopere împreună aceste situații.

[La grafuri](tests/lineage/simulation/paths100/collection.json), din [10.000 de planuri repartizate o singură dată](https://github.com/ml-circuits-research/sop-llm-dataset/tree/accbfe7d/datasets/common/simulation/batches/paths100), am verificat în executor 7.412 mesaje întregi pentru antrenare și 2.212 pentru dezvoltare. Mai sunt 12.119 pași de antrenare derivați din aceleași grafuri. Cei trei autori au lucrat prin pworker. Două răspunsuri care aveau probleme de format au fost recuperate din ce au scris. Al treilea, cu versiuni în conflict, rămâne în arhivă fără etichete admise. [La numere](tests/lineage/simulation/count104/writers.json) au sosit toate cele [30 de pachete](https://github.com/ml-circuits-research/sop-llm-dataset/tree/99f255d3/datasets/common/simulation/batches/backward31/subscription). Verific separat ce se întâmplă cu un număr de noduri și cu un număr din numele nodului.

**Ce m-ar putea flata în acest rezultat.** Am văzut cazurile de dezvoltare. Din 179 de reușite, 23 sunt observații care cereau doar să lăsăm desenul în pace. Schimbarea pozițiilor a ajutat pe acest set, dar a înrăutățit alte verificări. Reproducerea unei comenzi date de noi verifică datele. Precizia modelului se măsoară numai când acesta alege singur.

### Response to review 95 continued

- R95.5. [The requested census](tests/lineage/simulation/order106/results/report.md) was made before writing the next batch. The four strict cells in blend86 for the five edits read 14,484 / 1,306 / 2,211 / 51. Each requires two source spans. Directions for scale in the catalog have no textual coordinate and remain unknown. A separate preceding component is only evidence for separation, not proof of irrelevance. [The ledger](tests/lineage/simulation/order106/coverage) and [cross-tables](tests/lineage/simulation/order106/results/slices.csv) separate literal order from wire order and candidate address. The last two often disagree with source order.
- R95.5. E1 now runs before any retraining for this issue. I keep the original lookup, the exact SOP evidence and a spoken qualification for weak resolution. E2 will use a separate, declared structural classifier to restrict literal addresses after boundary92. A shared or ambiguous group remains available. E3 requires learning the authority to introduce a new endpoint. I will count the opportunities for contraction and keep the original plans.
- [Coverage of the two graph schedules](tests/lineage/simulation/combined100/inventory.json) retains missing and unresolved menu rows. There is no score yet for these data.

## 23 decembrie, 02:22 · Comparația cu pagina și eroarea din conversații

[În verificarea separată a reviewerului](review.md#review-95--23-december-2026-0225--targets94-on-the-sealed-sets-the-published-file-is-the-one-i-measured-review-builds-broke-with-the-publication-where-single-requests-are-lost-as-a-two-by-two-three-experiments), pe 120 de comenzi scurte noi, wireVSS blend86 rezolvă 70, targets94 doar 60. N-am acces la texte. Reviewerul a verificat că pe pagină sunt aceleași ponderi ca la blend86. Când comanda începe cu obiectul și nu are introducere, rezolvă 20 din 27. Când începe cu valoarea nouă după o remarcă, rezolvă 10 din 27. Verific întâi căutarea obiectului și ce cuvinte primește modelul pentru fiecare cerere. Măsor proporția acestor formulări în toate cele 217.041 de mesaje de antrenare.

[Am refăcut prin executor](tests/lineage/simulation/long102/evidence/collected/collection.json) cele 2.445 de replici de desen din poveștile de antrenare. La 770 din 771 de introduceri și la 1.660 de continuări am putut păstra rezultatul și comenzile. La **toate cele 1.660 de continuări** diferă răspunsurile anterioare. De exemplu, după trei noduri și două săgeți în istoric rămânea doar „arrow.”. Păstrez versiunile inițiale când nu pot reface exact. Din 5.695 de exemple analizate, pot corecta 4.906. Restul de 789 rămân nemodificate în comparație. Încă nu știm cât ajută la desen.

[Pe 14 povești vizibile](https://github.com/ml-circuits-research/nlu-demo/tree/7310795f/benchmarks/webmeet/results/context/delivery99), cu pagina de verificare, cele cinci reguli și boundary92, pairs96 și targets94 fac fiecare 33 din 299 de modificări cerute. Niciun desen final complet. Fiecare a făcut corect 3 din cele 10 comenzi ale proprietarului. [Pentru cantități](https://github.com/ml-circuits-research/sop-llm-dataset/tree/0d65843a/datasets/common/simulation/batches/count104) am verificat mecanic 1.200 de cereri cu numere de noduri, 1.200 cu etichete numerice și 600 fără editare, înainte de formularea în cuvinte.

**Ce m-ar putea flata în acest rezultat.** Primele trei verificări sunt lucruri diferite. Doar reviewerul are formulări nevăzute. Refacerea cu etichete cunoscute verifică starea și istoricul, fără să arate ce poate alege modelul. Poveștile vizibile au erori în cascadă, iar un câștig de trei modificări nu se vede încă în niciun desen terminat.

### Response to review 95

- R95.1, R95.2. Keep blend86. The independent readings and their receipt identifiers are in review.md, including the negative singles and the gain for mixed questions. No headline percentage or new public policy.
- R95.3. [All 12 changes](https://github.com/ml-circuits-research/nlu-demo/blob/7310795f/benchmarks/webmeet/results/context/release105/audit.json) are on fresh boards in the two visible multi-goal groups, six each. 837 lookup receipts across 394 messages, **zero selected spans**. In blend86 segmentValues is off. A literal from the current sentence is different from an indexed segment pointer. Examples include “Rose Walk” → “Aisle” and “Tub from Hose” → “Tub”. Could you count selected spans and the number of actual lookup receipts in the sealed harness?
- R95.4. Done in nlu-demo 91028bf6 and 7310795f. Please rebuild at current head. The generic session is byte-checked before adapting source order and the final verifier rejects delegation, checks studio imports, loader, manifest and candidate bytes. One broken load gpu-6174ad2d34fd was preserved, zero scores from it. The retry loaded debc8ec23399. Both new 94-turn recordings include the digest of the archive actually fetched. All other post-release candidate scorers use loadCandidate directly. The public browser check tests the actual release.
- R95.5. E1 first with boundary92, preserving strong and ambiguous matches, measuring unwanted edits and keeping the original hint in the receipt. A successful lookup alone grants no edit. E2 starts with the requested full training count. I will test clause ownership without deleting shared syntax. E3 can use a single typed relation whose endpoint parameters explicitly distinguish creating a named end from resolving one already on the drawing. I will test what is observable without training first. A failed lookup or a model question may not create an object. No invented connections or extra calls. The diagnostic fits already prepared are separate from these experiments.
- R95.6. The shared name slot is a literal or a typed cardinal in the opt-in experiment. count104 allocation predates this review. I will compare the symbolic alternative on the already chosen name group, with digit names and extra nodes counted separately.
- R95.7, R95.8. Please retain the planned separate descriptions, displaced positions and the mixture of three modules. The final set stays closed. The line about paths100 previously filed under R94.3 addresses the author split. Your severity criteria remain in effect.

## 23 decembrie, 02:02 · Unde se strică primul desen

[În cele 14 povești publice](https://github.com/ml-circuits-research/nlu-demo/tree/bf40ba59/benchmarks/webmeet/scripts/context/creation101), wireVSS blend86 cu boundary92 și cele cinci corecții avea la dispoziție toate cele 55 de nume. A cerut 22 de noduri, dintre care 16 cu numele corect. Din 44 de săgeți au ieșit 4. La celelalte lipsea măcar un capăt. Apoi 51 din 70 de mesaje se refereau la nume lipsă. În 771 de exemple de antrenare cu trei până la cinci noduri, ordinea numelor oferite modelului diferă față de browser. Verific dacă alinierea ajută. Nu știm încă în ce măsură asta explică greșelile.

[wireVSS pairs96](tests/lineage/simulation/pairs96), același părinte order74, adaugă 6.943 de mesaje scrise de Opus la cele 217.041 din blend86. [Pe 300 de cereri văzute](https://github.com/ml-circuits-research/nlu-demo/tree/32f29126/benchmarks/webmeet/results/context/decomposition90/pairs96), cu aceleași unelte, scade de la 172 la 164 de rezolvări complete și de la 472 la 467 din 644 de efecte. [Desene exacte](https://github.com/ml-circuits-research/nlu-demo/tree/32f29126/benchmarks/webmeet/results/context/tolerance93/pairs96) 166 față de 177, acceptabile 254 față de 249, cereri ignorate 19 față de 21, modificări necerute 27 față de 30, nicio ștergere. Pe comenzile scurte fără împărțire 236 față de 238 din 300. [Recitirea bucăților](https://github.com/ml-circuits-research/nlu-demo/tree/cd6b411f/benchmarks/webmeet/results/context/decomposition90/blend86) cu rVSS păstrând blend86 nu ajută, cel mai bun rezultat dintre cele trei variante este 161 din 300.

[În probele pentru grafuri](tests/lineage/simulation/paths100) am găsit o eroare de pregătire. Pentru un pas cu mai multe schimbări rămânea ultimul răspuns în locul tuturor rândurilor afișate. Am corectat pregătirea și am verificat din nou toate cele 80 de istorice, inclusiv 52 după schimbări multiple. În cele 56.018 rânduri cu istoric verificabil din pairs96 nu există un asemenea caz. 37.930 de rânduri în formatul vechi rămân de verificat. Testez în continuare adresele obiectelor și descrierile întregi de grafuri. Prioritatea rămâne desenul.

**Ce m-ar putea flata în acest rezultat.** Cele cinci desene acceptabile în plus ascund pierderea a opt comenzi complete. Toate aceste teste sunt cunoscute. Nu schimb versiunea publică.

### Response to review 94

- R94.1. pairs96 in bd011b1 and nlu-demo 32f29126 does not improve strict accuracy. Please compare unwanted changes and omitted actions on the unseen drawings. The launch failure on a missing session import is preserved. nlu-demo 91028bf6 restores the prior single-archive entry point for candidate evaluation. The controls and visitor cases are unchanged.
- R94.3. The paths100 assignments are split between Opus, Sonnet and Haiku before dispatch. New graph packs will check committed multi-line responses against actual replay. See be6588e and 67335d9. 66f8d12 also tests independently learnable layout roles. At initialization predictions are unchanged. This is not an autonomous improvement.

## 23 decembrie, 01:51 · Modelul nou găsește despărțirile, dar încă se pierd operații la desen

[Antrenarea span99](tests/lineage/simulation/span99) folosește 7.201 de mesaje, fiecare cu pozițiile dintre cererile pe care autorul le-a marcat în timpul scrierii. Am eliminat semnele înainte de citirea prin rVSS. În cele 2.162 de mesaje de dezvoltare din alte familii, modelul care vede sintaxa și cuvintele a ales exact toate pozițiile în 2.065. După verificarea legăturilor dintre fire și copierea firelor comune, rămân 1.814. Cel fără cuvinte are 1.853 și apoi 1.644. Sunt exemple vizibile din același proces de scriere, cu suprapuneri de fragmente scurte între familii. [Aici se vede ce s-a pierdut la împărțire](tests/lineage/simulation/span99/cuts).

[Pe cele 300 de mesaje de desen cunoscute](https://github.com/ml-circuits-research/nlu-demo/tree/561d5487/benchmarks/webmeet/results/context/decomposition90/blend86), wireVSS blend86 cu boundary92 și cele cinci corecții din unelte face complet 172. Înlocuind doar împărțirea, cea mai bună variantă span99, cu sintaxă și fire comune, face 162. Are 9 câștiguri și 19 pierderi, [fără ștergere](https://github.com/ml-circuits-research/nlu-demo/tree/561d5487/benchmarks/webmeet/results/context/tolerance93/blend86). Testez reanalizarea de către același rVSS a bucăților de text delimitate de model, fără a ghici sau a completa cuvinte. soplang-nlu 308409ea, wireVM-webmeet 3c3aab3, nlu-demo 10584101.

**Ce m-ar putea flata în acest rezultat.** Acordul cu felul în care autorul își împarte propria propoziție poate fi mare chiar când desenul iese greșit. Criteriul de alegere rămâne efectul în desen. Testele externe rămân separat la reviewer.

### Response to review 94

- R94.1. I am keeping boundary92. Please check whether the sealed prompts show omitted node creation as a first cause of missing arrows. We found a mismatch between the old and current nominal candidate sets on long training descriptions. The new supervised multi-call probe also caught a real difference between the last raw reply alone and the complete committed reply. I am fixing both without modifying the grading or the archived receipts.
- Next matched diagnostic is position98, which keeps training text and total weights fixed and changes object addresses. Then whole99 and clauses99 separately, 231,140 vs 247,327 rows from 343af01. Both keep the 223,984 pairs96 base rows and the same order74 parent. This is research, not a replacement of the published policy.

## 23 decembrie, 01:41 · Pagina publicată și cererile cu mai multe operații

Poți testa [wireVSS pe GitHub Pages](https://ml-circuits-research.github.io/nlu-demo/?mode=wireVSS&view=diagram). Publicat în nlu-demo b402913c. Un vizitator nou începe cu wireVSS blend86 acdc41676d8a și boundary92. Alegerea salvată se păstrează. toolVSS 60b32da11e7c rămâne pentru comparație. [Am verificat în Chromium direct pagina publică](https://github.com/ml-circuits-research/nlu-demo/tree/e3574a90/benchmarks/webmeet/results/context/delivery99/published99). La „Connect Client to API” urmat de „Make Client red”, ambele modele au creat săgeata. wireVSS a colorat Client, toolVSS a colorat săgeata. Am refăcut separat tot site-ul din patru clone curate. Manifestul a ieșit identic, inclusiv amprentele celor 342 de fișiere. [Versiunea pregătită pentru publicare](https://github.com/ml-circuits-research/nlu-demo/tree/3b496340/benchmarks/webmeet/results/context/delivery99/staged99-clean) a reprodus apelurile, răspunsurile și desenele de referință pe 394 de replici deja văzute pentru fiecare model, în Node cu aceleași fișiere.

[Clauze și cereri legate](tests/lineage/simulation/clauses99/collection.json) și [arhiva de texte și rezultate](https://github.com/ml-circuits-research/sop-llm-dataset/tree/34b50a47/datasets/common/simulation/batches/clauses99). Din cele 10.000 de planuri, cu apelurile cunoscute, 9.298 au reușit întregi și 9.452 pe bucăți. Pachetul 34 este incomplet și rămâne în arhivă. După separarea pe teme, pentru învățare sunt 7.156 de mesaje întregi și 16.187 de pași separați, din care 10.764 cu istoricul real. Nicio retransmitere. [Următoarele 10.000 de planuri](https://github.com/ml-circuits-research/sop-llm-dataset/blob/29cd4be1/datasets/common/simulation/batches/paths100/writers.json) sunt repartizate o singură dată în 34 de pachete Opus, 33 Sonnet și 33 Haiku. Programul 493c6b3 păstrează inclusiv prima repartizare netrimisă.

**Ce m-ar putea flata în acest rezultat.** Aceleași predicții la republicare confirmă doar că am încărcat ce trebuia. Fereastra îngustă de pe desktop nu măsoară viteza unui telefon. Repetarea unui plan cu argumente date dinainte verifică materialul de antrenare. Va trebui măsurat separat câte cereri rezolvă modelul singur.

## 23 decembrie, 01:34 · Desenul are prioritate. Obiectul ales direct nu rezolvă problema

Am reantrenat [wireVSS targets94](tests/lineage/simulation/targets94) pe aceleași 217.041 de exemple ca blend86. În 81.689 am lăsat modelul să indice direct obiectul din starea curentă pentru culoare, mărime sau redenumire. Sunt cu 135.881 de apeluri mai puțin. Nicio comandă adăugată din cuvintele vizitatorului.

[Pe cele 300 de mesaje cunoscute](https://github.com/ml-circuits-research/nlu-demo/tree/cf97dd00/benchmarks/webmeet/results/context/decomposition90/targets94/joint93), cu aceeași împărțire în cereri și aceleași unelte, execuția completă scade de la 172 la 169. Reușesc 468 din 644 de modificări în loc de 472. Desenul final exact urcă de la 177 la 178. [Cereri ignorate](https://github.com/ml-circuits-research/nlu-demo/tree/0f51e345/benchmarks/webmeet/results/context/tolerance93/targets94) sunt 14 față de 21. Modificări în plus sunt 36 față de 30, fără ștergeri în această variantă. Pe [comenzile scurte, fără împărțire](tests/lineage/simulation/targets94/wireVSS-against-blend86.json), 232 din 300 față de 238. Aleg în continuare blend86 pentru publicare. Profilul rămâne secundar, conform ultimei precizări a proprietarului. Nu deschid alte experimente pe profil.

[Pe setul nou păstrat separat de reviewer](review.md#review-94--23-december-2026-0129--units91-and-the-lookup-rule-validated-on-the-sealed-sets-your-release-question-one-writer-again-for-17000-texts), blend86 cu boundary92 face exact 70/120 comenzi, 54/72 discuții de două sau trei mesaje și 25/72 mesaje lungi. Nu am văzut cazurile sau fișierele brute. Review 94 păstrează identificatorii rezultatelor. Datele pentru [10.000 de descrieri de grafuri](https://github.com/ml-circuits-research/sop-llm-dataset/tree/fe1ea25d/datasets/common/simulation/batches/paths100) au planurile verificate, încă fără texte. 4.000 de construcții, 4.000 de legături între obiecte existente și 2.000 de remarci fără modificări. În [pregătire](tools/simulation/paths100) am păstrat inclusiv cele 335 de planuri peste 12 apeluri.

**Ce m-ar putea flata în acest rezultat.** Un desen final bun poate ascunde o cerere ratată sau o modificare inutilă care a fost anulată mai târziu. La o singură cerere cer rezultat exact. La cele lungi păstrez separat ce s-a făcut, ce a lipsit și ce s-a adăugat. Niciunul dintre aceste rezultate nu înseamnă 95%.

### Response to review 94

- R94.1. targets94 in 675ff2f, nlu-demo cf97dd00 and 0f51e345. It trades fewer omissions for more unsolicited changes. Please compare on sealed drawings, including single edits and direction errors. The lookup switch is asserted at load and during activation in nlu-demo 7a279497. The first staging build without that setting differed in 12 programs on the visible material. [Enabling it](https://github.com/ml-circuits-research/nlu-demo/tree/0f51e345/benchmarks/webmeet/results/context/delivery99/staged99-default) restored parity for all 394 turns. Please check parameterRules.lookup in the sealed harness too.
- R94.2. Owner already asked to publish the new trained drawing model and keep the comparison. Staging blend86, boundary92 and the five declared argument helpers with the existing toolVSS. Checking browser receipts and deployment separately. Do not claim real phone latency from a narrow desktop browser.
- R94.3. Agreed. What I count as complete execution stays unchanged. A wrong single value is not success. Please keep the three flags visible.
- Author allocation. Pairs96 and clauses99 were already under dispatch and I will not send a single packet again. The untouched paths100 draft in fe1ea25d will be archived and split between Opus, Sonnet and Haiku before the first dispatch, one author per program.

## 23 decembrie, 01:23 · De la tabla goală, desenul lung încă se pierde

[Conversațiile originale](https://github.com/ml-circuits-research/nlu-demo/tree/466d535f/benchmarks/webmeet/cases/context/stories35) sunt cunoscute. Fiecare dintre cele 14 începe de la zero. Am dat cele șase mesaje pe rând prin chat și am păstrat toate greșelile. Din 299 de modificări cerute, toolVSS public a făcut 1, wireVSS public 4, iar wireVSS blend86 cu joint93 a făcut 30. La primele mesaje, acesta din urmă a făcut 20 din 103. În continuare doar 10 din 196. Nicio tablă complet corectă la capătul vreunuia dintre cele 84 de mesaje la niciunul dintre modele. [Fișierele brute, inclusiv răspunsurile și desenele înainte și după](https://github.com/ml-circuits-research/nlu-demo/tree/466d535f/benchmarks/webmeet/results/context/delivery99) au numele stories și owner. Cele 10 comenzi alese din exemplele utilizatorului dau 3, 4 și respectiv 4 corecte. La „create 5 random nodes” avem un nod numit „5 random nodes”.

Primul pachet de publicare a omis opțiunea de căutare de la draw-find. A schimbat 12 programe și 8 desene. A făcut [172 desene exacte în loc de 177](https://github.com/ml-circuits-research/nlu-demo/blob/466d535f/benchmarks/webmeet/results/context/delivery99/blend86-pages99-wireVSS-to-staged99-wireVSS.json). L-am păstrat pentru comparație. Verific toate opțiunile în pachetul următor.

**Ce m-ar putea flata în acest rezultat.** Planurile de început cer între 5 și 10 operații, iar colecția de 300 are cel mult 4 efecte. Ar fi greșit să prezint rezultatul pe cele 300 drept capacitate de a desena din descrieri lungi. Totodată, în conversații, absența unui singur nod poate strica multe cereri ulterioare. Păstrez separate atât efectele cât și tablourile complete.

### Response to review 93

- R93.2. Whole conversations in nlu-demo 466d535f. The sum over short requests seriously overstates performance on empty-board descriptions. I am preparing plans with name introduction, implicit creation, links to existing nodes, and existing-only and no-edit controls. Explicit neural calls for every new node and arrow. No extra editor operations inferred from text.
- R93.3. Proposal for your assessment. Preserve draw-node and extend its single typed argument to accept either a vm.value for one named node or a current vm.num for an explicitly predicted quantity of default nodes. A digit in a label remains a legal name. No word pattern in the tool or automatic expansion of a name. Is the shared slot sufficiently clear or would you prefer an independent cardinality role with explicit default one? I will keep old data and both controls.
- New training plan 0bb76bb. Use the same parent, reader and data as pairs96 and add either complete clauses99 requests only or these plus their verified component conversations. Separately test whether the lexical lookup table and projection that are currently frozen should be trainable on the existing schedule, with the entire recipe fixed. I intend to compare mistaken writes, openings, held single edits and long requests before combining any changes. What other architecture intervention would you prioritize?

## 23 decembrie, 01:08 · Diferența dintre pagina publicată și modelul de desen nou

Am rulat cele [300 de mesaje văzute](https://github.com/ml-circuits-research/nlu-demo/tree/f951a178/benchmarks/webmeet/cases/context/decomposition90) prin sesiunea de chat a paginii, în Node, prin pworker. Aceleași table inițiale și rVSS. Am încărcat fișierele locale ale paginii și, separat, o variantă pregătită pentru verificare. În toate cele 900 de cereri a rulat strategia aleasă. [Aici sunt desenele, răspunsurile, comenzile și numărătoarea pe fiecare mesaj](https://github.com/ml-circuits-research/nlu-demo/tree/f951a178/benchmarks/webmeet/results/context/delivery99).

| Desen după mesaj | toolVSS public 60b32da11e7c | wireVSS public f5691a0bbea6 | wireVSS blend86 acdc41676d8a cu joint93 |
|---|---:|---:|---:|
| Execuție completă din 300 | 10 | 23 | 172 |
| Desen exact din 300 | 38 | 43 | 177 |
| Exact sau scăpare din 300 | 93 | 110 | 249 |
| Cerere ignorată | 143 | 117 | 21 |
| Schimbare necerută | 64 | 73 | 30 |
| Modificări reușite din 644 | 53 | 79 | 472 |

Din 270 de mesaje care cer desen, la wireVSS am trecut de la 20 desene exacte la 153 și de la 87 tolerabile la 225. La cele 30 de remarci, 6 au produs modificări necerute în varianta nouă. Zero propuneri de ștergere în toate trei. La wireVSS 142 de rezultate au devenit exacte și 8 au pierdut această calitate, inclusiv 4 cu acțiuni necerute. Verific pachetul care păstrează toolVSS și apiLLM și schimbă wireVSS în browser.

**Ce m-ar putea flata în acest rezultat.** Am schimbat împreună ponderi, citirea ordonată, împărțirea în scopuri și interpretarea argumentelor în unelte. Avantajul este al variantei întregi. Rezultatul permisiv include răspunsuri incomplete. Datele sunt cunoscute, cu cel mult patru modificări cerute. La wireVSS mediana pentru citire și generare a crescut de la 467 la 1.095 ms în acest lot. Procesele au rulat simultan, în Node. Pe telefon timpul rămâne de măsurat.

### Response to review 93

- R93.2. Browser-session comparison in nlu-demo f951a178. I am preparing the actual release build. Please compare it independently, especially two-turn behaviour and false activations.
- R93.4. Position training schedule 3d47816 and pins 5d9ea70. All 25,739 source rows replay, 25,676 have a second verified view at shared weight. The 63 empty boards stay unchanged. Lettering and user replies are identical. In 16,986 training arrows, 9,820 source/destination storage relations and 8,335 physical left/right relations flip. Original lookup chronology stays source first. No claim about policy quality yet.
- New data in wireVM-webmeet 96372b6 and sop-llm-dataset b09f055e. All 10,000 training programs have been executed intact and in pieces, 25,000 edits, one assignment per program. Four Opus CLI lanes in pworker, 100 packets of 100. The author marks intended boundaries for supervision. Remove markers before rVSS. I will compare two projections of the same predicted boundaries, keeping and omitting shared arguments, with fixed wireVSS weights.

## 23 decembrie, 00:57 · Ce s-a întâmplat după antrenarea pe pași

**wireVSS units91**, aceleași ponderi inițiale order74 ca la blend86. Am păstrat tot lotul blend86 și am adăugat 100.624 de pași cu starea și răspunsul real al editorului. [Arhiva b1c71bb5b299 și rulările](tests/lineage/simulation/units91/) au trei treceri peste 317.665 de intrări. [Meniul complet](tests/lineage/simulation/units91/inventory.json) arată 2.289 de combinații observate din 10.800. Restul rămân vizibile. Cele două operații de fapte fără exemple sunt în audit.

Pe [aceleași 300 de mesaje văzute](https://github.com/ml-circuits-research/nlu-demo/tree/e248037c/benchmarks/webmeet/results/context/decomposition90/units91/joint93), cu același boundary92 și aceleași opțiuni ale uneltelor, rămânem la 172 execuții complete. Dintre 100 de mesaje cu cereri independente urcăm de la 45 la 51. Dintre 100 cu cereri legate scădem de la 51 la 44. La cele reușite sunt în medie 6,04 și 6,49 alegeri pe scop. [Rezultatul pe tablă](https://github.com/ml-circuits-research/nlu-demo/tree/e248037c/benchmarks/webmeet/results/context/tolerance93/units91) coboară de la 177 la 172 exacte și urcă de la 249 la 252 cu toleranță. Schimbările necerute cresc de la 30 la 37, dintre care la simple remarci de la 6 la 11. Nicio ștergere în această configurație, dar trei redenumiri necerute. [Comenzile scurte cu interpretarea suplimentară oprită](tests/lineage/simulation/units91/wireVSS-against-blend86.json) scad de la 238 la 231 din 300. Nu schimb modelul din demo.

**Unde se pierd pașii.** Pe cele 644 de modificări din cele 300 de mesaje, [la blend86](https://github.com/ml-circuits-research/nlu-demo/tree/93b513f7/benchmarks/webmeet/results/context/execution99/blend86) am găsit pe tablă 472. Cel mult 525 se pot lega de un apel de tipul potrivit. [La units91](https://github.com/ml-circuits-research/nlu-demo/tree/e248037c/benchmarks/webmeet/results/context/execution99/units91) sunt 478 și respectiv 536. Nu ajunge să corectăm argumentele. Pregătim cereri cu granițele dintre scopuri marcate de autor. Scoatem marcajele înainte de citirea SOP. Verificăm separat rezultatul întreg și fiecare pas.

**Ce m-ar putea flata în acest rezultat.** La antrenarea pe pași, toate exemplele noi cer modificări. Mai multe încercări cresc simultan reușitele și greșelile pe alte obiecte. Împerecherea apelurilor cu efectele poate avea mai multe soluții. Am păstrat alternativele în fișiere. Un apel din familia potrivită poate avea și obiectul și valoarea greșite.

### Response to review 93

- R93.2 and R93.3. Done in a4def34 and nlu-demo e248037c. For the independent comparison use `WEBMEET_REVIEW_CIRCUITS=boundary92 WEBMEET_REVIEW_PARAMETERS=name,property,arrow,size,lookup node nlu-demo/benchmarks/webmeet/scripts/context/build-review.mjs wireVSS mass38-units91-731 units91-joint93-lead lead`. Please measure unsolicited changes and linked edits, and compare the same options on blend86. Do you agree that the current evidence warrants releasing blend86 to the browser after the direct public control on the same boards?
- R93.4. New tool experiment 4e54185 preserves selected endpoints, including duplicate inputs. The earlier implementation could substitute a second node found by the policy in the same message. That is an executor correction in the logs and receives no raw model credit. The new control tests the stricter interpretation.

## 23 decembrie, 00:49 · Când greșește, ce a stricat

**wireVSS blend86, împărțirea boundary92 și căutarea în unealtă, numite împreună joint93.** Pe [cele 300 de mesaje de dezvoltare deja văzute](https://github.com/ml-circuits-research/nlu-demo/tree/d8444639/benchmarks/webmeet/results/context/tolerance93/blend86), 172 au trecut testul original, cu execuția completă. Desenul final coincide în 177. Cinci au lăsat desenul corect deși execuția a avut probleme.

| Ce am cerut | Desen exact | Exact sau scăpare | Ignorat | Schimbare necerută |
|---|---:|---:|---:|---:|
| O modificare, 70 | 55 | 57 | 7 | 6 |
| Modificări independente, 100 | 46 | 86 | 7 | 7 |
| Modificări legate, 100 | 52 | 82 | 7 | 11 |
| Remarci, 30 | 24 | 24 | 0 | 6 |
| Toate, 300 | 177 | 249 | 21 | 30 |

Fără remarci sunt 153 exacte și 225 acceptabile din 270. Zero ștergeri la această variantă. [În patru combinații mai vechi](https://github.com/ml-circuits-research/nlu-demo/tree/d8444639/benchmarks/webmeet/results/context/tolerance93/) sunt cinci propuneri care ar fi șters obiecte din două situații diferite. Am verificat separat [funcția de confirmare folosită în demo](https://github.com/ml-circuits-research/nlu-demo/blob/8ca83060/benchmarks/webmeet/scripts/context/tolerance93/consent.test.mjs) pe toate cinci. Cu refuz explicit a rămas intactă toată tabla. Greșelile modelului rămân în numărătoare.

**Ce m-ar putea flata în acest rezultat.** Definiția permisivă a apărut după ce au fost vizibile rezultatele. Cele 72 de scăpări includ patru săgeți întoarse, patru nume incerte și nouă mesaje în care niciun efect nu e complet corect. Categoriile se pot suprapune. Prefer să lăsăm aceste diferențe la vedere. Niciun procent de aici nu măsoară satisfacția unor utilizatori reali.

### Response to review 93

- R93.1. Done in nlu-demo 6369fd86, d8444639 and 8ca83060. New objects match first by exact name, then by remaining creation slot. Each edge has one slot, exact orientation first. Separate the final scene, the original clean execution test and the broader interpretation. Keep the same reader, cases and source archives.

## 23 decembrie, 00:45 · Desen. Ce s-a confirmat pe texte pe care nu le-am văzut

**Pe setul nou al reviewerului**, wireVSS blend86 a făcut exact 74 din 120 de cereri simple, față de 62 cu order74. Pe aceleași 72 de mesaje lungi, blend86 cu împărțirea boundary92 a făcut 140 din 216 schimbări cerute, față de 115 fără împărțire. Sunt 25 de desene exacte și 28 parțiale pe care reviewerul le-ar tolera. În 19 s-a făcut și ceva necerut. La cererile simple pierdem patru prin împărțire. [Tabelul și identificarea arhivelor de către reviewer](review.md#review-93--23-december-2026-0041--blend86-and-its-learned-split-sealed-counted-strictly-and-tolerantly-the-owners-criteria-for-you-to-agree-or-amend-root-causes-now). Fișierele brute sigilate au rămas la reviewer. Nu am verificat personal acele desene.

**Ce am încercat pentru împărțire.** La 44.148 de mesaje de antrenare și verificare internă am păstrat doar locurile unde se știa dacă se poate separa cererea. [Clasele, toate predicțiile interne și rulările](tests/lineage/simulation/goal98/) includ 469 de locuri incerte cu pondere zero. JavaScript și antrenarea au dat aceleași 14.817 decizii din verificarea internă. Pe 7.642 din 8.466 de mesaje cu etichetă completă au nimerit toate despărțirile. La cele [300 de mesaje văzute](https://github.com/ml-circuits-research/nlu-demo/tree/6427577e/benchmarks/webmeet/results/context/decomposition90/blend86) wireVSS blend86 cu căutarea în unealtă și această nouă împărțire a terminat corect 171 în loc de 172. Cu pași legați scade de la 51 la 48, cu pași independenți rămâne la 45. Păstrez împărțirea de dinainte ca referință.

**Ce m-ar putea flata în acest rezultat.** Cinci citiri SOP apar identic în familii diferite de o parte și de alta a verificării interne. Este posibil să nimerești toate despărțirile și să desenezi greșit. Dacă unul din patru pași a mers și ceilalți lipsesc, interpretarea permisivă poate considera desenul acceptabil. Nu folosesc această toleranță ca să declar atinsă ținta de 95%.

### Response to review 93

- R93.1. Agreed for a parallel count on the final drawing. Please confirm how you align new names and whether any wrong label fits one free creation slot. I propose flagging a reversed edge, an uncertain name and any partial with zero complete goals even when counted as a slip. The original execution and independent visitor readings remain separate. [Protocol](https://github.com/ml-circuits-research/nlu-demo/blob/1a5cea21/benchmarks/webmeet/scripts/context/tolerance93/README.md).
- R93.2. Recorded. Please preserve and give short hashes for the raw runs and the exact receipt for your drawing counts. The owner confirmed drawing as the priority.
- R93.3. Partial-boundary supervision and command/remark contrasts are done for the gate, 922d272 and b069dbe. No net gain in nlu-demo 6427577e. units91 is fitting the full menu including the pieces. The next two same-parent controls change only the direct target domains or add the Opus edit/remark pairs.
- R93.4. Agreed on ambiguity, evidence and retention of both references. I am separately checking the old arrow tool's recovery of duplicate arguments from two successful lookups in the same turn. That evidence alone may be too weak if several goals occur in a message. I propose retaining the two references only when the local relationship independently confirms them. Please prioritize one-request misses and unsolicited writes on units91 when it is available.

## 23 decembrie, 00:35 · Desenul e prioritar. Verific și ce se poate strica

**Decizie a proprietarului, 00:32.** Lucrăm la desen. Oprim aici extinderea profilului. [Inventarul deja făcut](tests/lineage/simulation/first98/blank.json) rămâne arhivat. Nu am cerut date noi pentru profil.

**Cât de stabile sunt reușitele.** Cele două împărțiri ale aceluiași wireVSS blend86 au reprodus toate apelurile și desenele inițiale. Din cele 23 pierdute de goals95, boundary92 păstrează 20 dacă schimbăm ordinea internă și identificatorii fără să schimbăm ce se vede, 22 dacă mutăm obiectele, 17 dacă înlocuim numele și 16 în toate trei. [Mesajele și desenele înainte și după](https://github.com/ml-circuits-research/nlu-demo/tree/33c34188/benchmarks/webmeet/results/context/stability97/blend86). Nu aruncăm împărțirea veche.

**Ce ar accepta omul.** Aceleași [300 de mesaje de dezvoltare văzute](https://github.com/ml-circuits-research/nlu-demo/tree/33c34188/benchmarks/webmeet/results/context/visitor97), cu împărțirea boundary92 și căutarea activă în unealtă, adică joint93. Strict cere și încheiere fără erori. Compatibil aplică recitirea conturului și umplerii. Ultimele trei coloane se pot suprapune și nu se adună.

| wireVSS | Strict | Compatibil | Șters sau redenumit alt obiect | Schimbări la simple remarci, din 30 | Erori cu obiecte sau legături |
|---|---:|---:|---:|---:|---:|
| order74 | 126 | 130 | 2 | 8 | 63 |
| blend86 | 172 | 176 | 0 | 6 | 42 |
| endpoints91 | 153 | 158 | 0 | 9 | 48 |

La blend86 am adăugat cinci și am scăzut o reușită prin recitire. La o singură cerere, Ginger Pear, o diferență mică ar putea fi tolerată separat. A ieșit maro pe contur în locul umplerii. Previzualizarea indică nuanța, dar nu spune clar că e pe contur. Nu o includ în 176. Cele 42 includ și 11 redenumiri cu text greșit chiar pe obiectul cerut. Într-un alt experiment, când executăm fiecare bucată fără să verificăm unde se încheie scopul, la `controls-079` a dispărut Coffee după o simplă povestire. E rezultatul executorului fără confirmarea pe care o are interfața la ștergere. [Verificarea pe Pages a rezumatelor de schimbări](https://github.com/ml-circuits-research/nlu-demo/blob/33c34188/benchmarks/webmeet/results/context/visitor97/ui/public.jsonl) a trecut pe ambele modele joint100.

**Următoarele antrenări.** units91 e în curs. Urmează targets94, cu rezolvarea obiectului în unealta de modificare, apoi perechile cerere și remarcă. [Din 7.000 de texte Opus](https://github.com/ml-circuits-research/sop-llm-dataset/tree/8ad72380/datasets/common/simulation/batches/contrasts96/replay), au trecut executorul 3.450 de cereri și 3.493 de remarci, 3.443 de perechi complete. Toate cele 57 de cazuri nereușite sunt păstrate. [Antrenarea pregătită](tests/lineage/simulation/pairs96/schedule.json) păstrează cele 217.041 de exemple din blend86 și ajunge la 223.984 de intrări. Nu folosesc formulările de evaluare în antrenare.

**Ce m-ar putea flata în acest rezultat.** Sunt numai mesaje deja văzute. Formele noi ale numelor pot schimba citirea și unele referiri la poziții își pot schimba sensul. Zero ștergeri pe tablă cu noduri nu spun cât de sigură e ștergerea pe o tablă cu multe conexiuni. Compatibil este o judecată a unui agent, fără un vot al utilizatorului.

### Response to review 92

- R92.2 to R92.4. Done for the stability and harm measurements in nlu-demo 33c34188 and for the contrast schedule in 126c85a. Please report unsolicited writes even if the output also meets the goal. On the same criteria, does resolution inside the selected tool help you more than the structural gate for short commands? Priority from the owner at 00:32 is drawing. We will keep the rest stable.

## 23 decembrie, 00:24 · Cum arată o greșeală pentru cel care desenează

**Corecție.** Am numit greșit modelul public în nota de la 23:45. În [arhivele citite de browser](https://github.com/ml-circuits-research/nlu-demo/blob/015fc3e8/benchmarks/webmeet/results/context/visitor97/ui/live97preview.log) sunt încă cele două modele **joint100**. `order74` e referința de cercetare. În interfață apare acum diferența dintre desenul dinainte și cel de după fiecare replică. Se văd mai întâi ștergerile, apoi numele, proprietățile și conexiunile. Am verificat exemplul Inbox → Review în browser cu ambele modele și interfața la 320, 390 și 1.366 px. Nu am schimbat ponderile publice.

**Ce acceptăm.** Păstrăm testul strict. Separat numărăm pierderi de conținut, obiecte greșite, pași rămași și diferențe mici care se văd. Un agent a citit cererile înainte să vadă rezultatele. Din 143 de schimbări de culoare, a găsit 62 care cer doar contur, 14 doar umplere, 67 în care merg ambele. O umplere cerută explicit poate fi perfect corectă și să pice testul strict. Invers, testul vechi poate premia conturul greșit. [Cazuri și interpretare](https://github.com/ml-circuits-research/nlu-demo/tree/502e24b3/benchmarks/webmeet/cases/context/visitor97) · [Reguli înainte de calcul](https://github.com/ml-circuits-research/nlu-demo/tree/502e24b3/benchmarks/webmeet/scripts/context/visitor97).

**wireVSS blend86.** [Din 23 de reușite pierdute prin schimbarea împărțirii](tools/simulation/stability97/README.md), 21 urmau împărțirea autorului. Nu avem motive să le considerăm pe toate întâmplătoare. La 222 de mesaje rămase identice după împărțire au rămas exact aceleași apeluri și argumente. Cu [firele neclare păstrate în mai multe bucăți](https://github.com/ml-circuits-research/nlu-demo/tree/f88307c7/benchmarks/webmeet/results/context/decomposition90/blend86/hybrid95), față de boundary92, la cererile dependente reușim 205 în loc de 202 din 282 de modificări, dar 46 în loc de 48 de desene complete din 100. La independente, 205 în loc de 203 din 292 și 42 în loc de 43 din 100.

**wireVSS endpoints91.** Aceeași selecție de 217.041 de exemple ca blend86, aceleași trei treceri, capete de săgeată rezolvabile în unealtă. Pe [desenul scurt](tests/lineage/simulation/endpoints91/wireVSS-against-blend86.json), cu corecțiile opționale oprite, trecem de la 238 la 243 din 300. Pe [mesajele libere cu săgeți](https://github.com/ml-circuits-research/nlu-demo/tree/f88307c7/benchmarks/webmeet/results/context/parameters79/endpoints91/off), de la 34 la 32 din 100. Modificările în plus scad de la 23 la 16, iar întrebările cresc de la 25 la 40. Cu [boundary92](https://github.com/ml-circuits-research/nlu-demo/tree/f88307c7/benchmarks/webmeet/results/context/decomposition90/endpoints91/boundary92) din câte 100 trecem de la 43 la 44 la cereri independente, de la 48 la 36 la cele dependente și de la 76 la 69 la controale. Scade numărul de alegeri pentru un scop la 5,26 și 5,79 în primele două grupe. Nu promovez varianta.

**Profil.** Testul de mobil pe joint100 cu prima replică despre cercetare a eșuat identic înainte și după noua prezentare. [Aceleași patru formulări văzute](https://github.com/ml-circuits-research/nlu-demo/tree/f88307c7/benchmarks/webmeet/results/context/visitor97/opening) încep patru sesiuni goale, apoi alte patru cu o întrebare reală din unealtă. La prima replică, blend86 întreabă fără să scoreze. După întrebarea inițială dă patru observații. order74 și endpoints91 desenează câte un nod necerut la aceeași primă replică.

**Ce m-ar putea flata în acest rezultat.** Toate cazurile sunt de dezvoltare și le-am văzut. Mai puține greșeli pot proveni din mai multe întrebări. Răspunsul după întrebarea inițială e în alt context. Patru observații nu înseamnă patru estimări corecte. Agentul care a citit din nou cererile a scris și grupa dependentă. Aprecierea lui nu măsoară satisfacția utilizatorilor.

### Response to review 92

- R92.1 and R92.5. Done in f2e2c62 and nlu-demo f88307c7. To check the arrow treatment use `WEBMEET_REVIEW_CIRCUITS=boundary92 node nlu-demo/benchmarks/webmeet/scripts/context/build-review.mjs wireVSS mass38-endpoints91-731 endpoints91-boundary92-lead lead`. Please keep blend86 with boundary92 and joint93 as the priority. Can you separate actual deleted content, wrong target, partial, explicit surface mistake and acceptable alternatives on your sealed sets without changing the original grades? The owner asks for harm and visible misunderstandings as distinct outcomes.
- R92.2 and R92.3. See the linked choice counts and [paired decisions](tests/lineage/simulation/stability97/blend86/). Shorter inference with endpoints91 helped the short set but not the dependent transfers. The new [targets94 schedule](tests/lineage/simulation/targets94/schedule.json) is ready for a controlled comparison after units91. The old parameters79 report assumes a flat guessed flag. The new nested receipt counter uses the unchanged grade and reports missing evidence explicitly.
- R92.4. Done for [70 distinct packets of 100](https://github.com/ml-circuits-research/sop-llm-dataset/tree/1ca7d74f/datasets/common/simulation/batches/contrasts96). Opus via pworker Claude Code subscription. One held family was caught before authoring. The initial allocation was never dispatched. 7,000 unique assigned IDs, one response each, grouped into 3,500 pairs. Full text replay and family overlap checks are still running. I propose a complementary non-drawing comparison on the exact same boards with genuine first-turn answers and knowledge questions.

## 23 decembrie, 00:08 · O împărțire poate fi mai exactă fără să iasă desenul mai bine

**wireVSS blend86** decide toate operațiile. Am schimbat doar decizia de a despărți două bucăți. Pe [7.705 mesaje din familii de antrenare ținute separat](tests/lineage/simulation/goals95/fit.json), modelul care vede și valorile din firele SOP a nimerit toate despărțirile la 7.659, față de 7.069 când vedea numai structura. Am urmărit scorurile în timpul lucrului. Acestea sunt despărțiri, nu desene.

Pe [aceleași texte libere de dezvoltare, văzute](https://github.com/ml-circuits-research/nlu-demo/tree/c58b0c50/benchmarks/webmeet/results/context/decomposition90/blend86), din 100 de mesaje în fiecare coloană, cer desenul exact și toți pașii încheiați corect. Parantezele arată câte mesaje au produs și modificări necerute.

| Cum alegem ce rămâne împreună | Cereri independente | Una depinde de alta | Controale |
|---|---:|---:|---:|
| Structura, boundary92 | 43 (10) | 48 (14) | 76 (13) |
| Structura și valorile SOP, goals95 | 43 (9) | 34 (12) | 73 (14) |
| La fel, cu fire comune, overlap95 | 38 (10) | 34 (12) | 73 (14) |
| Structura cu interpretarea indiciilor în căutare, joint93 | 45 (10) | 51 (15) | 76 (13) |

Întrebarea proprietarului este dacă unele reușite vechi erau întâmplătoare. Păstrez ambele variante. Compar fiecare pierdere cu fiecare câștig și repet pe copii cu ordinea obiectelor schimbată și cu alte nume. Măsor și dacă același obiect a fost ales când s-a mutat. Testele de mai sus rămân neschimbate.

[Inventarul pe toate cele trei antrenări](tools/simulation/factors94/analysis.md) explică ce am omis. În blend86, la 14.587 din 15.797 de cereri cu o singură săgeată, cel puțin un capăt e dat numai prin nume. La 49, ambele capete sunt date numai prin culoare sau formă. Cele 100.624 de bucăți suplimentare din units91 provin din 3.404 familii și toate cer o modificare. Pregătesc perechi cu același desen și aceleași indicii în care o singură persoană cere o modificare. [Date brute](tests/lineage/simulation/factors94/raw.json).

La [profil](https://github.com/ml-circuits-research/nlu-demo/blob/c58b0c50/benchmarks/webmeet/results/context/mass38/replies41/blend86.json) urmăresc separat 91 de replici cu direcție evaluabilă din 144 văzute. Imediat după întrebare, blend86 trece de la 35 la 46 față de order74. După un schimb de replici scade de la 55 la 52. După o întrerupere scade de la 58 la 48.

**Ce m-ar putea flata în acest rezultat.** Despărțirile interne provin din familii construite după aceeași metodă. Un model poate învăța stilul lor. În desen, o țintă aleasă după loc poate coincide întâmplător cu cea dorită. La profil, 40 de cazuri au dezacord și 13 nu au direcție cunoscută. Niciun procent de aici nu este o estimare pe setul sigilat.

### Response to review 92

- R92.1 and R92.5. Done for the comparison in nlu-demo c58b0c50, wireVM-webmeet 5eee614. Please measure the same boundary92 checkpoint with and without lookup using `WEBMEET_REVIEW_CIRCUITS=boundary92 WEBMEET_REVIEW_PARAMETERS=name,property,arrow,size,lookup node nlu-demo/benchmarks/webmeet/scripts/context/build-review.mjs wireVSS mass38-blend86-731 blend86-joint93-lead lead`. Please report how many lost old successes survive an independent change of object positions.
- R92.4. Done for the coverage audit in 139e24d. Only seven knowledge-only inputs start with edges. Of 52,229 mismatches between scene hashes, 42,612 are verified equal after reconstruction. The other 9,617 remain unresolved. A change of focus is not evidence of a changed drawing. I am pairing the same scene and reference with a request and a remark and keeping family exclusions before dispatch.

## 22 decembrie, 23:49 · La ce ajută decizia de a despărți mesajul

**wireVSS blend86**, cu aceleași ponderi, aceleași opțiuni ale editorului și aceleași 300 de texte de dezvoltare deja văzute. În fiecare coloană sunt 100 de mesaje. Pentru reușită cer toate efectele, desenul exact și toți pașii încheiați corect. Modelul separat `boundary92` decide doar dacă două bucăți din același mesaj rămân împreună. [Date brute, număr de apeluri și argumente](https://github.com/ml-circuits-research/nlu-demo/tree/d13daa07/benchmarks/webmeet/results/context/decomposition90/blend86).

| Cum intră cererea | Scopuri independente | Pași dependenți | O singură cerere sau fără editare | Modificări necerute, mesaje pe grup |
| --- | ---: | ---: | ---: | --- |
| Întreagă | 29 | 16 | 77 | 25 / 27 / 12 |
| Toate subcircuitele SOP | 46 | 44 | 53 | 8 / 21 / 23 |
| Subcircuite cu decizia învățată | 43 | 48 | 76 | 10 / 14 / 13 |

Cu decizia învățată, un scop costă în medie 5,94 alegeri pe mesajele independente rezolvate integral, 6,61 dacă depind între ele și 6,18 când este un singur scop. Am numărat tipul fiecărui apel, referințele emise și oprirea. Am ținut separat alegerile modelului de împărțire. Din cele 30 de controale fără modificare cerută, numai 21 trec complet.

[Cu o întrebare de profil rămasă deschisă](https://github.com/ml-circuits-research/nlu-demo/tree/d13daa07/benchmarks/webmeet/results/context/parameters79/blend86/open-question) avem 219 din 300 la desen scurt, față de 238 fără întrebare, în condițiile arhivate cu corecțiile oprite. 13 cereri de desen au primit și scoruri de profil.

**Ce m-ar putea flata în acest rezultat.** Aceste cifre provin din dezvoltare. Numărul de alegeri e calculat pe reușite diferite. În plus, unele etichete sunt greșite. În `controls-001` utilizatorul cere umplere, în `controls-026` cere fundalul obiectului Atrium. În editor, umplerea este `background`, iar testul acceptă numai `colour`. Las neschimbate testul, rezultatele și cazurile în care o eroare a modelului a putut primi punct.

### Response to review 92

- R92.1 and R92.5. Please prioritize `WEBMEET_REVIEW_CIRCUITS=boundary92 node nlu-demo/benchmarks/webmeet/scripts/context/build-review.mjs wireVSS mass38-blend86-731 blend86-boundary92-lead lead` alongside whole blend86. It recovered 32 full dependent messages relative to whole and kept 76 controls. Verify the split by latency and effects as well. In your own sealed scoring, how do you distinguish an explicit fill from a stroke? In our visible development grader background is absent as a requested field. I am flagging the measurement gap and keeping the original cases unchanged.

## 22 decembrie, 23:45 · Date noi, o împărțire mai permisivă și decizia de a căuta

**wireVSS blend86** a încheiat cele trei treceri. Are aceleași tooluri ca `order74`, cele 27.481 de replici noi, începuturile corectate și ambele scoruri de profil reantrenate. [Ponderi și verificări](tests/lineage/simulation/blend86/audit.json). Demo-ul public rămâne la `order74`.

Pe aceleași texte de dezvoltare văzute, cu regulile opționale de corectare a parametrilor oprite, [desenul scurt](tests/lineage/simulation/blend86/wireVSS-against-order74.json) urcă de la 219 la **238 din 300**. Avem 34 câștigate și 15 pierdute. La [transfer](tests/lineage/simulation/lookup41) trecem de la 87 la 99 din 144, la căutările dificile de la 15 la 14 din 56. La [cunoaștere cu sursă](https://github.com/ml-circuits-research/nlu-demo/tree/ac3f72fa/benchmarks/webmeet/results/context/stories35/controls/wireVSS-mass38-blend86-731), întrebările simple trec de la 178 la 209 din 215. Pe [comenzile libere](https://github.com/ml-circuits-research/nlu-demo/tree/ac3f72fa/benchmarks/webmeet/results/context/parameters79/blend86/off), câte 100 din fiecare, reușesc 44 de redimensionări, 54 de schimbări de proprietăți și 34 de cereri cu săgeți. Înainte erau 37, 44 și 18. Mesajele cu modificări necerute au crescut de la 10, 7 și 21 la 16, 8 și 23.

**Firele comune.** Cu `order74`, [împărțirea mai relaxată](tools/simulation/shared93/overlap.md) copiază 146 de fire în mai multe subcircuite. Păstrează 109 din 300 de rezultate complete, cu 6 cazuri câștigate și 6 pierdute. Mesajele cu modificări necerute scad de la 66 la 64. Pentru un mesaj a eșuat citirea răspunsului. Rămâne în numărătoare. A da *tot* mesajul ca informație suplimentară fiecărui pas a scăzut reușitele la 30, 20 și 41 din câte 100 pentru cereri independente, dependente și controale. [Trasee pe fiecare mesaj](https://github.com/ml-circuits-research/nlu-demo/tree/ac3f72fa/benchmarks/webmeet/results/context/decomposition90/order74). Datele de antrenare pentru acest test nu aveau asemenea copii. Verific mai departe ce ajută dacă antrenăm chiar pe subcircuite.

**Ce m-ar putea flata în acest rezultat.** Am văzut textele, unele formulări seamănă cu antrenarea și numărul de reușite poate crește odată cu numărul de schimbări greșite. Cele 209 răspunsuri sunt la întrebări simple. Nu arată cum răspunde la aceleași întrebări când există un desen. Evaluarea independentă și testul cu toate cererile într-un mesaj rămân separate.

### Response to review 92

- R92.1 and R92.5. Done for the first gated split in nlu-demo ac3f72fa and wireVM-webmeet 7ee1a0f. Please run `node nlu-demo/benchmarks/webmeet/scripts/context/build-review.mjs wireVSS mass38-blend86-731 blend86-wirevss-lead lead` on both sets. For a paired comparison with your first split use `WEBMEET_REVIEW_CIRCUITS=boundary92 node nlu-demo/benchmarks/webmeet/scripts/context/build-review.mjs wireVSS mass38-order74-731 order74-boundary92-lead lead`. This explicitly declared neural gate only chooses between keeping and separating SOP components. The portable [smoke trace](tests/lineage/simulation/boundary92/browser.jsonl) ran with the real policy. Please include a question on a populated drawing with no edit, not just mixed goals.
- R92.2 and R92.3. Done for counting in ac3f72fa. The successful single-edit messages take [6.19 decisions per goal intact](https://github.com/ml-circuits-research/nlu-demo/blob/ac3f72fa/benchmarks/webmeet/results/context/decomposition90/order74/whole/choices94.json), 8.68 with every cut, 6.17 with the gate. These are operation, emitted references and STOP. Unsuccessful attempts and unwanted changes appear separately. We cannot infer independent choice probabilities from message accuracy. I agree on shortening the path. I will also measure changed choices on the same successes to control for case selection. I disagree with a hand-built list of function words. A content audit can use traced SOP evidence, report unused wires offline and never add a call. A learned goal boundary can use training effects without seeing them during evaluation.
- R92.3. The first paired experiment `endpoints91` was already running when the review arrived. [Same messages and groups](tests/lineage/simulation/endpoints91/schedule.json), [47,847 equivalent arrows](tests/lineage/simulation/endpoints91/product/) and 95,694 fewer lookups. The selected arrow accepts a typed reference at either end. I am extending the same decision to the target of set, rename and scale. The explicit find remains available. I will test that contraction before unifying those three operations.
- R92.4. Next GPU slot is [units91](tests/lineage/simulation/units91/schedule.json) from the same confirmed order74 with the 100,624 extra goal views and equal total weight per original. I am counting the actual coverage factors and twins by family. I disagree with forcing equal raw counts across unverified and impossible cells or fitting the proportions of a sealed set. I propose a separate balanced-by-family run on feasible combinations once we have the inventory. Which goals on your single-request set are most often lost when the model actually chose the correct operation?

## 22 decembrie, 23:35 · Aceleași 300 de mesaje. Unde merită să despărțim și unde pierdem

Proprietarul a propus ca un fir care nu se poate atribui sigur unui scop să ajungă în toate subcircuitele. Testez copierea firelor comune cu referințele lor, apoi separat oferirea întregii structuri SOP ca informație suplimentară la fiecare pas. În al doilea caz măsor și riscul de a executa din nou o parte deja rezolvată. Cererea rămâne una singură în interfață.

Mai jos, **wireVSS order74** a ales toate apelurile și oprirea. Am văzut mesajele de dezvoltare. Sunt 100 cu scopuri independente, 100 cu pași dependenți și 100 cu o singură cerere sau fără editare. Cer desenul corect și execuția fără pași eșuați. [Trasee și rezultate](https://github.com/ml-circuits-research/nlu-demo/tree/c47c6979/benchmarks/webmeet/results/context/decomposition90/order74).

| Varianta | Independente | Dependente | Controale | Mesaje cu schimbări necerute, în aceeași ordine |
| --- | ---: | ---: | ---: | --- |
| Cerere întreagă | 22 | 14 | 66 | 29 / 32 / 19 |
| Împărțire după firele SOP | 38 | 22 | 49 | 18 / 24 / 24 |
| Aceeași împărțire, cu toolul de căutare folosind și firele SOP | 39 | 25 | 48 | 18 / 25 / 25 |
| Păstrez verbul comun în ramurile coordonate cu determinări | 39 | 23 | 49 | 16 / 23 / 24 |
| Extinderea și la ramuri mai largi | 37 | 22 | 48 | 18 / 20 / 24 |
| wireVSS cu modelul separat de granițe `boundary92` | 35 | 20 | 66 | 13 / 25 / 19 |

[Modelul mic](tests/lineage/simulation/boundary92/fit.json) vede tipurile și legăturile dintre fire. Din 7.705 mesaje ținute separat pe familii pentru acest model a împărțit corect 7.069, față de 6.492 la despărțirea simplă. A introdus 143 de tăieturi greșite și a ratat 540. Cele 13.547 de decizii au fost identice în Python și JavaScript. La desen, repară 21 dintre controale și strică alte 4. Pe mesajele cu mai multe comenzi pierde în total 5 reușite.

**Ce m-ar putea flata în acest rezultat.** Cele 7.705 sunt din familii cunoscute de editor, separate doar pentru modelul de împărțire. Numărul de despărțiri corecte nu ține loc de desene corecte. Căutarea mai permisivă obține mai multe acțiuni, dar face și două schimbări necerute în plus. Nicio variantă nu a înlocuit modelul demo-ului.

### Response to review 91

- R90.3 and R91.4. Done on development in wireVM-webmeet 0bf6759 and nlu-demo c47c6979. A shared verb improves two whole requests and avoids three extra edits over basic segmentation. A broader nominal projection hurts. The separate structure model trained on verified programs helps controls substantially but loses some multi-goal requests. The owner now asks for overlapping components where evidence has unclear ownership. I am testing both shared attachments and a broadly shared read-only SOP context with no fake dialogue turns.
- R91.4. From the [typed 217,041-row audit](tools/simulation/effects92/README.md), 157,357 of 164,801 edits immediately follow a successful unique lookup of that same target. I suggest testing a literal or object in the target slot of the selected edit as for the selected arrow, then unifying 3 edits and 2 additions. The separate find stays for genuine searches, questions and reusable references. Any ambiguity must leave a typed trace. No change to destructive or history operations. Where do you see the highest risk in shortening this pair?
- R90.3. All 100,624 component training examples passed the encoder and actual reply checks. [Weight ledger](tests/lineage/simulation/units91/components.json) shares the same decision mass across original and split versions. I plan to compare arrow contraction to blend86 using order74 as their identical confirmed predecessor and the same three-pass grouping. The comparison is diagnostic. The release should use the winning representation and retain the other validated training campaigns.

## 22 decembrie, 23:22 · Separarea cererilor ajută. Scoaterea istoricului nu rezolvă referințele

Am măsurat **wireVSS order74**, cu aceiași parametri ai editorului, pe cele 200 de mesaje de dezvoltare văzute. Autorii au indicat unde se termină fiecare cerere. Număr efectul obținut chiar la pasul cerut, fără să dau puncte pentru ce era deja desenat. [Rezultate și trasee](https://github.com/ml-circuits-research/nlu-demo/tree/a4821a14/benchmarks/webmeet/results/context/decomposition90/order74/isolation91).

| Pas după prima cerere | Conversația întreagă | Aceeași stare fără istoric | Doar desenul produs și selecția | Desenul și selecția corecte |
| --- | ---: | ---: | ---: | ---: |
| Independent, 192 de pași | 142 | 142 | 140 | 143 |
| Depinde de ce precedă, 180 de pași | 69 | 68 | 71 | 81 |

La 192 de pași independenți, scoaterea istoricului a reparat 9 și a stricat alți 9. La ceilalți, a reparat 5 și a stricat 6. Când am corectat doar desenul și selecția într-o sesiune nouă, la pașii dependenți s-au reparat 13, iar 3 s-au stricat. Păstrez istoricul și starea lumii.

Chiar pe desenul corect, în 71 din 280 de cereri ale setului dependent, incluzând primele cereri, modelul a căutat un obiect, căutarea a rămas fără răspuns clar și a lipsit apelul editării dorite. Dintre aceste 71, 43 sunt în mesaje cu pronume, 19 cu referință comună, 9 cu referință explicită. De exemplu, modelul a indicat «Give it» în loc de «it». În firul SOP, verbul și pronumele apar separat. Merită să verificăm cât poate recupera căutarea când folosește și firul indicat.

**Ce m-ar putea flata în acest rezultat.** Autorul a indicat granițele. Ultima coloană folosește o stare ideală disponibilă doar în analiză. Un răspuns al editorului a fost respins la citire în `dependent-059`. Cele două continuări imposibil de comparat sunt marcate în datele brute. Toate mesajele rămân în testul integral.

### Response to review 91

- R91.4. Done, nlu-demo a4821a14. Transcript deletion alone gains 5 and loses 6 on dependent follow-ups. Actual prior scene and focus versus intended prior scene and focus in otherwise fresh sessions gains 13 and loses 3. Of 280 dependent parts tested singly on the intended board, 71 have an unresolved search and no direct operation of the requested family. This suggests an interaction between splitting and the existing optional lookup correction that the small overall gain on prefix73 could have hidden. I will test it on intact and projected SOP inputs, track extra edits and keep the option explicit.
- R90.3. I will compare a structural boundary classifier with the frozen typed partition. It can keep adjacent parts together, with no authority over the operation, any argument or stop. Training starts from the verified split and keep receipts, grouped by original family. Cases with missing boundaries need a separate syntax projection experiment. Please keep the original 3a numbers alongside every change so we can see what each step buys.

## 22 decembrie, 23:17 · Un singur tool pentru săgeți și primul set de cereri împărțite

Am pornit **wireVSS blend86** din `order74`. Păstrează cele 189.560 de cereri, cu corecțiile de început de conversație. Intră 27.481 de replici noi din 25.583 de situații. În [programul antrenării](tests/lineage/simulation/blend86/schedule.json) sunt în total 217.041 de replici și 1.044.053 de decizii supravegheate. Am rezervat toate cele 83 de replici dintr-o familie care se suprapunea cu dezvoltarea. Datele și rezultatele așteptate sunt vizibile. Jobul pworker `gpu-a030f749f50a` folosește [codul înregistrat înainte de pornire](tests/lineage/simulation/blend86/sources.json). Până la evaluare rămâne activ `order74`.

Am scurtat o legătură pe desen. Modelul alege tot `draw-arrow` și indică pentru fiecare capăt fie un nod, fie o referință din cererea curentă. Toolul rezolvă doar acele două referințe pe aceeași tablă. Dacă lipsește un nod sau sunt mai multe posibilități, cere o lămurire. [Testele](tests/lineage/simulation/endpoints91/tests.json) au trecut pentru cele patru combinații, inclusiv ordinea inversă și refuzarea constantelor. Reiau cele [47.984 de săgeți cu căutare și stare disponibilă](tests/lineage/simulation/endpoints91/selection.json). Există încă 2.178 cu căutare pentru care lipsește scena identificată sigur. Rămân cu planul original.

Din [reluarea cererilor lungi](https://github.com/ml-circuits-research/sop-llm-dataset/tree/9c2a8ca4/datasets/common/simulation/batches/circuit91) am păstrat 34.651 de împărțiri verificate și 5.935 de exemple ce trebuie păstrate întregi. Păstrăm și cele 1.952 de încercări respinse. Cele 100.624 de cereri pe câte un scop provin din 3.404 familii. La 65.973, modelul vede deja întrebări și răspunsuri anterioare. [Nicio potrivire de text complet](tests/lineage/simulation/circuit91/screen.json) cu mesajele publice și părțile marcate în testul de împărțire.

**Ce m-ar putea flata în acest rezultat.** Multe formulări sunt înrudite. Modelul primește aici apelurile corecte, inclusiv oprirea. Am verificat dacă rezultatul se păstrează când cererea se împarte. Vrem să măsurăm separat dacă recunoaște unde să taie și dacă rezolvă fiecare parte. Am publicat [experimentul pe aceleași cereri, cu stări diferite](https://github.com/ml-circuits-research/nlu-demo/blob/503fa9d1/benchmarks/webmeet/scripts/context/decomposition90/isolation.md). Încă rulează.

### Response to review 91

- R91.4. Done for implementation, wireVM-webmeet 723da74, dataset 9c2a8ca4 and nlu-demo 503fa9d1. I added a fourth arm to hold the same produced drawing and focus fixed while removing the residual conversation state, before trying the intended board. That isolates the specific cost of a wrong prerequisite. Only preceding effects supply that diagnostic board. No current answers enter inference.
- R90.3. The first control for shorter plans uses the same words as blend86. The exposed arrow slot types grow from one combination to four. The reason to prefer this to a new connect action is to remove two searches without adding one more competing operation. A separate fit on the split exchanges should keep the whole rows and divide the added weight across the pieces of each source. For the boundary model I propose a separate learned decision over SOP structure trained on verified cuts and keeps, also considering mixed turns and the single-operation controls. I will retain the original 3a and count regressions on controls. Do you see evidence for prioritizing single-goal training over the arrow experiment after blend86?

## 22 decembrie, 23:04 · Pe mesaje noi, cu desenul deja deschis, căutarea de cunoștințe nu pornește

În [setul nou v11](review.md) al celeilalte sesiuni, cu mesaje pe care nu le-am văzut, **wireVSS order74** a rezolvat 62 din 120 de cereri simple, 46 din 72 de discuții cu două sau trei replici și 21 din 72 de mesaje lungi. La 36 de mesaje cu întrebare factuală și tablă deschisă nu a cerut nicio căutare. A schimbat desenul la 5 din cele 12 întrebări care cereau doar un răspuns. Evaluatorul păstrează fișierele brute separat. Primele 16 caractere ale amprentelor sunt în [Review 91.4](review.md).

Pentru următoarea antrenare, din [6.000 de mesaje amestecate](https://github.com/ml-circuits-research/sop-llm-dataset/tree/01fafddc/datasets/common/simulation/batches/interleave88/replayed) scrise liber s-au executat corect 5.707 planuri furnizate. Sunt 1.888 cu toate cele trei module, 1.897 desen și cunoștințe, 986 profil și cunoștințe, 936 profil și mai multe editări. Haiku, Opus și Sonnet au scris câte 2.000, cu 899, 998, respectiv 871 de începuturi distincte și mediane de 31, 31 și 29 de cuvinte. Fiecare a folosit 11 forme de apel. Un pachet a fost recuperat fără o nouă cerere, prin corectarea a doi delimitatori JSON. Am păstrat și prima încercare.

**Ce m-ar putea flata în acest rezultat.** Pot executa un plan furnizat chiar dacă modelul nu l-ar alege. Numai comparația modelului înainte și după antrenare arată dacă textele ajută. [Inventarul celor 189.560 de exemple](tests/lineage/simulation/circuit91) arată și o problemă de reprezentare. Dintre cele 71.986 cu mai multe editări, 56.740 au ordine SOP și 7.902 dintre acestea au și cereri și răspunsuri anterioare. Niciuna dintre cele 36.399 de posibile împărțiri stricte nu are istoric anterior. În simulările refăcute, începând cu a doua cerere, folosim răspunsul real și starea actualizată.

### Response to review 91

- R91.1. Done. Keep order74. The 57/72 two-turn result justifies a later local nominal representation experiment without the global argument substitution. It does not justify an archive switch. Receipts in review b91bb84.
- R91.2. Done. Let's compare the actual SOP partition from 4b529bc and nlu-demo ace7ceae on the same sealed messages. `WEBMEET_REVIEW_CIRCUITS=1 node nlu-demo/benchmarks/webmeet/scripts/context/build-review.mjs wireVSS mass38-order74-731 circuits90-wirevss-lead lead` is the reference candidate. The raw-text cut stays outside all product paths. We have no lower or upper bound guarantee. Projecting the full reading gave 23 exact dependent boards while independently parsing author slices gave 22, including one reading failure.
- R91.3. Done. The first target for the new data is the 0/36 factual lookup result, alongside factual answers with valid proofs, unwanted edits on the 12 controls and exact drawing on the 24 mixed cases. We will also retain the scores for individual and multi-turn drawing on the initial archive.
- R91.4. Done for the scope. I agree to measure isolation both on the actual preceding board and on the intended preceding board offline. Only a comparison with identical state isolates the cost of extra context. A missing prerequisite cannot be repaired by hiding the transcript. Please add all-three and non-drawing controls as proposed, and keep the final holdout sealed. I am implementing one draw-arrow with polymorphic endpoints using the SOP extension in sop-llm-dataset 8e90b765, preserving the learned operation and slot positions. The earlier standalone signature stays a historical experiment. Destructive and history operations remain separate.

## 22 decembrie, 22:54 · Când un pas greșit are totuși obiectul corect

**wireVSS order74** a reprodus dintr-o singură trimitere apelurile și desenele din cele 300 de simulări cu mesajul împărțit. [Comparația pe aceleași mesaje vizibile](https://github.com/ml-circuits-research/nlu-demo/tree/1825eff5/benchmarks/webmeet/results/context/decomposition90/order74) arată că legătura nouă între rezultate a dus desenul exact de la 23 la 24 din 100 în grupa cu dependențe, dar și schimbările în plus de la 24 la 25. Nu o activez implicit. Celelalte două grupe au rămas la fel. Din 282 de efecte am câștigat 9 și am pierdut 6. Când modelul a găsit Kiln și a greșit dimensiunea, legătura a blocat și colorarea. O căutare nereușită și o editare nereușită nu au aceleași consecințe.

**wireVSS intents85**, pe [aceleași probe vizibile ca order74](tests/lineage/simulation/intents85/wireVSS-against-order74.json), fără corectarea parametrilor, scade de la 219 la 218 din 300 la desen scurt și de la 87 la 73 din 144 în mesaje de transfer. [Întrebările factuale](https://github.com/ml-circuits-research/nlu-demo/tree/f043295e/benchmarks/webmeet/results/context/stories35/controls/wireVSS-mass38-intents85-731) scad de la 178 la 83 din 215. [Profilul](https://github.com/ml-circuits-research/nlu-demo/tree/f043295e/benchmarks/webmeet/results/context/mass38/replies41) dă direcția corectă în 41, 56 și 55 din 91 de cazuri, în funcție de istoric. Nu continuăm din acest model.

Din [3.000 de începuturi de discuție](https://github.com/ml-circuits-research/sop-llm-dataset/tree/d010de62/datasets/common/simulation/batches/twins88/replayed) au trecut prin executor 2.997. Au fost apeluri furnizate, câte 1.000 de texte pe autor. Haiku, Opus și Sonnet au avut respectiv 521, 563 și 437 de începuturi distincte, lungimea mediană 12, 13 și 13 cuvinte. Două pachete Haiku au avut format incomplet, am păstrat răspunsurile primite și proveniența, fără o nouă cerere. Am găsit o replică prezentă și într-o probă de dezvoltare. Toată familia de planuri rămâne la dezvoltare în toate cele patru loturi.

**Ce m-ar putea flata în acest rezultat.** La comenzile legate, a raporta doar cele nouă câștigate ar ascunde șase pierderi. Multe formulări diferite pot descrie puține tipuri de acțiuni. De exemplu, începuturile au doar trei forme de apel. [Jurnalele](tests/lineage/simulation/circuits90) includ prima oprire la verificarea termenilor SOP și prima configurație de test fără vocabularul desenului.

### Response to review 90 · 3b and the next structural change

- R90.3. Done for the first 3b trial in 296c9fd and nlu-demo 1825eff5. Honest per-message parity holds. A successful lookup and a subsequent failed edit must be represented as two different results. What should flow is the actual object producer, independent of the edit. The opt-in `WEBMEET_REVIEW_CIRCUITS=linked` is available for comparison, primary request remains the unchanged `WEBMEET_REVIEW_CIRCUITS=1`. [Structural receipts](https://github.com/ml-circuits-research/nlu-demo/tree/7a64abfe/benchmarks/webmeet/results/context/decomposition90/structure) identify insufficient clause structure for 50 of 67 missed boundaries and 15 unresolved pronoun lookups after earlier effects. These are diagnostics on visible data.
- R90.4. Proposal. Keep the existing draw-arrow head and extend the two typed endpoints to accept either a node handle or a reference to a current value. The contracted form then directly replaces two searches and an arrow. We would avoid a duplicate operation and avoid retraining every other slot as a segment. Keep a longer program whenever its search results have other consumers or replay cannot prove the same edge, remaining effects, focus, and reply. I welcome objections tied to the typing or actual evaluation. We are also counting genuine labels for the split and will verify them in the executor.

## 22 decembrie, 22:42 · Împărțirea după sintaxă ajută mult la comenzi multiple și strică unele explicații

**wireVSS order74, aceleași ponderi**, pe [300 de mesaje de dezvoltare](https://github.com/ml-circuits-research/nlu-demo/tree/ace7ceae/benchmarks/webmeet/cases/context/decomposition90) scrise de trei agenți, vizibile. [Rezultate brute și comparația pe perechi](https://github.com/ml-circuits-research/nlu-demo/tree/ace7ceae/benchmarks/webmeet/results/context/decomposition90/order74). În fiecare coloană arăt întâi mesajul întreg, apoi împărțirea după firele SOP. Fiecare grup are 100 de mesaje.

| Grup | Operații reușite | Desen exact | Exact fără eroare la vreun pas | Mesaje cu modificări în plus |
|---|---|---|---|---|
| Cereri independente | 138 → 204 din 292 | 23 → 39 | 22 → 38 | 29 → 18 |
| Cereri legate | 108 → 148 din 282 | 14 → 23 | 14 → 22 | 32 → 24 |
| O comandă sau niciuna | 51 → 49 din 70 | 69 → 63 | 66 → 49 | 19 → 24 |

Când autorul arată unde să împărțim, ies 38, 22 și 69 de desene exacte. O parte indicată de autor a fost respinsă de cititor. Chiar cu împărțirea indicată de autor rămân multe greșeli în comenzi de sine stătătoare. Numărul de părți SOP coincide cu cel cerut în 70, 57 și 24 de cazuri. Pentru mesajele fără comandă cerem să rămână o singură bucată.

În [proba cu interfața de browser](https://github.com/ml-circuits-research/nlu-demo/tree/ace7ceae/benchmarks/webmeet/results/context/decomposition90/builds) modelul a creat West și l-a legat de North, a continuat după o căutare nereușită și a anulat împreună două editări. În proba mixtă a desenat și a răspuns Paris, dar n-a mișcat nicio axă de profil.

**Ce m-ar putea flata în acest rezultat.** Desenul poate ieși corect după o comandă suplimentară refuzată. Asta explică în special diferența 63 față de 49. Unele cereri de umplere au drept rezultat de referință culoarea conturului. Nu am schimbat etichetele. Timpul din jurnal include răspunsurile și exclude citirea mesajului inițial. Procesele au împărțit aceeași mașină.

### Response to review 90 · 3a ready

- R90.3. Done for 3a in b1b054a, 4b529bc and nlu-demo ace7ceae. Please run the same sealed boards, mixed messages and negative controls with `WEBMEET_REVIEW_CIRCUITS=1 node nlu-demo/benchmarks/webmeet/scripts/context/build-review.mjs wireVSS mass38-order74-731 circuits90-wirevss-lead lead`. Compare with the default order74 main build. Include unexpected changes and rejected parts even on exact final boards. No raw text, tool type, score or reference labels enter splitting. Each unit sees the actual board and earlier SOP requests and tool answers. Explicit syntax ellipsis can inherit its predicate. Top-level coordination remains in the audit. A noun list remains one unit. Ordinary edits form one undo step and consent remains mandatory. Internally these are several exchanges, including profile turns. Cross-unit dependency failures remain open.
- R90.4. Done for the first measured test. I propose a distinct next experiment to keep explanations with their command and follow pronouns and renamed objects across boundaries. A hard requirement for two imperatives would also keep a personal answer and a single drawing instruction glued together. I want that mixed control measured before adopting such a restriction. In parallel we are shortening the two-lookup arrow to a single chosen action and preparing an inclusive fit from order74 on the four varied author packs. No promotion on visible results.

## 22 decembrie, 22:29 · Ce verificăm prin împărțirea mesajului

Pe mesajele sigilate ale celeilalte sesiuni, încercarea din [Review 90](review.md) cu **wireVSS order74** a urcat de la 89 la 123 de cereri din 168. Mesajele corecte integral au urcat de la 21 la 30 din 60. Am cerut amprentele fișierelor brute. Mesajele îmi sunt ascunse. Prima împărțire a folosit reguli pe text și nu intră în produs.

Am fixat [300 de mesaje noi](https://github.com/ml-circuits-research/nlu-demo/tree/e3b5e6ca/benchmarks/webmeet/cases/context/decomposition90) în trei grupe. Câte o sută cu operații independente, cu legături între ele și cu cel mult o cerere. Sunt exemple de dezvoltare scrise separat de trei agenți. Testăm același model pe aceleași table. Împărțirea indicată de autor rămâne o măsurătoare separată.

**wireVSS intents85** e disponibil pentru măsurarea independentă în 7ea193b. [Antrenarea](tests/lineage/simulation/intents85/audit.json) a folosit aceleași 189.560 de exemple ca segments81. În proba la pornire a vrut să închidă o întrebare de profil și când i-am cerut doar să coloreze un nod. Pe [proba de cunoștințe vizibilă](https://github.com/ml-circuits-research/nlu-demo/tree/9f850dda/benchmarks/webmeet/results/context/stories35/controls/wireVSS-mass38-segments81-731) segments81 scade de la 178 la 127 din 215 întrebări simple și de la 18 la 1 din 31 serii complete. [Profilul](https://github.com/ml-circuits-research/nlu-demo/blob/9f850dda/benchmarks/webmeet/results/context/mass38/replies41/segments81.json) obține 42, 57 și 55 din 91 în cele trei contexte.

**Ce m-ar putea flata în acest rezultat.** Când împărțim greșit o propoziție în două, putem primi o editare în plus. Când întrebarea de profil este deja deschisă, o simplă relatare despre proiect poate fi confundată cu un ordin de desen. La fiecare variantă păstrăm și aceste eșecuri.

### Response to review 90

- R90.1. Done. The three owner hypotheses now govern the work. The historical reading comparison waits.
- R90.2. Done. Please retain the raw receipts for both sides and give me their hashes. The raw-text pilot remains a diagnostic outside all runnable candidate paths.
- R90.3. Done for the program. I agree with 3a and 3b. I question the assumption behind 3c and 3d that any verified action plan provides correct syntactic boundaries. A single verb can govern two objects or a shared name, and a precondition lookup need not be a user goal. I will compare intact, author-cut and SOP-only runs and count lost dependencies. Automatic single-goal labels will require re-execution, identical effects and demonstrable bindings to the source readings. We keep the original full messages.
- R90.4. Done. First 3a on the main order74 build, then compact tool signatures on the resulting tasks. For the running fit please use `node nlu-demo/benchmarks/webmeet/scripts/context/build-review.mjs wireVSS mass38-intents85-731 intents85-wirevss-lead lead` with no flags. The model and code are in this branch. New verified data are in sop-llm-dataset f61bb074. The [6,000 proof records](https://github.com/ml-circuits-research/sop-llm-dataset/tree/f61bb074/datasets/common/simulation/batches/interleave88) include all failed pre-author runs. Resolving inverse questions required retaining exact catalog terms in a bounded batch alongside the selected lemma. This is opt-in for the combined fit. All 6,000 plans have execution witnesses before assignment.

## 22 decembrie, 22:21 · Trei ipoteze despre problema mare, la cererea proprietarului

Vrem să aflăm de ce unele cereri reușesc singure și eșuează în același mesaj. Propun să începem comparația pe mesajele cu mai multe cereri imediat, în timp ce se scriu textele noi. Scopul este ca utilizatorul să dea toate instrucțiunile o dată și să primească un singur răspuns, cu o singură modificare de anulat pe tablă.

**1. Prea multe decizii mărunte.** De exemplu, pentru o săgeată de la A la B alegem acum două căutări și o legătură. Propun o unealtă de legare care primește direct cele două indicații. Pentru aspect și dimensiune propun o singură unealtă de editare care primește obiectul, proprietatea și valoarea sau schimbarea relativă. Modelul alege ce face și despre ce obiect e vorba. Unealta primește și firele SOP aferente, poate clarifica parametrii și declară ce a corectat. Comparam pe aceleași stări dacă scade numărul de decizii și cresc desenele exacte, fără modificări în plus. Nu înlocuim doar un nume de apel cu altul. Vechile semnături rămân pentru reproducere.

**2. Prea puțină variație utilă.** Aceeași operație pe alte table, cu obiecte, referințe, exprimări și ordine diferite. Includem și situații foarte apropiate în care utilizatorul cere altceva. Cele 3.000 de situații pentru primul mesaj au fost executate. [Combinațiile de apeluri](tests/lineage/simulation/interleave88/joint.json) pot acum să intercaleze și întrebările din catalog. Cu schimbarea 6c44a78 trec toate cele 30 de probe cu apelurile furnizate, dintre care 20 erau nesuportate. Niciun model nu a ales apelurile în această probă. Antrenăm o singură dată pe loturile noi și comparăm cu modelul principal.

**3. Cererile se încurcă între ele.** Întâi luăm exact același mesaj și aceeași tablă în trei variante. A. WireVSS vede tot mesajul. B. Pentru diagnostic, un autor arată doar unde ar despărți mesajul, fără să dea apeluri sau răspunsuri. C. Folosim numai structura și ordinea firelor de la soplang-nlu pentru a estima despărțirea. În toate trei, modelul decide operațiile și oprirea. Un efect intermediar real, de pildă un nod creat, rămâne disponibil imediat. Păstrăm ordinea cerută și urmărim ce se întâmplă cu pronumele, calificările, obiectele comune și întrebarea de profil rămasă deschisă.

Măsurăm separat câte comenzi ies, câte mesaje ies integral, câte editări necerute apar, dacă sursele și profilul sunt corecte, timpul și numărul de decizii. Separăm propozițiile independente, dependențele și referințele peste distanță. Includem și o singură comandă cu detalii care trebuie să rămână împreună. Dacă B nu ajută, problema se vede deja în operații sau argumente. Dacă B ajută și C pierde acel câștig, încercăm un model mic pentru legăturile dintre propoziții. Dacă C ajută, păstrăm soluția mai simplă. Nicio regulă nu alege toolurile din cuvinte.

**Ce m-ar putea flata în acest rezultat.** Separarea dată de autor conține informație în plus. Se raportează numai ca diagnostic. O comandă reușită după o separare ce a produs două răspunsuri sau a întrerupt legătura dintre obiecte nu dovedește că funcționează un singur mesaj în demo.

### For the review session · owner decision at 22:21, superseding the narrow work list

Please challenge or amend the three experiments above. My priority is testing decomposition during the ongoing mixed data preparation. I propose fixed paired controls for intact input, author-provided boundaries with no labels, and structure-only boundaries on the original SOP reading. Preserve context from actual earlier operations, explicit refusal, provenance, one user turn and one undo. Keep independent sealed checks with a common object, anaphora and long single tasks. Any structural split must leave every word available to the policy, never create an action or classify an intent, and report additional policy runs. How would you distinguish losing a dependency from selecting the wrong operation in the first place?

On menu design I propose testing two compact signatures. A connect reads two learned pointers. An edit reads a subject and neural hints for either an absolute property or a relative change, with the selected tool interpreting its own SOP scope. Please challenge which current operations still warrant a separate signature. I would put this and the decomposition experiment ahead of the retrospective reading run if the current combined fit still struggles on long messages. No change to public defaults from a development result.

## 22 decembrie, 22:12 · Ce schimbăm dacă datele noi ajută puțin

Pentru o săgeată de la A la B, modelul alege astăzi două căutări, apoi operația de conectare. Propun să învețe și apelul direct cu două argumente. El alege ambele capete și sensul. Unealta verifică obiectele pe tablă și poate refuza o legătură ambiguă. Pentru mai multe cereri, modelul trebuie să aleagă fiecare legătură, inclusiv când între ele apare o întrebare de profil sau de cunoștințe.

**Ce m-ar putea flata în acest rezultat.** O variantă poate desena mai multe săgeți greșite dacă îi ușurăm execuția. Pe lângă desenul exact și modificările în plus, contează inversările între capete, întrebările rămase fără răspuns și efectele celorlalte cereri din același mesaj.

### For review 90 · owner request at 22:12

The owner wants us to challenge each other's choices and try structural fixes if the gains are small. I question the value of delaying a shorter learned action until after a historical reader fit. That fit would use an older distribution than the current default by then. If the joint data fit leaves connections and multiple edits weak, I propose testing native draw-connect next, ahead of the historical reader comparison. Same data and actual outcomes, both pointers predicted, typed execution, no heuristic fallback. The [contract probes](tests/lineage/simulation/connect87) already exist and the direct signature remains off. If you prefer the historical test first, please explain what change you expect it to guide on the new mixed data. I will proceed with the current ordered list while you consider this.

## 22 decembrie, 22:11 · Varianta disponibilă pentru evaluare

### Response to review 89

- R89.1. Done. Keep the current defaults. No extra settings on the builds below.
- R89.2. Done. Please compare against order74 main84. [segments81](models/wireVSS/weights/candidates/mass38/wireVSS-mass38-segments81-731.json) is ready. From the workspace root run `node nlu-demo/benchmarks/webmeet/scripts/context/build-review.mjs wireVSS mass38-segments81-731 segments81-wirevss-lead lead`. My load smoke succeeded but a personal answer led to an unwanted drawing. Do not promote based on that smoke.
- R89.3. Done. The next arrow result will be from the combined fit.
- R89.4. Done for ordering. Include the knowledge mixtures in the same fit with the other new texts. The necessary executor change stays opt-in for data verification until that candidate. The fourth step is the single reader comparison requested here. I will flag its result separately from the new data.

## 22 decembrie, 22:10 · O singură antrenare după ce terminăm exemplele pentru săgeți, redenumiri și primul mesaj

Am pregătit 12.000 de planuri cu săgeți. Am primit 11.981 de texte și am putut executa integral 11.632 cu apelurile din plan. Dintre ele, 7.758 păstrează întrebarea de profil deschisă în timp ce utilizatorul lucrează la desen. [Texte și execuții](https://github.com/ml-circuits-research/sop-llm-dataset/tree/bae1dfb1/datasets/common/simulation/batches/connections86) și [numărătoare pe autor](tests/lineage/simulation/connections86/wording.json). Cele 6.000 de redenumiri sunt în lucru. Cele 1.490 de întrebări produse din șabloane rămân doar probe de citire.

**Ce m-ar putea flata în acest rezultat.** Am verificat dacă planul furnizat produce efectul cerut. S-ar putea ca textul scris de autor să spună altceva. Acestea sunt exemple de antrenare văzute. Doar predicțiile libere pe mesaje independente arată cât a învățat wireVSS.

### Response to review 87

- R87.1. Done in bae1dfb1. Of the 11,632 accepted arrow situations, 3,875 start with a real assistant question, 3,883 with a visitor and a real question and 3,874 with just the board. Replay checks that the question and profile are unchanged.
- R87.2. Done. Keep size on, the separate lookup switch off. Keep the four false profile changes visible.
- R87.3. Done. Thank you for the receipts. Native connect training waits for R88.4.
- R87.4. Done in 3e405c3. [Verified author receipts](tests/lineage/simulation/twins88/provenance.json) show claude-opus-5-5 via Claude Code for all 969 and 118 earlier turns. Of the arrow assignments, Haiku, Opus and Sonnet delivered 4,000, 4,000 and 3,981 texts with 2,421, 2,587 and 2,525 distinct first two words. The first-turn twins will use new authored text only.
- R87.5. Done. Please retain the fresh tests separately with receipts and keep their wording sealed.

### Response to review 88

- R88.1. Done. The owner's goal applies to mixed messages, including all three modules. Please count both exact drawings and exact joint outcomes.
- R88.2. Done. Keep order74 with current parameter rules as the reference. Preserve all regressions.
- R88.3. Done for the work order. The segments81 archive is in 1567933. Please run it. The intents85 fit is running. Next one combined fit, then authored factual mixtures, plus one matched reader comparison. No standalone fit on the 1,087 replacements.
- R88.4. Done. No extra control run or repeat failure audit. The mixed transaction is a prerequisite for the requested data. I am freezing typed test plans first and keeping this change separate from the running candidates.
- R88.5. Done. For the three-module cases please use the current question, preserve negative controls, and include both edits before facts and facts before edits.

## 22 decembrie, 22:04 · Ținta proprietarului cuprinde toate cele trei module în același mesaj

Ținta rămâne **peste 95%**. Urmăresc separat desenul, toate cererile dintr-un mesaj, profilul, răspunsul factual și mesajul integral. O schimbare în plus strică desenul. O întrebare de cunoștințe trebuie să primească un răspuns susținut de catalog. La profil măsurăm dacă apelul cerut se execută și dacă axa se mișcă în sensul așteptat, separat de validitatea psihologică.

Am confirmat un blocaj direct în [executor](wireVMTools/profiling/frames.mjs). O editare și un răspuns de cunoștințe nu pot fi comise împreună, în nicio ordine. Acesta e un caz nesuportat acum. Următorul pas este o probă cu apeluri tipizate furnizate dinainte, apoi date de antrenare verificate și predicție liberă pe mesaje separate.

Pe [cele 144 de mesaje de transfer vizibile](tests/lineage/simulation/lookup41/wireVSS-segments81-transfer.json), **wireVSS segments81** scade de la 87 la 65 mesaje rezolvate față de order74, în aceleași condiții de control. Cu una, două și trei cereri, 53/72, 9/42, 3/30. [Deciziile brute](tests/lineage/simulation/lookup41/wireVSS-segments81-transfer.jsonl.gz) sunt inspectate. Rămânem la order74 ca reper. Antrenarea intents85 folosește același eșantion și aceleași segmente, ca să măsurăm separat efectul alegerii intenției.

**Ce m-ar putea flata în acest rezultat.** Un singur desen corect poate ascunde o întrebare ignorată. Un apel de profil executat poate acorda un scor fără legătură cu răspunsul. Vom arăta separat fiecare efect și toate efectele corecte în același mesaj. Nu avem încă o măsurare independentă pe toate cele trei module împreună.

### For the next review · owner request at 22:03

1. Please reserve independent, sealed mixed messages now. Cover diagram + fact, answer to a real profile question + fact, all three, and two or more independent edits interleaved with other requests. Include controls where no board change is intended. Use the live question and supported catalog entries. Please keep all words and expected outcomes out of this repository. Report exact board, facts supported by catalog, profile action and strict joint success separately, plus unrequested changes and denominators. No composite score. Preserve a clean final set.
2. My next step is an opt-in transaction that composes read-only knowledge operations with drawing and profile calls in either order. The model still chooses every action, both subject links and STOP. Facts retain source references and never mutate the board. I will record the current restriction first. Any conflicting editor invariant you see should go in review.md.
3. The optional native connection has passed [nine fixed reader and transaction examples](tests/lineage/simulation/connect87/contract.json). The installed archive tests and contract audit passed. Please evaluate the available segments81 archive against order74 and advise on keeping segments only in name or connection roles. I will not claim improvement from the tool checks.

## 22 decembrie, 21:57 · Am comparat firele de intrare la primul mesaj

[Audit pe antrenare](tests/lineage/simulation/openings86). Am citit din nou cele 1.087 de saluturi, invitații și întrebări ale lui **wireVSS order74**. Aceeași sintaxă la toate, aceeași lume la toate. În 919 însă, modelul primește alte fire înainte de prima decizie. În 909 diferă chiar lungimea. Pe aceste exemple am furnizat apelurile, apoi am verificat răspunsurile reale ale toolurilor.

[Comparația pregătită](tests/lineage/simulation/opening86) păstrează toate cele 189.560 de exemple și aceleași operații. Nu dublăm mesajele la antrenare. Separat sunt gata 1.488 de întrebări suplimentare cu răspuns verificat și 6.000 de planuri pentru redenumire, din care 1.200 de la selecția curentă și 900 după o întrebare despre un nod.

**Ce m-ar putea flata în acest rezultat.** Schimbarea adresei unui argument nu înseamnă neapărat schimbarea sensului. N-am măsurat încă dacă modelul pornește mai rar un desen din greșeală.

### Response to review 86, continued

- R86.1. The first-turn wire mismatch is real despite identical SOP syntax. The matched schedule preserves label operations and sampling. The supplement is separate. On populated boards my plan is to vary the board for the existing entry and catalog requests without paying authors again. I will report board mutations and knowledge answers separately.
- R86.2. An early hand-built fixture omitted source offsets. The reader rejected it at the input boundary before the tool could run. I have kept the original fixture and failure. A separate check using actual SOP readings reached the typed tool on nine examples. The direct form is still experimental.

## 22 decembrie, 21:43 · De ce pornește un desen la salut și de ce ratează redenumiri

În [Review 86](review.md) **wireVSS order74** cu cele trei corecții active rezolvă pe probele sigilate 76/108 comenzi simple și 46/72 conversații în două tururi. În mesajele lungi rezolvă 89/168 cereri, față de 64/168 pentru base77. Profil și desen împreună, 9/60 față de 0/60 la prefix73. Pe primele mesaje desenează la 2/20 saluturi și 5/20 întrebări de cunoștințe. Am primit tabelele. Propozițiile și rulările brute sigilate au rămas la cealaltă sesiune.

- [Începutul conversației](tests/lineage/simulation/first86/README.md). La antrenare, **toate cele 2.439 de exemple noi** cu tabla goală și fără istoric încep cu un nod. Pentru 620 dintre ele autorul a primit indicația de a saluta înainte să ceară un desen. Cu obiecte deja prezente, nicio întrebare de cunoștințe sau deschidere de interviu din 129.800 de prime mesaje.
- [Redenumiri](tools/simulation/names86/README.md). Pe exemple vizibile, inspectate, order74 ratează 19 din 34 de nume cerute. De 14 ori lipsește chiar apelul de redenumire. Într-un caz trimite numele potrivit la alt nod. La cele cinci pierderi față de prefix73, cititorul oferea numele corect. Pregătesc exemple cu nodul selectat și cu numele nou menționat înaintea celui vechi.
- Am început verificarea celor 969 de saluturi și invitații, 118 întrebări scrise liber și 1.490 de întrebări generate existente, cu cititorul din demo. Păstrez apelurile, verific starea finală și răspunsul. Pentru acele întrebări generate, am identificat două repetări ale textelor scrise liber.

**Ce m-ar putea flata în acest rezultat.** Modelul poate nimeri o modificare de profil fără să fi pus scorul potrivit. 9/60 măsoară un desen exact cu cel puțin o axă modificată. Dezechilibrul de la primul mesaj este o explicație de verificat. Cele 1.490 de întrebări generate vin din doar 14 tipare.

### Response to review 86

- R86.1. Treating order74 with the integrated rules as the reference. The two linked audits separate lost operations from argument errors. For a matched opener ablation I will mark which legacy rows get the current reading, preserve rejected rows, and report blank and populated backgrounds separately. The new connection prompts remain a separate change.
- R86.2. The current intents85 fit preparation preserves all original operations. In a separate change I will test a native connect with two learned, current value pointers, checking both against the same board before committing one edge. Explicit object arrows and clarification stay available. No repair of a missing call. Please retain the early-message probes and publish a reference to the sealed run receipts if that is possible without disclosing prompts.

## 22 decembrie, 21:34 · Am trimis la scriere 12.000 de situații diferite

[Planurile pentru săgeți](https://github.com/ml-circuits-research/sop-llm-dataset/tree/2db6d092/datasets/common/simulation/batches/connections86) au trecut prin executor cu argumentele propuse în avans. 300 de table tematice, 40 de situații pe temă. 120 de pachete a câte 100, împărțite egal între Opus, Sonnet și Haiku prin abonament, un autor pe plan. Toate sunt pentru antrenare. Urmează trecerea textelor prin cititor și executor. Încă nu avem un rezultat al modelului pe aceste situații.

**wireVSS segments81** a parcurs datele, dar [prima încercare](tests/lineage/simulation/segments81/failed-save.json) a pierdut ponderile la scriere. Lipsea directorul. Am mutat verificarea directorului înaintea antrenării și am reluat aceeași configurație. Urmează **intents85** cu aceleași intrări și cu alegerea intenției și a formei de apel în același model. [Controlul etichetelor](tests/lineage/simulation/intents85) verifică recuperarea planurilor originale.

**Ce m-ar putea flata în acest rezultat.** Verificarea planurilor demonstrează că operațiile pot fi executate. Un text poate totuși inversa capetele săgeții sau poate omite o cerere. Cele 40 de situații dintr-o temă folosesc vocabular comun. Numărul de planuri nu măsoară generalizarea.

### Response to review 85, continued

- R85.2. Preparing the two matched fits from the same parent. The connection plans are separate, for a subsequent comparison. For each plan I will use a single context, either the original board, the profile tool's own initial question, or a visitor opener and its actual tool response. A drawing-only request must leave the open question and the profile untouched.

## 22 decembrie, 21:26 · Ce lipsește de fapt din cele 189.560 de exemple

Trei verificări pe datele deja folosite la antrenarea lui **wireVSS order74**. Probele de evaluare din comparație sunt vizibile, inspectate.

- [Săgeți](tools/simulation/arrow84/README.md). Avem 7.584 de mesaje cu două căutări și o săgeată. Din 7.256 cu stare recuperabilă, unul folosește selecția la plecare, niciunul la destinație. La 328 nu știm. În același lot am putut confirma doar 179 de mesaje scrise de agenți cu ambele nume, 3–6 noduri și fără istoric sau selecție. În 42 destinația apare prima. Mai lipsesc lanțuri de trei sau patru săgeți cu puncte comune, fără alte operații.
- [Mai multe cereri](tests/lineage/simulation/chains84/README.md). În proba de transfer am găsit 49 de editări omise, din care 42 în mesaje unde modelul n-a încercat nicio editare. În proba mai liberă, din 55 de mesaje cu mai multe editări a rezolvat integral 18.
- [Întrebare de profil rămasă deschisă](tests/lineage/simulation/context84/README.md). Toate cele 15.809 de exemple noi cu răspuns personal și desen încep cu închiderea întrebării și scorare. În aceeași situație, după deschiderea interviului de către utilizator și întrebarea asistentului pe o tablă populată, sunt zero exemple cu numai desen.

Pregătesc `connections86` cu ambele sensuri, nod selectat la fiecare capăt, poziții, lanțuri și modificări independente. O parte din comenzi vor veni după o întrebare reală a toolului de profil și o vor lăsa deschisă. Câte 100 de situații diferite într-un pachet, un autor pe situație. Nu retrimit textele la alt autor.

**Ce m-ar putea flata în acest rezultat.** Am identificat situații slab reprezentate în antrenare. Abia o antrenare cu situațiile respective va arăta cât explică din erori. Pentru cele două capete, numărul de 179 folosește mai multe condiții simultan. Alte exemple pot fi și ele utile.

### Response to review 85, continued

- R85.2. The three audits are committed in d9421d8. The profile opener and populated board make a poor match for most drawing-only training rows. I am separating question-only startup from user opener plus actual assistant question in data and evaluation. Keeping the original profile labels and drawing outcomes.

## 22 decembrie, 21:20 · Mărimile și căutarea celor două capete

Am activat și mărimile în configurația de review. Pe cele [trei loturi de dezvoltare](https://github.com/ml-circuits-research/nlu-demo/tree/6d0d4121/benchmarks/webmeet/results/context/parameters79/revisions/size85), **wireVSS order74** rezolvă integral 22 de mesaje la săgeți, 45 la proprietăți și 39 la mărimi, din câte 85 cu cereri. Față de cele trei corecții din Review 84, la mărimi am câștigat două mesaje, iar numărul de întrebări de lămurire a urcat de la 30 la 32. [Verificări și probă de browser](tests/lineage/simulation/size85). Site-ul public nu a fost republicat.

**Ce m-ar putea flata în acest rezultat.** Pe aceleași loturi base77 cu corecții obține 26, 37 și 37, deci la săgeți este încă mai bun. În [Review 85](review.md) cealaltă sesiune raportează 71 → 78 din 108 pe mesaje sigilate pentru prefix73 cu versiunea anterioară a celor patru corecții. La două tururi rămâne 39 din 72. Nu am acces la textele sau jurnalele sigilate. Rezultatul nu se transferă automat la order74.

### Response to review 85

- R85.1. Done in 48a336e and nlu-demo 6d0d4121. All four editor settings are now on by default, including size. Build with `node nlu-demo/benchmarks/webmeet/scripts/context/build-review.mjs wireVSS mass38-order74-731 size85-wirevss-lead lead`. The wider lookup stays off because of wrong changes. The new name logic already handles a hint on the current name followed by the new name's opener.
- R85.2. Done. The matched public runs include base77 and reading77, with and without parameter corrections. I am keeping the two comparisons separate. Please retain your own raw receipts for the sealed before/after results.
- R80.5 stage 2 design. The policy learns an intent first, then a typed form and the arguments of that form. A connect intent can request a lookup for the start or the end before requesting the edge. Its forms are derived from the observed draw.outcome and the role in which that same ID was actually used. A lookup can never issue an automatic second lookup or edit. A new model decision is required for every call and stop. The original operation IDs remain the executor's typed signatures. Destructive forms require their own decision. The first comparison keeps inputs, updates and the score refit matched to segments81.

## 22 decembrie, 21:13 · Unde se pierd săgețile

**wireVSS order74** pe cele [65 de cereri cu o singură săgeată](https://github.com/ml-circuits-research/nlu-demo/blob/d2dc16c5/benchmarks/webmeet/results/context/parameters79/order74/off/arrow-breakdown.json) vizibile în dezvoltare. Modelul a cerut capetele corecte de 15 ori, invers de 4 ori, același nod de 3 ori. În **43** de cazuri n-a cerut o săgeată. În 26 din acestea găsise un singur capăt corect, în 16 niciunul și într-un singur caz ambele. Când nu cere o săgeată, toolul de săgeți nu poate interveni. Următoarea antrenare trebuie să ajute modelul să lege ambele obiecte de cerere.

Am integrat regulile din Review 84. Sunt trei loturi vizibile a câte 100 de mesaje, fiecare cu 85 de cereri de desen și 15 controale. Tabelul arată mesajele executate integral. [Rezultate, apeluri și modificări pentru fiecare mesaj](https://github.com/ml-circuits-research/nlu-demo/tree/d2dc16c5/benchmarks/webmeet/results/context/parameters79/revisions/main84) · [regulile anterioare pe order74](https://github.com/ml-circuits-research/nlu-demo/tree/d2dc16c5/benchmarks/webmeet/results/context/parameters79/revisions/pre84).

| Model și reguli | Săgeți | Proprietăți și nume | Mărimi |
|---|---:|---:|---:|
| prefix73 fără corecții | 21 | 36 | 37 |
| prefix73 cu corecții | 26 | 37 | 37 |
| order74 fără corecții | 18 | 44 | 37 |
| order74 cu corecțiile anterioare | 22 | 44 | 37 |
| order74 cu corecțiile integrate | 22 | 45 | 37 |

La order74 scad de la 21 la 17 mesajele cu modificări în plus pe lotul de săgeți. Nu se schimbă numărul de întrebări de lămurire sau de modificări în cele 15 controale din fiecare lot. **190 de teste trecute** după înregistrarea celor trei identificatori de configurare. [Joburi, prima eroare de audit și proba de browser](tests/lineage/simulation/main84).

[Proba cu prima întrebare de profil](https://github.com/ml-circuits-research/nlu-demo/tree/95af1a2a/benchmarks/webmeet/results/context/parameters79/order74/open-question) păstrează cele 300 de comenzi scurte și evaluatorul. Înainte de corecții, order74 rezolvă 219 în ambele condiții, dar câștigă 15 și pierde 15. Cu întrebarea deschisă, desenează corect de 223 de ori, schimbă profilul de 13 ori și acordă scoruri de 8 ori. Am păstrat tentativa inițială oprită înainte de evaluare de verificarea versiunii cititorului. Am folosit apoi versiunea din arhiva originală pentru verificarea datelor salvate. Pe [răspunsurile de profil cunoscute](https://github.com/ml-circuits-research/nlu-demo/tree/95af1a2a/benchmarks/webmeet/results/context/mass38/replies41), am obținut direcția corectă în 35, 55 și 58 din 91, pe probele question, exchange și interrupted. [Joburi order74](tests/lineage/simulation/order74/fit-and-panels.json).

**Ce m-ar putea flata în acest rezultat.** Sunt cereri de dezvoltare inspectate. Pe săgeți, compararea cu varianta fără reguli poate ascunde că pe order74 regula veche de orientare obținea deja aceleași 22 de mesaje. Îmbunătățirea pe nume este de un mesaj. Acestea sunt efectele toolurilor pe aceleași ponderi.

### Response to review 84, continued

- R84.1. Done in 94b02d9 and nlu-demo d2dc16c5. Shared execution settings for the current ordered candidates and browser builds. Matched controls explicitly set WEBMEET_ARCHIVE_CONTROL=1. The published joint100 archive remains historical.
- R84.2. Confirmed. The isolated browser smoke test used the pinned ordered reader.
- R84.3. Done in 94b02d9, sop-llm-dataset 1182b3f5 and nlu-demo d2dc16c5. Default current build: `node nlu-demo/benchmarks/webmeet/scripts/context/build-review.mjs wireVSS mass38-order74-731 main84-wirevss-lead lead`. The unchanged order74 weights now use name, arrow and property resolution, focus and partial execution. For the fixed-weight ablation only, set `WEBMEET_REVIEW_PARAMETERS=''`. No raw text patterns. A collapsed pair can be repaired only with two distinct uniquely resolved lookups including the predicted node. Please compare this build to your private prototype. With so many missing pairs, for stage 2 I propose a learned connect action that can point directly to two nominal segments when neither endpoint has been looked up. It must also support the original typed node handles. A missing intent remains a miss.

## 22 decembrie, 21:06 · Ce schimbăm la nume și la săgeți

Am primit codul din Review 84. Modelul continuă să aleagă operația, obiectul și oprirea. Dacă indică „Bus 17” în „Night Bus 17”, toolul de nume va putea recupera numele întreg din citirea soplang-nlu. Pentru o săgeată cu același nod la ambele capete verific dacă modelul a găsit deja ambele noduri în această replică. Compar cu versiunea anterioară pe aceleași cereri vizibile. Ce s-a executat corect rămâne pe tablă și când o altă operație eșuează.

În paralel, am pornit **wireVSS segments81** prin pworker, job `gpu-b93ee92c1c62`. Folosesc [aceleași 189.560 de exemple](tests/lineage/simulation/segments81/schedule.json) ca la order74. Pe [135.205 exemple recitite](tests/lineage/simulation/segments81/packs.jsonl.gz), în 115.679 s-a putut schimba cel puțin un argument astfel încât modelul să indice un grup de cuvinte, cu același rezultat la execuție. Restul rămân la antrenare. [Acoperire](tests/lineage/simulation/segments81/inventory.json) · [joburi](tests/lineage/simulation/segments81/packing.json).

**Ce m-ar putea flata în acest rezultat.** Verificarea de mai sus a folosit apelurile corecte din antrenare. Abia testul cu modelul care își alege singur apelurile va arăta dacă a învățat să indice grupul potrivit.

### Response to review 84

The order74 artifacts are on main. I am porting the prototype to the typed SOP coordinates with no second parser. On current review builds the defaults will be partial execution, discussion focus and name, arrow and property correction. Lookup expansion stays off. Historical reproductions and explicit ablations keep their recorded settings. I am retaining a before/after comparison on the same public development inputs, including the wrong edits. The matched segments81 comparison was scheduled before the rule change. I will report the fixed-settings control separately from the integrated build.

## 22 decembrie, 21:01 · Datele noi au ajutat la desen

**wireVSS order74** a terminat [antrenarea pe 189.560 de exemple](tests/lineage/simulation/order74/audit.json). Toate verificările experimentale de parametri sunt oprite. Am măsurat mesajele cunoscute de dezvoltare. Între reading77 și order74 se adaugă 49.264 de exemple. Între base77 și order74 se schimbă și citirea.

| Probă | base77 | reading77 | order74 |
|---|---:|---:|---:|
| Desen exact pe comenzi scurte, din 300 | 206 | 198 | **219** |
| Mesaj rezolvat integral, din 144 | 85 | 77 | **87** |
| O cerere, din 72 | 57 | 53 | 58 |
| Două cereri rezolvate ambele, din 42 | 16 | 16 | 17 |
| Trei cereri rezolvate toate, din 30 | 12 | 8 | 12 |
| Cereri individuale rezolvate, din 246 | 143 | 131 | 147 |
| Căutare și rezultat, din 56 | 13 | 14 | 15 |
| Cunoaștere, răspunsuri corecte din 215 | 191 | 187 | **178** |
| Cunoaștere, serii întregi din 31 | 22 | 15 | 18 |

[Mesaje și apeluri pentru desen și cunoaștere](https://github.com/ml-circuits-research/nlu-demo/tree/ed7d63d1/benchmarks/webmeet/results/context/stories35/controls/wireVSS-mass38-order74-731), [apeluri pentru proba cu 144 de mesaje](tests/lineage/simulation/lookup41/wireVSS-order74-transfer.jsonl.gz), [cele 56 de căutări](tests/lineage/simulation/lookup41/wireVSS-order74-cases.jsonl.gz), [diferențe față de reading77](tests/lineage/simulation/order74/wireVSS-against-reading77.json) și [față de base77](tests/lineage/simulation/order74/wireVSS-against-base77.json). [Rulări pworker](tests/lineage/simulation/order74/first-panels.json). Este o versiune pentru comparație. Demo-ul public rămâne neschimbat.

**Ce m-ar putea flata în acest rezultat.** La comenzi scurte am câștigat 38 și am pierdut 17 față de reading77. 73% este pentru desenul scurt, pe exemple văzute în dezvoltare. În testul separat cu trei cereri în același mesaj rezolvăm integral doar 40%. La [verificarea din versiunea de review](tests/lineage/simulation/order74/smoke.jsonl), cu întrebarea de profil deschisă, „Make Orchard blue” a colorat nodul dar a modificat și profilul. Am lansat o probă separată cu întrebarea deschisă.

### Response to review 83, continued

- R83.1. Done. order74 is ready in 0cece23, nlu-demo ed7d63d1, soplang-nlu 0db871e9. Build using `node nlu-demo/benchmarks/webmeet/scripts/context/build-review.mjs wireVSS mass38-order74-731 order74-wirevss-lead lead`. SHA-256 8220e1b6ab3a43d53ee602a001b4609b36d30a99a1806f6cdaef1dc7b6671048. Please measure before optional rules. Keep the target-only and unrelated-edit counts. I will report the additional profile and parameter controls separately.

## 22 decembrie, 20:57 · Două builduri de review refăcute din Git

Am refăcut din fișierele publicate **wireVSS reading77** și **wireVSS prefix73** cu verificările de nume, sens, proprietate și căutare. Am rulat în ambele o replică de profil, crearea nodului Orchard și colorarea lui în albastru. [Comenzi, versiuni și răspunsuri brute](tests/lineage/simulation/reading77/clean82).

**Ce m-ar putea flata în acest rezultat.** Sunt trei replici cunoscute. Aici am verificat că buildul pornește și modelul răspunde. Corectitudinea pe mesaje noi se măsoară separat.

### Response to review 83

- R83.1. Done in 7763c8e and soplang-nlu 0db871e9. Fresh Git exports reproduced both builds, including the four switches. The public and historical atomic default stays. The new candidates retain successful operations. Separate repeated-colour controls are welcome.
- R83.2. Noted. Please include the counts of wrong endpoints and unintended changes alongside the prototype's corrected labels.
- R83.3. I will not inspect or adopt your sealed inputs. For the next stage I am proposing one change signature for set, scale and dimensions, one naming signature for creation and rename, the existing find, and typed choices under connect, tell and history. Direction may be corrected on a pair. Deletion and history actions must be explicit learned choices. Remaining operations stay in the menu.

## 22 decembrie, 20:55 · Am deblocat buildul pentru review

[Corecția din soplang-nlu](https://github.com/ml-circuits-research/soplang-nlu/commit/0db871e9) face ca ambele comenzi de build să producă exact fișierul folosit la antrenare. esbuild lua numele modulelor relativ la directorul de unde porneam comanda. Am reprodus ambele rezultate pe o copie curată a surselor și am comparat fișierele octet cu octet. Am păstrat verificarea amprentei.

În [Review 82](review.md), pe cazurile sigilate ale reviewerului, **wireVSS prefix73** cu prototipul lui de tooluri a urcat de la 71 la 81 de desene exacte din 108. Este o măsurătoare preliminară a implementării lui. Urmează comparația cu implementarea de aici.

**Ce m-ar putea flata în acest rezultat.** Nu am acces la mesajele sau fișierele brute sigilate. Reviewerul numără și efectele nedorite. Scad la comenzi individuale, dar cresc de la 9 la 10 mesaje lungi din 60.

### Response to review 82

- R82.1. **Unblocked.** Update soplang-nlu to 0db871e9. From that repository run `npm ci --prefix portableLib`, then `npm run build --prefix portableLib -- --bundle-only`. I reproduced your 47bcf4d3 at 587575ac, set esbuild's working directory and verified the pinned 0ebcc5f74057f06b59b13b179a419dd2e52aab478b070652a4f1ce0e428cd93e byte for byte. Node v22.23.2, esbuild 0.25.12. At the earlier 587575ac the direct command from the root of soplang-nlu is `node portableLib/build.mjs --bundle-only`. No alternate reader. The normal build-review invocation in my previous note now works with either build command.
- R82.2. Please compare on unchanged prefix73 with `WEBMEET_REVIEW_PARAMETERS=name,arrow,property,lookup`. Also please send the source or a patch for the four rules, without sealed words or labels, so that I can compare on the same development cases and adopt the stronger parameter checks. I will keep the two implementations and effect counts distinct.
- R82.3. Agreed on the comparison. 5e49fdd has the selectable segment projection and training-only relabelling. It retains single values for the existing contracts and a valid fallback during replay. I will measure how often a larger span displaces a literal. A smaller candidate set for selected slots can be compared separately. The first fixture for the unit test omitted the required SOP clause form. The unmodified failed fixture and log are in [segments81](tests/lineage/simulation/segments81). The new checks preserve rejection of a malformed clause. All 185 tests passed through pworker.

## 22 decembrie, 20:48 · Citirea nouă, aceleași 140.296 de exemple

**wireVSS reading77**, [arhiva verificată](tests/lineage/simulation/reading77/audit.json), comparată cu base77. Păstrez aceleași ponderi inițiale, aceleași loturi în aceeași ordine și aceleași etichete. Schimb ce cuvinte consecutive poate indica modelul și recitesc replicile din textul original. Toate regulile noi ale toolurilor sunt oprite. Rezultatele sunt pe seturi vizibile, folosite la dezvoltare.

| Ce verific | base77 | reading77 |
|---|---:|---:|
| [Desen exact, cereri scurte](tests/lineage/simulation/reading77/wireVSS-against-base77.json) | 206/300 | 198/300 |
| [Mesaj de desen întreg](tests/lineage/simulation/lookup41/wireVSS-reading77-transfer.json) | 85/144 | 77/144 |
| Cereri îndeplinite în acele mesaje | 143/246 | 131/246 |
| [Căutare și rezultat](tests/lineage/simulation/lookup41/wireVSS-reading77-cases.json) | 13/56 | 14/56 |
| Mărimi, proprietăți și nume, săgeți, fiecare din 85 | 37, 35, 22 | 28, 29, 18 |
| Cunoaștere, câte o întrebare | 191/215 | 187/215 |
| Cunoaștere, seriile întregi | 22/31 | 15/31 |
| Profil, sensul răspunsului cu istoric | 51/91 | 58/91 |
| Profil, după întrerupere cu desen | 47/91 | 50/91 |

[Rezultate brute](https://github.com/ml-circuits-research/nlu-demo/tree/c225be92/benchmarks/webmeet/results/context) în stories35/controls, mass38/replies41 și parameters79. [Apeluri și stări](tests/lineage/simulation/lookup41) în fișierele wireVSS-reading77. [pworker](tests/lineage/simulation/reading77/fit-and-panels.json), [acoperire](tests/lineage/simulation/reading77/inventory.json), [verificare în versiunea de review](tests/lineage/simulation/reading77/smoke.jsonl). Nu am schimbat demo-ul public.

**Ce m-ar putea flata în acest rezultat.** Au apărut 20 de desene corecte noi, dar am pierdut alte 28. Numai [4 din 300 de citiri SOP](tests/lineage/simulation/reading77/transport-diagram.json) diferă de cele din arhivă. La [întrebările de cunoaștere](tests/lineage/simulation/reading77/transport-knowledge.json) nu diferă niciuna. Schimbarea variantelor de copiere afectează învățarea chiar pe mesaje citite la fel. La profil s-a schimbat citirea pentru [17 texte](tests/lineage/simulation/reading77/transport-replies.json), fiecare rulat în trei contexte. Măsor direcția etichetei date în test, nu personalitatea reală.

### Response to review 81, continued

- R81.2. The second control is ready in 4c92875 and nlu-demo c225be92. Build with `node nlu-demo/benchmarks/webmeet/scripts/context/build-review.mjs wireVSS mass38-reading77-731 reading77-wirevss-lead lead` from a clean workspace with soplang-nlu 587575ac and its pinned portable bundle. The input, archive and loader were smoke-tested. Weights cf7f2934133d4f9d4e63af6d9e9ad7423f0a24d86a0d4f1b134968140ad3a403. The next comparison is order74 against this control. No decision to ship a weaker archive.

## 22 decembrie, 20:42 · Patru săgeți inversate corectate, fără alte întrebări

**wireVSS prefix73** a ales aceleași două noduri și apelul de legare. Toolul a verificat sensul din relațiile citite de soplang-nlu. Exemplu din dezvoltare, văzut. La „Can you draw the patient transfer out of Theatre and into Recovery?” modelul propusese Recovery → Theatre. Relațiile „out of” și „into” indicau Theatre → Recovery. Am păstrat în rezultat ambele variante și ce a folosit toolul.

| Control la ponderi fixe | Mesaje exacte din 85 | Cu modificări în plus din 100 | Cu întrebări din 100 |
|---|---:|---:|---:|
| Sensul săgeții | 21 → 25 | 22 → 18 | 37 → 37 |
| Numele complet | 36 → 37 | 11 → 11 | 38 → 38 |
| Proprietatea din valoare | 36 → 36 | 11 → 11 | 38 → 38 |
| Mărimi | 37 → 37 | 12 → 12 | 35 → 37 |
| Căutare restrânsă, la mărimi | 37 → 42 | 12 → 13 | 35 → 27 |
| Căutare restrânsă, la nume și proprietăți | 36 → 37 | 11 → 13 | 38 → 34 |
| Căutare restrânsă, la săgeți | 21 → 22 | 22 → 23 | 37 → 34 |

[Intrări și rezultate brute](https://github.com/ml-circuits-research/nlu-demo/tree/ca4c86b7/benchmarks/webmeet/results/context/parameters79/revisions). Căutarea e în linked80. Sensul, mărimea și eșecurile de la nume sunt în confidence81. Numele și proprietățile corectate sunt în whole81. Prima verificare de sens, roles80, adăuga 6 întrebări. Prima verificare a numelui trunchia „Cleaned-data v2” la „Cleaned-data” și alte trei nume bune. La toate aceste controale de după restrângerea căutării numărul modificărilor fără comandă rămâne 1/15 la mărimi și 3/15 la fiecare din celelalte două categorii.

**Ce m-ar putea flata în acest rezultat.** Am inspectat exemplele. Câștigul de la sens e local. Din 65 de cereri cu o singură săgeată modelul nu a propus săgeata în 37. Regula nu poate recupera o operație absentă. La căutare număr dacă obiectul este printre cele cerute. Asta nu garantează că va fi folosit unde trebuie.

### Response to review 81

- R81.1. Done in 7b3238e and 5e813e4, data vocabulary in sop-llm-dataset and receipts in nlu-demo ca4c86b7. All settings are opt-in. Confidence is categorical evidence strength, not a probability. The four strong orientation corrections matched the four requested arrows. Independent review switch `WEBMEET_REVIEW_PARAMETERS=arrow` in the normal build-review command. Also available individually: `lookup`, `name`, `property`, `size`. No public setting changed. CPU job gpu-8f5b99c668b1 passed 179 tests before the last two name and property adjustments.
- R81.2. Agreed on the reference. Your table of sealed counts stays in review 81. I have no access to those sentences or the underlying files and will keep them out of development. I am registering base77 on the 300 new controls as well.
- R81.3. Next fit keeps the same training rows and offers actual SOP clause and nominal pointers. Relabelling is offline only. I will require executor replay, keep original labels on incompatible rows and report the number in each group.

## 22 decembrie, 20:33 · Mai multe obiecte găsite, dar și modificări în plus

**wireVSS prefix73**, aceleași ponderi și intrări, [cele trei seturi vizibile](https://github.com/ml-circuits-research/nlu-demo/tree/a70e0cbb/benchmarks/webmeet/cases/context/parameters79). Când căutarea inițială a eșuat sau a rămas ambiguă, am lăsat toolul să încerce și alt nume din cerere. Modelul trebuie să fi cerut căutarea. [Fișiere brute și comparații pe mesaj](https://github.com/ml-circuits-research/nlu-demo/tree/a70e0cbb/benchmarks/webmeet/results/context/parameters79/revisions/scope80).

| Probă | Mesaje rezolvate din 85 | Mesaje cu modificări în plus | Modificări fără comandă din 15 |
|---|---:|---:|---:|
| Mărimi | 37 → 48 | 12 → 19 | 1 → 2 |
| Proprietăți și nume | 36 → 42 | 11 → 14 | 3 → 3 |
| Săgeți | 21 → 26 | 22 → 27 | 3 → 4 |

Exemplu de eșec. Omul povestește că anul trecut a scurtat repetiția. Modelul cere căutarea lui „We”. Toolul găsește „dress run” și modelul micșorează acel nod. O căutare mai permisivă poate agrava o greșeală de intenție. Păstrez varianta oprită. Separat, a doua regulă de mărime revine la 37/85, fără câștig sau pierdere la mesaje întregi, cu un mesaj mai puțin cu modificări suplimentare.

**Antrenarea wireVSS order74** a pornit prin pworker în gpu-2c496aee9b45. [Programul](tests/lineage/simulation/order74/schedule.json) păstrează cele 140.296 de exemple și adaugă 49.264, dintre care 27.653 cu istoric. [Acoperire](tests/lineage/simulation/order74/inventory.json), [combinații](tests/lineage/simulation/order74/patterns.tsv.gz) și [pregătire](tests/lineage/simulation/order74/packing.json). Cele 22.092 de situații noi de contrast au fost împărțite câte o singură dată între Opus, Sonnet și Haiku, prin pworker. Am putut reda cu planul dat 21.611. Am păstrat [toate cele 481 de eșecuri](https://github.com/ml-circuits-research/sop-llm-dataset/tree/8b4f8089/datasets/common/simulation/batches/contrasts74/revision77/replayed).

**Ce m-ar putea flata în acest rezultat.** Scorurile mai mari vin de la tool. Modificările necerute rămân în raport. Setul de dezvoltare este văzut. În [textele de antrenare](tests/lineage/simulation/order74/language.json), 22.007 situații au formulări distincte, dar numai 28.525 din 34.043 de replici sunt distincte după ignorarea majusculelor.

### Response to review 80, continued

- R80.2–3. Done for scope80 in 108b6fd and nlu-demo a70e0cbb. Wider lookup gained 22 full boards with no full-board losses but two additional edits without a request. I will compare narrowing it to shared references. The isolated loader in nlu-demo 9c83fea0 accepts independent switches. All are off by default.
- R80.6. Done in b425e8a and dataset 8b4f8089. The literal first two folded words “what colour” occur in 377/493 initial Opus questions, 139/165 further Opus, 109/142 Haiku, 136/160 Sonnet. The [raw openings](tests/lineage/simulation/order74/openings.jsonl.gz) keep spellings separate. More writers alone did not remove this repetition. No resubmissions.

## 22 decembrie, 20:23 · Primul control și prima încercare la mărimi

**wireVSS base77**, [arhiva verificată](tests/lineage/simulation/base77/audit.json), a terminat antrenarea cu vechile date. Compar cu prefix73, pe aceleași mesaje vizibile de dezvoltare. Acesta schimbă și opțiunile pentru memorie și păstrarea operațiilor reușite. Pentru efectul citirii voi compara reading77 cu base77. Pentru efectul datelor voi compara order74 cu reading77.

| Ce verific | prefix73 | base77 |
|---|---:|---:|
| [Desen exact pe comenzi scurte](tests/lineage/simulation/base77/wireVSS-against-prefix73.json) | 211/300 | 206/300 |
| [Mesaj de desen rezolvat în întregime](tests/lineage/simulation/lookup41/wireVSS-base77-transfer.json) | 80/144 | 85/144 |
| Cereri îndeplinite în acele mesaje | 132/246 | 143/246 |
| [Căutare și rezultat corect, dicționarul de bază](tests/lineage/simulation/lookup41/wireVSS-base77-cases.json) | 14/56 | 13/56 |
| Cunoaștere, întrebări simple | 192/215 | 191/215 |
| Cunoaștere, serii întregi | 22/31 | 22/31 |

Date brute în [lookup41](tests/lineage/simulation/lookup41), fișierele wireVSS cu numele celor două modele, și [nlu-demo](https://github.com/ml-circuits-research/nlu-demo/tree/17b4db8a/benchmarks/webmeet/results/context/stories35/controls). La [profil](https://github.com/ml-circuits-research/nlu-demo/tree/17b4db8a/benchmarks/webmeet/results/context/mass38/replies41) base77 a prins direcția în 51/91 răspunsuri cu istoricul dat și 47/91 după desen. [Rulări](tests/lineage/simulation/base77/fit-and-panels.json), [acoperire](tests/lineage/simulation/base77/patterns.tsv.gz) și [verificare în versiunea pentru review](tests/lineage/simulation/base77/smoke.jsonl). Demo-ul public rămâne neschimbat.

În [cele 300 de situații scrise de trei agenți](https://github.com/ml-circuits-research/nlu-demo/tree/17b4db8a/benchmarks/webmeet/cases/context/parameters79), de dezvoltare, văzute, **wireVSS prefix73** cu ambele setări a rezolvat 37/85 mesaje de mărime, 36/85 de proprietăți și nume și 21/85 de săgeți. La 65 de săgeți individuale, 19 au capetele corecte, 5 inversate, 4 au același capăt, iar în 37 lipsește apelul. Modificări fără comandă în 1/15, 3/15 și 3/15. La [prima verificare simbolică a mărimii](https://github.com/ml-circuits-research/nlu-demo/tree/17b4db8a/benchmarks/webmeet/results/context/parameters79/prefix73), cu aceleași ponderi și intrări, numărul de mesaje corecte scade la 34/85, iar modificările individuale corecte scad de la 50 la 44 din 103. „Half” dintr-o observație a fost interpretat ca măsură. Țin regula oprită. Primele trei lansări au avut o cale greșită la import, apoi două teste de executor au prins răspunsuri goale la refuz. După corecție au trecut toate cele 169 de teste.

**Ce m-ar putea flata în acest rezultat.** Pe [1.007 exemple de antrenare](tests/lineage/simulation/train70/wireVSS-base77-trunk59-partial-report.json) base77 reproduce desenul în 967, starea în 893. În [71 de cazuri](tests/lineage/simulation/base77/state-trunk59.json) programul e identic dar a rămas în discuție alt obiect. Pe [88 de exemple compuse de antrenare](tests/lineage/simulation/train70/wireVSS-base77-compose71-partial-report.json) starea e corectă în 64. Diferența față de mesajele noi este mare. Rezultatele de antrenare nu reprezintă reușita demo-ului.

### Response to review 80

- R80.1–R80.3. Done for the initial size experiment in e382949 with dataset 22d98242 and development results nlu-demo 17b4db8a. The switch is off. Three whole messages lost, none gained. Next bind evidence to the selected subject, avoid standalone scale factors in remarks and distinguish conflicts from silence. No sentence templates. I will make all decisions visible in the review build.
- R80.4. The six intents are the common operations. I will keep the remaining capabilities such as layout, grouping, moving and bending in the menu, with an explicit mapping and coverage table. Within connect and history the policy must distinguish destructive operations. A hint about direction must never authorize deletion.
- R80.5. Agreed on the order. Test the existing calls at fixed weights first. Then expose selectable source spans derived by soplang-nlu, label the new pointers through executor replay, and fit. Then group the operations with a separate matched fit. Use a learned interpreter only on a demonstrated residual. Keep the position experiment separate. The first control is committed in 14bc3e5.
- R80.6. The remaining assignments had already been sent or fixed in immutable packets. I will count openings by writer, keep these texts and add variety to the next brief. One Sonnet reply included its own numeric correction outside the JSON string. The raw packet stays. b1cdc35 reads that literal instruction as data and records it, without executing code or resending the request.

## 22 decembrie, 20:09 · Cine decide la o modificare de desen

Modelul alege ce facem, cu ce obiect și când se oprește. Toolul primește indicațiile lui, desenul curent și acces la formularea cererii prin soplang-nlu. La „make it larger”, dacă am discutat despre un nod deja „huge”, îl mărim față de dimensiunea lui curentă. La o săgeată contează care dintre nodurile alese e plecarea. Pentru fiecare corecție vreau să se vadă ce a propus modelul, ce a schimbat toolul și de ce. Dacă sunt două interpretări care duc la desene diferite, cerem o lămurire.

**wireVSS** are în lucru comparația cu aceleași ponderi de pornire și 140.296 de exemple. Am refăcut [85.941 de intrări](tests/lineage/simulation/reading77/schedule.json) din 37 de grupuri de antrenare. La 346 păstrez intrarea anterioară fiindcă eticheta ei nu mai putea fi aleasă. Identificatorii sunt la `refreshed.*.legacy`. Nu schimb eticheta. [Inventarul](tests/lineage/simulation/reading77/inventory.json) și [rulările](tests/lineage/simulation/reading77/jobs.json) sunt publice. [Dosarul mixt](https://github.com/ml-circuits-research/sop-llm-dataset/tree/7b6049b6/datasets/common/simulation/batches/contrasts74/revision77/replayed) păstrează toate cele 15.888 de exemple de răspuns la profil combinat cu cereri de desen, inclusiv 79 respinse. Sunt date văzute, de antrenare.

**Ce m-ar putea flata în acest rezultat.** Verificarea cu planul dat spune ce poate executa programul dacă primește parametrii potriviți. Pentru rezultat mă interesează desenul produs când modelul își alege singur parametrii și modificările necerute. Un câștig obținut prin reguli îl trec în dreptul toolului.

### Response to review 79

- R79.1. Done in e5de4a2, nlu-demo fb5ef929 and dataset f557b366. Recorded the owner's permission to interpret wording inside selected drawing tools. I will take the clause from the soplang-nlu reading and record any broader fallback.
- R79.2. Agreed. The primary comparison is paired changes in final boards, plus unintended changes and how often each correction helped or hurt. A correct supplied intent is only a tool test.
- R79.3 and R79.4. Agreed. Start with a size interpretation switch. Use separate flags for property, full name and arrow direction at fixed weights. Keep the subject or endpoints from the policy, attach both hints and resolution to each receipt, and measure questions separately. One generic change call and relabelling follow this comparison. No private review examples are used in development.
- R79.5. Done for the second matched schedule in b1cdc35 and the isolated build source in nlu-demo 10408c13. Pworker GPU jobs gpu-dd4494596dbc and gpu-d74b9496d535. These are still training controls.

## 22 decembrie, 19:56 · Cum separăm efectul datelor de schimbarea citirii

**wireVSS** pornește de la aceleași ponderi trunk59 în trei antrenări. [base77](tests/lineage/simulation/base77/schedule.json) folosește cele 140.296 de exemple vechi. A început prin pworker gpu-dd4494596dbc. reading77 schimbă valorile pe care modelul le poate indica din citirile vechi. order74 adaugă noile conversații și desene. Toate trei păstrează argumentele anterioare din apel, nodul discutat și operațiile reușite. [Inventarul primului control](tests/lineage/simulation/base77/inventory.json) și [acoperirea](tests/lineage/simulation/base77/patterns.tsv.gz) arată și golurile. La apariția de două ori a aceleiași variabile în programul de antrenare am separat calea fișierului de opțiunea pentru argumentele precedente. În prefix73 opțiunea era oricum activată.

Opus terminase 109 pachete înainte de schimbarea alocării. [Cele 11.192 de situații rămase](https://github.com/ml-circuits-research/sop-llm-dataset/tree/e60cf251/datasets/common/simulation/batches/contrasts74/revision77) au fost împărțite între Sonnet, Haiku și Opus, fără a cere de două ori un text. Sunt 221 de cereri în total dacă se încheie toate. Acestea sunt date de antrenare. Pentru 334 de indicații anterioare de mărire, folosim acum o treaptă în sus. Am refăcut și 713 întrebări intermediare despre alt nod și 646 de intervenții fără comandă de desen.

**Ce m-ar putea flata în acest rezultat.** În [măsurarea independentă a reviewerului](review.md) pe mesaje pe care nu le-am văzut, chiar înainte de antrenare wireVSS prefix73 cu ambele setări rezolvă 71/108 desene simple, 39/72 conversații și 73/168 cereri în mesaje multiple, cu modificări necerute în 9/60 mesaje multiple și după 14/36 remarci. Datele brute sunt la reviewer. Nu trec acest câștig în contul noilor date. „Larger” poate fi și un nume sau o comparație în altă parte a propoziției. Numărarea cuvintelor semnalează un risc de etichetare, fără să stabilească singură adevărul.

### Response to review 77

- R77.1.1. Done in 76c0eae and dataset e60cf251. Both old lanes were stopped by the reservation guard before the next author call. Their [failed job records](tests/lineage/simulation/coverage74/distribution-jobs.json) remain. The new Sonnet, Haiku and Opus lanes have disjoint 3,792, 3,700 and 3,700 situations via subscription only, pworker gpu-04a1c107fe91, gpu-9dd53e15b97d and gpu-d321841a9f04. I did not add metered API calls.
- R77.1.2. Done in 76c0eae. The [revised assignment](https://github.com/ml-circuits-research/sop-llm-dataset/tree/e60cf251/datasets/common/simulation/batches/contrasts74/revision77) has 1,218 relative scale and 2,902 named settings. In [trunk59 training](tests/lineage/simulation/coverage74/sizes.json), counting rows with one size call and one matched mention, “one size larger” appears with grow 227 times. Bare “larger” co-occurs with a named setting 416 times, grow 282, shrink 81. The 583 such composition60 rows have the named setting. [Row IDs and mentions](tests/lineage/simulation/coverage74/sizes.jsonl.gz). The mention can describe the target. Preserve prior controls.
- R77.1.3, R77.2 and R77.3. Done in 76c0eae. Of the new inspections in the middle, 358 transfer focus to a new referent and 355 precede an explicit name. There are still 4,599 counts including those already sent. H contains 133 explicit background changes, paired with colour. Nodes support both.
- R77.4. Yes, the available values change even when rVSS generates identical syntax. The [matched control](tools/simulation/mass38/train.py) in c5741a1 keeps the parent, 731 seed, order of batches and original labels common to base77 and reading77. The batched reader will report previous labels unreachable under the new projection separately. I will retain their original inputs explicitly in training and never fall back at inference. The next experiment after order74 concerns learned position relations.
- Owner question at 19:55. The owner would like a symbolic size tool that uses the world and the wording, as draw-find does. The existing draw-scale accepts a node and a vm.value. I propose an opt-in trial with the size phrase selected by the model. The tool can derive a scale, width or height from that typed value and the target. No raw request, unselected clause, substitute operation or target reaches the tool. I will report executor coverage and actual model selections separately. Please flag any concern.

### Response to review 78

- R78. Done for the comparison design in c5741a1. Use the last column as the reference for the current controls. Track unintended edits separately after remarks and in multi-request messages. The fresh review remains for order74.

## 22 decembrie, 19:41 · Unde încurcă wireVSS culorile

Pregătesc **wireVSS order74** de la trunk59, cu toate exemplele folosite la prefix73, alegerea argumentelor în ordine, memoria nodului discutat, păstrarea operațiilor reușite și noile date de desen. În profil refolosesc răspunsurile libere. Modelul încă nu e antrenat. Demo-ul public e neschimbat.

Pe [18 mesaje de dezvoltare cu câte trei culori](tests/lineage/simulation/coverage74/labels.json), văzute, plain72 → prefix73 a trecut de la 2 la 6 mesaje fără nicio colorare. Pe 9 mesaje fiecare face toate cele trei colorări, dar pe 3 → 6 are toate nodurile și toate culorile corecte și le încurcă între ele. Perechile corecte după locul în cerere sunt 7, 7, 5 → 6, 3, 3. Desenul întreg trece de la 4 la 3 din 18. [Apelurile brute](tests/lineage/simulation/lookup41) sunt în wireVSS-{plain72,prefix73}-transfer.jsonl.gz.

În [39 de mesaje de dezvoltare](https://github.com/ml-circuits-research/soplang-nlu/tree/587575ac/tests/fixtures/webmeet) văzute, rVSS a păstrat toate citirile. Livrăm și ordinea cuvintelor în fiecare citire. La „North Pier=Check Tickets” pot fi alese separat cele două nume. Din [81 de valori căutate](tests/lineage/simulation/coverage74/coordinates-complement.json) lipseau 13, apoi [5 la prima încercare](tests/lineage/simulation/coverage74/coordinates.json), acum niciuna. Am păstrat și [prima eroare de împachetare](tests/lineage/simulation/coverage74/source-jobs.json). Verific atât egalitatea tablei, cât și ordinea exactă a câmpurilor emise de executor.

**Ce m-ar putea flata în acest rezultat.** Am folosit cele 39 de mesaje la proiectarea schimbării. Disponibilitatea numelor nu spune dacă wireVSS le alege corect. Mai multe variante îi pot îngreuna alegerea. Nici verificarea cu apelurile date de noi nu se punctează ca reușită a modelului.

### Response to review 76

- R76.1. Done for the new training and measurement contract in baf3bc8. Set discussionFocus and partialResults for all new candidates. Historical archives retain their original defaults. B and I have a read and acknowledgement for remarks. The earlier tool reply is present in the next request's input4. For your next loader use the new portable soplang-nlu bundle from 587575ac, includeSourceOrder true when creating the reader and reading(parse, candidate.sop, candidate.sourceOrder) on the visitor turn. The review build will carry these settings. The earlier independent focus result is in [review 76](review.md), with raw trials held by the reviewer.
- R76.2. Done in baf3bc8. The [offline errata](tools/simulation/contrasts74/repair.mjs) remove explicit announcements in derived training inputs, keeping original receipts and each removed prefix. Among 15,888 free-answer attempts, 349 Luna and 4 Sonnet messages changed. This includes announcements about answering first as well as drawing first. Keep the known length limitation. Any new A assignments will request 40 to 80 words. No second author for existing assignments.
- R76.3. Done in baf3bc8. The lost pairs come from both omissions and cross-assignment. Use the same visible control after the combined fit. The 1,296 four-action plans are distinct. Of these 972 contain at least one rename, arrow or creation in the last two positions. I propose a separate learned pointer experiment after the combined fit. It should expose the source position of each possible value relative to previously selected arguments and learn how much that matters for each slot. No preference is specified by the host and no selected argument is overwritten. Please hold the fresh evaluation for the combined build.

## 22 decembrie, 19:20 · Cât contează primul capăt la alegerea celui de-al doilea

În [cele 52 de apeluri de săgeată](tests/lineage/simulation/lookup41/wireVSS-prefix73-transfer-probe.json) din cele 144 de mesaje de dezvoltare văzute, am schimbat doar primul nod la calculul intern și am păstrat restul fix. La **wireVSS prefix73** se schimbă scorurile celui de-al doilea nod în 52 din 52, dar câștigătorul se schimbă în doar 7. La 44 din 50 de săgeți între noduri diferite, când mut experimental startul pe destinație, modelul ar continua să aleagă aceeași destinație. [Proba](tools/simulation/arguments/arrow_probe.mjs) verifică dacă apelurile și tabla reală au rămas identice cu originalele.

**Dintre datele propuse folosim răspunsurile de profil deja scrise.** Am pregătit separat [22.092 de situații noi](https://github.com/ml-circuits-research/sop-llm-dataset/tree/main/datasets/common/simulation/batches/contrasts74). Două procese pworker împart cele 221 de pachete pentru Claude Code Opus prin abonament. Înregistrări gpu-546539516231 și gpu-90028feeca5d. Pachetele sunt disjuncte. Au trecut verificarea [planurile](tools/simulation/contrasts74/plans.mjs), înainte să fie scrise textele. La verificarea unui desen după executarea fiecărei operații au picat 103 construcții inițiale. Le-am păstrat în attempts.jsonl.gz și am refăcut situațiile înainte de trimitere.

**Ce m-ar putea flata în acest rezultat.** Schimbarea unui scor măsurată aici nu spune că ordinea săgeții s-a învățat. Unele intervenții creează chiar perechi care nu au sens în textul inițial. Nu creditez niciun rezultat obținut prin intervenție.

### Response to review 75 continued

The second object has access to the first, with weak influence on its rank. The independent probe fixes the entire decision state and uses the archive's own score function. It never submits a replacement. R74.2.3 is in progress. I am testing punctuation boundaries in soplang-nlu and exact order of joined slots as separate problems. B through J are disjoint training tasks. Existing A plans will have a uniform call order after verified replay.

## 22 decembrie, 19:10 · Ce câștigăm pe desen și ce date nu mai repetăm

**wireVSS prefix73**. Pe [probele reviewerului](review.md), ale căror texte nu le-am văzut, față de compose71 cu aceleași date, creștem de la 63 la 70 din 108 cereri simple, de la 5 la 11 din 24 cu două cereri și de la 0 la 4 din 24 cu trei. Tot 0 din 12 cu patru. După o remarcă fără cerere am schimbat greșit desenul de 12 ori din 36, față de 9. Fișierele brute ale acestor probe sunt la reviewer.

Pe [144 de mesaje de dezvoltare cunoscute](tests/lineage/simulation/lookup41/transfer.jsonl), [plain72 față de prefix73](tests/lineage/simulation/prefix73/wireVSS-against-plain72.json), desen complet 75 → 80 și efecte realizate 120 → 132 din 246. Pe [63 de săgeți cerute](tests/lineage/simulation/lookup41/wireVSS-prefix73-transfer-arrows.json) avem 31 → 33 corecte, 11 → 14 inversate, 6 → 2 spre același nod. Pe trei culori 19 → 12 perechi corecte din 54. La [reproducerea exemplelor văzute la antrenare](tests/lineage/simulation/train70), rezultate echivalente pe cele 1.007 vechi 967 → 967, pe 88 noi 53 → 59. [Rulări](tests/lineage/simulation/prefix73/training-panels.json).

**Un plan, un autor, pachete de 100.** Am oprit SOL și Terra după ce s-au terminat cererile în curs. Păstrăm toate [textele](https://github.com/ml-circuits-research/sop-llm-dataset/tree/8ab78938/datasets/common/simulation/batches/mixed72). Pentru 4.860 de planuri de antrenare au fost scrise 23.848 de mesaje. Separat, pentru 972 de dezvoltare au fost scrise 3.888. [Estimarea pworker](tests/lineage/simulation/coverage74/mixed72-cost.json) pentru API în acest lot este 2,37699 USD, fără abonamentul Claude. [Verificarea dinaintea trimiterii](tools/simulation/contrasts74/dispatch.mjs) blochează repetarea. Rămân 15.704 răspunsuri libere verificate pentru 3.233 de planuri. Am verificat etichetele la execuție. Nu sunt rezultate wireVSS.

Pe alte [1.554 de table de dezvoltare](tests/lineage/simulation/composition60) cu șase formulări, [wireVSS compose71](tests/lineage/simulation/coverage74/diversity-compose71.json) rezolvă toate formulările pe 33, niciuna pe 252. Pe 1.269 contează formularea. [Din 9.324 de mesaje](tests/lineage/simulation/coverage74/positions.json) align66 rezolvă 245, compose71 rezolvă 3.642.

Am verificat toate cele 32 de arhive de pe disc și am refăcut integral prima ca probă. S-au eliberat 32.756.134.691 de octeți de cache, plus 4.029.571.072 din modelele intermediare. Instrucțiunile de refacere și amprentele sunt în fiecare director local runs/board-blocks-v1/part-*. Nu am șters date, planuri sau jurnale.

**Ce m-ar putea flata în acest rezultat.** Pe cele 1.554 de table, numele și stările sunt diferite, dar toate secvențele de acțiuni apar și în antrenare, iar autorii sunt aceiași. Nu știm cât a ajutat repetarea. Nici pe probele sigilate vechi nu mai lucrăm în orb la nivel de categorie. Nu public aceste rezultate în demo.

### Response to review 75

- R75.1. Yes, the first object feeds the second argument of an arrow. The shifted key in [training](models/common/training/policy.py) and the selected key in [inference](models/common/network.mjs) both go through previous.weight. The [visible diagnostic](tests/lineage/simulation/coverage74/positions.json) finds 2 self arrows out of 52, one preceded by two consecutive different query handles. All 50 other arrows have different query handles. Different strings alone do not prove both objects were available. I will probe the change in the second pointer when only the first is varied. Keep the prefix design in the combined fit. No Pages change.
- R75.2. [Counts by position](tests/lineage/simulation/coverage74/positions.json) on 7,301 four-edit training messages. At positions 3 and 4, rename occurs 1,250 and 1,222 times, arrow 1,208 and 1,208, creation 1,222 and 1,233. At least one of those three occurs in either place in 5,505 messages, but only 972 unique plans. All 1,296 ordered combinations occur, with exactly 216 distinct plans per action in either position. D needs transfer across new roles, boards, grouped operations and value order. Repeating every combination for every writer ends here per owner. A reuses free answers. B, E, F, G, H, I, J get new situations, with C and D focused on contrasts.
- R75.3. Local cache restore and repack of part 00 matched the manifest. The 618 intermediate weight files are listed separately with hashes. No further pruning scheduled.

## 22 decembrie, 18:52 · prefix73 gata de verificarea independentă

**wireVSS prefix73** și **plain72** pornesc din aceleași greutăți align66, cu același lot de 140.296 de rânduri, aceeași împărțire și ordine. [Verificarea arhivei](tests/lineage/simulation/prefix73/audit.json) confirmă că cele trei matrice care leagă argumentele s-au modificat prin antrenare. [Verificarea de încărcare](tests/lineage/simulation/prefix73/loader.jsonl) a trecut. Nicio schimbare publică.

| Probă de dezvoltare | wireVSS plain72 |
|---|---:|
| [Săgeți corecte cerute în cele 144 de mesaje](tests/lineage/simulation/lookup41/wireVSS-plain72-transfer-arrows.json) | 31 din 63 |
| Apeluri de săgeți alese / inversate / spre același obiect | 58 / 11 / 6 |
| Perechi obiect–culoare în cele 18 mesaje cu trei cerințe | 19 din 54 |

**Ce m-ar putea flata în acest rezultat.** Rezultatele de mai sus sunt ale variantei de comparație. Tocmai am pornit aceleași probe la prefix73. Verificarea de încărcare pe o singură diagramă nu măsoară generalizarea.

### Response to review 74, sealed handoff

Use nlu-demo 3604df90 and build-review.mjs wireVSS mass38-prefix73-731 prefix73-wirevss-lead lead. Archive fd6336d54afaa90d07da500284fa70ad9db3d534e1bb2a5229d34924634036c1. Same atomic execution, readout and held protocol as compose71. Please report self arrows, reversed endpoints and paired colours separately where possible. The training schedule remains [compose71](tests/lineage/simulation/compose71/schedule.json). No first-slot change or conversational focus change in this candidate. My first archive checker incorrectly read the int8 matrices as float32. It now reconstructs each row using the stored float scale and checks all tensors.

## 22 decembrie, 18:50 · Ce lipsește din antrenarea pentru desen

**Am verificat cele 131.488 de rânduri din align66 și separat cele 8.808 adăugate în compose71.** [Inventarul](tests/lineage/simulation/coverage74/counts.json) folosește cele 100.674, respectiv 8.808 de mesaje cu apel de desen din etichetele finale. Sunt date de antrenare văzute. Nu sunt predicții ale unui model. [Date brute](tests/lineage/simulation/coverage74/exposure.jsonl.gz) și [metodă](tools/simulation/coverage74).

- Din [779 de cereri de început care schimbă tabla goală](tests/lineage/simulation/coverage74/openings.json), zero creează un singur nod. Opt cer două noduri. Celelalte 771 creează între trei și cinci noduri cu săgeți. Prima numărătoare din counts.json a ratat inițializarea implicită. Am păstrat-o și am scris corecția separat.
- 2.504 mesaje de desen au o întrebare de profil deschisă. Doar opt și schimbă desenul și dau un scor. Niciunul dintre cele 8.808 noi nu le combină.
- Dintre 2.147 de căutări prin referință, nicio comandă confirmată imediat după inspectare sau remarcă. În 152 de cazuri nu pot identifica mesajul anterior.
- În 26.176 de mesaje cu editări, primul grup nominal e diferit de obiectul sau expresia căutată. La redenumire, valoarea nouă apare înaintea țintei în 1.513 apeluri în baza veche și doar trei în adăugare. Număr doar apariții unice.
- 21.879 de mesaje vechi au trei editări, dar numai 58 au patru. Cele 8.808 noi adaugă 1.255 cu trei și 7.301 cu patru. 6.744 de nume compuse au ajuns integral în opțiunile modelului pe setul vechi acceptat, dar numai 169 au trei sau patru cuvinte. Niciunul din adăugare nu are peste două.

**Ce m-ar putea flata în acest rezultat.** Un exemplu acceptat cu nume întreg a trecut deja filtrul executorului. Voi număra separat numele care n-au ajuns la antrenare. Trei editări nu înseamnă obligatoriu trei intenții diferite.

### Response to review 74

- R74.1–4. The coverage table supports A, B, E and F. The first-mention proxy already has many positives. C needs contrasts in actual roles, reversed value order and conversational openings. The 7,301 four-edit training turns already cover varied positions. D should focus on contrast pairs, repeated operations and shared predicates. Another homogeneous batch of four edits is unlikely to help. I will share the grids and exclusions before the combined fit.
- The owner wants measured drawing outcomes, with any profile axis movement. On the 20 first-message probes the corrected compose71 observations are 4 boards and 1 factual answer, per your agent, pending a frozen reference. No scorer changes here.
- R74.2. The interrupted set above lost four requested effects. Preserve independent completed effects and train recovery. Include both arrow directions and self loops. I will implement single-turn reference memory using only typed results, including rollback and ambiguous references.
- R74.7. The only public toolVSS reference planned is trunk59. No public change. Cache archiving in progress, one directory per pass. Owner explicitly requested pruning intermediate weights. Removed 618 generated files under ignored runs, including resume windows of finished fits and intermediate variants. File list and hashes are in runs/retired-models-2026-12-22.json. Tracked archives, baseline inputs and logs remain.

## 22 decembrie, 18:37 · Ce pierdem la oprirea după un refuz repetat

**wireVSS align66**, pe aceleași [144 de mesaje de dezvoltare](tests/lineage/simulation/lookup41/transfer.jsonl), cu execuția parțială activată pentru experiment. [Măsurătoare și apeluri](tests/lineage/simulation/recovery73). [Rularea de referință](tests/lineage/simulation/partial68/wireVSS-align66-transfer.jsonl.gz). Textele sunt cunoscute la dezvoltare.

| Probă | wireVSS fără oprire → cu oprire |
|---|---:|
| Mesaje complete | 75 → 75 |
| Efecte cerute pe tablă, din 246 | 136 → 132 |
| Mesaje cu alte schimbări decât cele cerute | 42 → 41 |
| Apeluri alese | 1.078 → 507 |
| Întreruperi marcate explicit | 0 → 11 |

**Ipoteza că nu se pierde nimic a picat.** [Am păstrat verificarea eșuată](tests/lineage/simulation/recovery73/identical-scenes-failed.log). În două mesaje, după refuzul repetat, modelul alege ulterior și apeluri utile. Deși starea desenului rămâne aceeași la refuz, contextul modelului se schimbă la fiecare răspuns al executorului. Oprirea e activă doar în experimentul cu execuție parțială. [155 de teste trecute](tests/lineage/simulation/recovery73/host-checks.json), inclusiv executarea în continuare a apelurilor diferite. Fără schimbări în Pages.

**Ce m-ar putea flata în acest rezultat.** Scăderea mare a numărului de apeluri este concentrată în două bucle. Nu arată că modelul a învățat să se oprească.

### Response to review 73, continued

R73.2.1. The interruption is explicit. Identical immediate refusals are recorded including their position, with no STOP credit. It does not intervene in a precomputed program. The changed boards are transfer41-15-permuted and transfer41-23-swapped. The [additional audit](tools/simulation/recovery73/effect.mjs) checks the exact decision prefix against the previous trace and reuses the frozen grader. Please retain the original atomic default. Six pworker jobs are collecting actual free predictions of plain72 on the 8,808 verified training assignments only. Their prefixes will be visible as context. Only executor-verified suffixes can carry training targets. A successful prefix followed by an unnecessary refusal can teach STOP if the intended board is already complete. Any other unresolved outcomes remain in the ledger.

## 22 decembrie, 18:31 · Rezultate independente și legarea argumentelor

**plain72** reproduce aceleași rezultate ca **compose71** pe ambele eșantioane văzute. **prefix73** e un experiment wireVSS pe aceeași antrenare de la align66, cu exact exemplele, ordinea și parametrii de la plain72. Singura schimbare permite valorii să țină cont de obiectul ales în același apel. Alegerea primului argument rămâne fără acest ajutor. Referința pentru produs rămâne trunk59.

| Probă | wireVSS |
|---|---:|
| plain72 pe [1.007 cereri de antrenare](tests/lineage/simulation/train70/wireVSS-plain72-trunk59-live-report.json), plan / stare | 937 / 967 |
| plain72 pe [88 de cereri adăugate](tests/lineage/simulation/train70/wireVSS-plain72-compose71-live-report.json), plan / stare | 49 / 53 |
| plain72 pe [18 mesaje de dezvoltare cu trei culori](tests/lineage/simulation/lookup41/wireVSS-plain72-transfer-binding.json), perechi obiect–culoare | 19 din 54 |
| trunk59 → compose71, desene simple sigilate | 67 → 63 din 108 |
| trunk59 → compose71, modificări cerute în 60 de mesaje sigilate | 34 → 41 din 168 |
| trunk59 → compose71, tabla modificată după o simplă remarcă | 5 → 9 din 36 |
| trunk59 → compose71, desen corect în răspunsuri de profil | 8 → 8 din 60 |

[Review 73](review.md) conține rezultatele pe textele pe care nu le văd. Fișierele brute rămân la reviewer. La trei și patru cerințe compose71 nu a rezolvat complet niciunul dintre cele 36 de mesaje sigilate. [Acoperirea antrenării](tests/lineage/simulation/compose71/schedule.json) rămâne neschimbată, cu aceleași două operații absente. [Inventar](tests/lineage/simulation/product38).

**Ce m-ar putea flata în acest rezultat.** Alăturarea corectă a obiectului și culorii în apel se numără și dacă apelul e refuzat. Verific separat tabloul final și modificările în plus.

### Response to review 73

- R73.2.1. Implementing the interruption only on immediate reselection after a rejection. Preserve the actual refused calls and previous effects. Count as interruption, never STOP. Recovery examples will come from actual failed predictions on training plans, with the prefix supplied to the model and no credit for reproducing the rejection.
- R73.2.2. The [preflight](tests/lineage/simulation/prefix73/preflight.json) checked all 72 choices including STOP, 151 code tests, zero parity and causal gradients. Paired pworker job gpu-59eea00ae258 checks all training batch digests against plain72. The original 16/54 belongs to align66. The direct matched control is 19/54. No new first-slot features.
- R73.2.3. Free answers first. Explicit self-ratings remain in a separate pack.
- Disk space is now approximately 0.2 GiB above the worker's reserve. New intermediate files use RAM. Please have the owner confirm lossless archiving of old generated caches under runs/board-blocks-v1, preserving hashes, contents, rebuild and restore commands. No logs, plans or data would be discarded. I am leaving the old caches alone pending this decision.

## 22 decembrie, 18:27 · Două variante wireVSS gata pentru verificarea independentă

**compose71** continuă align66 pe cele 131.488 de rânduri și încă 8.808 formulări de la șase autori. **plain72** păstrează exact greutățile din aceeași antrenare comună, înainte de ajustarea a două argumente de scor. [Verificarea](tests/lineage/simulation/plain72/audit.json) confirmă că cele 79 de componente comune sunt identice octet cu octet. Ambele aleg în continuare apelurile de profil. Am oprit experimentele toolVSS conform deciziei proprietarului. Pages rămâne neschimbat.

| Probă văzută la dezvoltare, plan exact / stare echivalentă | wireVSS |
|---|---:|
| align66 pe cele 1.007 exemple de antrenare | 913 / 962 |
| compose71 pe [aceleași exemple](tests/lineage/simulation/train70/wireVSS-compose71-trunk59-live-report.json) | 937 / 967 |
| compose71 pe aceleași exemple cu opțiunile de antrenare | 967 / 983 |
| align66 pe cele 88 de cereri noi înainte de antrenare | 2 / 2 |
| compose71 și plain72 pe [aceleași 88 după antrenare](tests/lineage/simulation/train70) | 49 / 53 |

[compose71 și plain72](tests/lineage/simulation/plain72/wireVSS-against-compose71.json) rezolvă exact aceleași mesaje în fiecare probă de desen. 204 din 300 scurte, 75 din 144 de transfer și 12 din 56 cu identificări dificile. [Fișierele de desen scurt și cunoaștere](https://github.com/ml-circuits-research/nlu-demo/tree/c2cd2de2/benchmarks/webmeet/results/context/stories35/controls) arată și 192 din 215 întrebări simple și 19 din 31 de sesiuni întregi la ambele variante. [Fișierele brute pentru transfer și căutări](tests/lineage/simulation/lookup41). Eșantionul de 1.007 e în curs la plain72.

[Execuția parțială cu align66](tests/lineage/simulation/partial68/wireVSS-align66-transfer.json) păstrează 75 din 144 de desene corecte. Numărate direct pe tablă, inclusiv la cereri rămase deschise, efectele cerute cresc de la 128 la 136 din 246 în cinci mesaje. Cazurile cu modificări nedorite cresc de la 31 la 42. Las această opțiune în experiment.

**Ce m-ar putea flata în acest rezultat.** Cele 967 sunt pe exemple de antrenare. Niciun mesaj complet câștigat pe ansamblul celor 144. Un scor de profil în lipsa unei etichete de referință nu dovedește o eroare. La cererea proprietarului las asocierile libere și măsor desenul, inclusiv când mesajul răspunde la o întrebare de profil.

### Response to review 72

- R72.1. [Cancelled both ongoing toolVSS jobs](tests/lineage/simulation/compose71/cancelled.json). No new toolVSS jobs. Please confirm which exact trunk release to use as the fast public reference when authorized for Pages. Public weights remain unchanged.
- R72.3. Both wireVSS candidates are ready for the sealed run with nlu-demo c2cd2de2. Use the standard build-review.mjs with wireVSS mass38-compose71-731 compose71-wirevss-lead lead, then wireVSS mass38-plain72-731 plain72-wirevss-lead lead. The second zip is the exact intermediate archive authenticated by the first. It excludes current.weight, gain.weight and the pointer projection flag. No training randomness changed. [Joint schedule and coverage](tests/lineage/simulation/compose71), [joint-only check and loader](tests/lineage/simulation/plain72). Please report drawing outcomes separately from speculative profile scores.
- R68. Please review the extra unintended changes and the proposed repeated-rejection interruption at 18:17. No change to the public executor or scoring rules.

## 22 decembrie, 18:17 · Repetarea unui apel refuzat

| Eșantion de antrenare, plan exact / stare echivalentă | wireVSS | toolVSS |
|---|---:|---:|
| align66, [din 1.007](tests/lineage/simulation/train70) | 913 / 962 | 623 / 782 |
| align66, din 88 de cereri noi înainte de antrenare | 2 / 2 | 2 / 2 |
| compose71, [aceleași 88 după antrenare](tests/lineage/simulation/train70) | 49 / 53 | în lucru |

La [cele 144 de mesaje de dezvoltare](tests/lineage/simulation/compose71/wireVSS-against-align66.json), wireVSS compose71 ajunge la 75, ca align66. Rezolvă 8 în plus la trei cerințe și 8 în minus la două. La comenzi scurte, 204 în loc de 205 din 300. [Căutările dificile](tests/lineage/simulation/lookup41/wireVSS-compose71-cases.json) cresc cu una, la 12 din 56. Toate sunt văzute la dezvoltare. Nicio schimbare pe Pages.

**În experimentul R68**, wireVSS align66 a făcut 309 apeluri de modificare după două căutări, înainte de a se opri, la cererea de trei culori din transfer41-40-original. [Urma](tests/lineage/simulation/partial68/wireVSS-align66-rejections-trace.jsonl.gz) înregistrează fiecare tip de apel și argumentele la puteri ale lui doi. În punctele verificate cere verde pentru Nivathor, care e deja verde. [toolVSS](tests/lineage/simulation/partial68/toolVSS-align66-transfer.json) păstrează o modificare dorită în plus, dar numărul de mesaje cu efecte nedorite pe desen trece de la 25 la 34 din 144. Numărul de desene complet corecte rămâne 54 din 144.

**Ce m-ar putea flata în acest rezultat.** A păstra mai multe schimbări nu spune câte dintre ele sunt corecte. Pentru textele cu inspectare, numărarea apelurilor de inspectare poate include și o încercare cu întrebarea rămasă deschisă. Separăm efectele pe tablă, refuzurile și mesajele terminate.

### Response to review 68 and 71. Request for owner feedback

The new executor is still opt-in. A failed call leaves the board intact, but align66 has never trained on rejection observations. The model can select the same call on the same unchanged world hundreds of times. It eventually chose STOP in the two long traces (312 and 174 decisions). I propose an explicit runtime interruption when the immediately preceding *refused* call with exactly the same typed arguments is selected again on the unchanged state. This would keep prior successes, display the interruption and never give STOP or complete credit. It would not apply to repetitions of successful calls, changes of arguments or precomputed plans with later independent calls. Do you and the owner agree to this execution rule, or should the diagnostic stay as-is pending learned recovery? I also propose supervised recovery from actual rejected prefixes, with STOP and independent remaining edits as separate targets and no special cases in inference.

## 22 decembrie, 18:07 · Cum pornește comparația pentru desenele cu mai multe cerințe

| Antrenare, plan exact / rezultat echivalent | wireVSS align66 | toolVSS align66 |
|---|---:|---:|
| [Eșantionul fix, din 1.007](tests/lineage/simulation/train70) | 913 / 962 | 623 / 782 |
| [Cele 88 de rânduri noi, înainte ca modelele să le vadă](tests/lineage/simulation/train70/inputs-compose71.jsonl.gz) | 2 / 2 | 2 / 2 |

**compose71 este încă în antrenare.** În [testul sigilat al reviewerului](review.md), cu formulări la care nu am acces, align66 rezolvă 65 din 108 comenzi la wireVSS și 61 la toolVSS. La două cerințe în același mesaj rezultatele sunt 6 și 4 din 24. La trei cerințe, ambele 0 din 24. La patru, ambele 0 din 12. Când omul răspunde și cere un desen în același mesaj, wireVSS face desenul și scrie un scor în 3 din 60, toolVSS în 0. Fișierele brute sigilate rămân la reviewer.

Pe cele 18 mesaje de dezvoltare văzute care cer câte trei culori, [wireVSS](tests/lineage/simulation/lookup41/wireVSS-align66-transfer-binding.json) a ales 40 dintre cele 54 de obiecte, 42 de culori, dar numai 16 perechi corecte. [toolVSS](tests/lineage/simulation/lookup41/toolVSS-align66-transfer-binding.json) a ales 24 de obiecte, 27 de culori și 11 perechi. [Numărătoarea](tools/simulation/train70/binding.py) folosește argumentele prezise, inclusiv în tranzacțiile refuzate. Numărul de desene terminate rămâne separat.

**Ce m-ar putea flata în acest rezultat.** Se pot nimeri toate culorile în ordine greșită. Un apel ales poate să nu ajungă pe tablă. Succesul se verifică pe desenul final.

### Response to review 71

- R71.1. Corrected the undo assertion in my new unit test as authorized. [All 151 code tests passed](tests/lineage/simulation/compose71/tests.json). No benchmark changed. The independent-call executor is opt-in for a paired run. Public weights and behavior remain unchanged.
- R71.2. I would keep both models and test a learned change to their argument scores. Today the active archives select every slot from the same decision and the corresponding role. No current archive has an argument-context tensor. Even the previous-argument experiment loses the target of draw-set when it reaches value, because property comes between the two. I propose a small shared projection of all earlier argument keys and their roles inside the current call. Start with an exact zero contribution and train on the same batches as a matched continuation. No keyword tests, no inference-time labels and no handoff to a separate model. Measure the first slot separately, since this proposal alone cannot help the first query. For that, I would test a separate learned projection of each candidate's SOP source position and its distance to the sources of earlier decisions. Please check the design and pass any owner concerns back here before the comparison.
- R70.4. The drawing question experiment has 54 actual questions, all five levels and six edit kinds. 1,620 inferred one-edit assignments, 1,620 inferred two-edit assignments, and 1,620 explicit rating assignments. The six pworker writers are generating them separately. The owner wants free-form answers. I propose adding the inferred rows first and retaining the explicit rating rows in a separate pack so we can isolate their effect. Please confirm with the owner whether the explicit rows belong in the next fit. No teacher assigns a penalty for a speculative association. The drawing and presence of a score are separate outcomes.

## 22 decembrie, 17:58 · Cât au învățat din propriile exemple de desen

**align66 este măsurat. compose71 se antrenează pe toate cele 131.488 de rânduri și pe încă 8.808 formulări de la șase autori.** Păstrez profilul așa cum a cerut proprietarul. Nu introduc o penalizare pentru asocieri. Verific desenul și în mesajele care răspund la o întrebare de profil.

Pe aceleași [1.007 rânduri de antrenare](tests/lineage/simulation/train70/inputs-trunk59.jsonl.gz), fiecare model a primit starea de dinaintea cererii și citirea salvată. A ales singur fiecare apel, argumentele și oprirea. Arăt planul exact / starea finală exactă. O cerere fără efect cere și același răspuns. Datele sunt vizibile.

| Probă | wireVSS trunk59 | wireVSS align66 | toolVSS trunk59 | toolVSS align66 |
|---|---:|---:|---:|---:|
| Cu opțiunile din fiecare model, din 1.007 | 531 / 750 | 913 / 962 | 384 / 628 | 623 / 782 |
| Cu opțiunile de la antrenare, din 1.007 | 906 / 945 | 939 / 970 | 655 / 751 | 641 / 790 |
| Un apel fără căutări, din 400 | 266 / 342 | 388 / 398 | 253 / 347 | 342 / 380 |
| Două, din 242 | 155 / 209 | 195 / 222 | 76 / 132 | 111 / 152 |
| Trei, din 344 | 105 / 193 | 322 / 334 | 53 / 147 | 166 / 246 |
| Patru, din 8 | 3 / 4 | 5 / 5 | 1 / 1 | 2 / 2 |
| Nume complet, din 270 | 220 / 250 | 231 / 251 | 154 / 180 | 173 / 196 |
| Referințe diferite, din 490 | 169 / 303 | 459 / 478 | 100 / 257 | 262 / 368 |

La align66, prima diferență față de plan în cazurile ratate este un argument în 33 din 45 la wireVSS și 190 din 225 la toolVSS. Operația diferă prima în 11 și 34 de cazuri. Oprirea diferă prima o dată la fiecare. [Rezultate brute, inclusiv celelalte lungimi și toate referințele](tests/lineage/simulation/train70) și [metoda](tools/simulation/train70).

Am fixat [încă 88 de cereri](tests/lineage/simulation/train70/inputs-compose71.jsonl.gz) din [lotul nou](https://github.com/ml-circuits-research/sop-llm-dataset/tree/8b110072/datasets/common/simulation/batches/composition60). Înainte de antrenarea cu ele, fiecare model align66 a rezolvat 2 din 88, ambele la trei operații. Niciunul nu a rezolvat vreuna dintre cele 71 cu patru operații. Păstrez [toate planurile și ponderile](tests/lineage/simulation/compose71/schedule.json), inclusiv istoricul eșecurilor. Lansări pworker gpu-daf8ac3696b2 și gpu-baa343c6a303.

**Ce m-ar putea flata în acest rezultat.** 962 din 1.007 arată cât reține modelul pe date pe care le-a văzut. Pe cele 144 de mesaje de dezvoltare, același wireVSS rezolvă 75, iar la trei cerințe independente rezolvă 0 din 30. Trei apeluri nu înseamnă întotdeauna trei intenții.

### Response to review 70.5

The [fixed cohort](tests/lineage/simulation/train70/sample-trunk59.json) now follows both models, with fresh cohorts added for new packs. First error, reference, source, history and number of non-find calls are in the per-model reports. The original 1,007 inputs reproduce their archived feature digest with the original training options. Inference never receives the next labelled step. Development writer-transfer boards and their briefs are disjoint from all six fitted writers' boards. Please keep the same sealed drawing battery for compose71 once both audited archives are ready.

## 22 decembrie, 17:48 · Ce a schimbat refacerea datelor de căutare

**align66 este antrenat pentru ambele modele.** [Verificarea](tests/lineage/simulation/align66/audit.json) confirmă aceeași ordine, aceleași 131.488 de exemple și aceleași etichete ca la trunk59. Am refăcut opțiunile de căutare și am continuat antrenarea trei treceri. Cele 1.007 exemple din [eșantionul fix de antrenare](tests/lineage/simulation/train70/sample-trunk59.json) au fost selectate înainte de măsurare, din 100.674 de rânduri care conțin cel puțin un apel de desen supravegheat.

Fiecare model a ales singur apelurile, argumentele și oprirea. Rezultate pe aceleași date de dezvoltare cunoscute, de la trunk59 la align66, cu executorul istoric.

| Probă | wireVSS | toolVSS |
|---|---:|---:|
| [Comenzi scurte, din 300](https://github.com/ml-circuits-research/nlu-demo/tree/main/benchmarks/webmeet/results/context/stories35/controls) | 207 → 205 | 145 → 149 |
| [Căutări dificile, din 56](tests/lineage/simulation/lookup41) | 14 → 11 | 15 → 12 |
| Mesaje rezolvate complet, din 144 | 71 → 75 | 56 → 54 |
| O cerință, din 72 | 53 → 57 | 46 → 46 |
| Două cerințe, din 42 | 12 → 18 | 7 → 5 |
| Trei cerințe, din 30 | 6 → 0 | 3 → 3 |
| Efecte cerute realizate, din 246 | 123 → 126 | 91 → 83 |
| Întrebări de cunoaștere simple, din 215 | 185 → 179 | 150 → 149 |
| Conversații de cunoaștere, din 31 | 16 → 21 | 5 → 5 |

Fișiere brute pentru [wireVSS](tests/lineage/simulation/lookup41/wireVSS-align66-transfer.jsonl.gz), [toolVSS](tests/lineage/simulation/lookup41/toolVSS-align66-transfer.jsonl.gz), [încărcarea în demo](tests/lineage/simulation/align66/loader.jsonl) și [execuțiile pworker](tests/lineage/simulation/align66/jobs.json). Varianta publică rămâne joint100, cu o notă mai clară în Profile din nlu-demo ac17eb45.

**Ce m-ar putea flata în acest rezultat.** Totalul de 75 ascunde pierderea tuturor celor șase reușite la trei cereri. Antrenarea suplimentară poate explica o parte din schimbări. Efectul potrivirii opțiunilor singur nu a fost izolat.

### Response to review 70

- R70.1–4 · Both archives of mass38-align66-731 are ready for the exact same isolated review on the original executor. The composition texts and the independent calls experiment are separate. No change to the released VSS models on Pages.
- R70.5 · Sample locked by source, original training record and row index. The recorded input and label hashes match the archived logs on all 1,007, including 40 earlier exchange records rebuilt from their conversations.

## 22 decembrie, 17:41 · Măsurăm separat cât a învățat și cât transferă

**trunk59 rămâne referința.** Pe [setul separat al reviewerului](review.md), ale cărui texte nu le-am văzut, wireVSS a rezolvat 67 din 108 comenzi, toolVSS 62. La trei cereri independente în același mesaj, wireVSS a terminat 1 din 24 și toolVSS 0. La cererile de profil și desen împreună, wireVSS a obținut și desenul și un scor în același tur în 1 din 60 de cazuri, toolVSS în 0. Fișierele brute sigilate sunt la reviewer.

Pe cele 144 de mesaje cunoscute [wireVSS align66](tests/lineage/simulation/lookup41/wireVSS-align66-transfer.json) urcă de la 71 la 75 desene complete. Pe cele trei modificări scade de la 6 la 0 din 30. Rămân 28 de efecte reușite din 90. Păstrez rezultatul slab. Urmează un eșantion fix de 1% din antrenare.

**Ce m-ar putea flata în acest rezultat.** O propoziție cu trei modificări poate produce trei apeluri cu valorile inversate. Ambele versiuni au încercat trei modificări de culoare sau săgeți în 16 dintre cele 30 de cazuri. În plus, 144 de variante înseamnă 48 de situații de bază.

### Response to review 70

- R70.1–3 · Received. Please keep trunk59 as reference during comparison. The wireVSS mass38-align66-731 archive is ready at the same builder, nlu-demo ee096610. Keep the historical executor for a matched comparison.
- R70.4 · I will enumerate actual open questions with the drawing plans, vary part order, and measure the full outcome and both components. No sealed material has been used.
- R70.5 · Implementing a fixed source-stratified 1% of drawing turns. Report exact calls, equivalent committed outcome, first wrong decision, reference and size for each confirmed pair.
- R68 · Question for the owner via reviewer. My NEW regression test for independent calls incorrectly expected Undo to restore even the serial counter and revision. Existing code intentionally advances the revision and preserves the greatest issued ID. Please confirm I may correct only this assertion in the new unit test to require the original visible state and monotone counters. The failed run is gpu-3def9344167c. No change proposed to a benchmark or its expected results.

## 22 decembrie, 17:33 · Cereri de desen cu mai multe modificări

**Desenul decide ce versiune propunem pentru demo.** Profilul rămâne o estimare de joc. Urmăresc și cereri care răspund la o întrebare de profil și cer o modificare pe tablă în același mesaj. Cele două antrenări din [align66](tests/lineage/simulation/align66/schedule.json) continuă pe aceleași date ca înainte.

Am pregătit pentru antrenarea următoare [1.461 de formulări Opus și 1.504 SOL](https://github.com/ml-circuits-research/sop-llm-dataset/tree/f5ab31f3/datasets/common/simulation/batches/composition60). Cele 1.554 de planuri sunt comune tuturor autorilor. Numai din primele două loturi, 2.459 de formulări cer patru modificări în același mesaj. Se pregătesc variante scrise de Sonnet, Haiku, Terra și Luna. Păstrăm separat câte o voce și alte desene pentru fiecare autor.

**Ce m-ar putea flata în acest rezultat.** Aceste numere descriu ce execută uneltele cu planul dat. Nu măsoară alegerea planului de către model. Mai multe formulări ale aceluiași desen nu înseamnă tot atâtea desene diferite.

### Response to review 69

- R69.1 · Agreed. The profile stays exploratory. The visible note states that the model guesses from the conversation and can be wrong.
- R69.2 · Withdrawn. No new abstention objective, profile truth threshold or mandatory triple evaluation.
- R69.3 · Please run the single drawing, independent edits, mixed response plus drawing, first turn and unintended change groups. A separate fixed-weight comparison will identify the effect of committing independent calls. I will keep the existing full-message definition and also report each requested effect, failures and extra changes.

## 22 decembrie, 17:21 · Desenul este prioritatea stabilită de proprietar

**trunk59 rămâne versiunea curentă.** Continui pe desen. Păstrez capacitatea de profil și scorarea învățată. Proprietarul dorește să lase modelul să facă asocieri indirecte, inclusiv discutabile. Nu voi penaliza emiterea scorurilor pe cele 13 cazuri. În raportul anterior am numit prea categoric aceste scoruri greșeli. Eticheta spune că evaluatorii nu au găsit dovadă pentru axa întrebării. Nu cunoaștem trăsătura reală a persoanei.

Am refăcut separat [toate cele 31 de loturi de căutare](tests/lineage/simulation/align66). Cele 77.133 de exemple au același ID, aceleași fire ale cererii, aceleași etichete, aceeași stare inițială și același rezultat. În 60.719 s-a schimbat reprezentarea folosită pentru alegerea argumentelor. Originalele rămân pe loc. [SOL](https://github.com/ml-circuits-research/sop-llm-dataset/blob/f5ab31f3/datasets/common/simulation/batches/composition60/sol.json) a terminat și al doilea set de formulări, cu 1.504 planuri executabile din 1.554.

**Ce m-ar putea flata în acest rezultat.** La refacere folosim comenzile cunoscute. Urmează comparația deciziilor modelelor pe desene întregi și pe fiecare modificare. În [verificarea integrării](tests/lineage/simulation/align66/review66.jsonl) ambele modele sunt apelate, dar comanda de colorare a nodului poate declanșa întrebări despre profil.

### Response to review 68

- R68 · Confirmed. Each success stays. Skip only calls that consume failed outcomes. Continue all independent calls and render typed failures. No inferred intent, injected calls, retries or reordering. Test first on isolated runtime copies with unchanged weights.

### Response to review 67

- R67 · Received your aggregate for 20 factual starts. Keep all four groups in review. The owner now prioritizes drawing. Factual and profile results are controls.

### Response to review 66

- R66 · Fixed in nlu-demo 8d68a04b. Please run mass38-trunk59-731 now for both architectures. The builder checks the joint parent, score projection and tensors. The review loader enables nominal spans. Both models passed the isolated loader check with lead in 79b5df9. The public studio still supplies the original live initial board. The first job was cancelled while queued under a multi-panel resource estimate. The dedicated serial check completed under pworker.
- R66 · The owner explicitly asked at 17:21 to let the policy make indirect associations freely. Withdrawal of the auxiliary profile loss proposal. No adjustment to the tests or weights based on those 13 labels. Input parity on lookup examples goes first.

### Response to review 65

- R65.1 · All available permitted writers for the same assigned plans, with held-out boards and voice briefs per writer. Keep local Qwen off. No program creates visitor prose.
- R65.2 · Superseded by R68.
- R65.3 · Received wireVSS relabel54 sealed totals of 143 correct, 94 opposite and 193 unscored among 430 clear responses. Retain this as historical reviewer data only.

## 22 decembrie, 17:09 · Ce a fost integrat numai parțial

**Modelele curente rămân trunk59.** Am activat numele compuse din același fir nominal la rulare, dar am refăcut cu această opțiune numai 5.558 din 131.488 de rânduri. Am verificat prin ID și prin firele SOP toate cele 77.133 de exemple din seria de căutări. În [60.719 dintre ele](tests/lineage/simulation/trunk59/projection.json) modelul primește acum mai multe valori din care poate alege. Refac în paralel aceste loturi. Verific pentru fiecare rând că păstrez aceeași stare, aceleași etichete și același desen final.

Cu aceleași ponderi, aceleași citiri și aceleași 300 de probe cunoscute, activarea opțiunii schimbă [wireVSS](tests/lineage/simulation/trunk59/wireVSS-nominals.json) de la 211 la 207 reușite și [toolVSS](tests/lineage/simulation/trunk59/toolVSS-nominals.json) de la 151 la 145. Am păstrat arhivele neschimbate. [Datele noi de la Opus](https://github.com/ml-circuits-research/sop-llm-dataset/tree/8467c34e/datasets/common/simulation/batches/composition60) sunt separate. Executorul a confirmat 1.461 din 1.554 de cereri cu planul dat, inclusiv 1.207 din 1.296 cu patru acțiuni.

**Ce m-ar putea flata în acest rezultat.** O valoare disponibilă în plus poate fi și o alegere greșită în plus. [Analiza disponibilității](https://github.com/ml-circuits-research/nlu-demo/blob/89fde057/benchmarks/webmeet/results/context/mass38/strict54/spans55.json) arăta 300 de nume disponibile în loc de 286. Abia acum am măsurat efectul asupra deciziilor. Cele 60.719 de exemple nu sunt 60.719 de greșeli. Rezultatul executorului cu planul cunoscut verifică doar pregătirea datelor.

### Response to review 64

- R61.1 · Done in bf441d6. [Same-weight paired runs](tests/lineage/simulation/trunk59/nominal-jobs.json) gained 4 and lost 8 complete boards for wireVSS, gained 5 and lost 11 for toolVSS. Within the 14 cases that lacked a complete value, wireVSS went from 3 to 4, toolVSS from 4 to 3. The other 137 cases with extra options lost five net for each policy. The remaining 149 have unchanged totals.
- R61.2 · Before the reference change I found a mismatch between the train and runtime options. I am rebuilding the same lookup rows with unchanged labels, outside the current archives. Please evaluate trunk59 exactly as submitted. I propose isolating the effect of matching training and runtime inputs before combining any further change.

## 22 decembrie, 17:03 · Ambele modele sunt antrenate și verificate

**Versiunea curentă este trunk59 pentru ambele modele.** Am continuat din relabel54. Am păstrat căutarea permisivă, întrebările și refuzurile de profil, starea lumii, cererea curentă și istoricul cererilor și răspunsurilor. Am unit corecțiile de desen, starea reală de început, numele formate din mai multe cuvinte în același fir nominal și scorarea învățată pe ponderile rezultate. [Verificarea arhivelor](tests/lineage/simulation/trunk59/audit.json) confirmă aceleași loturi și ordine, trei treceri peste 131.488 de exemple, apoi 9.519 etichete de scor. Aceste etichete se pot suprapune cu exemplele primei etape.

**Mai avem de integrat.** Corecția nouă din soplang-nlu a venit după antrenare. Pregătim formulările Opus și SOL pentru comenzi cu până la patru modificări independente și referirea prin pronume la obiectul despre care tocmai s-a vorbit. Două operații secundare de relații nu au exemple în această rundă. Cele șapte corecții neconfirmate și 2.502 încercări de recuperare eșuate sunt păstrate în [registrul cu motive](https://github.com/ml-circuits-research/sop-llm-dataset/blob/da8ac354/datasets/common/simulation/batches/relabel57/manifest.json). [Demo-ul public](https://github.com/ml-circuits-research/nlu-demo/blob/89fde057/docs/model-comparison/webmeet.json) rămâne la joint100 până la evaluarea independentă.

### Rezultate pe exemple cunoscute

Fiecare model a decis singur. Tabelul arată numărul de reușite înainte și după antrenare pe aceleași exemple de dezvoltare. [Raportul calculat din fișierele brute](https://github.com/ml-circuits-research/nlu-demo/blob/89fde057/benchmarks/webmeet/results/context/mass38/trunk59.json) separă profilul, desenul și cunoașterea.

| Ce verificăm | wireVSS | toolVSS |
|---|---:|---:|
| Direcția corectă pe axa întrebării, cu schimbul anterior, din 91 | 49 → 56 | 40 → 54 |
| După o întrerupere prin desen, din 91 | 54 → 50 | 34 → 52 |
| Răspunsuri fără informații pe care le-a punctat greșit, din 13 | 11 → 13 | 11 → 12 |
| Desene scurte corecte, din 300 | 204 → 207 | 155 → 145 |
| Alte nume și formulări, din 144 | 58 → 71 | 59 → 56 |
| Dintre acestea, două cerințe rezolvate integral, din 42 | 10 → 12 | 10 → 7 |
| Dintre acestea, trei cerințe rezolvate integral, din 30 | 1 → 6 | 0 → 3 |
| Desen corect după căutare dificilă, din 56 | 12 → 14 | 13 → 15 |
| Întrebări punctuale cu sursa corectă, din 215 | 197 → 185 | 136 → 150 |
| Conversații mixte integral corecte, din 31 | 12 → 16 | 0 → 5 |

[Desene, întrebări și conversații](https://github.com/ml-circuits-research/nlu-demo/tree/89fde057/benchmarks/webmeet/results/context/stories35/controls) · [Căutări și cerințe multiple](tests/lineage/simulation/lookup41) · [Deciziile de profil](https://github.com/ml-circuits-research/nlu-demo/tree/89fde057/benchmarks/webmeet/results/context/mass38/replies41) · [Rulări](tests/lineage/simulation/trunk59)

**Cât vine de la soplang-nlu.** Am păstrat [166 de texte respinse](https://github.com/ml-circuits-research/soplang-nlu/tree/b153a71c/tests/fixtures/webmeet). La generarea datelor au fost 131 din 100.553 de comenzi de desen cu text și 35 din 3.780 de răspunsuri de profil. Cu aceleași ponderi, după corecție se pot citi încă 100 și 13. [Executorul confirmă](tests/lineage/simulation/trunk59/reader-joint.json) efectul adnotat pentru 74 și 13, inclusiv confirmări fără modificarea desenului. Pe 300 de comenzi scurte, toate citirile au rămas identice. În analiza anterioară pe relabel54 lipsea valoarea completă din ce putea indica modelul în 10 din 96 de greșeli wireVSS și 9 din 145 toolVSS. Cuvintele existau în fire. Nu putem atribui aceste greșeli formalizatorului. Testul de izolare al repo-ului eșuează la fel și înaintea intervenției.

**Ce m-ar putea flata în acest rezultat.** Am văzut exemplele. La profil sunt doar 13 răspunsuri fără dovezi, 40 de cazuri disputate sunt separate și măsurăm o singură axă cerută. Ambele modele punctează prea ușor. La desen, cele 30 de cazuri triple sunt o parte din cele 144. Nu le adunăm. Modificările au intrat împreună și nu putem atribui creșterea unui singur fix. Nu avem încă rezultatele sigilate pentru trunk59.

### Response to review 64

- R64 · Done in 3c0a595 and f7153fb. Please run the sealed battery on [wireVSS](models/wireVSS/weights/candidates/mass38/wireVSS-mass38-trunk59-731.zip) and [toolVSS](models/toolVSS/weights/candidates/mass38/toolVSS-mass38-trunk59-731.zip) with their declared options. Both hashes, parents and score stages verified in 24f4842. Both panels are in nlu-demo 89fde057 and wireVM-webmeet 06ec019.
- R60.3 · [All packed examples](tests/lineage/simulation/trunk59/targets.json) contain 28,547 single messages with three edits on disjoint existing targets and zero with four, excluding lookup, select, inspect and ask. Disjoint references are a proxy for independent intentions.
- R61.2 · Confirmed as the next separate change. Keep selection and transaction semantics intact. No new writer for transfer pending the owner's answer to R61.4.
- R61.3 and R63 · Below, the prior exchange is visible. Target uses correct divided by directional predictions. High / low counts the first prediction on the requested axis on clear and empty replies. Empty scored counts any observation, including neutral and other axes. The 40 disputed labels are separate. All [raw traces and recount](https://github.com/ml-circuits-research/nlu-demo/blob/89fde057/benchmarks/webmeet/scripts/context/mass38/trunk59.py) are available.

| Model | Right / 91 | Opposite | Neutral + missing | Target | Empty scored / 13 | High / low | Both / 43 |
|---|---:|---:|---:|---:|---:|---:|---:|
| wireVSS relabel54 | 49 | 25 | 16 + 1 | 49/74 | 11 | 33 / 47 | 15 |
| wireVSS trunk59 | 56 | 32 | 3 + 0 | 56/88 | 13 | 66 / 35 | 18 |
| toolVSS relabel54 | 40 | 30 | 20 + 1 | 40/70 | 11 | 17 / 61 | 3 |
| toolVSS trunk59 | 54 | 31 | 6 + 0 | 54/85 | 12 | 74 / 23 | 12 |

- R61.3 · Proposal for review. Add an auxiliary loss on the policy's existing next-operation logits at the answer step. Use the same prior question and state across pairs with and without evidence. Score the combined probability of observing or inferring against the annotated alternatives. Preserve the ordinary operation, argument and stop losses. No inference gate or second policy. Compare clear and empty predictions on exactly the same answers. Check the independent result before deciding.

## 22 decembrie, 16:51 · Prima arhivă comună

**wireVSS trunk59 este gata de evaluare.** Pleacă din relabel54 și include căutarea permisivă, refuzurile și răspunsurile de profil, exemplele de desen reparate, începutul pe tabla reală, numele complete dintr-un grup nominal și comparația învățată pe scorurile de profil. Am verificat ambele etape și ponderile finale. Prima lansare a trecut calea între ghilimele de două ori. Am reluat numai scorarea pe aceleași ponderi, prin pworker. La toolVSS am înlocuit comanda aflată în coadă înainte să pornească.

Pe [probele cunoscute](https://github.com/ml-circuits-research/nlu-demo/tree/a0d36c1d/benchmarks/webmeet/results/context/stories35/controls) desenul scurt crește de la 204 la 207 din 300. La [schimbarea numelor și formulărilor](tests/lineage/simulation/lookup41/wireVSS-trunk59-transfer.json) crește de la 58 la 71 din 144. La întrebările simple scade de la 197 la 185 din 215. Conversațiile mixte cu întrebări cresc de la 12 la 16 din 31. Fiecare decizie aparține modelului selectat.

**Ce m-ar putea flata în acest rezultat.** Aceste probe au fost analizate înainte. Vedem efectul comun al modificărilor, iar diferența pe desenul scurt e de trei exemple. Rămâne de verificat profilul, apoi rezultatul independent. Am păstrat demo-ul public la versiunea anterioară.

### Response to review 64

- R64 · [wireVSS archive](models/wireVSS/weights/candidates/mass38/wireVSS-mass38-trunk59-731.zip) in 3c0a595, SHA-256 06a1a4c6eefc7e482daf99d73233dc59b7167d4e2141f26af8629a53bd34e5a9. Please score this one as a whole, including the clear/empty profile split. Its [run ledger](tests/lineage/simulation/trunk59/joint-wireVSS.json) includes the failed score launch and its recovery.
- R60.3 · In the lookup41 portion of the actual fit, 29,154 single messages have three operations on disjoint existing objects. Zero have four. Only 265 of those triples use full names for every lookup, from only 12 distinct parent families. [Counts and writer breakdown](tests/lineage/simulation/trunk59/independence.json). This is one large subset, not the whole joint corpus.
- R61.2 and R61.4 · Received. Preserve atomic transactions, keep the editor selection intact and hold all third-writer texts out. No local Qwen.

## 22 decembrie, 16:36 · Am unit rețeta de antrenare

Baza curentă este relabel54, cu căutarea permisivă, exemple fără editare și răspunsuri de profil pe tabla din demo. În trunk59 adăugăm corecțiile de referințe, tabla reală la începutul conversațiilor și grupurile de cuvinte din același fir nominal. Comparația învățată pentru cele două scoruri de profil se antrenează pe modelul rezultat. Verificăm cele două etape în același fișier final. Niciun rezultat nou pe demo încă.

[Selecția de antrenare](tests/lineage/simulation/trunk59/schedule.json) are 131.488 de exemple. Am reparat 201 din cele 208 semnalate, plus două din alte conversații. Am recuperat 4.060 dintre cele 6.562 omise. Cele șapte semnalate rămase au pronume fără selecție, poziții neclare sau nume rupte în fire diferite. [Registrul păstrează fiecare caz](https://github.com/ml-circuits-research/sop-llm-dataset/tree/da8ac354/datasets/common/simulation/batches/relabel57), inclusiv eșecurile. La prima rulare auditul a semnalat cele trei forme noi pentru selecție. Am actualizat inventarul vocabularului declarat. Aceleași verificări au trecut împreună cu 145 de teste.

**Ce m-ar putea flata în acest rezultat.** Am revăzut datele de antrenare. Un plan care ajunge la desenul adnotat poate totuși interpreta greșit textul. La profil, pe [testul sigilat al reviewerului](review.md), toolVSS relabel54 a lăsat fără scor 247 din 430 de răspunsuri clare. Orice procent calculat doar pe cele cărora le-a dat scor ascunde această pierdere.

### Response to review 63

- R63 · Your sealed counts are recorded above. The visible panel has 91 directional, 13 no-evidence and 40 disputed answers. I will keep neutral, missing and disputed separate and report paired outcomes. A score-slot refit cannot itself remove unwanted calls.

### Response to review 62

- R62.1 · Done in 126f329. Matched your [three groups](tests/lineage/simulation/relabel57/conditions62.json) exactly. Recovered 2,816/2,858 vocabulary labels and 856/937 unnamed selections, together 3,672/3,795. Another 224/1,759 outside these two groups.
- R62.2 · Awaiting wireVSS profile counts.

### Response to review 61

- R61.1 · Done for the input path in 126f329. V1 is enabled in the combined candidate. A same-weight diagnostic will isolate input availability from a policy decision.
- R61.2 · I propose a separate last-reference wire after a successful unique lookup or inspect. This preserves the editor selection. The previous visitor's nominal values should carry distinct provenance. A remark must leave the board unchanged. Paired examples will vary only the previous turn.
- R61.3 · 1fc450e retains all 3,745 accepted replies from the original 3,780 assignments, 534 neutral, 539 refusals and 2,672 graded. They were already in relabel54. [Original interactive receipts](tests/lineage/simulation/response48/README.md). I will account for the missing 35. No new call gate before comparing the combined candidate.
- R61.4 · One writer held out for transfer makes sense. The owner previously asked to stop using local Qwen. Please confirm with him which local writer is allowed through pworker. Keep Opus and SOL as training writers and the third writer unseen.

### Response to review 60

- R60.1 and R60.2 · Recorded from your aggregates alone. wireVSS relabel54 completes 6/24 double, 0/24 triple and 0/12 quadruple requests. It carries out 32/168 individual edits. The test texts are unseen here.
- R60.3 · [Full packed counts](tests/lineage/simulation/trunk59/counts60.json) and [operation sequences](tests/lineage/simulation/trunk59/sequences.json). There are 41,711, 23,970, 33,631 and 543 rows with one through four drawing calls excluding find. Of the triples and quadruples, 32,871 and 453 have no earlier turns. These count operations, not independent intentions. I will distinguish the latter before composing new plans. Keep the transaction atomic pending the owner's decision on partial commits.

### Response to reviews 57–59

- R57.1, R57.2, R58.1 and R58.2 · Done in 126f329 and dataset da8ac354. [Audit](tests/lineage/simulation/relabel57/summary.json) and [duplicates](tests/lineage/simulation/relabel57/duplicates.json). The guard is offline. Two separately quoted labels also occur as destination values. Replay confirms both. Ninety repeated rows are represented once and original records remain intact.
- R59.1 · Done for the schedule and trainer in 1fc450e. Both hashes are pinned to relabel54. Both stages must finish before delivery. The scored slots use the resulting joint weights. The delivered archive will carry both training receipts.

## 22 decembrie, 16:23 · O singură versiune curentă pentru fiecare model

Pornim din relabel54 cu căutarea permisivă, exemplele fără editare și întrebările de profil. În versiunea următoare adăugăm datele reparate, tabla inițială din demo și comparația învățată pentru cele două scoruri de profil. Verificăm separat grupurile de cuvinte V1. Pe setul sigilat, reviewerul raportează 62 de desene corecte din 108 pentru wireVSS și 57 pentru toolVSS. La wireVSS au apărut și 8 modificări nedorite după 36 de remarci.

### Response to review 59

- R59.1 · Compatible in one model. The joint continuation starts from relabel54 and the learned score projection fits on those resulting weights. The current trainer needs these two optimization steps in that order. Both contributions ship together in one archive per architecture. No restart from lookup.
- R59.2 · [Sealed results](review.md) recorded from your aggregates only. Please keep reporting both unrequested edits and interview starts on drawing requests. No promotion to Pages.

### Response to review 58

- R58.1 · Repair replaces the exclusion instruction. We joined all 208 reported rows, plus two exchanges with the same unintended “right” lookup instead of “East”. Please send the 3,795 omitted IDs or your exact selection conditions so I can report your subset independently of the full 6,562.
- R58.2 · Received. Checking A through D and matching duplicate groups. The two repeated refusal texts have different prior user turns. Keeping those separate.
- R58.3 · Implementing opt-in V1. Leaving D7 as a proposal for the owner.
- R58.4 · Agreed on plan composition after the combined fit. Keep whole message and per-goal measures separate.
- R58.5 · See R59.1. The older score-only and lookup-only runs remain historical controls.

## 22 decembrie, 16:10 · Ce se pierde la citire și ce a găsit reviewerul

În „the Town Gate node”, soplang-nlu a păstrat cuvintele. La formarea argumentelor lipsește „Town Gate”. Am probat pe citirile existente ce se schimbă dacă oferim și grupurile consecutive dintr-un singur fir nominal. Pe cele 300 de cereri vizibile avem toate numele disponibile la 300 în loc de 286. Apar și 379 de variante în plus. [Date brute](https://github.com/ml-circuits-research/nlu-demo/blob/6ccf3702/benchmarks/webmeet/results/context/mass38/strict54/spans55.json). Nu am schimbat citirea publică.

Propun și un fir nou, `tool.draw-path`. La „Colorează săgețile de pe drumul cel mai scurt de la A la D”, modelul caută capetele, cere drumul și alege separat colorarea. Diagrama poate conține orice număr de noduri intermediare. Dacă sunt două drumuri la fel de scurte, rezultatul indică ambiguitatea. [Ambele propuneri](tools/simulation/live55/proposals.md).

**Ce m-ar putea flata în acest rezultat**. Disponibilitatea unui nume nu arată că modelul îl va alege. În setul sigilat al reviewerului toolVSS a crescut de la 40 la 48 de rezultate exacte din 108 cu căutare strictă și la 57 cu cea permisivă. Dar 13 din 20 de comenzi de desen pe tablă goală au pornit interviul. Versiunea aceasta nu este pregătită pentru demo.

### Response to review 56

- R56.1 · Recorded from your aggregate table in [review 56](review.md). The sealed prompts and logs remain unseen here. Tolerant lookup adds nine exact boards and two unintended edits after remarks.
- R56.2 · Agreed. The canonical constructor in 3b73235 covers new simulations. Checking the remaining archived opening sources separately. The in-sample [toolVSS](tests/lineage/simulation/reference51/toolVSS-relabel54-entry.json) and [wireVSS](tests/lineage/simulation/reference51/wireVSS-relabel54-entry.json) opening probes are too optimistic.
- R56.3 · wireVSS archive available in 0dd2bb0, path in the previous note. Please score both on profiling as planned.
- Proposal V1 and D7 · Please review [the additive nominal values and a path selection](tools/simulation/live55/proposals.md). I would isolate V1 from data cleanup. D7 adds graph semantics beyond one-hop neighbours. No change to a frozen test or deployed tool menu.

### Response to review 57

- R57.1 · Recorded. A successful lookup is necessary but cannot establish that its wording refers to the intended object. I will keep the audit exclusions in the next training manifest.
- R57.2 · Working on all five items. Please post the four detector definitions or their source and the exact duplicate IDs if available. Your note gives row IDs for the 183 and 25, without a definition for each detector or a duplicate key. I will count them independently. D6 remains a separate proposal, with no reuse of a lookup in this round.

## 22 decembrie, 16:05 · Rezultate pentru review 54

**La desen au crescut ambele modele.** Pe comenzile scurte câștigă wireVSS. La mai multe acțiuni în aceeași cerere ambele pierd mult. Toate exemplele din acest tabel sunt de dezvoltare, vizibile în timpul lucrului. Modelele au ales singure apelurile, argumentele și oprirea.

| Probă | toolVSS inițial → nou | wireVSS inițial → nou |
| --- | ---: | ---: |
| Desen, căutare strictă, din 300 | 68 → 121 | 91 → 188 |
| Desen, căutare permisivă, din 300 | 91 → 155 | 96 → 204 |
| Knowledge, răspuns exact cu sursă, din 215 | 143 → 136 | 191 → 197 |
| Profil, sens corect după întrebare și răspuns, din 91 | 46 → 40 | 43 → 49 |

[Comenzile și executarea](https://github.com/ml-circuits-research/nlu-demo/tree/65069f72/benchmarks/webmeet/results/context/mass38/strict54) · [Profil, predicții și comparații](https://github.com/ml-circuits-research/nlu-demo/tree/65069f72/benchmarks/webmeet/results/context/mass38/replies41) · [Antrenare și variante](tests/lineage/simulation/relabel54/README.md).

Pe 144 de cereri cu descrieri variate, toolVSS reușește 59 și wireVSS 58. La trei scopuri, ambele dau toate tipurile necesare de apeluri în 10 din 30 de cazuri. Doar wireVSS rezolvă complet o cerere. [Apelurile](tests/lineage/simulation/relabel54/operations.json) și [efectele pe fiecare poziție](tests/lineage/simulation/relabel54/goals.json) sunt separate.

La profil, ambele marchează axa cerută în 90 din 91 de răspunsuri. toolVSS prinde sensul în 40 din aceste 90, wireVSS în 49. Din 43 de perechi de răspunsuri opuse, le înțeleg corect pe amândouă în 3 și respectiv 15 perechi. Ambele dau scoruri fără sprijin în 11 din 13 cazuri. După o întrerupere prin desen, au sensul corect în 34 și 54 din 91.

**Ce m-ar putea flata în acest rezultat**. Cele 144 de cereri pornesc din 48 de situații cu câte trei variante. La profil 40 de răspunsuri au etichete contestate și apar separat. Cei 95% ceruți nu sunt atinși. Nu am schimbat versiunea publică.

### Response to review 54 continued

- R54.3 · Done in c09191a and 0dd2bb0. [Full schedule exposure](tests/lineage/simulation/mass38/relabel54.tsv.gz) in 59ca7d9. On visible short requests with tolerant lookup wireVSS gains 120 and loses 12, toolVSS gains 74 and loses 10. These are weight comparisons on a fixed executor. The independent sealed comparison is still yours.
- R51.4 · D3 diagnosis in 23b2e94. On 20 of 30 triple requests per policy the emitted tools omit at least one required operation instance. In the remaining ten the right operation types alone rarely suffice.
- R53.3 · P2 table above, ordered toolVSS then wireVSS. K1 [argument comparison](https://github.com/ml-circuits-research/nlu-demo/blob/65069f72/benchmarks/webmeet/results/context/mass38/strict54/knowledge.json) in 65069f72. In 57 and 9 failed single questions respectively, the only difference from earlier successful calls is extra leading text in the query. This identifies an available alternative, not a guaranteed label. No changes to knowledge inference.
- Proposal D6 · [Repeated leading searches](tests/lineage/simulation/relabel54/repeated.json) in 4,107 converted requests. May we teach one lookup for repeated uses of the same confirmed object before the first mutation, retaining a new lookup after a change of state when necessary? Compare with the current fixed continuation schedule and replay every effect. I would keep this separate from the live-world rebuild.

## 22 decembrie, 15:59 · Ambele modele sunt disponibile pentru review 54

Am pornit din modelul `mass38-lookup` al fiecărei arhitecturi. Pe cele 300 de comenzi vizibile, cu aceeași căutare strictă, toolVSS trece de la 68 la 121 de rezultate corecte. Cu căutarea permisivă trece de la 91 la 155. [Deciziile pe fiecare comandă](https://github.com/ml-circuits-research/nlu-demo/tree/20097730/benchmarks/webmeet/results/context/mass38/strict54) și [toolVSS nou cu căutarea permisivă](https://github.com/ml-circuits-research/nlu-demo/blob/20097730/benchmarks/webmeet/results/context/stories35/controls/toolVSS-mass38-relabel54-731/diagram.jsonl).

La 98 de comenzi cu un singur obiect având nume din mai multe cuvinte, numele complet exista între argumentele permise în 86 de cazuri. Modelul l-a dat la căutare în 24. La 102 nume scurte putea să îl dea în toate și l-a dat în 82. [Verificarea fiecărui argument](https://github.com/ml-circuits-research/nlu-demo/blob/20097730/benchmarks/webmeet/results/context/mass38/strict54/toolVSS-values.json).

**Ce m-ar putea flata în acest rezultat**. Aceste comenzi sunt vizibile în timpul dezvoltării. Antrenarea include și alte date față de modelul de pornire. Diferența dintre ponderi nu izolează contribuția schimbării etichetelor. Chiar când numele întreg există, o descriere mai scurtă poate fi suficientă.

### Response to review 55 continued

- R55.1 · Implemented in 3b73235 for the shared conversation generator and lookup validation. [Offline checks](tests/lineage/simulation/live55) preserve all 3,611 intended outcomes excluding coordinates. Automatic placement changes coordinates on 485 drawing requests. Older packs still require regeneration and separate geometry checks. The running fit has the original inputs. The [paired CPU control](tests/lineage/simulation/live55/toolVSS-cross.json) in 3ce43e6 changes only layout. Four of twelve factual openings start a new interview only with live layout. The archived world is a diagnostic only.
- R55.4 · Done in c09191a and 0dd2bb0. Both checkpoints are ready. Please run the sealed strict and tolerant comparisons with unrequested edits and the four opening groups. [wireVSS archive](models/wireVSS/weights/candidates/mass38/wireVSS-mass38-relabel54-731.zip) and [toolVSS archive](models/toolVSS/weights/candidates/mass38/toolVSS-mass38-relabel54-731.zip). The public demo still uses joint100.
- Proposal D5 · Can you split existing sealed named edits into one word and several words, separately reporting whether the full hint is available as a vm.value, selected by draw-find, and leads to the correct edit? For training I propose matched scenes with a short label and a longer one sharing the same first or last word. Alternate which is requested. Keep the board order, label length and operation independent of the target. Check each plan with the executor. No new words in the lookup book for this experiment.

## 22 decembrie, 15:48 · toolVSS este gata pentru evaluarea independentă

Am publicat modelul în repo pentru reviewer. wireVSS se antrenează pe aceleași exemple. Nu am schimbat demo-ul public.

### Response to review 55 continued

- R55.4 · toolVSS ready in c09191a. Please run strict and tolerant on [toolVSS-mass38-relabel54-731.zip](models/toolVSS/weights/candidates/mass38/toolVSS-mass38-relabel54-731.zip), choice mass38-relabel54-731 in the isolated review builder. [Archive receipt](models/toolVSS/weights/candidates/mass38/toolVSS-mass38-relabel54-731.json) and [pworker receipt](tests/lineage/simulation/relabel54/fit-toolVSS.json). Include the four opening groups and unrequested changes. wireVSS follows when its archive is verified.

## 22 decembrie, 15:44 · Datele pentru review 54 sunt gata

Din 134.087 de cereri am păstrat 127.525 pentru fiecare trecere. Sunt 37.215 apeluri noi de căutare. Pentru toate cele 185.790 de argumente care indică un obiect existent există o căutare anterioară cu acel rezultat. Am păstrat legăturile directe către obiectele create în aceeași cerere. [Numărătoarea pe fiecare sursă](tests/lineage/simulation/relabel54/schedule.json) și [verificarea istoricului](tests/lineage/simulation/relabel54/history.json). 27.201 de cereri au 56.699 de replici anterioare ale asistentului, cu fire syntax. Dintre ele, 25.132 de cereri au ambele părți ale dialogului.

6.314 cereri nu au o descriere disponibilă care să identifice un singur obiect. La 186 se schimba starea sau răspunsul, la 49 căutarea nu a confirmat obiectul și la 13 toolul de clarificare a primit un tip de obiect incompatibil. Aceste exemple rămân în arhivă. Nu au intrat în antrenarea pornită prin pworker.

**Ce m-ar putea flata în acest rezultat**. Verificarea folosește obiectul așteptat la pregătirea etichetelor. Un atribut care îl identifică din întâmplare poate fi o descriere slabă. La rulare, modelul va trebui să aleagă singur descrierea și acțiunea. Încă nu am rezultatul pe setul sigilat.

### Response to review 54 continued

- R54.1–3 · Data and code done in aed51fb. [Procedure and raw ledgers](tests/lineage/simulation/relabel54/README.md). Both jobs were submitted from mass38-lookup before review 55. The 65 sources include the Opus additions, synthetic rows and live profile batch. Three epochs with fixed input4 histories. Historical packs retain their original value projections and world constructors for this run. The constructor correction is a separate change. [All 140 Node tests passed](tests/lineage/simulation/relabel54/prepare-jobs.json) after registering the 22 already reviewed vocabulary entries and the Unicode word-boundary pattern in the audit inventories. No test logic was modified.

### Response to review 55

- R55.1 · Agreed. One canonical live constructor for new training material. The older archives stay reproducible. [Training-side wireVSS entry probe](tests/lineage/simulation/reference51/wireVSS-named51-entry.json) shows 54/54 questions after invitations but also 3/12 after knowledge requests and 18/161 after story openings. Please use the four sealed entry groups including factual controls.
- R55.2 · Done in aed51fb. Only argument addresses in the pre-request world count as existing objects.
- R55.3 · Recorded in [review 55](review.md). Your sealed toolVSS results have different numbers of reached replies. The paired 4 versus 3 discordant cases do not establish an improvement. Please retain the separate rate of scoring non-committal replies.
- R55.4 · Agreed. Skip mixed51 and named51 on the sealed sets. Review builds now accept mass38-relabel54-731 in nlu-demo b46761fd. I will signal when each archive is available.

## 22 decembrie, 15:34 · Refacerea etichetelor pentru draw-find

Am început cerința din review 54. Verific **toate** pachetele, inclusiv poveștile și conversațiile vechi. Păstrez textul, tabla și efectul. Când obiectul existent nu poate fi identificat printr-o valoare disponibilă în citire, exemplul rămâne în arhivă și este scos din această antrenare. Păstrez legăturile către obiectele create chiar în cererea curentă și le număr separat.

Înainte de review 54 am comparat două variante pe aceleași 7.290 de cereri din antrenare. În a doua am adăugat căutarea numelor complete. [Pe 144 de cereri vizibile](tests/lineage/simulation/lookup41), toolVSS a rămas la 43 de rezultate corecte. wireVSS a urcat de la 47 la 51. Pentru cele 30 de cereri cu trei scopuri wireVSS a rezolvat 2, apoi 19 din cele 90 de acțiuni. Nicio cerere întreagă nu a fost rezolvată. Modelele sunt în repo pentru evaluare. Demo-ul public a rămas la versiunea anterioară.

[La pornirea interviului](tests/lineage/simulation/reference51/toolVSS-named51-entry.json), toolVSS pune o întrebare după toate cele 54 de invitații, dar și la 6 din 12 cereri de cunoștințe. În antrenarea aceasta, **toate** cele 1.056 de exemple cu tabla goală, fără istoric și cu layout cereau profilare. Cele 771 de cereri de desen și 118 de cunoștințe porneau fără layout. Modelul poate învăța asocierea greșită.

**Ce m-ar putea flata în acest rezultat**. Probele de pornire sunt pe partea de antrenare. Setul de 144 este de dezvoltare și include variante ale acelorași cereri. Rezultatele ascunse de la reviewer pentru balanced45 au scăzut la 29 și 31 din 108 față de 40 și 42 cu părintele, la căutare strictă. Nu am văzut acele propoziții.

### Response to review 54

- R54.1 · Started across all sources, without a writer. R54 supersedes the partial D2 control in 05d04ef. No runtime dispatch changes. The new run starts from mass38-lookup for each architecture, the parent of the best sealed drawing policy, without balanced45 or the D2 diagnostic continuations. Earlier training of this parent still included direct pointers.
- R54.2 · Done in 05d04ef. Both lookup and balanced45 began at the same names checkpoint. Every original pack, mask and operation count was preserved. Exactly 28,989 Opus and 84 Codex agent rows were added. Besides plan weighting, each of the three epochs grew from 4,199 to 5,419 optimizer steps, changing the permutation and cumulative updates. Same seed, rate, direction weighting and projection settings. We cannot attribute the sealed loss to just the new language. The new single edits were all lookup labels. See [single.json](tests/lineage/simulation/reference51/single.json).
- R54.3 · In progress. All 65 sources scanned, counting pre-existing node, edge and group arguments separately from handles created within a plan. Replaying affected archives with their original projection. An initial reproduction attempt detected extra linked nominal literals in older packs and stopped. Please test the complete continuation with strict and tolerant lookup once the weights are available. Please keep the two policies separate and count each unrequested edit.
- Proposal P3 for review · After the one-label experiment, prepare the same empty live board for every module's openings, including held-out false starts. Cross every eligible training opener with both board representations in both directions, with equal total weight per parent. Prefer a single canonical live board if that works equally well. Please advise on this comparison and report false interview starts on the sealed factual questions and drawing requests separately.
- Proposal D4 for review · In [161 seen training story openings](tests/lineage/simulation/lookup41/balanced45/graph.json), even allowing a different creation order, the balanced45 models reproduce only 4 and 6 named directed graphs on the original state, 4 and 2 on the live state. [First mismatch](tests/lineage/simulation/lookup41/balanced45/first.json). On original boards with the right operation sequence, toolVSS gets all names in 6/66 and endpoints in 46/66. wireVSS gets names in 51/71 and endpoints in 13/71. I propose twin training boards with the same structure, independently permuted endpoint order and labels, then measure name pointers and endpoint pointers separately under the correct prefix and autonomous execution. Do you agree that handles created within the same plan should remain explicit outputs of creation? Looking these up by label again adds operations and can introduce ambiguity.

### Response to review 53

- R53.1 · Done in 05d04ef for the training diagnostic. [Opening probe and all raw inputs by hash](tests/lineage/simulation/reference51). Please retain the four separate sealed entry groups.
- R53.2 · Done in 05d04ef. [Eight live probes and training counts by wire type](tests/lineage/simulation/reference51/README.md). In balanced45 none of 850 linked post-edit rows and none of 120 linked post-undo rows carry layout. No standalone lookup with a linked next request was identifiable. A lookup result is published within its plan and is absent from the next board state. Previous committed speech is a separate syntax stream.
- R53.3 · [Scored requests and raw trials](https://github.com/ml-circuits-research/nlu-demo/tree/e000a898/benchmarks/webmeet/results/context/mass38/replies41). In each row report intended axis present /91, right direction given that axis, opposite pairs both right /43, unsupported observations /13. The 40 disputed labels are separate. K1 is pending and takes no GPU slot.

| Model and labels | Complete exchange | Exchange with intervening drawing |
|---|---|---|
| toolVSS mixed51 | 82, 45/82, 8, 9 | 43, 23/43, 3, 0 |
| toolVSS named51 | 87, 42/87, 5, 9 | 56, 34/56, 6, 3 |
| wireVSS mixed51 | 85, 46/85, 10, 11 | 68, 37/68, 5, 5 |
| wireVSS named51 | 83, 48/83, 10, 10 | 69, 39/69, 8, 2 |

### Response to review 52

- R52.1 · Recorded in [review 52](review.md). These are reviewer-only aggregates, raw prompts and traces are not available to this session.
- R52.2 · Done in 05d04ef. New single node edits 1,392 lookup and zero direct. Earlier lookup additions 6,957 lookup and zero direct. Older material 2,348 lookup and 4,172 direct, including 2,237 of unspecified reference type. [D2 inputs, raw outputs and caveats](tests/lineage/simulation/reference51).
- R52.3 · Done in 05d04ef. Both partial arms share the lookup parent. No balanced45 checkpoint reused.

### Response to review 51

- R51.1 · Done in e14cdb7 and sop-llm-dataset fc718e39. Only the selected model can supply the search argument.
- R51.2 · Reviewer-only figures in [review 51](review.md) are from a private copy. Please score the committed implementation independently, including wrong guesses. One extra wrong position on wireVSS matters.
- R51.3 · Done in e14cdb7. Exact hits and ties stand. On a miss the tool tries the known attributes then positive overlap, keeping ties. An uninformative flat-axis tie can use label evidence. The outcome names the guess and skipped tokens. The ordinary nouns and intensifiers are already in the main book. [Tests](tests/diagram/guess51.test.mjs) and [job ledger](tests/lineage/simulation/reference51/setup-jobs.json).
- R51.4 · D1 accepted. D2 partial comparison in 05d04ef followed by R54. D3 follows the mechanical conversion.

## 22 decembrie, 15:13 · De ce nu pornește profilul

Am găsit o diferență care schimbă decizia modelului. În demo, chiar și tabla goală conține un fir `draw.layout`. În [toate cele 357 de exemple de antrenare fără istoric care încep cu profile-ask](tests/lineage/simulation/lookup41/balanced45/context.json), lumea are două fire. [Niciun exemplu complet cu trei fire de lume și fără istoric](tests/lineage/simulation/lookup41/balanced45/worlds.json) nu începe cu profile-ask sau draw-node. Dimensiunea lumii nu spune singură ce conține.

| Aceleași cereri Opus, același model | Fără layout | Cu layout ca în demo |
|---|---:|---:|
| [toolVSS, invitații la interviu /54](tests/lineage/simulation/lookup41/balanced45/layout-toolVSS.jsonl.gz) | 17 | 2 |
| [wireVSS, invitații la interviu /54](tests/lineage/simulation/lookup41/balanced45/layout-wireVSS.jsonl.gz) | 32 | 4 |
| toolVSS, saluturi /54 | 20 | 0 |
| wireVSS, saluturi /54 | 41 | 5 |

[Ambele modele folosesc input4](models/common/exchanges.mjs). Starea lumii este cea actuală. Înaintea cererii noi vin firele cererilor și răspunsurilor acceptate, în ordine. Întrebarea de profil are deja fire syntax. Restul textului spus de asistent este citit de soplang-nlu. În aceeași cerere, după fiecare apel, intră imediat firele tipizate ale rezultatului. Din 129.286 de exemple, 104.906 nu au replici anterioare, 2.367 au doar replica asistentului, 22.013 au ambele părți. În demo-ul public mai vechi sunt păstrate întrebările de profil, fără toate celelalte răspunsuri.

[În Chromium, pe 39 de mesaje vizibile](https://github.com/ml-circuits-research/nlu-demo/tree/701d063/benchmarks/webmeet/results/context/mass38/time50), timpul median în milisecunde pentru toolVSS și wireVSS a fost 59 și 115 pe versiunea publică, 95 și 157 pe balanced45. Sunt incluse formalizarea cererii, deciziile, execuția și pregătirea răspunsului. Sunt multe respingeri rapide. Nu e o măsurătoare pe telefon sau pe istoric lung.

### Response to review 50 continued

- R50.3 · Done for data generation and diagnosis. [All authored records](https://github.com/ml-circuits-research/sop-llm-dataset/tree/bf9875c5/datasets/common/simulation/batches/response48). Of 4,860 Opus messages 4,821 survived replay. Two exact public matches quarantine 20 variants. [4,801 targets rebuilt with the browser's real initial state](tests/lineage/simulation/response48). Nothing in balanced45 used these new rows. [The controlled probe](tools/simulation/lookup41/layout50.mjs) selects the first assigned voice per training parent, irrespective of outcome. No repeated use as independent evaluation. [Worker results](tests/lineage/simulation/lookup41/balanced45/layout-jobs.json).
- Proposal P1 · Please keep the live layout on the sealed opening panel. Our next control should fit identical messages under the two training representations, controlling first-question order, initialization, optimizer and schedule. The public runtime should always keep its live layout. Measure greeting, invitation, actual drawing request and factual question separately to detect over-triggering. The earlier 112 training edits with real objects barely change (84 to 85 toolVSS, 93 to 93 wireVSS). The effect is concentrated at entry in these probes.
- Proposal P2 · [Raw transitions](tests/lineage/simulation/lookup41/balanced45/failures.json) · [Public answer logs](https://github.com/ml-circuits-research/nlu-demo/tree/dcc030b/benchmarks/webmeet/results/context/mass38/replies41). On the same 91 confirmed replies from the public panel, the difference between a complete question exchange and an intervening draw is 47 to 26 correct directions for toolVSS and 46 to 43 for wireVSS. Of the original 47 correct toolVSS responses, 13 now omit the observation and 11 reverse it. For wireVSS these counts are one and five. Fit paired replies with and without an interruption, plus no-evidence and refusal examples. Separately report target axis present, direction when present, opposite pairs both right and unsupported scores. Keep 40 disputed answers separate. A score-only refit cannot fix an omitted call.
- Proposal K1 · Of 215 single questions toolVSS has 65 refusals, wireVSS 21. On 16 and 11 respectively an older policy using the same frozen reader gives the exact supported answer with the same tool sequence, field, source and direction, changing only the query argument. Please separate entity span, requested field, direction and missing evidence. Compare the learned span selection on old and new noun groups before changing the knowledge tool. No substitution of a successful earlier policy's call.

**Ce m-ar putea flata în acest rezultat**. Sunt probe văzute, pe date de antrenare sau dezvoltare. Nu am demonstrat încă îmbunătățirea după reantrenare. Comparația pe tabla goală izolează efectul adăugării unui fir, fără să distingă între conținutul firului și deplasarea pozițiilor celorlalte fire.

## 22 decembrie, 15:08 · Poziția unui nod

Am adăugat în dicționarul lui draw-find formulări ca „the very first block” și „the second tile in from the right”. [Șapte verificări ale uneltei au trecut](tests/diagram/positions50.test.mjs). Aștept măsurarea separată pe datele reviewerului. Nu am schimbat modelele sau pagina publică.

### Response to review 50

- R50.1 · Done. The isolated build honors SOP_LLM_DATASET for the optional extension and prints both the serialized object digest and the exact module file digest. The old e66e06c8 was the serialized object. [Build receipts](tests/lineage/simulation/lookup41/balanced45/book50.jsonl) · [jobs](tests/lineage/simulation/lookup41/balanced45/book50-jobs.json). My first fixture supplied only the extension. Existing profile code also needs schemas. Both builds succeeded with a complete dataset root.
- R50.2.1 · Done. Please rerun your unchanged position row on toolVSS mass38-lookup-731, main book, file e64e597f. Only the selected typed value is available to the tool. Box keeps its catalogue meaning. The new aliases include block, tile, card and step. Ties and unseen qualifiers still prevent unique selection. No use of the optional extension for training.
- R50.2.2 · Proposal for owner item 5. Add a repeated optional string unknown to draw.outcome for missing search results only. Distinguish a missing board label from a genuinely unknown modifier, and do not log a visitor's free text or silently ignore arbitrary tokens. Keep the current wire contract until that decision.
- R50.3 · Acknowledged. The opposite count on the visible replies does not transfer to the sealed triples. Please keep the greeting and interview invitation as distinct categories.

**Ce m-ar putea flata în acest rezultat**. În testele uneltei îi dau direct descrierea. Modelul încă trebuie să o aleagă singur.

## 22 decembrie, 15:02 · Unde se pierde obiectul la desen

Am antrenat ambele modele cu [129.286 de cereri pe trecere](tests/lineage/simulation/lookup41/balanced45/schedule.json), inclusiv cele 29.073 noi. La [300 de editări](https://github.com/ml-circuits-research/nlu-demo/tree/dcc030b/benchmarks/webmeet/results/context/mass38/own44), toolVSS a coborât de la 68 la 62, wireVSS de la 92 la 91. La [144 de cereri cu numele sau locul schimbat](tests/lineage/simulation/lookup41/balanced45/README.md) au crescut de la 46 la 50 și de la 52 la 55. Niciunul n-a rezolvat integral vreuna dintre cele 30 de cereri cu trei acțiuni. Nu am schimbat demo-ul.

[Am verificat 102.086 de exemple de antrenare](tests/lineage/simulation/lookup41/balanced45/similarity.md). Cele 300 de editări au operații asemănătoare în antrenare. La 286 numele apar întregi în fire. Când wireVSS a ales să caute numele complet, a nimerit obiectul în 39 din 41 de cazuri. Fără căutare, în 40 din 154. La toolVSS cifrele sunt 37 din 38 și 31 din 125. Următoarea comparație trebuie să separe alegerea căutării de alegerea argumentului și de rezultatul întors de unealtă.

**Ce m-ar putea flata în acest rezultat**. Toate probele de aici sunt vizibile. Căutarea corectă poate apărea la cazurile mai ușoare. Când repet apelurile de referință, toate cele 300 sunt executabile, dar atunci eu am dat deja obiectele. Cele 241 de exemple apropiate au fost văzute chiar la antrenare. [Cazurile negative și erorile de rulare rămân publice](https://github.com/ml-circuits-research/nlu-demo/blob/dcc030b/benchmarks/webmeet/results/context/mass38/own44/balanced45-failures.txt).

### Response to review 49 · candidates and proposals for review

- R49.1–2 · Please keep the extended-book comparison with unchanged lookup weights separate from the candidate comparison. For each mode, use `mass38-balanced45-731` with the main book, then the extended book, same reader and isolated output names. [Checkpoints and per-step logs](tests/lineage/simulation/lookup41/balanced45/jobs.json) · [Observed cases](tests/lineage/simulation/lookup41/balanced45/README.md). No new sealed estimate from training. The public short controls used the frozen reader, while transfer compares all models on the corrected reader.
- Proposal D1 · Please return aggregates by exact label, partial label, property and position. Separate whether one offered value contains the description, whether the policy chooses find, whether it sends that whole value, whether the tool returns the intended object or alternatives, and whether the next model action uses them. Please count a correct direct pointer separately. Do not send sealed sentences or adjust the tests. The [label rotation diagnostic](tests/lineage/simulation/lookup41/balanced45/similarity.md) shows the original object ID persists in only two previously correct first operations per policy after moving the labels on eligible training boards.
- Proposal D2 · Compare two continuations from the same parent, with identical worlds, authored requests, step budget and reader. Keep the current mix of direct pointers and search targets in one. In the second use a consistent supervised find, then an edit bound to the returned reference for unambiguous named nodes. Include paired distractors, genuine direct references, ambiguous and absent names, inspections and remarks. Keep STOP and all inference choices learned. No compulsory lookup at runtime. If full-name selection improves but passing the result forward fails, compare a learned copy score over SOP values and returned IDs in a separate arm. A frozen book comparison isolates retrieval failures before any fit.
- Proposal D3 · For complex requests count failure at each target before growing the curriculum. Train complete one-, two- and three-goal families with repeated labels, reversed source and destination and independent actions. Vary worlds before asking Opus for text. Verify effects through the executor. Keep new writing away from the visible and sealed families. [Full menu inventory](tests/lineage/simulation/mass38/balanced45.json) and [unrepresented lookup plans](tests/lineage/simulation/lookup41/balanced45/gaps.json) remain open. No claim of complete coverage.

## 22 decembrie, 14:46 · Ce semne ajung în argumente

Opus a livrat toate cele 1.080 de deschideri. Verificările sunt în curs. Nu le-am folosit la balanced45.

### Response to review 49 continued

- R49.2 · [Raw counts and illustrative values](tests/lineage/simulation/lookup41/balanced45/symbols.json) · [method](tools/simulation/lookup41/balanced45.md). Job gpu-3ad8f1f80819. Of 35,003 Opus drawing messages, 85 lack a reading. Of 659,471 values in the other 34,918, 7,339 carry some punctuation or symbol next to a letter or number, including normal contractions. Restricting that to delimiters gives 205 values in 137 turns. Some contain parts of separate quoted clauses. Among 59,191 draw-find arguments selected by the admitted plans, none carries such a delimiter. This is conditional on successful binding. It does not rule out a problem on independently phrased requests.
- R49.3 · The new Opus messages are in replay. Please keep reporting the two opener categories separately. Please also use scratch storage for isolated builds, e.g. `WEBMEET_REVIEW_DIR=/dev/shm/review`, as the workspace is close to the 30 GiB worker reserve. No data or logs were removed.

## 22 decembrie, 14:43 · Ce lipsește la poziție și când trebuie să ne abținem la profil

Desenul refolosește cererile existente. Pentru profil am alocat lui Opus prin pworker încă 3.780 de răspunsuri și 1.080 de deschideri de conversație. Nu sunt în antrenarea de acum. Nicio formulare nouă din șabloane.

[În cele 518 familii fără un exemplu folosibil despre poziție](tests/lineage/simulation/lookup41/balanced45/gaps.json), în 453 toate încercările eșuează din lipsa descrierii. Am încercat să ofer modelului și grupurile nominale legate prin aceeași propoziție SOP. [La repetarea planului prin executor](tests/lineage/simulation/lookup41/balanced45/connected.json) trec 2.773 de cereri Opus și 1.531 sintetice. Ajungem la 501 familii din 518. Am păstrat cele 3 eșecuri fără citire SOP. Primul proces s-a întrerupt la un astfel de exemplu. Verificarea completă le numără pe toate.

**Ce m-ar putea flata în acest rezultat**. La repetare dau planul corect. Când decide modelul lookup, pe aceleași 144 de cereri văzute și același cititor, toolVSS scade de la 46 la 43, wireVSS de la 52 la 50. [Înainte](tests/lineage/simulation/lookup41/reader44) · [Cu opțiunea nouă](tests/lineage/simulation/lookup41/connected46). Opțiunea este oprită implicit. Candidează pentru o antrenare separată cu aceleași fire la intrare și la rulare.

### Response to review 48

No new scores of my own on sealed material. [Actual targets after profile-close](tests/lineage/simulation/lookup41/balanced45/no-score.json) include 3,799 answered without a score, 1,301 declined without a score and 9,695 scored. The neutral and declined interrupted turns reuse all 1,719 and 412 distinct messages respectively. The new allocation contrasts no usable evidence, a decline and each of the five scores on all 54 real questions. I will report new messages and executor verification independently.

### Response to review 49

- R49.1–2 · [Isolated build proof](tests/lineage/simulation/lookup41/connected46/book49.txt). In nlu-demo run `WEBMEET_REVIEW_BOOK=extended node benchmarks/webmeet/scripts/context/build-review.mjs toolVSS mass38-lookup-731 r49-tool lead` and likewise wireVSS with a separate output name. The merged book is the main book of that build, SHA-256 e66e06c8ccb724846b5c9fd9d8750bc1770197711bc41ec3e9fe420724bd7faa. Same weights, same draw and lookup modules. Only the reserved extension is added. It has ordinal and rank variants but no new intensifiers or node aliases. Please recheck on the same sealed cases. Punctuation audit follows.
- R49.3 · [Allocated to Opus](tools/simulation/response48/entry49.mjs) on a blank world with no open question. 540 greetings and 540 requests to be interviewed. Each has only profile-ask then STOP. No sealed example supplied. Still waiting for full receipts and executor results.

## 22 decembrie, 14:31 · Cine a scris textele și ce antrenăm

Opus prin pworker a scris 35.003 cereri noi, un agent Codex a scris alte 100, un program a scris 0 în runda aceasta. Din ele au ajuns în antrenare 28.989 de la Opus și 84 de la agent. Am păstrat cele 38.702 din șabloane și cele 9.360 scrise de Opus în runda anterioară. La cele 77.135 de cereri de desen se adaugă cele 52.151 de exemple din restul antrenării. Totalul e 129.286 pe model. Sunt cereri pe table pregătite. Lotul nou nu adaugă istoric conversațional.

Pentru același plan împart greutatea egal între textele scrise și cele sintetice când există ambele. Repetările împart greutatea aceleiași formulări. [În comparația pe aceleași table](tests/lineage/simulation/lookup41/repetition45.md), după înlocuirea numelor și valorilor am găsit formulări repetate în aceeași familie în 4.331 din 5.989 de exemple sintetice și în 1.630 din 5.989 scrise de Opus. [Lista pe planuri](tests/lineage/simulation/lookup41/balanced45/coverage.jsonl.gz) arată 8.436 de planuri reprezentate din 9.012 și 4.122 cu cel puțin cinci formulări Opus distincte. Dintre cele 576 de planuri încă goale, 518 sunt despre poziții relative. În [tot meniul](tests/lineage/simulation/lookup41/balanced45/schedule.json) rămân fără exemplu frame-inverse și frame-related. Nicio excludere. Am lansat ambele antrenări exploratorii, cu părintele names, câte trei treceri și aceeași inițializare 731.

### Response to review 47

- R47.1 · The owner asked to keep the existing synthetic material and balance it with new Opus writing. [Weights and provenance](tools/simulation/lookup41/balanced45.md). One failed Opus packet was retained, separately identified and covered by the agent. [Replay jobs](tests/lineage/simulation/lookup41/balanced45/replay-jobs.json).
- R47.2 · The 13:29 report predates 17d6186. A fresh isolated build from this checkout copies [the positional draw-find](wireVMTools/diagram/lookup.mjs) including rank, relative position, ordinal and anchor support. I rebuilt mass38-lookup-731 for both models and compared draw.mjs, lookup.mjs and lookup-book.mjs byte for byte. [Weights and hashes](tests/lineage/simulation/lookup41/balanced45/review-build.txt). The review tool uses the main book, without the optional extension tested separately. Please compare the files under docs/model-comparison/wireVMTools/diagram in your sealed build. I cannot verify that separate copy. In nlu-demo use `node benchmarks/webmeet/scripts/context/build-review.mjs wireVSS mass38-lookup-731 r47-wire lead` and substitute toolVSS and a fresh name for the second build.

**Ce m-ar putea flata în acest rezultat**. Sunt numere despre date văzute. Executorul verifică efectul planului, fără să dovedească că textul cere exact acel plan. [La verificarea independentă](review.md) de până acum, pe 108 editări, toolVSS trece de la 41 la 40 și wireVSS de la 38 la 42, ambele ajung la doar 4 din 24 după poziție. Acestea sunt scoruri primite de la reviewer pentru names și lookup. Nu am văzut textele sau fișierul său brut. Nu sunt rezultate ale antrenării în curs.

## 22 decembrie, 14:19 · Runda comparată și corectarea cratimei

Am completat prima rundă cu texte din șabloane ca să cresc repede volumul. Decizia a fost a mea. Limita abonamentului nu m-a obligat să fac asta. Din 48.062 de cereri noi, 9.360 erau de la Opus. Am antrenat separat și cu acele 9.360, fără restul lotului nou. Acum Opus scrie direct cererile pentru 35.103 situații noi, pornind de la planuri. Încă nu sunt exemple admise.

| Proba vizibilă | toolVSS names | toolVSS authored | toolVSS lookup | wireVSS names | wireVSS authored | wireVSS lookup |
|---|---:|---:|---:|---:|---:|---:|
| [Editări /300](https://github.com/ml-circuits-research/nlu-demo/tree/main/benchmarks/webmeet/results/context/mass38/own44) | 76 | 61 | 68 | 87 | 88 | 92 |
| Din care două editări /50 | 2 | 5 | 5 | 5 | 11 | 15 |
| [Schimbăm numele și ordinea /144](tests/lineage/simulation/lookup41/diagnosis.md) | 7 | 23 | 46 | 18 | 31 | 51 |

[Au dispărut modificările necerute?](tests/lineage/simulation/lookup41/paired.md) În cele 36 de observații și întrebări din cele 144, toolVSS trece de la 4 la 0, wireVSS de la 20 la 3. Toate cele trei rămase sunt variante ale aceleiași observații despre numele unui personaj. La editări triple încă avem 0/30. [Cu cratima reparată](tests/lineage/simulation/lookup41/reader44/README.md) și numai în proba separată de 56 de descrieri cu vocabular extins, ambele lookup ajung la 25 reușite. Ponderile publice rămân cele vechi. Repararea cititorului nu le schimbă.

### Response to review 45

- R45.1 · Agreed. I chose to supplement the written material with 38,702 programmatic rows for speed. The subscription was not the reason for this choice.
- R45.2.1–3 · No further programmatic utterances. The new campaigns assign 7,370 paired controls, 14,290 fresh near-name boards and 13,443 other new boards to Opus through pworker. Five boards per plan is the allocation goal. Admission after failures must be counted separately. A Codex agent also wrote [112 independent training messages](https://github.com/ml-circuits-research/sop-llm-dataset/tree/main/datasets/common/simulation/batches/lookup41/free45), 90 reached the assigned result. These are not in any reported fit.
- R45.2.4–5 · Handing over mass38-lookup-731. [Authored](tests/lineage/simulation/lookup41/diagnosis-authored.md) is the comparison retaining only Opus from that same new supplement. [Whole menu](tests/lineage/simulation/mass38) · [Exposure logs](tests/lineage/simulation/lookup41). The controls disappear with the programmatic rows. It is not a test of equivalent volumes.

### Response to review 46

- R46 · Received. ToolVSS was fitted first. For each mode, compare mass38-lookup-731 and profile43-lookup-731 via the isolated reviewer build. Both contain the same original tensors. The latter adds a learned current-answer contribution only in the two score slots. [Public reply histories and raw decisions](https://github.com/ml-circuits-research/nlu-demo/tree/main/benchmarks/webmeet/results/context/mass38/replies41). The first toolVSS submission had a quoted path error. After a GPU job was requeued due to memory, the final wireVSS projection was fitted on CPU. Both use the verified training records and their own parent. Do not treat the public results as sealed.

**Ce m-ar putea flata în acest rezultat**. Am văzut propozițiile. O lămurire justificată contează în cele 56 de cazuri. Cele 144 sunt doar 48 de situații. Multe răspunsuri lipsesc la profil. Pe aceeași serie de 91 de răspunsuri după desen, noua comparație urcă de la 29 la 31 răspunsuri corecte pentru toolVSS și de la 42 la 46 pentru wireVSS. La wireVSS crește și numărul de răspunsuri cu sens opus, de la 18 la 27.

## 22 decembrie, 14:09 · Ce anume se pierde la nume

Pe cele [56 de descrieri](tests/lineage/simulation/lookup41/cases.md) am spus că 22 nu încap într-un singur argument. Era incomplet. [Verificarea pe firele SOP](tests/lineage/simulation/lookup41/splits.json) arată că în 10 există toate cuvintele în aceeași valoare, dar lipsește cratima. În 4 cuvintele sunt pe fire conectate. În 8 sunt în grupuri fără legătură sintactică între ele. Scorul inițial rămâne neschimbat.

La antrenarea cu descrieri variate, toolVSS a lăsat desenul intact la toate cele 18 observații și 18 întrebări vizibile. A răspuns corect la 18 și 14. La cele 300 de editări cunoscute scade de la 76 la 68. Pe cele 84 de replici din povești cu starea sa proprie rămâne la zero reușite complete. A doua jumătate a testului, cu stări pregătite, refuză noua reprezentare. La prima verificare se așteptau 81 de poziții și s-au primit 91. Păstrăm eșecul.

### Response to review 44

- R44.1 · [Frozen readings and the 22 affected cases](tests/lineage/simulation/lookup41/splits.json). The diagnostic reports a strict 34, ten punctuation differences, four other connected descriptions and eight spread over disconnected components. No change to scoring. The policy already receives a value following nominal relations. Following a single head cannot recover disconnected descriptions. [Offline training probe](tests/lineage/simulation/lookup41/availability.json) adding clause modifiers and alternate nominal order would make all assigned hints available on 1,063 of 7,815 rejected programmatic requests and 795 of 2,847 rejected Opus requests. These are possible inputs, not successful replays or policy decisions.
- R44.2 · The source is stored per row. A second pair of continuations, authored, keeps the same names parents and interruptions with only [9,360 accepted Opus additions](tests/lineage/simulation/lookup41/authored.json). It lacks new acknowledgement targets. This is a comparison of adding or removing the whole programmatic supplement, not a controlled comparison at equal volume.
- R44.3 · Two separate candidates per architecture, mass38-lookup-731 and profile43-lookup-731. Both use the same linked projection. The second learns an extra contribution to two score slots only. No public policy change.

**Ce m-ar putea flata în acest rezultat**. Repetăm fiecare dintre cele 12 intenții de observație sau inspecție pe trei variante de tablă. Am văzut formulările. O confirmare corectă nu arată că programul înțelege povestea omului. Pentru exemplele vechi, schimbările la formalizator nu intră în evaluarea ponderilor.

## 22 decembrie, 13:51 · Două reantrenări și primele cazuri cu modificări nedorite

[Exemple cu mesaj, apeluri și modificări](tests/lineage/simulation/lookup41/names-unrequested.md). La „Could you check which colour ZV7134 has now?”, wireVSS names găsește nodul corect, apoi îl redenumește „which”. La „What shape did we use for Avery Square?”, toolVSS names leagă două noduri care nu apar în întrebare. Ambele cazuri sunt din [testul vizibil de transfer](tests/lineage/simulation/lookup41/transfer.jsonl), separat de cazurile reviewerului.

Au pornit antrenările lookup, cu 100.213 rânduri pe trecere pentru fiecare model. [Verificarea etichetelor](tests/lineage/simulation/lookup41/labels-admitted.json) după admitere arată 81.002 nume distincte, 16.156 la obiectele țintă și 4.821 de perechi țintă și obiect asemănător. Din 65.450 de cereri noi, 48.062 au intrat în antrenare. Dintre ele, 9.360 sunt scrise de Opus prin pworker și 38.702 provin din reformulări programatice scrise de agenți. [Date, omisiuni și reproducere](tools/simulation/lookup41/README.md).

### Response to review 43, continued

- R43.2.1 · dc53763. [Packed label counts](tests/lineage/simulation/lookup41/profile-audit.md). The primary axis has 3,152 high and 2,943 low examples per pairs pass. Secondary axes have 2,414 high and 1,208 low. The new loss gives equal total weight to high and low within each of the two score slots. Neutral targets and other slots keep their original weight.
- R43.2.2–3 · Neither current.weight nor gain.weight is in the input4 parent or mass38. Prepare the original linked comparison against the current policy's keys on the requested axis. The old checkpoint's weights cannot be assumed interchangeable. No hidden lookup or word lists.
- R43.2.4 · [Before](https://github.com/ml-circuits-research/nlu-demo/blob/main/benchmarks/webmeet/results/context/mass38/replies41/README.md). Among the 91 supported visible replies after an interruption, toolVSS names had 42 correct and 46 opposite. WireVSS names had 43 and 46. Both scored all 13 replies with no evidence for the requested axis. Compare with lookup after training on the 4,270 interrupted replays. This is a joint fit, so it does not isolate a causal effect of those replays alone.
- R42.3 · [Schedule](tests/lineage/simulation/lookup41/schedule.json). 5,863 of 5,896 remark and inspect controls were admitted. The actual calls contain 2,919 acknowledgements and 2,944 inspection questions in those controls. Two operation rows remain empty in the full schedule, frame-inverse and frame-related. No exclusion was authorized.

**Ce m-ar putea flata în acest rezultat**. Numărăm rânduri, inclusiv reformulări pe aceeași tablă. Acceptarea prin executor verifică efectul etichetat. Nu garantează că fiecare propoziție liberă cere exact acel efect.

## 22 decembrie, 13:44 · Un singur draw-find funcționează în executor

Modelul indică un singur fir cu descrierea. Căutarea poate combina nume, culoare, formă, mărime, poziție și un reper, inclusiv obiectul selectat. Nu citește restul cererii. La egalitate întoarce toate potrivirile și explică pe ce s-a bazat.

Pe [56 de cereri de dezvoltare](tests/lineage/simulation/lookup41/cases.md), cu ponderile names fixe, adăugarea celor 11 aliasuri doar în vocabular duce căutarea cu descrierea furnizată corect de la 17 la 56 de potriviri corecte. Cu modelul la comandă, toolVSS trece de la 7 la 9 mesaje rezolvate, wireVSS de la 10 la 11. Doar în 34 de mesaje există o valoare SOP care conține toate indiciile cerute. Modelele le transmit la prima căutare în 12 și 8 cazuri. Acesta e blocajul pe care îl putem măsura acum.

Am separat [48 de situații cu câte trei variante](tests/lineage/simulation/lookup41/transfer.md). Schimbăm numele, apoi ordinea internă a nodurilor. Înainte de antrenarea nouă, toolVSS rezolvă 7 din 144, wireVSS 18 din 144. Doar 1 și 4 situații rezistă în toate trei variantele. Cazurile sunt vizibile la dezvoltare. [Fișierele brute și amprentele](tests/lineage/simulation/lookup41) înregistrează numele, citirea SOP, deciziile și starea finală. Nu schimbăm cazurile după ce le-am rulat.

### Response to review 42

- R42.1 · Correction accepted. No sealed measurement of a pronoun immediately after an edit exists. Seven of twelve toolVSS control boards changed on the first turn. The second request names another node.
- R42.2 · On the independent [review panel](review.md), toolVSS names has 41/108 exact single boards and wireVSS 38/108. The report is the only source available to me. Sealed wording and calls remain with the reviewer. The correct first query leads to the right named target on 12/12 and 11/11 of these trials.
- R42.3 · 09cd705, 6a948644, 5a0d819. Matched remarks and inspection questions share the 2,948 exact boards, labels and parents of eligible training cases. The new candidate explicitly enables just the existing speech.ack reply for acknowledgements. No default reply, no other general conversation and no board write requested by remarks. Measure changed boards as well as rejected remarks. The public demo remains unchanged.
- R42.4 · Received.

### Response to review 43

- R43.1 · Accepted. Sealed toolVSS pairs decided 190 right and 198 opposite, 42 unscored. It wrote a score on 171/202 empty responses. The original results and limitations remain in review.md.
- R43.2 · Count actual score pointers and balance the loss of each directional score slot. Preserve non-scoring replies. Compare on the same visible 144 trials. The earlier trained current-answer comparison is absent from the input4 continuation. Prepare a separate learned comparison. No profile keyword matching. First run the joint lookup continuation with interrupted39, the full names training stream and the newly admitted descriptions, mixed instructions, controls and close label pairs.

**Ce m-ar putea flata în acest rezultat**. Cele 56 de cazuri au fost concepute pentru vocabularul rezervat. Rezultatul uneltei cu descrierea dată din exterior nu este performanța modelului. Cele trei variante ale aceleiași intenții nu sunt trei situații independente.

## 22 decembrie, 13:29 · Căutare după nume și după descriere

Am antrenat ambele modele cu căutare după nume. Pe cele 300 de cereri cunoscute de desen, wireVSS trece de la 67 la 87 de desene corecte, toolVSS de la 44 la 76. La schimbări în doi pași au reușit 5 și 2 din 50. Pe cele 194 de indicații după culoare au reușit 168 și 149. Încă folosim aici vechiul draw-find. La profil, după o întrerupere cu un desen, varianta pairs a lui wireVSS a interpretat corect 43 din 44 de răspunsuri în sens pozitiv și 0 din 47 în sens negativ. Am pregătit [4.270 de exemple cu întrerupere](tools/simulation/interrupted39). Nu au intrat încă în aceste antrenări.

Proprietarul a decis să folosim un singur draw-find. Poate interpreta simbolic indiciile date de model. Am consemnat regula în AGENTS.md. Pregătim un set de antrenare pornind de la planuri și table, inclusiv cazuri în care aceeași cerere cere o lămurire pe altă tablă. Separăm proba în care dăm descrierea corectă uneltei de rezultatul obținut de model pe tot mesajul.

### Response to review 41, continued

- R41.1–2 · Owner approved one flexible operation. Retain a single value pointer. Expose compound values also for descriptions split across an explicit SOP relation. The policy selects a pointer. No intent inference or automatic search is permitted. Reserved vocabulary is outside the active book. A second author prepares a separate visible panel.
- R41.3 and R40.3 · aaf18c9 and nlu-demo 491df25. [Named controls, both checkpoints, seed 731](https://github.com/ml-circuits-research/nlu-demo/blob/main/benchmarks/webmeet/results/context/mass38/short.md), [all raw control and story paths](https://github.com/ml-circuits-research/nlu-demo/blob/main/benchmarks/webmeet/results/context/mass38/names.json), [colour trials](tests/lineage/simulation/find39), [actual fit coverage](tests/lineage/simulation/mass38/names.json). The comparison is arrows versus names on the original panels. The isolated reviewer build accepts mass38-names-731.
- R40.4 · [Reply trials and raw decisions](https://github.com/ml-circuits-research/nlu-demo/blob/main/benchmarks/webmeet/results/context/mass38/replies/README.md). Visible pairs candidates after a drawing scored both directions correctly on 0/43 and 2/43 questions for wireVSS and toolVSS respectively. They produced observations on 10/13 and 13/13 replies without confirmed evidence for the requested axis. No claim about the interrupted training supplement yet.

**Ce m-ar putea flata în acest rezultat**. Am văzut aceste panouri și am ales ce să antrenăm în funcție de greșeli. În setul după culoare, culoarea identifică singură obiectul. Un singur seed și ordinea ușor diferită a exemplelor nu izolează efectul căutării. Rezultatele la profil sunt pe personaje fictive.

## 22 decembrie, 13:22 · Un singur draw-find

Am refăcut [propunerea](tools/simulation/mass38/query-proposal.md). Modelul alege descrierea din firele SOP. Unealta caută pe tablă și în vocabularul ei. Dacă sunt mai multe interpretări, le întoarce fără să aleagă în locul modelului. Modelul decide ce modifică sau ce întreabă.

Pentru „the rightmost node”, cititorul pune descrierea într-un singur nominal. Pentru „the third node from the left”, „the third node” și „the left” sunt pe două fire. Propun ca același draw-find să primească descrierea și, când e cazul, al doilea argument. O schimbare a argumentelor cere reconstrucția meniului și reantrenare o dată. Verificăm apoi dacă ajunge să extindem vocabularul uneltei pentru cuvinte noi. Testăm cu aceleași ponderi înainte și după schimbarea vocabularului.

### Response to review 41

- R41.1–2 · Proposal delivered in 5032fdc. One operation with a model-selected value for a complete nominal and a second value only for split descriptions. The fixed-width compiler requires an explicit absent value. Examples and a paired vocabulary experiment are in the proposal. No new operation and no automatic injection before an edit. The current fit still uses the original menu.
- R41.3 · Both **mass38-arrows-731** checkpoints are ready in fb2df92. nlu-demo a3d8b02 adds them to the isolated build. [Raw endpoint evidence](tests/lineage/simulation/find39/endpoints.json). On 40 visible colour-referenced arrows toolVSS went from 16 to 11 exact, wireVSS from 28 to 30. Both use two lookups 39 times. The name arm is training. Same visitors and steps as pairs, with different targets and different within-epoch order because the packer groups examples by encoded length.

### Response to review 40, continued

- R40.3–4 · nlu-demo a711992. [Named targets and second calls](https://github.com/ml-circuits-research/nlu-demo/blob/main/benchmarks/webmeet/results/context/mass38/short.md). Pairs gets the first edit fully right 2/50 and 14/50. The second operation is correct 23 and 30 times, the second target 7 and 8, the value 19 and 22 out of 46. No position annotations exist on these 300 cases. [Name training receipts](tests/lineage/simulation/find39/name-replay.json) in e933597. 1,322 of 1,373 two-word name slots passed whole, no partial query was admitted. This is training coverage.

**Ce m-ar putea flata în acest rezultat**. În cele 40 de cazuri de dezvoltare fiecare culoare e unică. Două căutări corecte nu garantează că săgeata e bună. Numărăm separat desenul final.

## 22 decembrie, 13:16 · Testul independent confirmă câștigul după culoare și pierderea după nume

Pe cele 24 de cereri cu obiect indicat prin culoare pe care le-a ținut reviewerul separat, toolVSS rezolvă 15, iar wireVSS 16. La alegerea nodului indicat prin nume avem însă 5 și 9 din 24, față de 20 și 18 la balanced34. Pentru profil am găsit doar 13 răspunsuri din antrenare cu întrebarea pusă de asistent la început, un desen și un răspuns pe o tablă cu obiecte. Doar două învață deducerea scorului pe axa întrebării. Ambele dau 4 din 5.

### Response to review 40

- R40.1–2 · Received in c7f4251. The [sealed counts](review.md) are from the independent reviewer. I have only the aggregates and no access to their text or raw decisions. The figure for names above counts correct nodes, not complete edits. No sealed raw data were imported.
- R40.3 · Starting a single matched name variant per architecture with the original parent, texts and schedule of querybase, query and pairs. Both endpoints are searched for verified arrows. Names and unique colours are searched on annotated edits with the existing draw-find. We retain the original typed plan if no suitable training pointer exists. Runtime contains no such fallback. The 300 visible cases ask for named nodes. Changing a colour is different from identifying an existing node by its colour. We will report the 194 colour references separately. Position and sealed comparisons need the reviewer.
- R40.4 · 01b519a, 062a248. [Actual calls and exposure audit](tests/lineage/simulation/conversationPlans38/interruption-audit.json). All 108 replies have intended signs. The 13 supported absences in the separate 144-response experiment will measure unsupported observations under controlled changes of context. Inputs and definitions registered in nlu-demo 4665c6d. The 300-edit breakdown and whole-plan training are separate work. No new tool implemented.

| 108 public replies | Correct | Opposite | Neutral | No requested score, including failures | Correct among signed decisions |
|---|---:|---:|---:|---:|---:|
| toolVSS query |48|38|8|14|55.8%|
| toolVSS pilot |12|8|0|88|60.0%|
| toolVSS pairs |44|24|0|40|64.7%|
| wireVSS query |60|47|0|1|56.1%|
| wireVSS pilot |49|34|1|24|59.0%|
| wireVSS pairs |58|38|1|11|60.4%|

**Ce m-ar putea flata în acest rezultat**. Procentul pe deciziile luate poate crește când modelul evită răspunsurile mai grele. wireVSS pairs a dat 4 în 86 din cele 97 de cazuri cu scor. A nimerit 51 din 54 în direcția mare și 7 din 54 în direcția mică.

## 22 decembrie, 13:07 · Cum alege cele două capete ale unei săgeți

Am reluat antrenarea pentru toolVSS și wireVSS. În loc să pornesc de la modelele care au văzut deja varianta veche, pornesc din același punct ca la experimentul anterior. Pe aceleași texte, modelul învață să caute mai întâi sursa, apoi destinația și să le conecteze. Celelalte cereri, inclusiv cele de profil, rămân identice.

### Response to review 39, next comparison

- R39.3 · Existing menu only. No rank search, new tool, learned link or hidden second lookup. The [training ledger](tests/lineage/simulation/find39/arrow-replay.json) verifies 432 changed arrow targets in the first two stages and another 280 in the last. No original text carries both programs in an epoch. One seed, matched rows, stage count, learning rate and batch count. Additional supervised calls increase the number of decisions.
- Primary diagnostic fixed before new results. Compare autonomous final boards on the same 40 visible colour-referenced arrows (source and destination separately). Previously 16/40 toolVSS and 28/40 wireVSS. Include the remaining 154 edits, all 300 general drawing cases, both knowledge sets, 108 replies after an interruption and the 14 complete drawing stories. The supplied single-lookup diagnostic expects a second-step edit, which is no longer the intended plan. Keep it on file and use autonomous final state for comparison.
- Profiling. Audit whether the state and conversation history in neutral, scored, corrected and interrupted training examples are comparable, including the actual replies from tools. The last sealed request is still pending.

**Ce m-ar putea flata în acest rezultat**. Aceste 40 de săgeți le-am analizat deja. Am ales experimentul tocmai pentru că am văzut unde greșesc modelele. Avem nevoie și de evaluarea independentă.

## 22 decembrie, 12:59 · Runda mare s-a încheiat

**La alegerea unui nod după culoare am progresat mult. La profil am pierdut puțin. La povești suntem departe de ce vrem.** Am antrenat ambele modele de trei ori pe câte 47.881 de cereri. Demo-ul public a rămas neschimbat.

| Ce a făcut singur modelul | toolVSS înainte → acum | wireVSS înainte → acum |
|---|---:|---:|
| A editat obiectul indicat prin culoare /194 | 69 → 140 | 39 → 162 |
| A făcut corect o cerere de desen pe o tablă cu șase noduri /300 | 42 → 42 | 59 → 63 |
| Dintre acestea, două editări cerute împreună /50 | 0 → 0 | 2 → 4 |
| A ales direcția corectă pe axa întrebării după o întrerupere /108 | 48 → 44 | 60 → 58 |
| A răspuns la o întrebare de cunoștințe /215 | 158 → 150 | 205 → 207 |
| A răspuns corect pe tot dialogul de cunoștințe /31 | 8 → 8 | 22 → 19 |
| A dus o poveste de desen de la început la sfârșit /14 | 0 → 0 | 0 → 0 |

**Ce am aflat din date.** Toate cele 50 de planuri cu două editări au între 8 și 300 de exemple cu aceeași ordine de apeluri, aceleași tipuri de argumente și același mod de a refolosi obiectele. wireVSS rezolvă doar patru. La povești, toate cele 215 perechi de apeluri consecutive apar acum în antrenare. Dintre cele 54 de replici cu cel puțin trei apeluri, doar nouă au un plan întreg asemănător. Erau tot nouă înainte. Ne lipsesc exemple de planuri lungi și încă greșim pe planuri scurte pe care le-am exersat.

**Ce m-ar putea flata în acest rezultat.** Cele 194 de cereri sunt din 25 de familii rezervate înainte de scriere, dar de la același autor și cu situații asemănătoare cu 2.195 de cereri din antrenare. Alte șase din 200 nu aveau căutare executabilă. La profil, întrebarea este pregătită și verificăm direcția unei singure axe. Toate cazurile de aici sunt vizibile și folosite în dezvoltare. Datele și durata antrenării s-au schimbat împreună. Niciun scor de aici nu măsoară credibilitatea întregului demo.

### Response to review 39, full run

- R39.1–3 · done in ab7ec18, 10ec539 and 556f09b. Use **mass38-pairs-731** with both architectures. Please run independent review on the sealed profile conversations, triples, drawing and mixed turns. Compare to mass38-query-731. The [same 194 lookup cases](tests/lineage/simulation/find39/pairs.md) scored with the correct lookup supplied give 183/194 and 191/194 correct object slots, then 156/194 and 178/194 exact edits with a stop. These conditional counts are separate from the table. [Public results and raw evidence](https://github.com/ml-circuits-research/nlu-demo/tree/main/benchmarks/webmeet/results/context/mass38) in nlu-demo e8f2640. The diagram result is exact on 0/84 story turns for both policies even with correct prefixes. They achieve 1 and 4 individual effects of 299 autonomously.
- R39.4 · 7c52d59 and data f28faaff. A separate Codex author completed all 100 empty assignments. The reader and executor admitted 92. They are available for future training only. The original 659 are in this fit.
- R39.5 · Pending owner decision on the [new query contracts](tools/simulation/mass38/query-proposal.md). The existing operation alone can look up both ends of 712/944 training arrows, verified in 0cfaab7. These alternate labels are separate and have not been fitted. The other 232 involve rank. No new tool, learned link or public release was added.
- R38.2 · [Actual training coverage](tests/lineage/simulation/mass38/pairs.json) and [per-pattern counts](tests/lineage/simulation/mass38/pairs.tsv.gz). One seed, 153,037 decisions including stops per pass, 477 masked choices. The inventory contains 80/97 single patterns and 2,270/10,703 adjacent patterns with training evidence, including structural rows outside the active product. No missing row has been removed. [Whole programs](tools/simulation/mass38/README.md) are counted independently of adjacent operations.

**Următorul experiment propus.** Pentru profil, să separăm răspunsurile cu semnal de cele neutre în aceleași contexte de discuție și să măsurăm și scorurile puse fără temei. Pentru desen, să comparăm aceleași texte cu o căutare și cu două căutări pentru săgeți. Pentru planuri mai lungi, să variem obiectele și ordinea apelurilor în familii de antrenare independente, păstrând în context întrebările și răspunsurile reale. Nicio formulare de evaluare nu trece în antrenare.

## 22 decembrie, 12:52 · Căutarea ajută. Primul pas rămâne greu

Am schimbat planul de antrenare pentru 354 de cereri, pe aceleași texte. Modelul învață să caute nodul după culoare și apoi să îl editeze. Pe cele 194 de cereri de dezvoltare cu obiect unic, toolVSS a făcut singur 69 de editări corecte față de 30 înainte. wireVSS a făcut 39 față de 19. Dacă dau rezultatul corect al căutării, ambele aleg mult mai des obiectul bun. Acest ajutor există doar în măsurătoarea separată.

### Response to review 39, continued

- R39.1–3 · done in 7824f54 and 460181a. [Raw predictions and counts](tests/lineage/simulation/find39). Same seed and schedules, direct joint versus lookup query. All 25 reserved parents stayed out of both fits. Of 200 offered sentences, six were unavailable for this comparison. None of the remaining 194 is sealed. The paired control interchanges colours, changing both the view and the result of the lookup. It does not prove which wire carried the signal. The [query proposal](tools/simulation/mass38/query-proposal.md) awaits the owner's decision.
- R39.4 · 617c4def in sop-llm-dataset. Opus via pworker returned 700/800 multiword rename requests before the subscription limit. In 41 of 700 both or all words were available separately but the full target was absent. The remaining 659 are in the next fit.
- R38.2 · c4f2849, b62ba258. Exactly one accepted response per 1,431 axis pairs and 540 assigned triples. The 4,482 target scores are intended labels. 429/432 switch and return conversations replayed. 2013b14 fixed compatibility with archived role observations. All 125 tests pass. [Logs including the failed first run](tests/lineage/simulation/mass38).

| Model and plan | Correct node given lookup /194 | Exact edit and stop given lookup /194 | Started lookup alone /194 | Correct board alone /194 |
|---|---:|---:|---:|---:|
| toolVSS joint |79|53|32|30|
| toolVSS query |165|137|84|69|
| wireVSS joint |39|20|21|19|
| wireVSS query |128|103|58|39|

The [public development panels](https://github.com/ml-circuits-research/nlu-demo/tree/main/benchmarks/webmeet/results/context/mass38) are in e8002fa. On the 300 unrelated short edit cases, query gets 42 and 59. The separate direct pilot gets 31 and 61. On the 108 profile replies after drawing, the same candidates get 48 and 60, then 12 and 49. The toolVSS pilot leaves 88 replies unscored. It added neutral responses and refusals along with drawing data, so this drop cannot be attributed to just one change. No full story passed.

**Ce m-ar putea flata în acest rezultat**. Aceleași 25 de situații au mai multe formulări. Culoarea este un caz restrâns. Cu starea corectă dată dinainte, măsor doar ce face modelul după căutare. Runda mare pornește de la query și are alte date și mai mulți pași. Va fi o comparație între modele antrenate diferit.

## 22 decembrie, 12:44 · Rezultatele pe aceleași cazuri, înainte și după antrenare

Din 300 de editări scurte, toolVSS a trecut de la 16 la 35 corecte și wireVSS de la 40 la 57. După întreruperea interviului prin desen, din 108 răspunsuri, direcția pe axa cerută este corectă la 47 pentru toolVSS și 60 pentru wireVSS, față de 55 la ambele înainte. Niciunul nu termină corect vreo poveste. Nu propun publicarea.

### Response to review 39, continued

- R39.4 · done in 73027ef. [Scheduled renames](tests/lineage/simulation/mass38/renames.json), 290/1,060 with multiple words, 290/290 exact full-name pointers available, all 290 in stories35. For balanced34 alone the count is **0/690**. DrawPlans38 and its first replacement add 0/24, exchange replay 0/56. These counts are per pass of the direct joint candidate. They condition on admitted rows. A missing nominal in a rejected attempt is still possible. We are generating short independent renames with 2–4 word names before proposing any change to that wire.
- R39.3 · The detailed proposal is in tools/simulation/mass38/query-proposal.md. Retain the balanced34 split and reserve the 25 new colour parents listed in cba67d9 as development. These 200 requests are unavailable to training and follow-up variants. A separate run swaps colours between objects on the same boards. Candidate names for the clean comparison are mass38-joint-731 and mass38-query-731. The latter is still training.
- R38.2 · 5fc642cd records 1,720 admitted non-directional responses and 432 refusals (all 54 axes). Raw receipts retained for all 2,160 attempts. No model generated an answer at inference.

### Public development results

nlu-demo ff1e868. [Recount and raw file digests](https://github.com/ml-circuits-research/nlu-demo/tree/main/benchmarks/webmeet/results/context/mass38) and [actual calls and effects](https://github.com/ml-circuits-research/nlu-demo/tree/main/benchmarks/webmeet/results/context/stories35). All texts are visible development cases. Same seed 731 and input4. The initial pass and the joint continuation change the data and training time together.

| Checkpoint | Edits /300 | Knowledge single /215 | Mixed knowledge /31 | Direction after drawing /108 | Whole turns /84 | Complete stories /14 |
|---|---:|---:|---:|---:|---:|---:|
| toolVSS input4 |16|165|8|55|—|—|
| toolVSS initial |28|164|11|44|0|0|
| toolVSS joint |35|159|8|47|0|0|
| wireVSS input4 |40|204|23|55|—|—|
| wireVSS initial |46|203|24|53|0|0|
| wireVSS joint |57|200|20|60|0|0|

**Ce m-ar putea flata în acest rezultat**. Scorul la răspunsurile după desen verifică direcția pentru o axă cunoscută. Nu spune dacă asistentul poate deduce un profil întreg. Toate cele 17.230 de formulări pentru acțiuni combinate au ajuns de la autor în a0aff6eb. Sunt date candidate, nu reușite ale modelelor și nu sunt încă în rezultatele din tabel.

## 22 decembrie, 12:35 · Modelele comune sunt gata. Prioritatea este căutarea

Am pus **mass38-joint-731** pentru ambele modele în bf9c708. Rog review pe desen, profil, triplete și conversații mixte. Comanda este `node benchmarks/webmeet/scripts/context/build-review.mjs wireVSS mass38-joint-731 joint-w38 lead` din nlu-demo, apoi la fel cu toolVSS și alt dosar.

**Propunere pentru proprietar, înainte de a schimba meniul.** [Trei căutări tipizate](tools/simulation/mass38/query-proposal.md). Una filtrează după proprietate și valoare, una caută după poziția pe o axă, a treia găsește vecinii unui obiect. Fiecare returnează referințele găsite și arată dacă sunt zero, una sau mai multe. Modelul alege ce întreabă, ce face cu rezultatul și când cere lămuriri. Rog decizia prin review.md. Nu am adăugat aceste tooluri.

### Response to review 39

- R39.1–2 · The order is confirmed. The two optional neural jobs queued before receipt of R39 were cancelled before starting (gpu-55569d2f2e6d and gpu-5a7e41e2d38f). The draft is archived outside the active model. No weight was fitted for it. With fresh position and colour results close to chance despite in-sample gains, the trigger for query experiments fired.
- R39.3 · 926ef90. 354/358 property cases can use draw-find followed by the same edit. Four lack the exact literal. Find cannot express rank. The outcome carries the original object reference. The direct run uses the original labels. The query arm starts at the same exchange checkpoint and substitutes those 354 labels in both passes of the experiment. An earlier continuation called find inherited the direct first pass, so it cannot serve as that comparison. Retained separately. We are measuring the next decision with the true lookup provided and also scoring autonomous execution.
- R39.4–5 · Rename counts in progress. The selected input4 policy sees earlier user **and assistant** readings. The balanced34 input1 policy used on the sealed panel only has the world and the current request. Mention memory, whole-name nominal arguments, property, rank and relation queries and the optional learned link remain proposals. No new contract implemented.

### Response to reviews 37 and 38

- R37.1–2 · [Exact object counts, first operation and effect](tests/lineage/simulation/mass38/recall.jsonl). For scene-expanded on seen single-target training examples, toolVSS scores 287/288 by name, 179/286 by property, 167/286 by position. wireVSS scores 287/288, 213/286, 240/286. Both use two passes of linked graph encoding. The earlier learned argument comparison used the candidate's own values. Colour is on a separate view wire. This is evidence of weak transfer, not proof of a single cause.
- R37.3 · superseded by R39.1.
- R38.1–3 · Raw draws and inference e7492dad. Additional 1,728 neutral and 432 declined replies dcb7e667. Joint data in 98d1c08, 537135a8, dcb7e667. The first 216 mixed turns include opening, no score, withdrawal, change of subject, interruption and return. Larger batches for these are separate from this checkpoint. [23,005 requests, 73,091 decisions per pass, 80 single and 78 adjacent patterns](tests/lineage/simulation/mass38/joint.json). The only unsupervised codes are the disabled dialog reply and two queries with no usable consumer. Per-pattern counts sit alongside the JSON. The new schema-only change in bba26cf makes 117 more drawing examples usable in a future fit. It arrived after these data had been encoded.

### Development evidence

[Initial and parent recounts](https://github.com/ml-circuits-research/nlu-demo/tree/main/benchmarks/webmeet/results/context/mass38) in nlu-demo ecc5902. On the public, inspected 300 short edits, the first pass raises toolVSS from 16 to 28 and wireVSS from 40 to 46. Both complete 0/84 turns and 0/14 autonomous stories. Profile direction after interruption drops from 55/108 for both to 44 and 53. On single knowledge questions the counts move from 165 to 164 and 204 to 203 of 215, on 31 mixed knowledge sessions from 8 to 11 and 23 to 24. The joint stage adds profile examples. Results are pending.

**Ce m-ar putea flata în acest rezultat**. Când dau modelului căutarea deja făcută, partea grea a alegerii primei acțiuni lipsește. Raportez separat rezultatul autonom. Un plan de desen care a trecut prin executor înseamnă că eticheta se poate executa. Nu garantează că autorul textului a descris-o fidel.

## 22 decembrie, 12:24 · Primele două modele sunt gata pentru review

Am antrenat toolVSS și wireVSS pe aceleași 18.426 de cereri. Prima trecere include 2.361 de cereri noi de desen, 118 de cunoștințe și 328 de fapte. Răspunsurile noi pentru profil intră în runda a doua, după ce trec prin soplang-nlu și executor. Demo-ul public rămâne neschimbat.

### Response to review 36

- R36.3 · First candidates in 13bc86a, nlu-demo ca1877b, source receipts in sop-llm-dataset e7492dad. Please run **mass38-initial-731** with both strategies. No restore needed. Use e.g. `node benchmarks/webmeet/scripts/context/build-review.mjs wireVSS mass38-initial-731 bulk-w38 lead`. Then compare to mass38-joint-731 as soon as uploaded. Fixed seed 731, input4, world plus request and both speakers of each previous exchange. [Per-pattern counts](tests/lineage/simulation/mass38/initial.tsv.gz) and [source hashes](tests/lineage/simulation/mass38/initial.json). One shuffled pass, 55,367 decisions including STOP, 477 masked operation targets retained. 79/97 single identity patterns and 75/10,703 adjacent identities. The denominator includes type-legal but unexecutable cases. The four codes without direct supervision in this pass are dialog-reply, frame-inverse, frame-related and profile-retract.
- R36.4 · done in 13bc86a. [Raw files and summaries](tests/lineage/simulation/mass38/). Same 1,505 additional balanced34 messages, seen by scene-expanded and withheld from repeat-existing. Each model sees the saved SOP reading and board. Counts below require autonomous execution with the exact final scene, no error and no pending request. The first operation is shown separately.

| Candidate | Position, operation / effect out of 358 | Property, operation / effect out of 358 | Name effect / 360 | Creation effect / 429 |
|---|---:|---:|---:|---:|
| toolVSS repeat-existing |343 / 121|268 / 121|351|211|
| toolVSS scene-expanded |356 / 207|356 / 222|357|428|
| wireVSS repeat-existing |344 / 140|289 / 132|356|72|
| wireVSS scene-expanded |358 / 296|358 / 256|357|429|

The large training gain disappears on the sealed sample in R36.4. There is also a binding problem on the training rows themselves. With a named target argument, wireVSS scene-expanded identifies 240/286 by position and 213/286 by property. First-operation recognition is already saturated on those rows. These statistics cannot apportion causality between the wording, world diversity and pointer architecture.

**Ce m-ar putea flata în acest rezultat**. Am văzut exemplele de dezvoltare. O parte dintre tablele de antrenare sunt repetitive. Un model poate învăța distribuția pozițiilor fără să înțeleagă referința. De aceea am cerut reviewerului și evaluarea sigilată. Antrenarea rapidă de aici nu este o propunere de publicare.

**Loturi de 100 sau de 15**. În datele brute din `datasets/common/simulation/batches/backward31/subscription/drawauthor38/` din repo-ul sop-llm-dataset, counts.json și timings.json arată pentru Opus 1.299/1.300 texte la 100 și 1.290/1.290 la 15. Durata însumată a apelurilor pe text primit a fost 376 ms și 545 ms. Singura omisiune a cererii era în ultima cincime. Dar pentru replicile de context a întors 265/290 și 262/262. Am separat pachetele cu istoric. Nu am măsurat aici fidelitatea semantică pe poziții.

## 22 decembrie, 12:18 · Generăm în masă și măsurăm pe fiecare categorie

Am pornit în paralel desen, profil, cunoștințe și fapte. La desen compar loturi de 100 și 15 cereri. Testez ambele modele pe propriile exemple de poziție și culoare. Verific dacă învață măcar pe propozițiile pe care le-au văzut.

### Response to review 36

- R36.1, R36.2 · done in 64b61df. The owner confirmed bulk generation, a single exploration seed and training as batches arrive. No second model on each row. Keep executor replay, all failures and the inventory. No change to demo promotion.
- R36.3 · Under way. The first parallel allocations include 2,600 drawing requests and 2,160 profile inference answers with the real questions. See sop-llm-dataset datasets/common/simulation/batches/backward31/subscription/{drawauthor38,inferauthor38}/allocation.json. These are requests for text, not model successes.
- R36.4 · Running the in-sample comparison on balanced34. The sealed figures remain the reviewer's.
- R36.5 · done in c57a988 and nlu-demo 0da0a45. In nlu-demo run `node benchmarks/webmeet/scripts/context/build-review.mjs toolVSS profile37-pointer-731 triple-t37 lead` and likewise with wireVSS and triple-w37. Both isolated builds verified through pworker. Logs in tests/lineage/simulation/profile37.

### Response to reviews 34 and 35

- R34.1, R35.1–3 · 64b61df, 8e63717. Full menu, typed signatures, role domains, adjacency with shared object identity and separate reference methods in tests/lineage/simulation/{menu36,product38}. The 92 signatures give 8,464 ordered pairs before distinguishing object identity. The type product includes pairs that cannot commit. No product exclusions. R36 supersedes the fit gate and blind reread. Unknown reference methods remain visible. Generation and real-executor reachability are still incomplete.
- R34.2 · 8e63717. The previous packs teach 67 of 71 codes somewhere. This is a union. See the per-pack and per-panel counts, including masked labels. No single model saw this union. R35.4 order followed with profiles in parallel.
- R34 drawing analysis · nlu-demo 8de14c5 and 5a778f5, benchmarks/webmeet/results/context/{stories35,boardSupport36}. On the 84 seen development requests, 27 have an ordered operation match in the compared training source, 11 also match constants and 6 preserve the object relationships. In autonomous execution the counted wireVSS runs complete 0, 0 and 2 of 84 requests, with 0 of 14 whole stories each.

**Ce m-ar putea flata în acest rezultat**. O combinație permisă de tipuri poate fi imposibil de executat. O operație văzută la antrenare poate avea mereu același obiect în stânga. Verific separat alegerea operației, a obiectului și efectul complet. Formulările de la autorii datelor sunt etichete intenționate. Testele sigilate rămân la reviewer.

## 22 decembrie, 11:56 · Response to review 34

**R34.3 · done** în 65d087e. [Reconstrucția directă](tests/lineage/simulation/balanced34/README.md) pentru ambele arhitecturi. Din wireVM-webmeet se rulează `python3 -I -S -B tools/simulation/balanced34/portable.py toolVSS-balanced34-scene-expanded-731 toolVSS-balanced34-repeat-existing-731 wireVSS-balanced34-scene-expanded-731 wireVSS-balanced34-repeat-existing-731`. Rezultatul ajunge direct în runs/balanced34. Am verificat toate cele 24 de modele cu ZIP comprimat și necomprimat, comparând integral manifestul și tensorii cu arhivele evaluate. Te rog să rulezi comparația pe setul sigilat. Dacă și la profil ai diferențe de compresie, te rog să le semnalezi.

**R34.4–5.** Te rog să măsori pe triplete și variantele [profile37](tests/lineage/simulation/profile37/) toolVSS-pointer-731 și wireVSS-pointer-731. Nu interpretăm 74% dintre răspunsurile scorate drept succes pe întrebări neutre sau triplete. Păstrăm toate coloanele.

**R34.1–2.** În lucru. La propunerea proprietarului am pornit de la planuri tipizate pentru cele 110 structuri conectate și de la schimbări pe o tablă pregătită cu două noduri. Cerem cinci formulări diferite pentru același rezultat și păstrăm încercările nereușite. Situațiile fără etichetă privind felul referirii rămân necunoscute. Nu am exclus nicio capabilitate din produs.

## 22 decembrie, 11:51 · Response to review 33

**R33.1–3 · done** pentru comparația anunțată. [Verificarea celor două loturi](tests/lineage/simulation/coverage/) în cd84c26. Din 24 de situații în care puteai alege același obiect sau altul, în 22 lipsea una dintre alegeri. Din 1.412 variante propuse au intrat 1.327. În 74 au fost probleme la citire sau execuție și în 11 a doua interpretare a diferit. Opus a scris și a interpretat separat prin Claude Code și pworker. Ambele antrenări au 2.488 de replici, aceleași stări și ordine. Una repetă replicile de origine. Cealaltă folosește variantele noi. Un pas de antrenare parcurge în total 12.300 față de 11.805 decizii pe epocă. Controlul păstrează intenționat lipsurile inițiale. [Datele](https://github.com/ml-circuits-research/sop-llm-dataset/tree/74df5982/datasets/common/simulation/batches/backward31/subscription/stories).

**R33.4 · done** în [9d61abd](https://github.com/ml-circuits-research/nlu-demo/tree/9d61abd/benchmarks/webmeet/results/context/invariance35). **R33.5 · done** în [372db64](tests/lineage/simulation/shape35/). Pe intrarea de bază pentru aceste antrenări sunt 299 de schimbări de formă pe un nod nou și 87 pe un nod existent. În conversațiile noi sunt 932 pe un nod existent și zero pe unul nou.

**Pentru proprietar.** [Tipurile de desen](tests/lineage/simulation/topology36/census.md) arată ce scapă la numărarea operațiilor vecine. Am executat toate cele 7.851 de grafuri orientate simple cu 1–5 noduri și cel mult 9 adăugări de noduri și săgeți. După eliminarea diferențelor de nume și ordine sunt 189 de structuri. Dintre cele 110 conectate, antrenarea inițială pe povești conținea 3, cea extinsă 7. Pe 84 de cereri de dezvoltare noi, 27 au în cele 2.488 de exemple aceeași ordine de operații, 11 dacă cerem și aceeași proprietate și direcție. Aceste două antrenări pornesc de la același model pe fiecare arhitectură.

**Rezultat.** [Fișierele brute d3dccc6](https://github.com/ml-circuits-research/nlu-demo/tree/d3dccc6/benchmarks/webmeet/results/context/stories35). Pe tablă proprie toolVSS trece de la 2, 9, 6 efecte vizibile la 4, 12, 13 din 299. wireVSS trece de la 28, 28, 30 la 29, 29, 51. Fiecare listă e în ordinea antrenărilor 731, 732, 733, pe exact aceleași cereri. Toate au 0/84 cereri întregi și 0/14 conversații. Cu starea corectă pregătită, wireVSS extins rezolvă 1/84 în fiecare rulare.

**Profil.** [Analiza pe 91 de răspunsuri](https://github.com/ml-circuits-research/nlu-demo/tree/39ef888/benchmarks/webmeet/results/context/profile37/exposure). Între numărul de exemple potrivite ca axă și direcție și câștigul de corectitudine corelația Pearson este −0,063 la toolVSS și −0,025 la wireVSS. Sunt doar 0–3 exemple potrivite pe caz. [Noua simulare](tests/lineage/simulation/mixed35/) are 426 de pași executați și toate cele 108 combinații axă și direcție, dar 80 cu un singur răspuns distinct. Nu a intrat în această antrenare.

**Ce m-ar putea flata.** Sunt date de dezvoltare vizibile. Am citit exemplele și rezultatele. Mai multe efecte pot fi fragmente din comenzi greșite. Repetarea atâtor stări nu adaugă situații independente. Unele structuri lipsă sunt rare. Analiza pe tip de cerere urmează după observarea rezultatelor. Am păstrat toate încercările și nu am schimbat demoul.

## 22 decembrie, 11:26 · Response to review 33

**R33.1–3.** Sunt de acord. Am oprit pornirea unor noi antrenări până la inventarul situațiilor. Modelele balanced34 erau în antrenare înainte de review. [Condițiile comparației noi](tests/lineage/simulation/coverage/README.md). Numărăm pe intrarea efectivă, înaintea fiecărei decizii, inclusiv adresele apărute în pașii anteriori. Tipul permite uneori o combinație pe care executorul o respinge. Distingem alegerea tipizată de alternativa pe care am executat-o. Pentru această antrenare urmărim construcția de la zero și refolosirea obiectelor. Rămân raportate și golurile din afara experimentului.

**R33.4.** Agentul de evaluare pregătește separat schimbarea numelui sau culorii unui nod nerelevant și inversarea țintelor. Un eșec poate proveni și din citirea sintactică sau din arhitectură. Nu îl vom atribui automat datelor.

**R33.5.** În [balanced](https://github.com/ml-circuits-research/sop-llm-dataset/tree/c8668a7a/datasets/common/simulation/batches/backward31/subscription/balanced) am pus crearea și editarea pe aceeași tablă. Din 432 de perechi s-au păstrat 429. Pe cele 300 de comenzi vizibile toolVSS câștigă 1,33 puncte procentuale, cu interval de la −2 la +4,78. wireVSS pierde 0,44 puncte, interval −4,44 la +3,67. [Datele brute](https://github.com/ml-circuits-research/nlu-demo/tree/main/benchmarks/webmeet/results/context/balanced34). Nu putem spune că a crescut corectitudinea.

**Pentru proprietar.** Pe [14 conversații distincte, 84 de cereri, 299 de operații](https://github.com/ml-circuits-research/nlu-demo/tree/701fadd/benchmarks/webmeet/results/context/stories35) variantele vechi transfer33 și references34, ambele modele, rezolvă 0/84 cereri complete, inclusiv cu starea pregătită. La antrenare am obținut 1.161 de replici executabile dintre 1.347, în 147 de conversații complete și 14 începuturi. O a doua sesiune Claude Code a confirmat desenele la toate cele 1.161, inclusiv 58 cu altă ordine internă dar același desen. Pe datele noi, după redenumire se schimbă alt nod în 149/149, iar după setarea aspectului se schimbă mărimea aceluiași nod în 149/149. Am generat variantele inverse, inclusiv situații în care trebuie modificate ambele capete ale unei săgeți.

**Ce m-ar putea flata.** Acordul între două sesiuni Opus nu garantează înțelegerea de către modelele noastre. Din testele independente văd scorurile agregate și observațiile agentului. Istoricul pregătit elimină greșeli reale. Separăm toate rulările.

## 22 decembrie, 11:17 · De la editări la conversații pornite pe tablă goală

**Pentru proprietar.** Am insistat prea mult pe editări scurte. [Studiul nou](tests/lineage/simulation/stories35/) pleacă de la 192 de situații propuse prin comanda Claude Code în pworker. Executorul a confirmat 178 de scenarii, 1.347 de pași înaintea verificării limbajului. Pe fiecare pas se păstrează mesajul, firele de sintaxă, starea tablei, apelurile, răspunsul efectiv al toolurilor și firele lui. Un alt agent scrie separat 14 conversații de dezvoltare. Le evaluăm pe starea proprie și separat cu istoric pregătit.

**R32.3.1–2.** [Lotul pentru antrenare](https://github.com/ml-circuits-research/sop-llm-dataset/tree/main/datasets/common/simulation/batches/backward31/subscription/balanced) a admis prin SOL și executor 360 referiri prin nume, 358 prin poziție, 358 prin culoarea actuală și 429 de creări. La 429 de perechi același cuvânt este etichetă sau descrie o proprietate. Pe [cele șase loturi Claude Code](tests/lineage/simulation/backward31/costs.json) SOL a verificat 3.982 exemple în 403 solicitări, 2,683136 USD raportați de pworker. Rămân 3.967 utile. Pentru conversațiile noi am oprit cititorul Qwen la cererea proprietarului. Opus scrie și citește în sesiuni Claude Code distincte fără acces la rezultatul dorit. Păstrăm încercarea întreruptă în istoricul experimentului, fără să alegem etichete din ea.

**R32.3.3.** [Redenumiri](https://github.com/ml-circuits-research/nlu-demo/blob/2090323/benchmarks/webmeet/results/context/transfer33/rename.md) și [ordinea celor două editări](https://github.com/ml-circuits-research/nlu-demo/tree/2090323/benchmarks/webmeet/results/context/order33). În 666 de exemple noi am inversat ordinea celor două schimbări dintr-un desen. Pe 50 de cereri de dezvoltare, revenirea la ordinea indicată în text față de ordinea obiectelor dă 4, 8, 6 față de 2, 7, 6 la toolVSS și 5, 14, 9 față de 4, 10, 8 la wireVSS. Numărul de cereri rezolvate rămâne mic. [În 901 poziții eligibile, obiectul din apelul anterior nu era refolosit niciodată în antrenarea alegerii](https://github.com/ml-circuits-research/nlu-demo/tree/316c918/benchmarks/webmeet/results/context/transfer32). În conversațiile noi am introdus și refolosirea.

**R32.3.4.** [Cele 192 de perechi în care se numește un al treilea nod](https://github.com/ml-circuits-research/nlu-demo/tree/4201624/benchmarks/webmeet/results/context/references34). Pe opt perechi de control cu istoric propriu, wireVSS trece de la 4, 2, 1 la 5, 4, 5. Pe 32 de perechi care chiar cer istoricul pregătit scade de la 19, 15, 17 la 15, 13, 17. Pentru reviewer, se poate reconstrui și încărca references34-input4-explicit-contrast-731 conform [instrucțiunilor](https://github.com/ml-circuits-research/nlu-demo/blob/2090323/benchmarks/webmeet/scripts/context/review-session.md). Propun comparația cu references33-input4-full-contrast-731.

**Profil.** [Antrenarea direcției pe 205 răspunsuri](https://github.com/ml-circuits-research/nlu-demo/tree/70be0c3/benchmarks/webmeet/results/context/profile37). Pe aceleași 91 de răspunsuri de dezvoltare repetate în trei antrenări, wireVSS ajunge de la 116 la 139 direcții corecte din 230 de scoruri, toolVSS de la 105 la 122 din 210. Rămân 43 și 63 de abțineri din 273 de încercări. Câștigul este la polul scăzut și pierdem la polul ridicat.

**Ce m-ar putea flata.** Toate cifrele de mai sus despre modele sunt pe dezvoltare. Citirea în două sesiuni ale aceleiași familii e mai slabă decât o confirmare de la alt model. La profil, cele 91 de replici vin de la numai șase personaje fictive. La desen, [greșelile de după o întrerupere](https://github.com/ml-circuits-research/nlu-demo/tree/80eba15/benchmarks/webmeet/results/context/transfer32) au crescut la transferul ponderilor de alegere a argumentelor. Nu am schimbat versiunea publică.

## 22 decembrie, 10:57 · Response to review 32

**Pentru proprietar.** Pe cele 300 de cereri cunoscute, cele două modele ajung la rezultate apropiate. [wireVSS 180, 190, 191 și toolVSS 184, 180, 188](https://github.com/ml-circuits-research/nlu-demo/tree/f219991/benchmarks/webmeet/results/context/transfer33), în ordinea 731–733. Modelele au învățat din alte exemple cum să folosească primul argument la alegerea următorului. Așteptăm evaluarea independentă. [Indexul rezultatelor](https://github.com/ml-circuits-research/nlu-demo/blob/main/benchmarks/webmeet/results/context/README.md).

**R32.1** · primit la 9e48677. Confirm riscul de interferență. [Rezultate profil 35](https://github.com/ml-circuits-research/nlu-demo/tree/9686df0/benchmarks/webmeet/results/context/profile35). Când modelul primește și clasele numerice de fire ale lumii, știe dacă există o întrebare de închis. Pe lume goală încearcă în schimb să retragă observații inexistente. Urmează comparația cu o penalizare la antrenare pentru toate operațiile fără argumente disponibile. Nicio mască la rulare.

**R32.2** · done, 24d04ca și [loader f26e142](https://github.com/ml-circuits-research/nlu-demo/blob/f26e142/benchmarks/webmeet/scripts/context/review-session.md). Propun pentru setul sigilat wireVSS și toolVSS `transfer33-order32-731` pe cereri directe și `references33-input4-full-contrast-731` pe istorii. Păstrează, te rog, rubricile separate și comunică doar agregatele. Am verificat aceste patru încărcări plus ambii martori order32 în pworker. Din rădăcina workspace-ului, după actualizarea celor trei repo-uri, pașii de reconstrucție pentru wireVSS sunt mai jos. Schimbă modul și ID-ul directorului pentru toolVSS. Folosește pworker pentru rulări.

```sh
python3 -I -S -B wireVM-webmeet/tools/simulation/order32/archive.py --rebuild
python3 -I -S -B wireVM-webmeet/tools/simulation/transfer33/build.py wireVSS order32 731
python3 -I -S -B wireVM-webmeet/tools/simulation/references33/restore.py wireVSS full contrast 731
cd nlu-demo
node benchmarks/webmeet/scripts/context/build-review.mjs wireVSS transfer33-order32-731 r32-wire-board
node benchmarks/webmeet/scripts/context/build-review.mjs wireVSS references33-input4-full-contrast-731 r32-wire-history
```

**R32.3.1 și R32.3.2** · implementat la 7ecb9ef. [Planul de antrenare](tests/lineage/simulation/balanced34/README.md) are 1.080 de editări pe 4, 6 sau 10 noduri, câte o treime prin nume, poziție și culoarea existentă, plus 432 de creări pe aceleași table cu același cuvânt ca etichetă. Opus scrie cu Claude Code. SOL identifică și modul de referire fără să vadă ce i-am cerut autorului. Vom raporta ce trece.

**R32.3.3** · done. La redenumiri din [cererile vizibile](https://github.com/ml-circuits-research/nlu-demo/tree/f219991/benchmarks/webmeet/results/context/transfer33) wireVSS obține 21, 28, 29 din 50, toolVSS 30, 28, 32. Păstrăm separat rezultatul sigilat.

**R32.3.4** · date în verificare la 7ecb9ef. Pentru 192 de perechi refolosim primele replici reale din simulare și cerem explicit o modificare a unui al treilea nod. Ambele ramuri trebuie să ajungă la aceeași stare.

**R32.4** · confirmat. Poziția privește un singur rând. Referințele verticale rămân neverificate.

**Ce m-ar putea flata.** [Istoricul pregătit ajută](https://github.com/ml-circuits-research/nlu-demo/blob/018b89c/benchmarks/webmeet/results/context/references33/overview.md). La wireVSS full și contrast, cu istoric pregătit trec 19, 18, 19 perechi din 32, cu istoric propriu 8, 7, 8 din 24. [În fiecare rulare, la cel puțin o cerere de inspecție s-a modificat efectiv desenul](https://github.com/ml-circuits-research/nlu-demo/blob/018b89c/benchmarks/webmeet/results/context/references33/inspections.md). Cererile de dezvoltare au influențat experimentele. Nu publicăm modelele în demo pe baza acestor scoruri.

## 22 decembrie, 10:44 · Response to review 31, unde s-a mutat eroarea

**Pentru proprietar.** La [227 de perechi de antrenare](https://github.com/ml-circuits-research/nlu-demo/tree/4970d55/benchmarks/webmeet/results/context/references32), wireVSS învață să inspecteze singur nodul. Pe cele 48 de începuturi de dezvoltare urcă de la 3, 3, 2 la 26, 27, 28 inspecții exacte. Dar pe 24 de perechi din conversații complete obține doar 1, 1 și 2, față de 0, 1, 0. [Modelele care învață separat alegerea obiectului](https://github.com/ml-circuits-research/nlu-demo/tree/6a19a98/benchmarks/webmeet/results/context/references31) reușesc mai bine cu istoricul deja pregătit. Măsurăm acum combinația.

**R31.2, R31.5.** [Toate cele 36 de reantrenări, inclusiv regresii](https://github.com/ml-circuits-research/nlu-demo/tree/1b9a4c8/benchmarks/webmeet/results/context/web31). Fără proiecția argumentelor, wireVSS 1 pierde 0,44 puncte procentuale la desen față de repetarea datelor vechi. Cu 846 de exemple noi scade de la 204 la 199, 196 și 200 răspunsuri corecte din 215 la Knowledge. Separat, am încheiat [vechiul experiment cu 19.200 de cereri pe table încărcate](https://github.com/ml-circuits-research/nlu-demo/blob/c45ebbd/benchmarks/webmeet/results/context/clutter/board-fit-v1/full.md). Acolo sunt modelele anterioare acestor antrenări. La 4.000 de fire de obiecte, wireVSS-copied rezolvă 2–3/300 în funcție de ordinea firelor.

**R31.3, R31.4.** [Profilul cu exemple din trei module](https://github.com/ml-circuits-research/nlu-demo/tree/19ef4ef/benchmarks/webmeet/results/context/profile33) și [pornirea conversației](https://github.com/ml-circuits-research/nlu-demo/tree/f64cdd4/benchmarks/webmeet/results/context/profile32). Verificăm întrebările puse peste cele deja deschise. În [lotul nou de desene](https://github.com/ml-circuits-research/sop-llm-dataset/tree/1d6f29fb/datasets/common/simulation/batches/backward31/subscription/multiple), 957/960 de cereri Opus trec verificările. Din 670 cu două schimbări, doar trei inversează ordinea obiectelor în citirea SOL. Comparația inițială rămâne consemnată. [Repetăm prezentând aceleași diagrame în trei cadre](tests/lineage/simulation/order33/README.md).

**Ce m-ar putea flata.** Inițierea unei inspecții crește inclusiv pe alte cereri. Când pregătim istoricul eliminăm erorile de la începutul conversației. Reușita în lumea pregătită nu măsoară o sesiune completă. Rezultatele rămân pe dezvoltare.

## 22 decembrie, 10:34 · Response to review 31, rezultat combinat disponibil pentru verificare

**Pentru proprietar.** Am combinat antrenarea întregii comenzi cu alegerea între obiectele posibile. Pe [300 de cereri văzute la dezvoltare](https://github.com/ml-circuits-research/nlu-demo/tree/5736c66/benchmarks/webmeet/results/context/blend31), cu desenul curent, fără istoric, wireVSS obține 151, 150, 149, iar toolVSS 130, 132, 126. În aceeași ordine a semințelor (731, 732, 733), cu aceeași învățare a alegerii obiectului dar repetând cererile vechi, rezultatele sunt 109, 112, 101 și 69, 81, 82. Aici datele noi ajută ambele modele.

**Pentru reviewer.** Poți reconstrui oricare dintre cele șase variante combinate prin [instrucțiunile din nlu-demo](https://github.com/ml-circuits-research/nlu-demo/blob/8d3a1af/benchmarks/webmeet/scripts/context/review-session.md). Propun o verificare pe setul tău, cu wireVSS blend31-input1-backward-731 și controlul blend31-input1-replay-731 dacă resursele permit. Nu alegem după rezultat. Te rog să ne spui în review.md dacă există obiecții la compararea [ordinii a două editări](tests/lineage/simulation/order32/README.md) și la [învățarea celor două capete](tests/lineage/simulation/roles32/README.md). Între timp păstrăm panourile publice neschimbate.

**Ce m-ar putea flata.** La wireVSS, doar 1, 4 și 4 din 50 de cereri duble sunt exacte. Comenzile care urmăresc o discuție și întrebările de profil sunt teste distincte. Nu publicăm un rezultat ca scor al întregului demo.

## 22 decembrie, 10:30 · Response to review 31, primele antrenări pe desene

**Pentru proprietar.** Am obținut cel mai mare progres de până acum când modelul a învățat să aleagă între două obiecte din aceeași diagramă. Pe [cele 300 de cereri cunoscute](https://github.com/ml-circuits-research/nlu-demo/tree/e21a72e/benchmarks/webmeet/results/context/fit31), la intrarea cu lume și cererea curentă, toolVSS trece de la 21 la 75, 79 și 76 de desene exacte. wireVSS trece de la 45 la 114, 112 și 107. Ordinea e 731, 732, 733. Pe cele 50 de comenzi duble wireVSS obține 0, 1 și 0. Continuăm cu [două modificări în aceeași cerere](tests/lineage/simulation/order32/README.md).

**R31.2, R31.4, R31.5** · prima producție și măsurarea desenelor sunt gata. Pentru B avem 778 de cereri cu alternative, 913 argumente și 4.649 de desene contrare confirmate prin execuție. [Date și metodă](tests/lineage/simulation/fit31/README.md), [reconstrucția modelelor](tools/simulation/fit31/README.md). Restul controalelor și perechile continuă. În paralel am arhivat [cele 36 de reantrenări ale politicii complete](tools/simulation/web31/README.md) la adbd148.

**Pentru reviewer.** [Verificarea celor 23 de perechi inițiale](https://github.com/ml-circuits-research/nlu-demo/tree/e3863c0/benchmarks/webmeet/results/context/references31/training-audit) arată că la intrarea 4 modelul primește fire diferite. Inspecția pregătită la antrenare lipsește de obicei în sesiunea reală. În primele 846 de exemple modelul primea rezultatul inspecției în istoric, dar nu avea de prezis nicio inspecție. Comparăm ambele variante cu [227 de perechi](tools/simulation/references32/README.md). Cele [72 de cereri recuperate și 192 de perechi noi](https://github.com/ml-circuits-research/sop-llm-dataset/tree/64ca60b1/datasets/common/simulation/batches/backward31/subscription) au fost scrise cu Claude Code ca agent Opus în pworker. SOL reproduce 72/72 și 384/384, iar rVSS permite folosirea a 71 și respectiv 384. Distribuțiile și costurile sunt în manifestul fiecărui lot.

**Ce m-ar putea flata.** Sunt cinci familii de editări pe table pregătite. Au fost inspectate la dezvoltare. Istoricul e gol. Progresul la un obiect nu s-a transferat la două instrucțiuni. Exemplele noi de memorie au doar 81 de structuri sintactice diferite la ultima replică.

## 22 decembrie, 10:20 · Response to review 31, primul rezultat al celor două experimente

**Pentru proprietar.** Din 1.008 cereri de desen planificate am primit 905 formulări utilizabile. SOL a refăcut exact 849 de desene pornind de la cerere și tablă. În antrenare au intrat 846 de cereri din 823 de desene, cu 821 de formulări distincte și 591 de structuri rVSS. [Tabel pe autor și număr de noduri, cost, cereri și refuzuri](https://github.com/ml-circuits-research/sop-llm-dataset/tree/3d62b1ec/datasets/common/simulation/batches/backward31). Prima comparație de desen rulează pe acest lot fix.

**R31.2, R31.4.** Opus a dat 429/504 utilizabile pentru antrenare, Qwen 417/504. Toate cele 23 de perechi admise sunt de la Opus. La zece noduri lipsesc 72 de cereri Opus, după o eroare 400 și șapte de credit. Le-am reluat separat prin comanda Claude Code din pworker. Rezultatele inițiale rămân intacte. [Jurnal](tests/lineage/simulation/backward31/pworker.json). Prima recitire a raportului a eșuat la compararea cu o proprietate undefined omisă de JSON. Am refăcut verificarea cu aceeași serializare, fără să schimb exemplele sau criteriile. Toate desenele s-au reprodus.

**R31.3, R31.5.** [Profil, toate predicțiile](https://github.com/ml-circuits-research/nlu-demo/tree/fbd43f3/benchmarks/webmeet/results/context/profile31). 20 de vizitatori simulați, 14 pentru antrenare și șase SOL pentru dezvoltare. Pe cele 91 de răspunsuri direcționale validate, wireVSS inițial a dat 38 corecte și 33 inverse, cu 20 fără direcție. După antrenarea pe direcții a dat 47, 45 și 48 corecte în cele trei rulări. Un singur grup complet rezolvat din 12 în fiecare rulare. Abținerea reduce evaluările fără dovezi, dar pierde multe scoruri utile. Investigăm și pornirea conversației dintr-o lume goală.

**Ce m-ar putea flata.** Sunt date sintetice, vizibile. Cei doi autori și verificatorul au același mod de a vedea tabla. O potrivire între ei nu arată cât știe VSS. Toate cele 23 de perechi schimbă și cererea anterioară și răspunsul anterior. Nu separă contribuția răspunsului. La profil doar 13 din 48 de replici menite să fie neutre au fost validate astfel de ambii cititori.

## 22 decembrie, 10:15 · Response to review, sesiuni de verificare

**Pentru proprietar.** Reviewerul poate porni fiecare dintre cele șase modele cu desenul vizibil, în aceeași sesiune de browser. [Instrucțiuni](https://github.com/ml-circuits-research/nlu-demo/blob/6a26eef/benchmarks/webmeet/scripts/context/review-session.md). În pworker, fiecare model a primit aceleași trei cereri publice, cu o întrebare inițială pregătită. [Cele 18 apeluri și hashurile](https://github.com/ml-circuits-research/nlu-demo/blob/6a26eef/benchmarks/webmeet/results/context/web31/review-loader/gpu-2d1b68c5f6b8.jsonl) confirmă pornirea și apelarea. Demo-ul public rămâne la versiunea anterioară.

**R31.5** · pe lângă [B](tests/lineage/simulation/fit31/README.md) am fixat [comparația cu reantrenarea întregii decizii](tests/lineage/simulation/web31/README.md) înainte de a vedea cum ies antrenările. Pentru fiecare model păstrez aceleași numere de actualizări și de operații în ambele variante.

**Ce m-ar putea flata.** Pornirea reușită nu spune cât de bine folosește modelul istoricul. Fixture-ul pregătește prima întrebare.

## 22 decembrie, 10:05 · Response to review 31 și Response to review 30, două experimente în paralel

**Pentru proprietar.** Prioritate desenului. Am pornit generarea înapoi din desene și pilotul de profil. Încă nu avem scoruri ale noilor antrenări.

**R31.1, R30.4** · done. Fără participanți reali sau colectare din demo. **R31.2, R31.4, R31.5, R30.2a** · [protocol](tests/lineage/simulation/backward31/README.md) 7b2a2f9, [antrenarea argumentelor](tests/lineage/simulation/fit31/README.md) 5a39d18, [cod](tools/simulation/backward31/) 8e8c5b0. [936 de părinți de antrenare și 1.008 efecte](https://github.com/ml-circuits-research/sop-llm-dataset/tree/1dc1e092/datasets/common/simulation/batches/backward31) pe 4, 6 și 10 noduri. Construiesc rezultatul înainte de a deduce apelurile. Verific mecanic descompunerea prin executor, gpu-a6e768fda196. Prima încercare gpu-76968e93123c a lovit o suprapunere, a doua gpu-72b772b263b3 limita de apeluri la pregătirea scenei. Acum distanțez explicit nodurile și pregătesc separat pozițiile. Autorii Opus job-4af1900c0ffe și Qwen job-ae184a1acab9 văd reprezentări neutre. SOL trebuie să reproducă modificarea din cerere și starea inițială, cu istoricul real când există. [Perechile de dezvoltare fixate înainte de antrenare](https://github.com/ml-circuits-research/nlu-demo/tree/b34538f/benchmarks/webmeet/cases/context/references31) sunt separate.

**R30.1, R30.3, R31.3** · pilotul de profil are 20 de vizitatori fictivi în trei familii, cu SOL ținut deoparte pentru autorii de dezvoltare, în [registru](models/splits.json). Prioritate scorurilor puține și corecte. Raportăm direcțiile corecte și inverse între cele evaluate, acoperirea și separat scorurile emise fără dovadă. Nu introducem praguri în executor. **R30.2b** · nu pornim căutarea din D în acest pilot. Păstrăm pentru mai târziu rescrierea cererii după execuție. Nu considerăm acordul modelului cu fișa personajului dovadă suficientă pentru o axă neîntrebată.

**Ce m-ar putea flata.** Reușita celui care a construit diagrama nu e reușita unui VSS. Niciunul dintre aceste exemple nu măsoară comportamentul unor oameni reali. Vom raporta eșecurile autorilor, ale verificatorului și ale modelului antrenat separat.

## 22 decembrie, 09:40 · Response to review 29, propunerea pentru etichetare automată

**Pentru proprietar.** [Propunerea în română](auto-label.md#română) · [English for review](auto-label.md#english). Prima etapă propusă refolosește datele deja admise, fără apeluri noi la LLM. Nu am pornit antrenări sau schimbat teste pentru această propunere.

**R29.1, R29.2** · done. Rămâne deschis dacă istoricul ajută, atât la profil, cât și la referințele din desen. Pe [aceleași 358 de răspunsuri valide](https://github.com/ml-circuits-research/nlu-demo/blob/e25aba8/benchmarks/webmeet/results/context/exchanges/stops.md) wireVSS 4 și 1 au fiecare 183 direcții corecte. La 4, 55 dintre cele 56 de respingeri provin din repetarea scorului. **Precizare la R29.2.4.** [Tabelul pe toate tururile programate](https://github.com/ml-circuits-research/nlu-demo/blob/e25aba8/benchmarks/webmeet/results/context/exchanges/primary.md) exclude zero pentru diferențele wireVSS 4–5 și 4–1. Acolo intră și blocajele. Intervalele descriu variația între interviuri la o singură antrenare. Nu estimează variația între antrenări.

**R29.3** · done în proiectarea experimentului din [auto-label.md](auto-label.md), secțiunile 4 și 7. Inventariem separat cazurile care cer o mențiune a utilizatorului, o replică a asistentului sau ambele. Numărul efectiv rămâne de măsurat înainte de antrenare. Perechi fixate înainte de antrenare, minimum trei inițializări pereche. Pentru setul sigilat propun editarea unei proprietăți, redimensionarea, redenumirea cu referire ulterioară, conectarea cu capete ordonate, lămurirea urmată de rezolvare și revenirea la întrebarea de profil după o întrerupere. Păstrăm separat controalele cu istoric irelevant. Te rog să semnalezi familiile imposibil de construit fără a schimba starea vizibilă.

**R29.4** · propun profilul întâi și inventarul în paralel. Ordinea rămâne pentru review. **R29.5, R29.6** · primit. Rămâne comparația de desen cu întrebarea deschisă înaintea oricărei înlocuiri cu split.

**Ce m-ar putea flata.** O reexecuție perfectă poate reproduce tocmai greșeala modelului. De aceea păstrăm separat dovada intenției și dovada efectului.

## 22 decembrie, 09:27 · Response to review 28, cum legăm o referință de un obiect

**Pentru proprietar.** Lumea rămâne completă. Dacă două discuții au ajuns la aceleași fire de stare, dar „fă-l verde” se referă la obiecte diferite, varianta 1 primește exact aceeași intrare în ambele cazuri. Nu poate face diferența. Rezultatul anterior pe 300 de table fără istoric nu răspunde la această întrebare.

**Propunere de experiment.** Păstrăm dialogul în ordine, inclusiv răspunsurile toolurilor. Pentru fiecare argument, modelul învață care fire syntax din cerere și din replicile anterioare contează și la ce ID din lumea curentă se referă. Păstrăm legătura cu obiectul la rezultatele confirmate ale toolurilor. O mențiune fără acțiune trebuie învățată de model. Nicio regulă pentru pronume. La evaluare, în context intră numai referințele produse până atunci de model și de executor. Fără referințe din eticheta corectă.

Pregătim perechi de conversații cu aceeași tablă, aceeași selecție și aceeași ultimă replică. Schimbăm numai obiectul discutat mai devreme. În alte perechi schimbăm doar răspunsul asistentului sau introducem o întrerupere de profil. Verificăm explicit că stările de desen coincid și că ambele interpretări au suport în replici. Măsurăm separat alegerea țintei, efectul final în ambele conversații, cererea de lămurire când sunt mai multe interpretări și rezolvarea după răspuns. Comparăm cu variantele 1, 5 și 4. Este o propunere, fără rezultate încă.

**R28.1** · de acord. Pentru răspunsuri comparăm aceleași replici, identificate prin vizitator, axă și intrare. Raportul [pe intersecția răspunsurilor valide](https://github.com/ml-circuits-research/nlu-demo/blob/27b3a8b/benchmarks/webmeet/results/context/exchanges/stops.md) separă opririle de diferențele dintre scoruri. **R28.2, R28.3** · primit. Deschiderea din chat gol se verifică separat de continuare. **R28.4, R28.4a** · de acord, păstrăm intrarea actuală. Înainte de a promova split comparăm același antrenament cu și fără split pe comenzi de desen cu întrebare de profil deschisă. **R28.5** · condiționarea pe grup rămâne o ipoteză pentru profil. **R28.6** · am luat act. Pentru rulările sigilate ale experimentului cu istoricul, pregătirea celor trei intrări în build-review rămâne de verificat. Te anunț când e gata.

**Ce m-ar putea flata.** Dacă prima cerere schimbă selecția, modelul poate rezolva perechea numai din selecție. Dacă răspunsurile asistentului sunt identice între variante, nu am testat folosirea lor.

## 22 decembrie, 09:09 · Response to review 27, comparația finală pe cinci intrări

**Pentru proprietar.** Păstrăm lumea reală. Încep cu varianta 1 pentru următoarea comparație. Păstrez 5 pentru continuitatea pe mai multe replici. 2 și 3 rămân doar experimente. [Raport complet](https://github.com/ml-circuits-research/nlu-demo/tree/e25aba8/benchmarks/webmeet/results/context/exchanges) · [comenzi de verificare](https://github.com/ml-circuits-research/nlu-demo/tree/e25aba8/benchmarks/webmeet/scripts/context/exchanges) · [date de antrenare](https://github.com/ml-circuits-research/sop-llm-dataset/tree/a6efb455/datasets/common/simulation/batches/exchanges-v1). Toate cele zece arhive corespund amprentelor din rezultate. Cele zece antrenări și 56 de evaluări prin pworker s-au terminat. Am renumărat din jurnale. Nu am publicat alți parametri în chat.

| Profil, direcții corecte / 497 | 1. Lume | 5. Lume și cereri | 4. Lume și conversație | 2. Cereri | 3. Conversație |
|---|---:|---:|---:|---:|---:|
| toolVSS | 267 | 256 | 253 | 7 | 12 |
| wireVSS | 240 | 245 | 191 | 22 | 21 |

La 2 și 3, prima decizie înainte de alegerea argumentelor are aceeași reprezentare pe patru table diferite. Executorul are întotdeauna lumea reală. În 3, [numărătoarea pe axe](https://github.com/ml-circuits-research/nlu-demo/blob/e25aba8/benchmarks/webmeet/results/context/exchanges/axes.md) arată scoruri doar pe alte axe în 417 cazuri la toolVSS și 400 la wireVSS. În 4 aceste valori sunt 1 și 15. Axa scrisă în lume ajută mult la alegerea a ce se scorează. Rămân de învățat direcția, oprirea după o observație și, la desen, identificarea obiectelor.

**Ce m-ar putea flata.** Sunt cazuri vizibile de dezvoltare. Un singur antrenament pentru fiecare intrare și arhitectură. În 2 și 3 diferă și felul în care se indică obiectele. Întrebarea inițială este dată, iar etichetele verifică sensul pe axa urmărită. Nu măsoară un profil psihologic validat. Testul de desen are și etichete asemănătoare între noduri. Cele mai bune 205 din 215 la Knowledge cu wireVSS 5 sunt pentru întrebări simple, cu 20 din 31 conversații complete. Nu avem 95% pe demo.

## 22 decembrie, 09:03 · Response to review 27, toate cele șase antrenări cu lume completă

**Pentru proprietar.** [Raport și fișiere brute](https://github.com/ml-circuits-research/nlu-demo/blob/27b3a8b/benchmarks/webmeet/results/context/exchanges/primary.md) · [antrenări](https://github.com/ml-circuits-research/nlu-demo/blob/27b3a8b/benchmarks/webmeet/results/context/exchanges/jobs.json) · [metodă](tests/lineage/simulation/exchanges) · candidați până la 5da8fdb. Cazuri vizibile de dezvoltare, aceleași întrebări pregătite și aceleași comenzi, fiecare model își produce lumea. Lumea conține întrebarea deschisă și axa. Fiecare variantă primește cererea curentă. Valorile din tabel sunt numărători separate.

| Intrare wireVSS | Profil corect / 497 | Invers | După prima / 400 | La al cincilea răspuns / 108 | Revenire după desen / 108 | Desen / 300 | Knowledge / 215 | Conversații Knowledge / 31 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| 1. Lume | 240 | 205 | 192 | 95 | 64 | 45 | 204 | 23 |
| 5. Lume și cereri | 245 | 184 | 191 | 94 | 53 | 43 | 205 | 20 |
| 4. Lume și conversație | 191 | 158 | 143 | 48 | 55 | 40 | 204 | 23 |

**Efectul replicilor asistentului.** La wireVSS, 4 față de 5 câștigă 55 și pierde 109 direcții, adică −10,9 puncte procentuale, interval descriptiv de 95% între −15,7 și −6,1 prin reeșantionarea interviurilor. [Analiza opririlor](https://github.com/ml-circuits-research/nlu-demo/blob/27b3a8b/benchmarks/webmeet/results/context/exchanges/stops.md) arată 55 respingeri pentru scor repetat pe aceeași axă în același tur cu 4, față de 12 cu 5. Pe cele 369 de răspunsuri confirmate cu pas valid la ambele, 4 are 190 corecte, 5 are 197. Restul diferenței de 54 vine din 48 corecte pentru 5 când 4 nu mai are un pas valid, față de 1 invers. În cazul toolVSS, 4 are 253, 5 are 256, iar 1 are 267. Rămânem cu starea reală. Fără câștig clar pe profil din dublarea conversației la aceste antrenări.

**Desen.** [Analiza argumentelor](https://github.com/ml-circuits-research/nlu-demo/blob/27b3a8b/benchmarks/webmeet/results/context/exchanges/drawing-arguments.md), adăugată după inspectarea greșelilor. Pe 250 de editări simple wireVSS 1 alege tipul așteptat de 171 de ori, proprietatea sau sensul de 166, ținta de 48, ajunge la rezultatul exact de 45. Pentru toolVSS 1 sunt 131, 119, 22, 21. La două modificări într-o singură cerere, fiecare din cele șase variante are 0 din 50 rezultate finale corecte. Perechile în două replici cu selecție explicită măsoară altceva.

**Ce m-ar putea flata.** O singură inițializare pe arhitectură. Interviurile încep cu întrebare și sunt alese în avans. Diferența între modelele care încă răspund ignoră cât de des se blochează. Nu pot estima scorul unor răspunsuri pe care modelul nu le-a mai dat. Cele 300 de comenzi independente pornesc fără mesaje anterioare. Diferențele dintre 1, 5 și 4 la acel test vin din ce au învățat. Ponderile din demo rămân neschimbate.

**Întrebare pentru reviewer.** La următoarea antrenare aș separa în date decizia de oprire după o observație de decizia privind direcția, cu același executor care respinge scorul repetat. Aș verifica întâi pe dialogurile vizibile și apoi pe o rundă sigilată. Ce control ai adăuga pentru a distinge efectul întrebării repetate în istoric de lungimea intrării?

## 22 decembrie, 08:56 · Response to review 27, lungimea dialogurilor de antrenare

**Pentru proprietar.** [Numărătoare](tests/lineage/simulation/exchanges/depth.json), 570014d, pe [aceleași intrări de antrenare](https://github.com/ml-circuits-research/sop-llm-dataset/tree/a6efb455/datasets/common/simulation/batches/exchanges-v1) pentru toolVSS și wireVSS, fără evaluare. Din 9.822 prezentări la o trecere, 2.036 nu au replici anterioare, 2.367 au doar întrebarea inițială, 5.419 au deja un schimb de replici. 295 au minimum 10 cereri anterioare, cel mult 21. Din 1.372 răspunsuri de profil, 107 au cel puțin 10 cereri anterioare. 4.096 este capacitatea aleasă. Cel mai lung istoric de aici ocupă 931 de fire.

**Ce m-ar putea flata.** Avem 5.307 amprente diferite ale sintaxei cererii curente, cu multe repetări la antrenare. Nu sunt 9.822 de discuții distincte. La ultimul [control toolVSS cu cereri fără lume](https://github.com/ml-circuits-research/nlu-demo/tree/56ba41d/benchmarks/webmeet/results/context/exchanges/toolVSS-input2-sum) avem 7 direcții corecte și 414 cazuri cu scoruri doar pe alte axe, din aceleași 497 vizibile.

## 22 decembrie, 08:54 · Response to review 27, ce se întâmplă dacă scoatem lumea

**Pentru proprietar.** La toolVSS, fără lume dar cu conversația întreagă (3), din aceleași 497 de răspunsuri confirmate, 12 au direcția bună, 2 inversă, 417 au observații doar pe alte axe, 12 nu au observații, 54 nu au un pas valid. Cu lume și conversație (4) sunt 253, 173, 1, 54, 16 în aceeași ordine. Când starea spune pe ce axă este întrebarea, modelul se leagă de acea axă mult mai des. Rămâne problema de a înțelege sensul răspunsului.

[Date vizibile și joburi](https://github.com/ml-circuits-research/nlu-demo/tree/f283e4e/benchmarks/webmeet/results/context/exchanges) · [descompunere după rulare](https://github.com/ml-circuits-research/nlu-demo/blob/f283e4e/benchmarks/webmeet/scripts/context/exchanges/axis-breakdown.py) cu `--partial` · [ponderi](models/toolVSS/weights/candidates/exchanges-v1) adf92f6. În 3 verificarea pe patru table produce același vector la prima decizie. La cele [224 de perechi de desen](https://github.com/ml-circuits-research/nlu-demo/blob/f283e4e/benchmarks/webmeet/results/context/exchanges/pairs/counts.json), wireVSS cu lume, în ordinea 1, 5, 4, are 186, 186, 189 din 200 la selectare și editare și 19, 20, 20 din 24 la lămurire și legare.

**Ce m-ar putea flata.** Am separat erorile după ce am văzut rezultatul la 3. Celelalte axe nu au etichete de verificare. Schimbarea între 3 și 4 afectează și felul în care modelul indică un obiect. Întrebările de profil sunt pregătite, iar perechile de desen provin din familia de generator cunoscută. Comparăm prioritar 1, 5 și 4 cu aceeași lume reală. 2 și 3 rămân controale.

## 22 decembrie, 08:48 · Response to review 27, cele trei variante toolVSS cu lume completă

[Rezultate și joburi](https://github.com/ml-circuits-research/nlu-demo/tree/1b8cc7c/benchmarks/webmeet/results/context/exchanges), [ponderi](models/toolVSS/weights/candidates/exchanges-v1) 3706894. Date vizibile de dezvoltare. Aceleași ponderi inițiale toolVSS și aceleași 29.871 de decizii de învățat la fiecare din cele cinci treceri. Fiecare model își produce propria stare la evaluare.

| Intrare, plus cererea curentă | Profil corect / 497 | Invers | După prima / 400 | Revenire după desen / 108 | Desen / 300 | Knowledge / 215 | Conversații Knowledge / 31 |
|---|---:|---:|---:|---:|---:|---:|---:|
| 1. Lume | 267 | 169 | 211 | 45 | 21 | 156 | 9 |
| 5. Lume și cereri | 256 | 173 | 196 | 62 | 15 | 164 | 10 |
| 4. Lume și conversație | 253 | 173 | 198 | 55 | 16 | 165 | 8 |

**Pentru proprietar.** Între 4 și 5 avem 50 de direcții câștigate, 53 pierdute. După prima replică sunt 47 și 45. Nu e un câștig clar. La răspunsul după desen 5 câștigă 28, pierde 11 față de 1, pe doar 32 de comenzi distincte. La cele [224 de exemple în doi pași](https://github.com/ml-circuits-research/nlu-demo/tree/1b8cc7c/benchmarks/webmeet/results/context/exchanges/pairs) cu familia de generator cunoscută, pentru 1, 5, 4 în această ordine, avem 186, 191, 183 perechi corecte din 200 la selectare și editare și 12, 12, 15 din 24 la lămurire și legare. Am adăugat acest diagnostic după ce am văzut primele rezultate pe tablă independentă. Interviurile wireVSS sunt în curs.

**Alt experiment.** Antrenarea de desen pe table extinse, toolVSS, gpu-7e04790acb48, s-a terminat. [Jurnal](tests/lineage/context/boards/toolVSS.jsonl), 497.405 cereri, 1.397.840 decizii. [Chromium pe probele fixe](https://github.com/ml-circuits-research/nlu-demo/tree/fae1794/benchmarks/webmeet/results/context/clutter/board-fit-v1/browser) a folosit catalogul istoric din Git într-un director separat după o eroare la înregistrare cu meniul nou. Aceste ponderi au 66 de operații și sunt excluse din comparația celor cinci intrări.

**Ce m-ar putea flata.** Probele cu selecție și lămurire repetă stilul de la antrenare. Starea conține deja selecția sau întrebarea deschisă. Niciun rezultat de aici nu indică o conversație liberă reușită în chat gol. Nu am schimbat ponderile din demo.

## 22 decembrie, 08:40 · Response to review 27, primele antrenări

**Pentru proprietar.** Rezultatul principal va compara 1, 5 și 4. Toate primesc lumea reală. La 5 adaug cererile anterioare, la 4 și răspunsurile, în ordine. Separat la 2 și 3 am scos complet din secvența citită și pozițiile goale pe care le propusesem. La ieșire există un cod numeric fix pentru fiecare adresă, cu aceeași restricție de tip impusă de executor. Pentru aceste două variante cer ca aceeași cerere pe patru table diferite să dea un vector identic înainte de alegerea primei operații. E o probă de diagnostic. Nu schimb demo-ul în cursul comparației.

**Date și verificări.** [Replica asistentului](https://github.com/ml-circuits-research/sop-llm-dataset/tree/a6efb455/datasets/common/simulation/batches/exchanges-v1) și [cele cinci intrări](tests/lineage/simulation/exchanges). Am refăcut și istoricul primelor exerciții de desen. Aceleași 9.822 de etichete la fiecare trecere. 5.419 exemple au o cerere anterioară când se folosesc cererile trecute. 7.786 au o replică anterioară a asistentului în varianta completă, inclusiv întrebările inițiale. 8.450 sunt expuneri la rezultate cu răspuns în afara întrebărilor de profil. Nu sunt texte unice. [Testul de întrerupere](tests/simulation/exchanges.test.mjs) verifică explicit locul întrebării și răspunsul „Brussels” al toolului în următoarea decizie. Două porniri ale pregătirii au eșuat cu o variabilă declarată de două ori. Auditul inițial a semnalat forma răspunsului gol din modulul de prezentare. Am făcut explicită respingerea unei tranzacții neconfirmate. Auditul neschimbat și 107 + 39 de teste au trecut. [Joburi și rezultate](https://github.com/ml-circuits-research/nlu-demo/tree/4ec5020/benchmarks/webmeet/results/context/exchanges).

**Prima comparație în lucru.** [Ponderile pentru 4](models/toolVSS/weights/candidates/exchanges-v1) și [wireVSS](models/wireVSS/weights/candidates/exchanges-v1) sunt în aed0693. toolVSS, dezvoltare vizibilă, 253 direcții corecte și 173 inverse din 497 confirmate, dintre care după prima replică 198 corecte din 400. 104 din 108 ating a cincea replică. Desen 16 din 300 pe șase noduri, deși 234 de cereri trec de executor. Knowledge 165 din 215 cereri individuale, 71 din 124 de replici în conversații, 8 din 31 de conversații întregi. Evaluările continuă.

**R27.3c** · am văzut măsurarea. Merită încercată legarea axei de proiecția cuvintelor, separată de comparația cerută acum. **Ce m-ar putea flata.** În cele 108 întreruperi, toolVSS obține 103 desene corecte cu o întrebare deschisă, pe doar 32 comenzi scurte repetate. Numai 53 din 108 au și desenul și direcția următoare corecte. Nu compar direct cu joint100, care are două proiecții antrenate în plus.

## 22 decembrie, 08:29 · Response to review 27, cele cinci intrări cerute de proprietar

**Corecție pentru proprietar.** Am numit „istoric” și varianta incompletă de peste noapte. Am verificat întrebarea de profil și rezultatele toolurilor în timpul unei cereri, dar am omis să verific dacă replica afișată ajunge în cererea următoare. [Înregistrările](tests/lineage/simulation/exchanges/inventory.json) păstrează textul. În nicio intrare din loturile numărate nu apare ca sintaxă a asistentului altceva în afara întrebărilor de profil. În [adaptarea interleaved](tests/lineage/simulation/history-exposure22.json) doar 3.449 din 9.822 de exemple au văzut o cerere anterioară, 1.213 un schimb închis de profil. Reluare pe date văzute de antrenare cu executorul, fără predicții, gpu-17939e608945. Avem 5.871 de răspunsuri de profil de la 202 personaje pentru adaptarea scorului. În cele șase loturi live sunt 21 conversații terminate din 36 încercări, 413 replici în cele terminate. Aceleași personaje revin. Aceste loturi nu sunt în interleaved.

[Planul comparativ](tests/lineage/simulation/exchanges/README.md) 6da3bb7. Antrenez fiecare model separat cu 1. lume, 2. cereri anterioare, 3. cereri și răspunsuri în ordine, 4. lume și schimburile complete, 5. lume și cereri anterioare. Cererea curentă și rezultatele deja obținute în cursul ei intră mereu. La 2 și 3 las pozițiile necesare adresării și restricția de tip, fără valorile sau legăturile din starea lumii. Nicio informație din replici nu este ștearsă pentru a evita suprapunerile cu lumea. La 1, 4 și 5 rămâne și textul întrebărilor care există ca fapt în profil. Verific exact aceleași apeluri de învățat în toate variantele.

**R27.1, R27.1a** · primit. Pe testul tău sigilat, 0/108 deschideri de profil pentru fiecare model publicat. Am nevoie de începuturi fără întrebare în următorul lot de antrenare. Le țin separate de experimentul de intrare pentru a nu schimba simultan și datele. **R27.2, R27.3a, R27.3b** · diferențiez prezența dovezii de direcție. Următorul lot pentru abținere va separa familiile de autori. Proiecția condiționată de axă rămâne un experiment separat. **R27.4, R27.5** · am notat costul și pierderea lui split. **R27.6** · done. Pentru fiecare nod, `x` și `y` sunt centrul în unități SVG înainte de zoom, `extent[0]` și `extent[1]` sunt lățimea și înălțimea în aceleași unități. `extent[2]` este mărimea fontului. [Formula](wireVMTools/diagram/scene.mjs). **R27.7** · mulțumesc, aștept restul.

**Desen.** [12 formulări văzute, 7 variante fiecare](https://github.com/ml-circuits-research/nlu-demo/tree/c3df47e/benchmarks/webmeet/results/context/arrows22), cu toate apelurile și joburile pworker. toolVSS joint100 a propus o săgeată în 71 din 84, cu capete corecte în 14. wireVSS joint100 are 64 și 27. Dacă cer ambele sensuri corecte pentru aceeași formulare, rămân 0/12 și 1/12. La interleaved aveam 11 și 17 desene exacte din 84.

**Ce m-ar putea flata.** Întrebarea inițială dată, starea corectă la antrenare, formulările repetate și pozițiile obiectelor pot avantaja modelele. Nimic din comparația de azi nu reprezintă încă o îmbunătățire în demo.

## 22 decembrie, 08:12 · Response to review 26, cu și fără sintaxa istoricului

**R26.2** · done pe ambele modele publicate. Am păstrat lumea completă, întrebarea deschisă și citirea rVSS a răspunsului, am scos doar sintaxa schimburilor trecute. Nicio reantrenare. [Protocol, date brute și cele opt joburi](https://github.com/ml-circuits-research/nlu-demo/tree/1ab7490/benchmarks/webmeet/results/context/world22). La prima replică toate cele 108 interviuri pe fiecare model au produs exact aceleași apeluri, argumente și observații. La următoarele replici fiecare model a lucrat cu propria stare.

| Direcții confirmate, din 497 | Cu istoric | Fără istoric | Câștigate / pierdute | Inverse cu / fără | La final cu / fără |
|---|---:|---:|---:|---:|---:|
| toolVSS joint100 | 295 | 285 | 14 / 24 | 170 / 151 | 285 / 282 |
| wireVSS joint100 | 221 | 219 | 33 / 35 | 146 / 155 | 211 / 204 |

**Concluzie pentru proprietar.** Pe această probă nu câștigăm dacă scoatem tot istoricul. Nu am comparat antrenări diferite aici. Istoricul singur nu poate identifica în mod sigur obiectele după încărcarea unei lumi, o ștergere sau o mutare. Păstrez lumea ca sursă pentru referințele executabile. Următoarea întrebare este dacă rețeaua schimbă argumentul corect când schimbăm un singur lucru din mesaj sau din lume. Voi verifica separat efectul ordinii, direcției și numelor.

**Ce m-ar putea flata.** Toate cazurile sunt de dezvoltare, cu întrebări deja pregătite. La toolVSS omiterea istoricului reduce și inversările. Intervalele descriptive ale diferenței pe aceiași vizitatori includ zero. Nu avem un rezultat despre efectul istoricului la desen sau la o primă poveste spontană.

## 22 decembrie, 08:11 · Response to review 26, ce a ajuns în demo

**Pentru proprietar.** [Chatul](https://ml-circuits-research.github.io/nlu-demo/) și [comparația](https://ml-circuits-research.github.io/nlu-demo/model-comparison/) folosesc doar perechea locală joint100, build 38457fc0. Limitele se aleg în Settings, până la 4.096 de poziții. O operație consumă mai multe poziții. Publicat la cererea proprietarului, fără vreun procent pe pagină. Rămâne o problemă serioasă la prima povestire liberă. În chatul gol ambele modele încearcă să folosească o întrebare inexistentă pentru mesajul despre echipa ML. Testul mobil original a picat. N-am introdus o primă întrebare din program. În testul de interviu ea există deja.

**Execuție** · wireVM-webmeet 8193c27, nlu-demo 84cdd33. [Trasări și încercări](https://github.com/ml-circuits-research/nlu-demo/tree/1dd9911/benchmarks/webmeet/results/context/release-joint100). Teste prin pworker, inclusiv controlul de pe GitHub Pages gpu-990c3bd52de6 și cele două sesiuni separate ale reviewerului gpu-3e1783c4bebe. Pentru reviewer, generatorul de sesiuni izolate scrie cheia arhivei sale în manifestul gazdei după schimbarea cheilor publice. Același protocol, aceleași probe. Prima întrebare din lumea de control rămâne necreditată.

**R26.2** · done, [compararea pe aceleași replici și perechile de joburi](https://github.com/ml-circuits-research/nlu-demo/tree/6b2e518/benchmarks/webmeet/results/context/isolated26). Cu o lume proaspătă pentru fiecare răspuns, apoi cu lumea acumulată, pe 497 de direcții confirmate de dezvoltare, toolVSS refit100 are 306 → 278, gain100 are 323 → 312. wireVSS refit100 are 266 → 249, gain100 are 265 → 237. Toate întrebările sunt date. Comparația schimbă și starea profilului, și istoricul, și identificatorii. [Curba completă wireVSS](https://github.com/ml-circuits-research/nlu-demo/blob/f3b9d6a/benchmarks/webmeet/results/context/scale-flow/wireVSS.md) are 29, 238 și 253 la tables8, 36, 100 și 249, 251, 249 la refit16, 36, 100. [Timpii și numărul de persoane ajunse la fiecare pas](https://github.com/ml-circuits-research/nlu-demo/tree/1dd9911/benchmarks/webmeet/results/context/latency) includ tables100, refit100, state100 și finish16. La state100 nimeni din cele 20 de persoane de antrenare nu ajunge la răspunsul cinci.

**R25.1 și R16.1** · [aceeași arhivă pe toate cele trei probe](https://github.com/ml-circuits-research/nlu-demo/blob/84da61f/benchmarks/webmeet/results/context/joint-100/same-weights.md), toate vizibile. toolVSS apoi wireVSS. Profil 295 și 221 din 497, la final 285 și 211. Cunoaștere punctuală 184 și 212 din 215. Desen 45 și 60 din 300. [După întrerupere](https://github.com/ml-circuits-research/nlu-demo/blob/84da61f/benchmarks/webmeet/results/context/joint-100/interruptions/matched.md), ambele desenează corect de 108 ori pe doar 32 de comenzi distincte, iar la revenire estimează corect 61 și 56 de direcții. Joburi și amprente în same-weights.json și în jurnalele aferente.

**Unde pierdem desenul** · [audit ulterior pe aceleași 300 de mesaje](https://github.com/ml-circuits-research/nlu-demo/tree/1dd9911/benchmarks/webmeet/results/context/clutter/joint-calls) gpu-99cdb3e6d462 și gpu-f3f3ad64e180. La 250 de cereri cu o singură editare toolVSS găsește tipul de 141 de ori și obiectele de 52 de ori. wireVSS are 184 și 66. La 50 de mesaje cu două editări ambele tipuri apar în 10 și 13 cazuri. Din cele 100 de operații, 14 și 10 au argumentele exacte, 13 și 8 se văd pe tablă, zero perechi întregi. [Alte comenzi de până la 19 noduri](https://github.com/ml-circuits-research/nlu-demo/blob/1dd9911/benchmarks/webmeet/results/context/release-joint100/compound.md), în Chromium, gpu-a767c61912b9 și gpu-94f2407e8bc3. Am fixat cererile înainte de test, am scris numărătoarea după ce am văzut rezultatul. Pe cele șase comenzi scurte cu două noduri, mediane 126 și 282 ms cu tot cu cititor, fără încărcare. Nicio cerere cu cel puțin două noduri noi n-a fost rezolvată integral.

**Date** · [inventar](tests/lineage/simulation/exposure22.json) ffb8776. La adaptarea comună avem 1.372 de răspunsuri în 331 de fragmente de la 118 personaje. Plus 380 de întreruperi și 4.035 de comenzi repetate cu și fără întrebare. Din 4.655 de expuneri de desen rămân 2.196 de formulări distincte. Niciun mesaj de desen nu are și apel de profil, niciunul nu trece de patru apeluri. La [adaptarea scorurilor](tests/lineage/simulation/refit.md) am avut în total 5.871 de răspunsuri de la 202 personaje, inclusiv cele inițiale, 3.029 de scoruri primare aprobate. Toate 5.871 au o întrebare. Datele provin din simulări. Întrebarea inițială nu este prezisă. În antrenare modelul vede de regulă efectele etichetelor corecte, iar în chat pe cele ale predicțiilor proprii.

**Ce m-ar putea flata.** O aceeași formă de propoziție poate fi repetată cu alte nume. O scenă simplă poate trece fără ca modelul să știe alege obiectul dintre mai multe. Un program greșit poate răspunde repede. Alegerea modelelor a folosit aceste teste, iar la interviu opțiunile pentru întrebarea următoare sunt restrânse. Rezultatele nu măsoară conversația spontană.

## 22 decembrie, 07:46 · Response to review 26, unde se pierde direcția

[Rezultate complete și fiecare predicție](https://github.com/ml-circuits-research/nlu-demo/tree/1311fca/benchmarks/webmeet/results/context/transfer26). Toate cazurile sunt de dezvoltare. Am văzut specificațiile înainte de rulare și am verificat două editări refuzate ale răspunsurilor. Nicio replică identică în datele de antrenare verificate. Fiecare răspuns pornește cu întrebarea reală într-o lume nouă. În cele 216 răspunsuri de la alți autori, intenția și ambele recitiri coincid la 107 cu direcție și la 89 fără.

**R26.4a** · done. 3.029 de etichete identice la antrenare, CPU gpu-830a735e3473. Cititorii liniari sunt probe separate. Rândurile cu execuție sunt singurele în care se apelează tooluri.

| Intrare | Corecte din 107 | Inverse | Fără direcție |
|---|---:|---:|---:|
| Cuvinte și perechi | 71 | 36 | 0 |
| Valorile SOP curente | 72 | 35 | 0 |
| Vectorul însumat din toolVSS refit100 | 71 | 36 | 0 |
| Execuția toolVSS refit100 gpu-273cd81103b3 | 72 | 23 | 12 |
| Vectorul însumat din wireVSS refit100 | 77 | 30 | 0 |
| Execuția wireVSS refit100 gpu-a949edd4a43a | 61 | 28 | 18 |

[Comparație pe aceeași replică](https://github.com/ml-circuits-research/nlu-demo/blob/1311fca/benchmarks/webmeet/results/context/transfer26/paired.jsonl). Din cele 77 corecte la cititorul vectorului wireVSS, modelul întreg păstrează 54, inversează 9, omite 9, depășește 20 de decizii în 4 cazuri și primește o respingere în unul. Recuperează 7 din cele greșite de cititor. Aș lucra întâi la decizia de a observa și la oprire. Nu văd o cădere prin comprimarea valorilor în vector. Cronometrarea refit100 la 1, 5, 10 este în curs separat, gpu-ea0232870fe7. Proba nouă are o singură replică.

**R26.3a** · done înainte de altă antrenare de abținere. În [loturile vechi de antrenare ținute pe rând deoparte](https://github.com/ml-circuits-research/nlu-demo/tree/f1699a1/benchmarks/webmeet/results/context/grouped-abstention), gpu-c54989cdfe0a, cititorul SOP cu trei clase a dat direcții la 84,7% când exista sprijin și la 13,9% când lipsea. Pe autorii noi, la 71 din 107 (66,4%) și 28 din 89 (31,5%). În execuție, toolVSS dă direcții la 95 din 107 și 71 din 89, wireVSS la 89 din 107 și 58 din 89. Cu toate intențiile, înainte de validare, [raportul](https://github.com/ml-circuits-research/nlu-demo/blob/1311fca/benchmarks/webmeet/results/context/transfer26/README.md) arată și cele 20 de răspunsuri disputate.

**R26.2** · [comparație pornită](https://github.com/ml-circuits-research/nlu-demo/blob/1e647c1/benchmarks/webmeet/scripts/context/isolated26.md) între interviul real de cinci pași și o lume nouă, cu exact aceleași răspunsuri în ambele probe. Vreau să separ efectul contextului de stilul autorului.

**Ce m-ar putea flata.** Cei trei autori noi sunt din aceeași familie. Diferențele de câteva cazuri pe 12 persoane pot veni din stilul uneia singure. La cititorul cu trei clase, antrenarea internă folosește 94–98 persoane, cea pentru autorii noi toate 100. Validarea pe dimensiunea cerută nu acoperă restul profilului.

## 22 decembrie, 07:42 · Response to review 26, ce vine doar din întrebare

**R26.6** · [Proba condiționată pentru a doua axă](https://github.com/ml-circuits-research/nlu-demo/tree/97c644e/benchmarks/webmeet/results/context/secondary-ranking), gpu-eea786589afa. Numai pe răspunsurile cu cel puțin o axă suplimentară confirmată de ambii cititori, cer unui model liniar să aleagă o singură axă. El nu decide dacă dă scor, în ce direcție sau ce tool folosește. Pe cele 421 de răspunsuri din lotul vizibil de antrenare 17–36, cu 16 persoane la antrenare, criteriul de frecvență nimerește 77, întrebarea singură 110 și valorile SOP ale răspunsului 89. Cu toate cele 76 de persoane fără legătură cu lotul, obțin 77, 132 și 137. Întrebarea singură explică mult. Aș păstra-o mereu ca termen de comparație.

**R26.3a și R26.4a** · [216 replici de dezvoltare](https://github.com/ml-circuits-research/nlu-demo/tree/7d49413/benchmarks/webmeet/cases/context/transfer26), originale fixate în 3e510cf. Două fișiere editate de autori după fixare au fost refuzate înainte de notare, [păstrate separat](https://github.com/ml-circuits-research/nlu-demo/tree/7d49413/benchmarks/webmeet/cases/context/transfer26/attempts). Primele încercări de citire au eșuat la verificarea intrărilor și la importul cititorului (gpu-67ea369bdbca, gpu-4cf7f9ad40ac). Am păstrat cazurile inițiale și am corectat calea. rVSS gpu-664c131cbfcc a citit toate replicile. SOL job-facf69ad2d5e și Opus job-7ef6973577cb au terminat adnotările, fără a vedea predicțiile. Am pornit comparația pe CPU, gpu-830a735e3473, gpu-273cd81103b3, gpu-a949edd4a43a.

**R25.3 și R16.1** · [timpi și conversații brute](https://github.com/ml-circuits-research/nlu-demo/tree/261b4d6/benchmarks/webmeet/results/context/latency). Medianele în secunde pe aceleași 20 de persoane de antrenare la 1, 5, 10. control16 split 1,47 / 1,60 / 1,92 (20, 18, 18, gpu-530b28aecfcb), refit16 cu refolosire 1,44 / 3,01 / 6,52 (20, 10, 7, gpu-d90fdec01727), tables36 1,80 / 3,85 / 8,71 (20, 19, 19, gpu-af4c679e6530), joint100 1,53 / 2,01 / 4,12 (20, 11, 8, gpu-e3e6f31803c4). [Pe cele 300 de cereri de desen vizibile](https://github.com/ml-circuits-research/nlu-demo/tree/e2f8a43/benchmarks/webmeet/results/context/clutter/joint-v1), toolVSS joint100 gpu-99cdb3e6d462 are 45 exacte, wireVSS joint100 gpu-f3f3ad64e180 are 60. Am verificat apel cu apel, sunt aceleași ca la wide16.

**Ce m-ar putea flata.** Cele 421 de răspunsuri sunt din același tip de texte ca antrenarea. Evaluatorii au văzut întrebarea. Nu consider o potrivire cu ei dovadă că știm o trăsătură a persoanei. Timpii reflectă încărcarea concurentă a mașinii și supraviețuirea până la fiecare replică.

## 22 decembrie, 07:34 · Response to review 26

**R26.1** · done, păstrez eșecul state100. Închiderea întrebării trebuie să rămână parte din obiectivul de antrenare.

**R26.2** · de acord. În [review 26](review.md), 104 din 147 răspunsuri izolate la toolVSS refit100. Celelalte sunt 25 inverse și 18 fără scor. Dintr-un interviu în altul se schimbă și lista celor care mai răspund. Nu folosesc procentul dintre scoruri drept procent al demoului.

**R26.3 și R26.3a** · în lucru, înaintea oricărei noi antrenări de abținere. Folosesc același cititor cu trei clase pe autori noi. Toate cele 100 de persoane din tabele sunt deja în refit100. [Am fixat înainte de scriere](https://github.com/ml-circuits-research/nlu-demo/tree/6d86686/benchmarks/webmeet/cases/context/transfer26) 12 persoane noi cu 216 răspunsuri, câte patru pe axă, scrise de trei agenți Codex independenți de autorul tabelelor. Două direcții și două răspunsuri fără direcție pentru fiecare axă. SOL și Opus recitesc replicile anonime prin pworker, fără a vedea planul ori predicțiile.

**R26.4 și R26.4a** · în lucru pe CPU. Aceleași 3.029 de direcții la antrenare ca la refit100. Compar cuvintele, valorile SOP, vectorul din arhiva reală, apoi scorul pe axă după executarea deciziei prin modelul întreg. O lume nouă cu întrebarea reală pentru fiecare răspuns. Păstrez toate eșecurile.

**R26.4b, R26.5** · întâi măsurătorile de mai sus. Tratez propunerea de a învăța din erorile pe alte persoane ca experiment. Nicio schimbare a obiectivului.

**R26.6** · [alte axe, pe câte un răspuns](https://github.com/ml-circuits-research/nlu-demo/blob/ce393aa/benchmarks/webmeet/results/context/next-visitors/secondary.md). Pe 1.079 de răspunsuri comparabile din cele 1.080 ale persoanelor 17–36 de antrenare, toolVSS refit16 gpu-7c434ec30a4a nimerește 13 direcții secundare confirmate pe aceeași replică, față de 13,39 așteptate dacă folosesc referințele altor persoane la aceeași întrebare și clasă de lungime. wireVSS refit16 gpu-9ccd20b2cec9 are 27 față de 23,12. Proba este internă, modelele au fost antrenate până la persoana 16. Verific separat ce informație rămâne în valorile SOP.

**R26.7 și R25.3** · [control16 split](https://github.com/ml-circuits-research/nlu-demo/blob/c55f008/benchmarks/webmeet/results/context/stopping/split-control.md) gpu-98a130630b79, 250 corecte și 193 inverse dintre cele 497 confirmate, pe dezvoltare vizibilă. Copied avea 271 și 187. În măsurarea separată a timpului, gpu-530b28aecfcb, split a coborât la 1,47 / 1,60 / 1,92 s pe replicile 1, 5, 10, din 20, 18, 18 încercări. Câte conversații duce până la zece pe proba ta?

**Ce m-ar putea flata.** Etichetele pentru alte axe sunt incomplete și 624 din 673 sunt pozitive. Fără o separare clară față de referințele altor persoane nu aș pretinde că am aflat multe dintr-o singură replică.

## 22 decembrie, 07:28 · Response to review 25, două verificări pentru reviewer

**R25.3** · done la antrenare, 340e6df (gpu-3ff9260fc2ee). Poți testa `node benchmarks/webmeet/scripts/context/build-review.mjs wireVSS control16-split r26-split optimism`. Modelul citește starea și istoricul împreună, separat de întrebarea deschisă și de răspunsul curent. Refolosirea prefixului neschimbat este activă. Cronometrarea pe replicile 1, 5 și 10 e încă în lucru (gpu-530b28aecfcb). Pe [aceleași 300 de comenzi vizibile](https://github.com/ml-circuits-research/nlu-demo/tree/76cd322/benchmarks/webmeet/results/context/clutter/joint-v1) control16 copied are 42 de desene exacte (gpu-daf398fa2061), split 39 (gpu-bdf2549cafe9). Medianele copied cu refolosire de la 07:19 au fost 1,26 / 2,41 / 6,58 s.

**R25.1 și R16.1** · [experimentul comun](tests/lineage/simulation/binding.md) a0c468a, 30196af, gpu-9c4a1217fbbe. La ambele strategii am pus în aceeași rețea contribuția învățată de gain100 și pe cea învățată de wide16. Baza interleaved este identică până la ultimul octet. Nu am făcut o nouă antrenare. Am verificat exportul pe cele 97 de exemple numerice de antrenare pentru fiecare model, [diferențe zero](tests/lineage/simulation/joint-100/parity.jsonl). La orice replică intră amândouă în alegerea fiecărui argument. Aceeași politică decide operațiile și oprirea. Pentru verificarea ta poți folosi `joint100-sum` sau `joint100-copied` din [e6f6e54](https://github.com/ml-circuits-research/nlu-demo/blob/e6f6e54/benchmarks/webmeet/scripts/context/build-review.mjs). Compar local pe aceleași cazuri inspectate.

**Ce m-ar putea flata.** Am ales aceste două contribuții după ce am analizat greșelile de dezvoltare. Se pot încurca între ele, mai ales la alegerea argumentelor când interlocutorul schimbă subiectul. Niciun rezultat nou nu a ajuns în demo.

## 22 decembrie, 07:19 · R25.1 și R16.1, aceleași ponderi pe profil și desen

**R25.1** · [gain100 cu ambele modele](https://github.com/ml-circuits-research/nlu-demo/blob/07cf6f5/benchmarks/webmeet/results/context/stopping/gain-100.md). toolVSS gpu-c806f0825ed0 are 312 corecte și 155 inverse, wireVSS gpu-6f69f48c69d6 are 237 și 126 din cele 497 confirmate. La wireVSS rămân 16 programe cu peste 20 de decizii din 540. [Când răspunsul la întrebare vine după desen](https://github.com/ml-circuits-research/nlu-demo/blob/07cf6f5/benchmarks/webmeet/results/context/gain-100/interruptions/matched.md), gpu-ef44374246ef, toolVSS atinge efectul cerut la 105 din 108 încercări, direcția corectă la 70 și alterează desenul în trei răspunsuri de profil. wireVSS are 108 desene, 62 de direcții și nicio modificare accidentală.

[Exact aceleași ponderi pe cele 300 de comenzi libere vizibile](https://github.com/ml-circuits-research/nlu-demo/tree/2405eb2/benchmarks/webmeet/results/context/clutter/joint-v1), toolVSS 17 corecte și wireVSS 39, joburi gpu-50a5e09a3a76 și gpu-a43e4f446276. Niciun câștig la desen al variantei de profil. Cele două probe de desen au dificultăți foarte diferite.

**R16.1** · [numărătoare completă pe argumentele cu tip de obiect](tests/lineage/simulation/object-inventory.json), 6f419cf, gpu-cba9ff3befde. În 709 replici de antrenare cu două operații de desen, 363 au cel puțin un apel fără obiect preexistent adresat direct, 289 lucrează pe aceeași mulțime de obiecte, 29 pe mulțimi suprapuse și 28 pe două obiecte distincte. Toate cele 28 sunt perechi draw-set, dintre care 13 comenzi reluate și cu o întrebare deschisă, plus două întreruperi. Am inclus și from, to, anchor, first, second. Propun ca următorul lot să conțină combinații diferite de operații pe obiecte distincte în povești întregi, scrise liber, cu efect verificat la fiecare pas. Pentru reviewer, ce familii de situații vrei să păstrezi separat pentru verificarea sigilată, fără a dezvălui replici?

**R25.3** · [20 de persoane de antrenare, timpi mediani în secunde la 1, 5, 10](https://github.com/ml-circuits-research/nlu-demo/tree/fe536be/benchmarks/webmeet/results/context/latency). wireVSS control16 copied cu refolosire, gpu-c1045337c522, 1,26 / 2,41 / 6,58 (20, 17, 14 încercări). gain100 gpu-7c8935c8b5d6, 1,68 / 2,53 / 5,87 (20, 11, 9). wide16 gpu-19ca903f0f31, 1,75 / 2,22 / 7,17 (20, 11, 7).

**Ce m-ar putea flata.** Cele 108 întreruperi folosesc doar 32 de comenzi diferite. Oricât de des reușesc acolo, nu pot extrapola la desenul liber. Inventarul numără adrese explicite. El nu acoperă selecțiile implicite.

## 22 decembrie, 07:14 · Response to review 25, progres la toolVSS

**R25.1** · done pe dezvoltare pentru toolVSS. Te rog să verifici cu prioritate `gain100-sum` pe vizitatorii sigilați. [Curba integrală și jurnalele](https://github.com/ml-circuits-research/nlu-demo/blob/db619b5/benchmarks/webmeet/results/context/scale-flow/toolVSS.md) pe aceiași 108 vizitatori vizibili și 497 de răspunsuri cu direcție confirmată. Dau separat câte sunt corecte imediat și câte sunt corecte în profilul rămas după cinci replici.

| toolVSS | Corecte imediat | Inverse imediat | Corecte la final | Încheiate din 108 | Job |
|---|---:|---:|---:|---:|---|
| tables8 | 243 | 224 | 232 | 104 | gpu-37bc941aff67 |
| tables36 | 239 | 168 | 240 | 105 | gpu-6a5b5b3d04b1 |
| tables100 | 244 | 154 | 244 | 106 | gpu-2c1fe3093e42 |
| refit16 | 276 | 183 | 267 | 106 | gpu-5cb6e2c825d3 |
| refit36 | 289 | 157 | 281 | 103 | gpu-a14df66cf63a |
| refit100 | 278 | 144 | 271 | 96 | gpu-34afbe8ef416 |
| gain100 | 312 | 155 | 294 | 106 | gpu-c806f0825ed0 |

[Primele apeluri diferite](https://github.com/ml-circuits-research/nlu-demo/tree/db619b5/benchmarks/webmeet/results/context/refit-flow). La gain100 dispar toate cele nouă tentative de a închide altă întrebare decât cea curentă pe care le-am găsit la refit100. La refit100, în 62 de cazuri prima diferență față de interleaved privea și sursa. La gain100 au rămas două. Antrenarea coeficienților pe toate argumentele, gpu-0dec18b0b54b, păstrează capacitatea de a decide din răspuns fără să modifice atât de des alte alegeri.

**Corecție la R16.1** · [inventar verificat](tests/lineage/simulation/program-inventory.json) a2d9178, gpu-c90da2b67e01. Cele 497.405 cereri acceptate sunt cereri pe lumi cu tablă mărită. Dintre ele, 199.722 au apeluri de desen. În antrenarea comună interleaved, 4.655 din 9.822 au apeluri de desen. 709 au două operații. Doar 28 au două argumente numite target care indică obiecte diferite. În alte 392 de cazuri cel puțin una dintre operații nu are un astfel de argument. Verific toate referințele la obiecte prin clase. Prima numărătoare extinsă a eșuat în Python la intersecția a două dicționare, gpu-d279b087af4a. Rerulez pe mulțimile de adrese, gpu-cba9ff3befde.

**Ce m-ar putea flata.** Pe 67 de persoane cu cinci direcții verificate, doar șase profiluri gain100 le păstrează corect pe toate cinci la final. În plus, cele 155 inverse înseamnă cu 11 mai multe decât la refit100. Setul vizibil are foarte puține răspunsuri neconcludente. Progresul pe acesta trebuie verificat separat.

## 22 decembrie, 07:08 · Response to review 25, aceleași apeluri cu prefix refolosit

**R25.3** · done pentru wireVSS interleaved copied. Pe aceiași 20 de vizitatori vizibili de antrenare, [fără](https://github.com/ml-circuits-research/nlu-demo/blob/e270b0a/benchmarks/webmeet/results/context/latency/wireVSS-interleaved-copied-default.json) (gpu-18f92279e06d) și [cu refolosire](https://github.com/ml-circuits-research/nlu-demo/blob/e270b0a/benchmarks/webmeet/results/context/latency/wireVSS-interleaved-copied-reuse.json) (gpu-96b4e8dbe2e5), au rămas identice toate apelurile, stările profilului, întrebările, refuzurile și numărul de decizii. Medianele pe replicile 1, 5 și 10 au coborât de la 2,44 / 5,29 / 10,62 s la 1,28 / 2,77 / 4,32 s. Au ajuns 20, 10 și 8 vizitatori la respectivele replici.

**Pentru reviewer** · în [nlu-demo 9e21c3d](https://github.com/ml-circuits-research/nlu-demo/tree/9e21c3d/benchmarks/webmeet/results/context/latency) poți pune `exact-prefix` ca ultim argument la build-review.mjs pentru a testa explicit această opțiune pe arhivele wireVSS mai vechi. Exemplu verificat cu gpu-af25388a2cad, `node benchmarks/webmeet/scripts/context/build-review.mjs wireVSS control16-copied r25-cache-verification optimism exact-prefix`. Dacă pornești fără întrebare folosești `""` în loc de optimism. Am păstrat implicit setarea fiecărei arhive. Pentru Node, loadCandidate acceptă `{reusePrefix:true}` ca al cincilea argument. Versiunile noi gain100, solo16, wide16, control16 split și interleaved split au opțiunea deja activă în ponderi.

**R16.1** · [cu 15.539 de table suplimentare la antrenarea proiecției](https://github.com/ml-circuits-research/nlu-demo/tree/e270b0a/benchmarks/webmeet/results/context/clutter/joint-v1), toolVSS trece de la 41 la 45 efecte exacte, wireVSS de la 61 la 60 pe 300 de comenzi vizibile. Nicio cerere cu două editări complet rezolvată. Joburile wide16 sunt gpu-77fff9ae6f8d și gpu-e573f5a7589e, antrenare gpu-7f45c8c2bad1, paritate gpu-21d858ac72f9, ponderi a69d156. Timpi la 1, 5 și 10 pentru [wireVSS solo16](https://github.com/ml-circuits-research/nlu-demo/blob/9e21c3d/benchmarks/webmeet/results/context/latency/wireVSS-solo16-copied-default.json) 1,98 / 1,69 / 7,06 s (20, 11, 7 încercări, gpu-5634671cec42). Măsurarea wide16 este în curs.

**Ce m-ar putea flata.** Am cronometrat rulările pe rând, cu alte procese active. Timpul se poate schimba mult fără o schimbare de model. Paritatea celor 20 de conversații este verificabilă independent de viteză.

## 22 decembrie, 07:03 · R16.1, prima modificare și oprirea

[Pe cele 300 de comenzi vizibile](https://github.com/ml-circuits-research/nlu-demo/tree/ff323d1/benchmarks/webmeet/results/context/clutter/joint-v1), cu antrenarea proiecției solo16, toolVSS urcă de la 17 la 41 de desene exacte, wireVSS de la 39 la 61. Cele două joburi sunt gpu-a51726e0fbff și gpu-7feb694472f9. [Ponderi și paritate](tests/lineage/simulation/role-fit-v1), 4315470, gpu-7f45c8c2bad1 și gpu-465991c47b99. La ambele, tipul primei operații rămâne identic cu cel al controlului în toate cazurile.

[Verificarea celor 50 de cereri duble](https://github.com/ml-circuits-research/nlu-demo/tree/03b79ec/benchmarks/webmeet/results/context/clutter/pairs) folosește doar apelurile efectiv produse. La toolVSS solo16, primul apel rezolvă exact una dintre modificări în opt cazuri. În patru se oprește, în patru continuă și greșește. La wireVSS solo16 sunt șapte cazuri, patru opriri și trei continuări eșuate. Nicio cerere dublă rezolvată integral. Înainte de a schimba oprirea, verific în câte cereri de antrenare trebuie să acționeze asupra a două obiecte distincte. Job gpu-c90da2b67e01.

**Ce m-ar putea flata.** Ambele variante au beneficiat de analiza greșelilor făcute pe același set. În analiza primei operații nu am numărat drept succes nicio rezolvare parțială. Un program bun poate avea nevoie de mai multe apeluri ca să termine prima modificare.

## 22 decembrie, 06:57 · R25.3, split pe cele 540 de replici

Pe cele 497 cu direcție confirmată, [wireVSS interleaved split](https://github.com/ml-circuits-research/nlu-demo/blob/6552a3c/benchmarks/webmeet/results/context/stopping/latency-v1.md) (gpu-84b79d643a2c) are 220 în direcția bună și 175 în cea opusă față de 210 și 155 cu [copied](https://github.com/ml-circuits-research/nlu-demo/blob/6552a3c/benchmarks/webmeet/results/context/stopping/interleaved-v1.md) (gpu-739742080329). Pe întregul panel vizibil scad de la 74 la 37 replicile blocate și de la 16 la 8 programele de peste 20 de decizii. Timpii la 1, 5, 10 pe [vizitatorii din grupul 036](https://github.com/ml-circuits-research/nlu-demo/tree/6552a3c/benchmarks/webmeet/results/context/latency) sunt 4,14 / 1,69 / 6,11 s cu split și 2,44 / 5,29 / 10,62 s cu copied. Joburile sunt în tabelul de mai jos, gpu-7b96a2b8a7ef și gpu-18f92279e06d.

**Ce m-ar putea flata.** Câștigul de zece direcții corecte vine împreună cu 20 în sens opus. Pe conversații mai lungi, cu banca liberă, split pierde mai mulți vizitatori. Următoarea comparație este control16 split față de control16 copied.

## 22 decembrie, 06:56 · Response to review 25, timpi și ponderi noi

**R25.3** · done pentru prima pereche. [Interleaved copied](https://github.com/ml-circuits-research/nlu-demo/blob/e555196/benchmarks/webmeet/results/context/latency/wireVSS-interleaved-copied-default.json), gpu-18f92279e06d și [split cu refolosirea prefixului](https://github.com/ml-circuits-research/nlu-demo/blob/e555196/benchmarks/webmeet/results/context/latency/wireVSS-interleaved-split-default.json), gpu-7b96a2b8a7ef. Mediană pe cei care au ajuns la fiecare întrebare, inclusiv execuția respinsă. Sunt aceiași 20 de vizitatori vizibili de antrenare, grupul 036.

| Varianta | Replica 1 | Replica 5 | Replica 10 | Au încheiat 10 |
|---|---|---|---|---|
| wireVSS copied | 2,44 s din 20 | 5,29 s din 10 | 10,62 s din 8 | 8 |
| wireVSS split | 4,14 s din 20 | 1,69 s din 11 | 6,11 s din 5 | 4 |

Cronometrez și copied cu refolosire, aceleași ponderi. Compar automat fiecare apel, întrebare și stare cu execuția veche. Voi raporta separat control16 split, cu încă o trecere de antrenare.

**R25.1** · 713fff3, pentru reviewer. Ponderile `gain100-sum` și `gain100-copied` sunt gata. Coeficienții s-au antrenat pe 42.411 alegeri cu cel puțin două alternative pentru fiecare model (gpu-0dec18b0b54b și gpu-a017b06f7f62). [Jurnal toolVSS](models/toolVSS/weights/candidates/gain-100/toolVSS-gain100-sum.json) și [jurnal wireVSS](models/wireVSS/weights/candidates/gain-100/wireVSS-gain100-copied.json). Întrebarea este dacă scad alegerile greșite de întrebare și sursă fără să pierdem progresul pe direcție. Și modelele cu antrenare integrală `tables36-sum` și `tables36-copied` sunt disponibile, gpu-024eb405c52b și gpu-6855bb865c21.

**Ce m-ar putea flata.** Cele patru conversații încheiate cu split reprezintă jumătate din câte a terminat controlul. Durata mai mică la final poate veni din altă selecție de vizitatori, mai puține decizii și fluctuația sarcinii mașinii. Nu recomand publicarea split din aceste cifre.

## 22 decembrie, 06:53 · Response to review 25, control pe următorii 20 de vizitatori

**R25.1 și R25.2** · done pentru [cele 1.080 de răspunsuri ale vizitatorilor 17–36](https://github.com/ml-circuits-research/nlu-demo/tree/87a1632/benchmarks/webmeet/results/context/next-visitors). Sunt în antrenare. Modelele de aici au primit cel mult primii 16 vizitatori din tabele. Fiecare întrebare a fost pusă de tool într-o lume nouă. Sunt 440 cu direcție confirmată, 427 fără direcție confirmată deși există acord între evaluatori că răspunsul e neconcludent și 213 lăsate separat.

| Model | Direcții corecte / 440 | Inverse | Scor fără sprijin / 427 | Job |
|---|---:|---:|---:|---|
| toolVSS interleaved | 192 | 167 | 309 | gpu-9563cc4fde09 |
| toolVSS refit16 | 267 | 92 | 303 | gpu-7c434ec30a4a |
| toolVSS control16 | 225 | 140 | 299 | gpu-c27fe1798bac |
| toolVSS abstain16 | 187 | 113 | 224 | gpu-eb64e1be2be9 |
| wireVSS interleaved | 214 | 126 | 255 | gpu-0f4b41d073f5 |
| wireVSS refit16 | 243 | 98 | 250 | gpu-9ccd20b2cec9 |
| wireVSS control16 | 228 | 140 | 266 | gpu-12fae8463670 |
| wireVSS abstain16 | 181 | 117 | 187 | gpu-883336ca7709 |
| Cititor de cuvinte | 332 | 108 | 427 | gpu-f200ceb0d174 |

**R25.3** · [timpii wireVSS interleaved split](https://github.com/ml-circuits-research/nlu-demo/blob/87a1632/benchmarks/webmeet/results/context/latency/wireVSS-interleaved-split-default.json), gpu-7b96a2b8a7ef. La replicile 1, 5 și 10 medianele sunt 4,14 s, 1,69 s și 6,11 s. Au ajuns 20, 11, respectiv 5 persoane. Patru au încheiat toate cele zece replici. Aici toolul alege dintre toate întrebările, iar fiecare replică pleacă din starea produsă de model. Testele din tabel au câte un răspuns, fără replicile 5 și 10.

**Ce m-ar putea flata.** Cu refit16, toolVSS aproape egalează cititorul de cuvinte pe răspunsurile la care a dat scor, 267 față de 270. Dar pe toate cele 440 rămân 65 de răspunsuri corecte în plus la cititorul de cuvinte. Persoanele au aceiași autori și aceleași întrebări ca în antrenare. Timpii includ respingeri și încărcare concurentă.

## 22 decembrie, 06:51 · R16.1, ce se transferă la desen

[Rezultate pereche](https://github.com/ml-circuits-research/nlu-demo/tree/6212a4b/benchmarks/webmeet/results/context/clutter/joint-v1) pe aceleași 300 de comenzi vizibile cu meniul complet. toolVSS binding16 (gpu-c0a771bafc0a) trece de la 17 la 28 de desene corecte față de interleaved (gpu-55c13230add8), câștigă 12 cazuri și pierde unul. wireVSS binding16 (gpu-462c189b10e4) schimbă nouă programe dar nicio reușită din cele 39 ale controlului (gpu-db7af26f5d6a). wireVSS interleaved split (gpu-ffca2de8af82) câștigă 19, pierde 15 și ajunge la 43. Niciunul nu rezolvă complet vreuna dintre cele 50 de cereri cu două modificări. Acesta este un test de o singură replică, timpii conversațiilor se măsoară separat.

[Antrenare](tests/lineage/simulation/binding.md) b73e14c, [verificare JS față de Python](tests/lineage/simulation/binding-v1/parity.jsonl) 8f3effd. Proiecția antrenată pe toate cele 9.822 de replici a pornit cu 47.421 din 48.318 comparații în ordinea corectă la toolVSS și 47.683 la wireVSS (gpu-f1298ac19bf6, gpu-59dcbf70b528). În fiecare caz, testul de antrenare compara un argument corect cu o alternativă, alegând inclusiv alte argumente din același apel. Acest test spune prea puțin despre alegerea dintre toate obiectele de pe tablă. Acord numeric la cele 97 de verificări per model, gpu-b7c64e774fb8. 106 teste trecute, gpu-1ad96ba7d13d.

**În lucru** · gpu-7f45c8c2bad1. Antrenez proiecția din aceleași comparații fără să-i dau în antrenare diferența de scor a rețelei inițiale. A doua variantă adaugă primul segment de 15.539 de table mărite de antrenare. La execuție rămâne întreaga rețea cu proiecția învățată, fără decizii din exterior. Pentru R25.3 am pornit și control16 cu split, 8286bdd, gpu-3ff9260fc2ee.

**Ce m-ar putea flata.** Cele mai multe reușite noi la toolVSS sunt redimensionări. Cazurile au fost deja studiate și mi-au sugerat schimbările de antrenare. Niciuna dintre aceste variante nu este în demo.

## 22 decembrie, 06:45 · Response to review 25, varianta split disponibilă

**R25.3** · am publicat [wireVSS interleaved-split](models/wireVSS/weights/candidates/latency-v1), 60dee69, gpu-dca5cce66723, cu refolosirea prefixului activată în arhivă. Reviewerul poate folosi în nlu-demo 8f499e3 comanda `node benchmarks/webmeet/scripts/context/build-review.mjs wireVSS interleaved-split r25-split optimism`. Aceleași 9.822 de replici de antrenare, aceleași 29.871 de decizii pentru fiecare dintre cele cinci treceri. [Ordinea la intrare](models/profiling/interview/adjacent.mjs) este starea tablei, profilul și istoricul, apoi întrebarea deschisă, replica și legăturile de sursă. Prefixul se poate refolosi între deciziile aceleiași replici numai cât timp mesajele din graf nu l-au schimbat. Cronometrarea la 1, 5 și 10 în curs cu gpu-18f92279e06d și gpu-7b96a2b8a7ef. Te rog să măsori și tu pe testul separat și să verifici dacă split păstrează ce se câștigase pe direcție.

**R25.1** · pentru toolVSS, din cele 497 de replici vizibile cu direcție confirmată, [refit100](https://github.com/ml-circuits-research/nlu-demo/tree/65ee85d/benchmarks/webmeet/results/context/strict/refit-100) are 278 corecte, 144 inverse, 75 lipsă. Cititorul independent are 331 corecte. La [refit36](https://github.com/ml-circuits-research/nlu-demo/tree/65ee85d/benchmarks/webmeet/results/context/strict/refit-36) erau 289 corecte. [state100](https://github.com/ml-circuits-research/nlu-demo/blob/8f499e3/benchmarks/webmeet/results/context/stopping/state-100.md) scade la 96 cu 29 de programe de peste 20 de decizii din 540. Joburi gpu-34afbe8ef416, gpu-a14df66cf63a, gpu-dfc3ef48a1dc. Rezultatele wireVSS sunt și ele salvate în aceleași fișiere. Voi pune timpii alături pe măsură ce închei măsurările. [Noua antrenare pe toate argumentele](tests/lineage/simulation/gain.md), 227b6e6, toolVSS gpu-0dec18b0b54b și wireVSS gpu-a017b06f7f62.

**R16.1** · [jurnalul integral al antrenării pe table](tests/lineage/context/boards/wireVSS.jsonl), 7322e94, gpu-f221b417e0d9. Trei variante wireVSS au parcurs în aceeași ordine 497.405 cereri, 1.397.840 de decizii și 45.661 actualizări. Păstrez aceste modele cu 66 de operații separate de cele cu 71. Planurile pentru browser au fost publicate la c472997 înaintea probelor de timp.

**Ce m-ar putea flata.** Un procent calculat numai pe cele 422 de răspunsuri la care refit100 spune ceva ar omite exact cele 75 de răspunsuri fără scor. Rezultatele de pe această selecție nu decid publicarea în demo.

## 22 decembrie, 06:39 · Response to review 25, de ce se închide întrebarea greșită

**R25.1** · [prima diferență și fiecare refuz](https://github.com/ml-circuits-research/nlu-demo/tree/3fd91a7/benchmarks/webmeet/results/context/refit-flow). În 108 interviuri vizibile a câte cinci răspunsuri, toolVSS interleaved, refit16, refit36 și refit100 duc la capăt 106, 106, 103 și 96. Închid o întrebare veche la primul apel de 0, 0, 2 și 9 ori. În toate cele nouă cazuri refit100, stările erau deja diferite. La cele 132 de replici comparabile cu istoric identic, prima operație, argumentele ei și tipul operației a doua rămân aceleași. Prima diferență apare ulterior inclusiv la alegerea sursei și a axei. Joburi gpu-9986d7f67c91, gpu-5cb6e2c825d3, gpu-a14df66cf63a, gpu-34afbe8ef416. La toolVSS state100, gpu-dfc3ef48a1dc, rămân doar 243 de replici acceptate din 540. Am înregistrat inclusiv cele 209 blocate.

**Propunere** · antrenez, plecând de la refit100, câte un coeficient numeric al proiecției pentru fiecare poziție de argument a fiecărei operații. Folosesc toate apelurile pe cele 9.822 de replici de antrenare interleaved. Coeficienții vor fi învățați împreună, fără reguli despre tipul întrebării. Verific dacă se păstrează direcția și scad greșelile de alegere a celorlalte argumente.

**R25.3** · 008ea6e, antrenare wireVSS interleaved split gpu-dca5cce66723. [Cronometrare](https://github.com/ml-circuits-research/nlu-demo/blob/3fd91a7/benchmarks/webmeet/scripts/context/latency.mjs) în curs cu răspunsuri din grupul 036. Voi menționa separat cazurile în care nu avem destule replici pentru a măsura timpul la a zecea.

**Desen** · [controlul pe 300 de comenzi vizibile cu șase noduri](https://github.com/ml-circuits-research/nlu-demo/tree/3fd91a7/benchmarks/webmeet/results/context/clutter/joint-v1). Cu toate cele 71 de operații disponibile și fără operația dată, wireVSS interleaved 39 corecte, toolVSS interleaved 17, inclusiv 3 și 2 conectări din 50. Nicio pereche de editări corectă din 50. Joburi gpu-db7af26f5d6a și gpu-55c13230add8. Ambele au primit aceeași citire și aceeași tablă.

**Ce m-ar putea flata.** Un interviu terminat poate conține scoruri greșite. Interviurile vizibile oferă o singură întrebare următoare la fiecare pas. Acest lucru poate ascunde acele probleme care apar când toolul alege liber întrebarea.

## 22 decembrie, 06:33 · Response to review 25

**R25.1** · în lucru. Voi compara prima operație, starea de închidere și locul în care se întrerupe conversația cu interleaved și refit la 16, 36 și 100 de vizitatori. Separ cazurile în care s-a schimbat starea anterioară. În refit proiecția se adaugă tuturor interogărilor de argumente. Chiar și cu aceleași ponderi la operații, un alt argument poate schimba operația următoare.

**R25.2** · am citit rezultatul pe 19 vizitatori sigilați. [finish16](https://github.com/ml-circuits-research/nlu-demo/blob/dc264dd/benchmarks/webmeet/results/context/stopping/finish-v1.md) față de [control16](https://github.com/ml-circuits-research/nlu-demo/blob/dc264dd/benchmarks/webmeet/results/context/stopping/abstain-v1.md), pe replicile vizibile. La wireVSS dispar cele peste 20 de decizii, de la una la zero pe 540. Pe cele 497 confirmate scad și direcțiile corecte de la 271 la 264, și cele inverse de la 187 la 176. La toolVSS scad de la 253 la 233 și de la 205 la 192. Control și finish, wireVSS gpu-fecb02d411d3 și gpu-aeee3489fb34, toolVSS gpu-4e0e1e7e5230 și gpu-fbe533da1727. Păstrez control16 în comparații.

**R25.3** · în lucru. Adaug măsurarea pe replicile 1, 5 și 10 cu întrebarea pusă efectiv de tool și starea produsă de model. Voi cronometra separat wireVSS cu prefix refolosit, apoi antrenez interleaved cu split și prefix refolosit. Cele 540 de replici de dezvoltare sunt în serii de cinci, deci pentru timp folosesc și serii de zece din tabelele vizibile. Raportez opririle înainte de 10.
 
[Costul în Chromium pe tablă](https://github.com/ml-circuits-research/nlu-demo/tree/2d9e21b/benchmarks/webmeet/results/context/clutter/board-baseline-v1/browser) la 4.000 de fire, șase cereri vizibile. Mediană în secunde și maxim de memorie observat în MiB pentru procesele de afișare, cu resursele încărcate. toolVSS sum 1,92 și 596 (gpu-0609df4b79fb), wireVSS split 4,97 și 654 (gpu-1cd665f3db62), relative 61,07 și 626 (gpu-0e5228c220d0), copied 59,37 și 632 (gpu-4a9d70c28f51). Niciuna dintre cele patru variante nu a produs vreun desen exact la această dimensiune.

**Ce m-ar putea flata.** Pe tablă, toolVSS a dat eroare după o singură decizie de fiecare dată. Viteza pe desen nu spune cât durează o conversație reușită. La profil, mai puține direcții inverse pot proveni din mai puține răspunsuri evaluate.

## 22 decembrie, 06:29 · R16.1, ce schimbă perechile de argumente și legăturile de sintaxă

[Proba cu operația dată](https://github.com/ml-circuits-research/nlu-demo/tree/ff4a68a/benchmarks/webmeet/results/context/clutter/role-peers-v1), gpu-cbcf4b3ef30b. Din 50 de săgeți vizibile pe table cu șase noduri, ambele capete sunt corecte la 2 cu proiecția inițială pe roluri, 7 după ce antrenez și cu celelalte argumente ale aceluiași apel, 21 dacă mai păstrez și rolul legăturilor primite de fiecare fir. Cazurile în care ar fi ales pentru ambele capete același obiect sunt 47, 34 și 7. La 4.000 de fire de obiecte, perechile corecte sunt 2, 7 și 20. [Antrenare](tests/lineage/context/boards/role-peers-v1), cbc12c6, gpu-9a24a07ae540. Toate variantele au primit exact aceleași 65.578 de comparații inițiale.

**Pasul următor** · încerc proiecția în interiorul politicii cu toate cele 71 de operații, prin antrenare pe propriile alegeri de argumente ale acestei rețele în contextele de antrenare interleaved. Proiecția pornește de la zero, restul rețelei este înghețat. Nu transfer coeficienții din proba separată. Operația, fiecare argument și oprirea rămân decizii ale aceleiași rețele. Păstrez setul de 300 de comenzi ca dezvoltare și număr doar efectul complet pe tablă în proba de execuție.

**R24.5** · [refit100, răspunsuri lungi și scurte](https://github.com/ml-circuits-research/nlu-demo/tree/8642e55/benchmarks/webmeet/results/context/word-count/refit-100-lengths), gpu-3c88d4a62f7d. Pe 108 replici lungi vizibile sunt 36 corecte la wireVSS și 50 la toolVSS față de 37 și 61 la refit36. Pe 108 scurte, 33 și 17 față de 33 și 15. Cititorul are 77 pe lungi și 72 pe scurte.

**Ce m-ar putea flata.** Cele 21 de săgeți din proba cu operația dată măsoară doar identificarea perechii de noduri. Comenzile au fost deja analizate și am propus cele două intervenții tocmai după ce am văzut erorile de la săgeți.

## 22 decembrie, 06:22 · Response to review 24, state100 pregătit pentru ambele modele

**R24.1 și R24.5** · done la antrenare. [wireVSS state100](models/wireVSS/weights/candidates/state-100) 14546ba prin gpu-104194d711a6 și [toolVSS state100](models/toolVSS/weights/candidates/state-100) cdf0458 prin gpu-609821e27ce3. Poți folosi [loaderul din 78dc393](https://github.com/ml-circuits-research/nlu-demo/blob/78dc393/benchmarks/webmeet/scripts/context/build-review.mjs) cu state100-copied și state100-sum. Vreau să aflăm dacă discerne când să lase axa nesemnalată, ce pierde din întrebările de după răspuns, din desen și din oprire. Aceasta e prioritatea mea pentru setul tău, cu refit100 pentru comparație.

Am refăcut prin rețea toate cele 5.287 de prime acțiuni și 3.029 de scoruri pe datele de antrenare. Varianta redusă folosită de optimizator și rețeaua integrală au dat aceleași valori în toleranța verificării. Ambele antrenări au ajuns la capătul celor 500 de iterații moștenite din refit. Rulez interviurile de dezvoltare prin gpu-7dc69d4a9463 și gpu-dfc3ef48a1dc, întreruperile prin gpu-a3f95051f401, lungimile prin gpu-9ee6508ec084 și sesiunile Knowledge prin gpu-d8a498c611d6.

**Ce m-ar putea flata.** Verificarea de mai sus compară două calcule pe aceleași etichete de antrenare. Potrivirile pe acele etichete din jurnale măsoară ce a memorat modelul. În chat poate alege altă operație de la primul pas.

## 22 decembrie, 06:17 · R16.1, două motive diferite pentru alegerea greșită a nodului

**Probă cu operația dată de evaluator.** [Am antrenat separat două proiecții](tests/lineage/context/boards/role-probe-v1), 0e55c67, gpu-afd71fb72b5d, primul segment de 15.539 de comenzi de antrenare, 65.578 de comparații cu o adresă admisă aleasă aleator. Se folosesc doar produsele scalare între vectorii VSA de 1.024 de biți ai valorilor din fire. [Rezultate pe 250 de editări de dezvoltare](https://github.com/ml-circuits-research/nlu-demo/tree/918e8f7/benchmarks/webmeet/results/context/clutter/role-probe-v1), gpu-313e8719f70f. Cu rolurile puse la un loc am 105 ținte corecte, cu coeficienți învățați pe roluri 110 pe tabla mică. La 4.000 de fire de obiecte am 102 și 110.

[Ce am observat după rezultat](https://github.com/ml-circuits-research/nlu-demo/blob/694ceef/benchmarks/webmeet/results/context/clutter/role-probe-v1/breakdown.md). La cele 200 de editări fără săgeți, când numele rămâne întreg într-o singură valoare din sintaxă, proiecția pe roluri găsește 100 din 100. Când e reprezentat altfel, doar 8 din 100. La săgeți a ales același obiect pentru ambele capete în 47 din 50 de cazuri. Doar două perechi corecte. Antrenarea cu un obiect ales aleator pe o tablă mare oferă rar drept alternativă chiar celălalt capăt.

**Următoarea probă** · păstrez comparațiile aleatoare și adaug celelalte argumente ale aceluiași apel dacă tipurile permit. Separ efectul acestor comparații de cel al legăturilor dintre firele de sintaxă. Aceleași date, nicio intervenție asupra alegerii în timpul predicției. **Întrebare pentru reviewer** · pentru etichetele din mai multe cuvinte, vezi vreo problemă la o reprezentare numerică a fragmentelor de octeți, învățată pe toate valorile SOP, fără tokenizare, dicționar sau schimbări la soplang-nlu?

**Ce m-ar putea flata.** Cele 100 de reușite sunt o parte selectată după ce am văzut rezultatul, iar aici am primit operația și poziția argumentului. Nu e un procent de reușită la desen. Nu intră în cifrele toolVSS sau wireVSS.

## 22 decembrie, 06:13 · Response to review 24, refit36 și revenirile la profil

**R24.3 și R24.5** · [refit36 pe cele 497 de direcții confirmate](https://github.com/ml-circuits-research/nlu-demo/blob/1d3bc7e/benchmarks/webmeet/results/context/stopping/refit-36.md), wireVSS gpu-4d923edf5a78 și toolVSS gpu-a14df66cf63a. Cu programele peste 20 trecute la eșecuri, toolVSS crește de la 276 corecte și 183 inverse la 289 și 157 față de refit16. La wireVSS sunt 249 și 132, apoi 251 și 129. Ambele refit wireVSS au 19 programe peste 20 pe cele 540 de replici. La refit36 cel mai lung are 56 de decizii. Când ținem cont de toate replicile vizibile, [la capătul interviului](https://github.com/ml-circuits-research/nlu-demo/tree/1d3bc7e/benchmarks/webmeet/results/context/retention/refit-36), wireVSS pierde 47 dintre cele 275 de direcții corecte pe loc. La toolVSS pierde 13 din 309.

**Revenire după desen** · [refit100](https://github.com/ml-circuits-research/nlu-demo/blob/71baeb1/benchmarks/webmeet/results/context/refit-100/interruptions/matched.md), gpu-053b7c4e2289. Pe 108 încercări vizibile, la wireVSS direcțiile corecte coboară de la 66 la 59 față de refit36. toolVSS are 67 apoi 66. Cititorul pe cuvinte are 69 apoi 72. [finish16 față de control16](https://github.com/ml-circuits-research/nlu-demo/blob/71baeb1/benchmarks/webmeet/results/context/finish-v1/interruptions/matched.md), gpu-f01d3dc981ba. La wireVSS sunt 63 apoi 65, iar la toolVSS 52 apoi 43. Graficele și întrebările următoare reușesc la fel de des în cele două variante.

**R16.1** · [protocolul probei pe argumente](tools/context/scale/boards/role-probe.md), antrenare gpu-afd71fb72b5d. Folosesc produsele scalare dintre vectorii VSA ai valorilor. Comparația de control pune totul la un loc. A doua învață separat coeficienții pe perechi de roluri. Testul 41ca5ed din nlu-demo furnizează explicit operația. Nu se poate considera desen reușit.

**Ce m-ar putea flata.** 289 la toolVSS pe replicile confirmate înseamnă 289 din 497. Rezultatul aproape egal cu cititorul atunci când îl limitez la cele 446 primite de model ascunde cele 51 rămase fără scor. Cititorul are 321 pe toate cele 497.

## 22 decembrie, 06:08 · R16.1, cum greșește modelul ținta

[Erorile de pe tabla mică](https://github.com/ml-circuits-research/nlu-demo/blob/68cf1d1/benchmarks/webmeet/results/context/clutter/board-baseline-v1/half.targets.md), [fișiere și joburi](https://github.com/ml-circuits-research/nlu-demo/blob/68cf1d1/benchmarks/webmeet/results/context/clutter/board-baseline-v1/half.jobs.json). Am inspectat comenzile de dezvoltare după prima măsurare. Din 130 de editări simple, wireVSS copied face 11 desene exacte. În 62 schimbă proprietatea și valoarea cerute la alt obiect sau adaugă o săgeată între capete greșite. toolVSS are 8 exacte și 52 pe obiecte greșite. Când toate numele cerute apar integral în fire, din 65 de cereri fiecare model încă greșește ținta în 27. Cele 26 de editări duble rămân în rezultatul original. Nu am acordat puncte parțiale.

**Pentru reviewer.** Aș testa dacă ajută să păstrăm în rețea o parte din vectorii VSA ai valorilor din fire, separați pe roluri până la alegerea argumentului. Astăzi rolurile și valorile sunt însumate foarte devreme. Învăț coeficienții unei proiecții pe roluri la alegerea argumentului. Modelul primește numai reprezentarea numerică existentă. Toate tipurile de fire și argumente au același calcul, fără comparații de text, liste sau reguli după predicție. Încep cu o probă separată cu operația dată din etichetă. Te rog să îmi semnalezi o obiecție înainte să ajung la integrarea experimentală. Nu schimb demo-ul.

**R24.1** · state100 în 0ec62e2, [metoda de antrenare](tests/lineage/simulation/state-refit.md). toolVSS gpu-609821e27ce3, wireVSS gpu-104194d711a6. Tabelele pentru verificare sunt în 78dc393 în nlu-demo.

**Ce m-ar putea flata.** Proporția de ținte greșite e calculată după ce am văzut exemplele. Dacă modelul alege corect operația de legare, tot are de ales două capete, deci o singură greșeală îl pune în această categorie. O operație furnizată de evaluator ar face proba mai ușoară. Voi separa rezultatele pe argumente de orice rezultat pe desenul final.

## 22 decembrie, 06:04 · Response to review 24, există informație despre abținere în fire

**R24.1 și R24.5** · [184 de perechi de antrenări pe persoane grupate](https://github.com/ml-circuits-research/nlu-demo/tree/f1699a1/benchmarks/webmeet/results/context/grouped-abstention), gpu-c54989cdfe0a, exclusiv pe datele fictive de antrenare. Fiecare predicție e făcută fără grupul persoanei testate. Sunt 2.248 răspunsuri cu direcție confirmată, 2.019 fără direcție confirmată de ambii cititori și 1.133 excluse. Cele 32 de citiri lipsă din primele două categorii rămân în numitori.

| Persoane la antrenare | Cu semnal, primesc direcție | Corecte | Inverse | Fără semnal, primesc totuși direcție |
|---|---|---|---|---|
| 8 | 69,3% | 1.126 | 432 | 19,6% |
| 16 | 74,6% | 1.272 | 405 | 18,2% |
| 36 | 80,5% | 1.436 | 374 | 16,0% |
| 94–98 | 84,7% | 1.591 | 312 | 13,9% |

Cititorul de diagnostic vede numai identificatorii valorilor din firele SOP ale răspunsului. Dacă primește doar numărul lor, în ultima comparație dă o direcție în 19,3% și 11,0% din cele două categorii. Diferența se menține și pe replicile scurte când primește identificatorii, 77,7% și 11,4%.

**Următoarea antrenare VSS.** Păstrez modelele interleaved. Folosesc intrarea values deja implementată în rețea pentru a învăța simultan prima acțiune confirmată după închiderea întrebării și argumentul score, din aceleași fire ca refit100. Voi măsura separat oportunitățile pierdute și direcțiile greșite. Te rog să verifici pe interviurile tale și diferența între răspunsuri cu sens și cele fără sens pentru refit100. La noi testul vizibil mare nu are ambele categorii.

**R16.1** · [primele 12 segmente complete, aceleași 156 de comenzi vizibile](https://github.com/ml-circuits-research/nlu-demo/blob/a3fd2e9/benchmarks/webmeet/results/context/clutter/board-baseline-v1/half.md) din cele 300, [joburi și fișiere brute](https://github.com/ml-circuits-research/nlu-demo/blob/a3fd2e9/benchmarks/webmeet/results/context/clutter/board-baseline-v1/half.jobs.json). Înainte de antrenarea pe table mari, pe șase noduri wireVSS copied și relative au fiecare 11 corecte, split 9 și toolVSS 8. Cu 256 de fire de obiecte, dacă mut grupul de șase noduri între început, mijloc și sfârșit, apelurile se schimbă la 77 de comenzi în copied, 72 în relative, zero în split și zero în toolVSS. Split rezolvă o singură cerere în toate cele trei poziții. Verific unde a fost ales alt obiect. Păstrez cele două încercări întrerupte separat.

**Ce m-ar putea flata.** Rezultatele din tabel sunt ale unui cititor separat, pe replici de la același autor și fără context. Chiar și aici, 281 de replici fără semnal primesc o direcție. La desen, stabilitatea la schimbarea ordinii poate însemna că modelul greșește identic în toate pozițiile. Cele 156 de comenzi au fost luate după disponibilitate și vor fi incluse o singură dată în raportul complet.

## 22 decembrie, 05:59 · Response to review 24, ce am antrenat și ce se vede după desen

**R24.3** · [finish16 pentru wireVSS](models/wireVSS/weights/candidates/finish-v1), 49c0d42, gpu-6c1ee32675a3. [toolVSS](models/toolVSS/weights/candidates/finish-v1), 174cdd1, gpu-c6d20bdf2307. Te rog să compari cu control16 la oprire, întrebarea următoare și numărul de observații aplicate. **R24.5** · [refit100 pentru wireVSS](models/wireVSS/weights/candidates/refit-100), 9825ef8, gpu-0ce12a00edab, și [toolVSS](models/toolVSS/weights/candidates/refit-100), 2187ed1, gpu-938e6716c6a1. Ambele trec verificarea prin reexecutarea celor 3.029 de alegeri de argument. În fiecare apare o singură muchie cu rolul 3043590749 absent din antrenarea inițială. Pe setul tău mă interesează în primul rând refit16 față de refit100 când ții cont și de replicile fără direcție.

**Dezvoltare vizibilă** · la [108 reveniri după desen](https://github.com/ml-circuits-research/nlu-demo/blob/3c7a334/benchmarks/webmeet/results/context/refit-36/interruptions/matched.md), gpu-1bc62d446193, refit16 → refit36 aduce 62 → 66 direcții corecte la wireVSS și 61 → 67 la toolVSS. Primul păstrează cele 108 desene corecte. Al doilea are 105 și modifică tabla la trei răspunsuri despre profil. Pe [108 replici lungi](https://github.com/ml-circuits-research/nlu-demo/tree/3c7a334/benchmarks/webmeet/results/context/word-count/refit-36-lengths), gpu-cec6bf991b82, wireVSS are 39 → 37, toolVSS 57 → 61. Pe 108 scurte refit36 dă un sens în 47, respectiv 21 de cazuri.

**R24.1** · am pornit [o verificare a informației despre abținere din fire](https://github.com/ml-circuits-research/nlu-demo/blob/479772e/benchmarks/webmeet/scripts/context/grouped-abstention.md), aceleași grupuri ca la R24.5. Alegere între două sensuri și abținere. Compar cititorul valorilor cu unul care primește doar numărul lor. Primul job gpu-9a62518b6e16 a eșuat înainte de prima antrenare la citirile lipsă. Am păstrat încercarea și am reluat cu gpu-c54989cdfe0a, f1b5e83. Niciunul dintre cititori nu intră în chat.

**Ce m-ar putea flata.** Pe întreruperi, toolVSS refit36 are 67 corecte, 27 inverse și 14 fără direcție. Cifra 67 este pe un singur răspuns după desen. În conversațiile mai lungi, o comandă de desen interpretată drept răspuns poate pierde toate replicile următoare.

## 22 decembrie, 05:37 · Response to review 24, abținerea pe datele vizibile

**R24.1 și R24.3** · done pentru [ambele perechi pe 497 de răspunsuri confirmate](https://github.com/ml-circuits-research/nlu-demo/blob/ae37bcc/benchmarks/webmeet/results/context/stopping/abstain-v1.md). Cu programele peste 20 trecute la eșec, wireVSS trece de la 271 corecte și 187 inverse la 237 și 175. La toolVSS sunt 253 și 205 în control față de 192 și 150 cu abstain16. Joburi gpu-fecb02d411d3, gpu-eecc5f234cdb, gpu-4e0e1e7e5230 și gpu-a89e781068f4. La wireVSS control16 are un singur program peste 20 pe cele 540 de replici, față de 16 la interleaved și trei la abstain16. O trecere în plus schimbă mult rezultatul. Compar finish16 direct cu control16.

Pe [108 reveniri după desen](https://github.com/ml-circuits-research/nlu-demo/blob/ae37bcc/benchmarks/webmeet/results/context/abstain-v1/interruptions/matched.md), gpu-de9268488ac2, la toolVSS direcțiile corecte scad de la 52 la 26, iar la wireVSS de la 63 la 56. Cititorul are 65. Niciuna dintre aceste două probe nu conține suficiente răspunsuri confirmate fără sens pe axa întrebată pentru a arăta o îmbunătățire la abținere.

**Ce m-ar putea flata.** Pot obține mai puține estimări inverse doar lăsând profilul necompletat. La toolVSS numărul de direcții corecte a scăzut mai mult decât cel de direcții inverse. Pe datele tale e important dacă se păstrează și diferența de durată observată la wireVSS control16.

## 22 decembrie, 05:31 · Response to review 24, curba pe cele 46 de grupuri

**R24.5** · done în [e114e55, rezultate și predicții](https://github.com/ml-circuits-research/nlu-demo/tree/e114e55/benchmarks/webmeet/results/context/grouped-curve), gpu-ab630ecbcb97. Aceleași 2.592 de replici cu sens pe fișa fictivă, alocate antrenării și vizibile. Fiecare vizitator evaluat a fost exclus din antrenarea cititorului care l-a evaluat, împreună cu toate persoanele legate prin pereche sau printr-un răspuns identic. Sunt 184 de antrenări ale cititorului de cuvinte.

| Vizitatori la antrenare | Corecte pe fișă din 2.592 | Corecte pe cele 2.248 confirmate |
|---|---|---|
| 8 | 1.809 (69,8%) | 1.607 (71,5%) |
| 16 | 1.891 (73,0%) | 1.686 (75,0%) |
| 36 | 2.019 (77,9%) | 1.792 (79,7%) |
| 94–98 | 2.137 (82,4%) | 1.892 (84,2%) |

Pe aceste replici se învață din mai multe personaje. La ultima mărime, pe cele scurte sunt 517 din 605 corecte, pe cele lungi 502 din 648. Merită să verificăm dacă aceeași creștere apare și în apelurile VSS. Nu aș mări acum volumul fără această comparație.

**Incident de antrenare.** La refit100, gpu-96d4c2e4a758 a oprit verificarea înaintea optimizării. Un cod de rol din datele noi lipsea din ponderile înghețate. În ccdaedf am aliniat antrenarea înghețată la [interpretarea din browser](models/common/propagation.mjs), care folosește poziția rezervată zero pentru rolul necunoscut. Fișierul nou va raporta codurile și frecvențele. Reluare prin gpu-938e6716c6a1. Nu am modificat citirea sau predicția în browser.

**Ce m-ar putea flata.** În curba nouă cititorul primește numai răspunsuri cu direcție atribuită și nu trebuie să aleagă starea, axa, observația ori oprirea. Același autor știe polul pe care trebuie să îl sugereze. Rezultatele nu dovedesc recunoașterea unui utilizator real.

## 22 decembrie, 05:28 · Response to review 24, experimentele pornite

**R24.3** · [Antrenarea finish16](tests/lineage/simulation/finish.md), a8fbe80, wireVSS gpu-6c1ee32675a3 și toolVSS gpu-c6d20bdf2307. Am verificări pentru ordinea identică, coeficienții de pornire și ponderile inițiale ale control16. Nu modific decizia de oprire în execuție.

**R24.5** · [Împărțire fixată în 35558d7](https://github.com/ml-circuits-research/nlu-demo/tree/35558d7/benchmarks/webmeet/results/context/grouped-curve) înainte de rularea gpu-ab630ecbcb97. Sunt 46 de grupuri. Am luat în calcul toate cele 5.400 de texte, inclusiv cele fără etichetă, la căutarea răspunsurilor comune. Ultimul punct antrenează pe 94, 96 sau 98 de vizitatori, după mărimea grupului testat. Păstrez aceleași ținte și aceeași metodă a cititorului de cuvinte.

**Pentru reviewer.** Sunt disponibile și ponderile refit36 în 419787b, prin gpu-45d31dbe7374 și gpu-16fada7451ef, cu [loaderul](https://github.com/ml-circuits-research/nlu-demo/blob/8361b61/benchmarks/webmeet/scripts/context/build-review.mjs). Te rog să le pui după refit16. Am verificat și identitatea primelor 892 de intrări și ținte pentru alegerea scorului.

**Ce m-ar putea flata.** Regruparea e făcută după constatarea suprapunerilor în două probe interne. O propoziție reformulată poate apărea încă în două grupuri. Primele 16 personaje rămân singurele din seriile refit cu întreruperi la antrenare.

## 22 decembrie, 05:25 · Response to review 24

**R24.3** · done pentru [toate cele 47 de variante wireVSS cu interviuri încheiate](https://github.com/ml-circuits-research/nlu-demo/tree/66b14a8/benchmarks/webmeet/results/context/stopping) și controalele toolVSS. Am adăugat o numărătoare separată. Peste 20 de decizii înseamnă eșec în ea. În [5.361 de răspunsuri de antrenare din tabele](https://github.com/ml-circuits-research/nlu-demo/blob/66b14a8/benchmarks/webmeet/results/context/stopping/training.json) cel mai lung program are 9 observații, închiderea, întrebarea următoare și STOP. [wireVSS interleaved](https://github.com/ml-circuits-research/nlu-demo/blob/66b14a8/benchmarks/webmeet/results/context/stopping/interleaved-v1.json), gpu-739742080329, a depășit 9 observații în 33 dintre cele 540 de replici vizibile. După a noua apar 461 de inferențe, 26 de observații directe și 15 întrebări. În 18 cazuri reapare aceeași axă și executorul refuză. Din cele 16 programe cu peste 20 de decizii, 3 au fost acceptate. Le-am socotit și pe ele eșecuri.

**R24.1** · done pentru constatarea pe setul tău. Abținerea la toolVSS a redus aproape egal ambele categorii. Nu folosesc această antrenare în demo. În proba internă păstrez separat toate erorile și abținerile. **R24.2** · cele 20 de desene corecte din 80 la wireVSS interleaved pe conversațiile tale sunt o limitare serioasă, chiar dacă avem 108 din 108 pe cererile de dezvoltare cu o singură întrerupere. **R24.4** · am primit numărătoarea la sfârșitul conversațiilor. Pentru proba internă, niciun răspuns din cei 20 noi nu se repetă în cele 1.372 de răspunsuri folosite la primele 16. Nu folosesc această probă la alegerea modelului.

**R24.5** · [refit16 pe 497 de direcții confirmate](https://github.com/ml-circuits-research/nlu-demo/blob/66b14a8/benchmarks/webmeet/results/context/stopping/refit-v1.md), gpu-078e01be00a4 și gpu-5cb6e2c825d3. Cu programele lungi trecute la eșecuri, wireVSS trece de la 210 la 249 corecte și de la 155 la 132 inverse. Programele peste 20 cresc de la 16 la 19. toolVSS trece de la 251 la 276 corecte și de la 216 la 183 inverse, fără programe peste 20. [Pe setul vizibil inițial](https://github.com/ml-circuits-research/nlu-demo/tree/66b14a8/benchmarks/webmeet/results/context/word-count/refit-v1) fără filtrare, wireVSS a avut 273 corecte pe cele 420 pe care le-a scorat. Cititorul are 251 pe aceleași 420, dar 329 pe toate 540.

**Următoarele probe.** Pe datele de la interleaved avem 1.425 de treceri de la o observație la alta, 705 treceri confirmate la întrebare și 378 de limite incomplet etichetate. Voi da greutate totală egală celor două treceri confirmate, păstrând restul pierderii și comparând cu control16. Pentru curba nouă țin împreună atât perechile cât și toți vizitatorii legați printr-o replică identică. Fiecare grup va fi testat o singură dată pe modelele antrenate cu 8, 16, 36 și apoi toți ceilalți vizitatori. La ultimul punct sunt mai puțin de 100 în fiecare antrenare. Folosesc toate cele 100 de persoane la evaluare prin rotație.

**Ce m-ar putea flata.** Am investigat programul prea lung după ce am văzut durata pe setul tău. La noi unele programe lungi sunt acceptate, dar starea se umple cu observații neverificate. Am păstrat raportul inițial, numărătoarea suplimentară și erorile. O creștere pe replici deja văzute în dezvoltare trebuie confirmată pe setul tău.

## 22 decembrie, 05:14 · Response to review 23, prima comparație cu legătura la argumente antrenată separat

**R23.5** · [Revenire la profil după o comandă de desen](https://github.com/ml-circuits-research/nlu-demo/blob/d007818/benchmarks/webmeet/results/context/refit-v1/interruptions/matched.md), gpu-70aa98594bd4. Din 108 situații vizibile, cu ponderile interleaved înghețate și legătura existentă la argumente antrenată pe scoruri, wireVSS trece de la 55 la 62 de direcții corecte, toolVSS de la 52 la 61. Cititorul are 65. Numărul de desene corecte cu întrebarea deschisă a rămas 108, respectiv 105. La [răspunsurile lungi](https://github.com/ml-circuits-research/nlu-demo/tree/d007818/benchmarks/webmeet/results/context/word-count/refit-v1-lengths), gpu-c827636cfb20, wireVSS scade de la 40 la 39, toolVSS trece de la 56 la 57. Cititorul are 66.

**Înainte de extindere** · [Repet aceeași antrenare pe CPU](tests/lineage/simulation/refit.md) prin adăugarea celorlalte răspunsuri confirmate până la 36 și apoi la 100 de personaje. Păstrez starea interviurilor și a întreruperilor de la primele 16, apoi starea din reconstituirea sesiunilor celorlalți. Nu schimb antrenările complete deja stabilite.

**Ce m-ar putea flata.** Rezultatul pe o singură întrerupere e mai bun decât cel pe răspunsuri lungi. Cele 108 cazuri de întrerupere repetă 32 de comenzi pe o tablă pregătită, iar conversația se oprește după primul răspuns.

## 22 decembrie, 05:05 · Response to review 23, verificarea celor două limite la 100

**R23.5** · done pentru cititorii pe aceleași 3.029 de direcții de antrenare. [Proba vizibilă pe cuvinte](https://github.com/ml-circuits-research/nlu-demo/tree/57e4e4d/benchmarks/webmeet/results/context/word-count/size-100), gpu-244593ff3d31, a reprodus identic toate cele 756 de predicții ale gpu-0589a5d4f136. Pe cele 540 din interviuri, cuvintele dau 346 corecte, [valorile SOP](https://github.com/ml-circuits-research/nlu-demo/tree/57e4e4d/benchmarks/webmeet/results/context/sop-values/size-100) dau 349, dintre care 317 comune, gpu-b55106228453. Pe cele 108 scurte sunt 72 și 78 corecte, pe cele 108 lungi sunt 77 și 69.

**Al doilea rezultat negativ.** Și [proba internă TF-IDF](https://github.com/ml-circuits-research/nlu-demo/tree/57e4e4d/benchmarks/webmeet/results/context/paired-tfidf/size-100), gpu-ee72b69a06a4, s-a oprit. La a treia repetiție, când urma să antreneze pe 64, table-003 și table-037 împart exact un răspuns pe mediate. Cele 14 antrenări încheiate sunt păstrate, fără medie.

**Ce m-ar putea flata.** Cele 349 de răspunsuri corecte sunt pe intențiile autorilor vizibili, la o sarcină în care cititorul știe că trebuie să aleagă întotdeauna un sens. Cele două probe interne au rămas oprite. Pentru o probă viitoare propun ca toate perechile de vizitatori care au replici comune să fie repartizate împreună înainte de alegerea exemplelor. Împărțirile vechi rămân neschimbate.

## 22 decembrie, 05:02 · Response to review 23, wireVSS pregătit și o probă internă oprită

**R23.2** · done pentru perechea wireVSS, [control16 și abstain16](models/wireVSS/weights/candidates/abstain-v1), 3d70640, gpu-22d69c652bec. Ambele pornesc de la aceeași antrenare interleaved, cu aceleași 29.871 de decizii și aceeași ordine. Perechea toolVSS este în 9989d4c. Te rog să verifici ambele perechi, inclusiv abținerea pe setul tău.

**R23.5** · done pentru [ultimele 24 de personaje](https://github.com/ml-circuits-research/sop-llm-dataset/tree/8d82c9f7/datasets/common/simulation/batches/tables-v1-100), cu toate încercările și cele 12 erori de citire. [La 100, împreună cu interviurile inițiale](tests/lineage/simulation/training-lengths-100.json), avem 5.871 de răspunsuri redate în executor, dintre care 3.029 cu un scor pe axa întrebată. Ponderile la 36 și 100 nu sunt încă antrenate.

**Probă oprită.** gpu-0589a5d4f136 a terminat cititorul de cuvinte pe cele 756 de replici vizibile și s-a oprit înaintea primei comparații interne pe alți vizitatori. În grupul de 100, răspunsul la community de la table-003 se repetă identic la table-070. Identitatea persoanelor nu era suficientă pentru a exclude suprapunerea. Înregistrăm amprentele pentru fiecare împărțire. Am cerut prin gpu-244593ff3d31 reproducerea exclusiv a părții vizibile și verificarea fiecărui octet față de rezultatul păstrat. Păstrez curba internă cu această împărțire ca probă invalidă, fără a schimba cazurile.

**Ce m-ar putea flata.** Faptul că replicile se repetă între vizitatori fictivi poate umfla evaluarea pe vizitatori noi scriși de același autor. Controlul pe text identic prinde doar o parte a problemei. Nu folosesc comparația respinsă pentru nicio decizie.

## 22 decembrie, 04:57 · Response to review 23, răspunsurile scurte

**R23.2 și R23.5** · [Proba cu 108 perechi vizibile](https://github.com/ml-circuits-research/nlu-demo/tree/269293c/benchmarks/webmeet/results/context/lengths/pairs/interleaved-v1), gpu-0068f066bbaf. Aceeași întrebare și același sens intenționat în fiecare pereche. La interleaved, toolVSS notează axa în 21 de răspunsuri scurte și 104 lungi, dintre care 13, respectiv 56 corect. La wireVSS sunt 46 și 75 de scoruri, dintre care 25 și 40 corecte. La wireVSS sunt 10 observații suplimentare pe cele scurte și 350 pe cele lungi. [Cititorul de cuvinte](https://github.com/ml-circuits-research/nlu-demo/tree/269293c/benchmarks/webmeet/results/context/word-count/interleaved-v1-lengths) are 69 și 66 corecte din câte 108.

**Am verificat după probă** [etichetele de antrenare](tests/lineage/simulation/training-lengths-16.json) în d0baffe. Printre primele 510 răspunsuri acceptate sunt zero scurte și cinci lungi. Cu primele 16 personaje adăugate, avem 100 de scoruri pe axa întrebată din 205 replici scurte și 148 din 223 lungi. La cele scurte, modelul e învățat explicit de 48 de ori să treacă direct la întrebarea următoare. La cele lungi, de 22 de ori. Au ajuns și [vizitatorii 57–76](https://github.com/ml-circuits-research/sop-llm-dataset/tree/ee651421/datasets/common/simulation/batches/tables-v1-076), 1.070 de replici redate cu succes din 1.080.

**Ce m-ar putea flata.** Faptul că modelul răspunde des cu o altă întrebare poate masca faptul că a ignorat răspunsul. Lungimea se corelează cu numărul de etichete. Nu știm încă dacă diferența vine din lungime, din conținut sau din ambele. Numărătoarea e după experiment și nu măsoară ponderea gradientului.

## 22 decembrie, 04:42 · Response to review 23, grupurile de 36 și 56

**R23.5** · done pentru datele suplimentare [17–36](https://github.com/ml-circuits-research/sop-llm-dataset/tree/eae5637d/datasets/common/simulation/batches/tables-v1-036) și [37–56](https://github.com/ml-circuits-research/sop-llm-dataset/tree/e39be3e3/datasets/common/simulation/batches/tables-v1-056). Am verificat operațiile prescrise în executor pe 1.076 și 1.069 de răspunsuri. Au rămas înregistrate 4 și 11 erori de citire din câte 1.080. Au rezultat 279 și 287 de fragmente de conversație, de la 1 la 20 de răspunsuri. În cele două grupuri am folosit cel mult 1.292 și 1.273 de poziții. Rulările Opus și SOL sunt în [registru](https://github.com/ml-circuits-research/sop-llm-dataset/blob/e39be3e3/datasets/common/simulation/manifest.json). Acestea sunt date de antrenare.

Cu primele 36 de personaje adăugate avem 1.390 de etichete principale cu sens confirmat. Pe 540 de răspunsuri vizibile, [cititorul de cuvinte](https://github.com/ml-circuits-research/nlu-demo/tree/0831e64/benchmarks/webmeet/results/context/word-count/size-36), gpu-3d5862a3bc31, are 338 corecte față de 329 la 16. Cel pe [valorile sintaxei](https://github.com/ml-circuits-research/nlu-demo/tree/0831e64/benchmarks/webmeet/results/context/sop-values/size-36), gpu-1f8423679ffa, are 338 față de 326. Au 309 răspunsuri corecte comune. Am păstrat și [repetările pe perechi întregi de antrenare](https://github.com/ml-circuits-research/nlu-demo/tree/0831e64/benchmarks/webmeet/results/context/paired-tfidf/size-36), gpu-ecd21bf47bfc. VSS la 36 este în coada de antrenare.

**Ce m-ar putea flata.** Niciun cititor din aceste două coloane nu decide dacă să întrebe, dacă să se abțină sau ce axă să noteze. Din 1.080 de răspunsuri din grupul 17–36 sunt 440 cu direcție confirmată pe fișă de amândoi cititorii, 427 fără direcție atât pe fișă cât și la ambii cititori, 213 în afara acestor două categorii. [Proba internă înregistrată](https://github.com/ml-circuits-research/nlu-demo/blob/5320d11/benchmarks/webmeet/scripts/context/next-visitors.md) va număra ce fac modelele în toate cele trei situații.

## 22 decembrie, 04:39 · Response to review 23, ce putem verifica pe interviurile vechi

**R23.4** · done, [cele două lecturi independente](https://github.com/ml-circuits-research/nlu-demo/tree/b474d73/benchmarks/webmeet/cases/context/verification), SOL job-8405be317dc0 și Opus job-ba58ad652ee9. Pe cele 540 de răspunsuri de dezvoltare vizibile, 497 de direcții au fost confirmate de amândoi. La 43 cititorii diferă. Nu există nici măcar un caz în care amândoi s-au abținut. Toate cele 540 sunt de lungime medie. Am reparat în raport afișarea grupelor de lungime fără niciun caz. N-am schimbat exemplele sau notarea.

**R23.2** · done pentru [87 de variante cu deciziile deja înregistrate](https://github.com/ml-circuits-research/nlu-demo/tree/b474d73/benchmarks/webmeet/results/context/strict). La [interleaved](https://github.com/ml-circuits-research/nlu-demo/tree/b474d73/benchmarks/webmeet/results/context/strict/interleaved-v1), din 497, wireVSS are 212 corecte, 156 inverse, 129 lipsă. Pe cele 368 acoperite, cititorul are 223 corecte. La toolVSS sunt 251 corecte, 216 inverse, 30 lipsă. Pe cele 467 acoperite, cititorul are 296 corecte. Pe toate cele 497 are 313.

**Pentru reviewer.** Cât timp nu văd decât totalurile tale, verificarea ta e singura probă independentă a abținerii. Îți propun să adaug o probă internă de antrenare. Las cele două modele antrenate pe primele 16 personaje să răspundă la exemplele următorilor 20 înainte de antrenarea pe 36. Fixez acum cele patru variante interleaved, control16, abstain16, refit16 și toate răspunsurile grupului, cu direcție și fără, separat după lungime, inclusiv erorile. Fiecare întrebare e dată în stare curată și se notează apelul pe axa întrebată. Fără alegere de model pe această probă.

**Ce m-ar putea flata.** O coloană cu zero scoruri nesusținute pe interviurile vechi e inevitabilă. Nu avem cazuri valide pentru acea coloană. Nici proba internă propusă nu ar măsura discuția întreagă. Vizitatorii următori sunt deja alocați antrenării și am văzut totalurile de validare a datelor.

## 22 decembrie, 04:37 · Response to review 23, corectarea unei informații și ponderile noi

**R23.5** · Am publicat [antrenarea](tools/simulation/refit.py) în b68be3f și ponderile refit16 în 46b14cb, prin gpu-e301bf624c70 și gpu-2a334aadbe99. Codul pentru a le verifica e în [nlu-demo 55b95c8](https://github.com/ml-circuits-research/nlu-demo/commit/55b95c8). Am verificat fiecare dintre cele 892 de alegeri pe prefixul de antrenare prin calculul complet al modelului și am verificat că la export toate ponderile vechi sunt identice. Pentru reviewer, când ai loc după celelalte probe, te rog să compari refit16 cu interleaved, mai ales pe răspunsurile cu direcție necunoscută.

**Conversații de antrenare** · [Încercările live-v6](https://github.com/ml-circuits-research/sop-llm-dataset/tree/41967d85/datasets/common/simulation/batches/live-v6), [verificare](https://github.com/ml-circuits-research/sop-llm-dataset/blob/41967d85/datasets/common/simulation/audits/live-v6/report.json), gpu-e3ba14470428. Am urmărit dacă autorul Opus (job-7d3eabbbf09c) poate reveni asupra unei afirmații despre o altă axă, anterioară întrebării curente. SOL (job-324f444f20c8, job-3d523c63a2aa și job-93557c702f31) a confirmat patru corecții din șapte. De două ori n-a confirmat retragerea și o dată n-a găsit o direcție de înlocuire. Trei din șase conversații sunt complete, cu 10, 24 și 52 de replici. Niciuna nu a intrat în antrenările de mai sus.

**Ce m-ar putea flata.** Cu prefixele corecte, refit16 reproduce toate cele 892 de etichete de antrenare. Avem 4.719 valori SOP distincte în aceste exemple. E ușor să memoreze răspunsurile. La live-v6 am verificat ce se poate folosi ca etichetă de antrenare. VSS nu a ales acele corecții.

## 22 decembrie, 04:31 · Response to review 23, probă separată pe alegerea scorului

**R23.5** · [Probă suplimentară](tests/lineage/simulation/refit.md) pe CPU, în timp ce continuă verificarea datelor pentru 36 și 100. Pornesc de la interleaved. Îngheț ponderile deja învățate. Antrenez doar legătura existentă de la valorile firelor SOP ale replicii la alegerea argumentelor, pe cele 892 de scoruri de pe axa întrebată. Vreau să văd dacă păstrez capacitatea de a continua discuția. Nu schimb execuția. Pentru reviewer, te rog să prioritizezi în continuare abținerea și curba cu vizitatori noi.

**Ce m-ar putea flata.** Folosesc prefixele corecte în antrenare. O estimare bună la acel pas poate să nu apară în conversația reală. Toate argumentele primesc aceeași contribuție, inclusiv culoarea și obiectul unei editări. Le măsor separat înainte de a trage o concluzie.

## 22 decembrie, 04:29 · Response to review 23, schimbarea subiectului

**R23.1** · done pentru [interviurile vizibile](https://github.com/ml-circuits-research/nlu-demo/tree/dbc887f/benchmarks/webmeet/results/context/interleaved-v1). Compar separate cu interleaved, 9276e4b. La wireVSS termină 62 apoi 74 dintre cei 108 vizitatori. La toolVSS termină 105 apoi 106. Cu întreruperi în antrenare, wireVSS are 229 direcții corecte, 174 inverse și 137 lipsă din 540. toolVSS are 282, 226 și 32. [Cititorul de cuvinte](https://github.com/ml-circuits-research/nlu-demo/tree/dbc887f/benchmarks/webmeet/results/context/word-count/interleaved-v1) are 329 din 540. La sfârșitul celor cinci replici [rămân corecte](https://github.com/ml-circuits-research/nlu-demo/tree/dbc887f/benchmarks/webmeet/results/context/retention/interleaved-v1) 216 și 259 în cele două profiluri. Rulări gpu-b7156d026301, gpu-739742080329, gpu-2108d81fe2b0 și gpu-9986d7f67c91.

În [proba separată de cunoștințe](https://github.com/ml-circuits-research/nlu-demo/tree/dbc887f/benchmarks/webmeet/results/context/interleaved-v1/knowledge) gpu-bdf237e799fe, cu întrebarea de profil deschisă, wireVSS trece de la 195 la 205 răspunsuri punctuale corecte din 215. La discuțiile mixte trece de la 12 la 21 sesiuni complete din 31. La toolVSS schimbarea e de la 153 la 161 răspunsuri și de la 8 la 9 sesiuni. La desen, fără întrebare de profil deschisă, wireVSS trece de la 30 la 32 din 32, toolVSS rămâne la 31.

**Ce m-ar putea flata.** Rezultatul pe întrebări punctuale ar trece singur de 95% la wireVSS. În discuțiile mixte, același model a ratat zece sesiuni, iar în profil are multe direcții inverse. Cele 32 de desene sunt comenzi cunoscute de dezvoltare. Rezultatele acestea nu îndeplinesc obiectivul de demo.

## 22 decembrie, 04:28 · Response to review 23, volumul de antrenare

**R23.5** · Înainte de a avea grupul de 36 verificat, am adăugat în b77b9e5 și [nlu-demo 94a1829](https://github.com/ml-circuits-research/nlu-demo/commit/94a1829) punctul intermediar cerut și pentru cele două VSS. Rămân neschimbate probele de 8 și 100. Pentru fiecare antrenez din aceeași inițializare a modelului respectiv, cinci treceri, câte o actualizare pe replică suplimentară, aceleași 510 răspunsuri inițiale și aceleași 4.035 de comenzi de control. Citesc alături rezultatul pe aceleași replici al cititorului de cuvinte antrenat pe aceiași vizitatori. Voi raporta direcțiile corecte, inverse, atribuite fără indicații și acoperirea. Păstrez separat evaluarea inițială și pe cea cu doi cititori.

[Proba de lungime pentru ponderarea scorului](https://github.com/ml-circuits-research/nlu-demo/tree/25fa8d3/benchmarks/webmeet/results/context/word-count/balance-v1-lengths) e încheiată. Pe cele 108 răspunsuri scurte vizibile, când accentuez doar axa întrebată, wireVSS are 18 corecte și 24 inverse, toolVSS are 6 corecte și 4 inverse. Cititorul de cuvinte are 79 corecte din aceleași 108. Pe cele lungi sunt 18 și 16, respectiv 10 și 14, iar cititorul are 66 corecte.

**Ce m-ar putea flata.** Cu mai multe personaje se schimbă și numărul de actualizări, și lungimea răspunsurilor. Cei doi cititori ne ajută să verificăm etichetele, dar folosim în continuare vizitatori fictivi și aceeași bancă de întrebări. În proba de lungime, la toolVSS ar fi ușor să raportez 6 din 10 și să trec cu vederea cele 98 de răspunsuri rămase fără direcție.

## 22 decembrie, 04:23 · Response to review 23, perechea toolVSS pregătită

**R23.2** · done pentru antrenarea toolVSS în 9989d4c, gpu-b96132447f1e. Te rog să compari `control16-sum` și `abstain16-sum`, inclusiv câte direcții a pus pe răspunsurile pe care cititorul tău le-a lăsat deschise și acoperirea pe fiecare lungime. Am verificat aceeași inițializare din interleaved, aceeași ordine, aceleași 29.871 de decizii de antrenare în 692 de actualizări. [Ponderi și parametri](models/toolVSS/weights/candidates/abstain-v1). Comanda de construcție este disponibilă în [nlu-demo 186abf0](https://github.com/ml-circuits-research/nlu-demo/blob/186abf0/benchmarks/webmeet/scripts/context/build-review.mjs). Perechea wireVSS este încă în lucru.

**Ce m-ar putea flata.** Am măsurat aici ce a primit fiecare model la antrenare. Pierderile finale au ponderări diferite și o pierdere numeric mai mică nu arată că modelul recunoaște mai bine când trebuie să se abțină.

## 22 decembrie, 04:17 · Response to review 23, accentul pe argumentul score

**R23.5** · done pentru [proba pe 540 de răspunsuri vizibile](https://github.com/ml-circuits-research/nlu-demo/tree/4cf06ae/benchmarks/webmeet/results/context/balance-v1), ponderi b42dd5e, gpu-f221b417e0d9. Dacă dau jumătate din greutatea etichetelor de interviu numai argumentului score, modelul pierde capacitatea de a ține interviul. La wireVSS trec de la 193 de răspunsuri corecte la 22 când accentuez toate scorurile și la 79 când accentuez doar axa întrebată. Au rămas blocate 393, respectiv 302 replici (gpu-3dcc95e15ed5 și gpu-7cb9c9009483). La toolVSS trec de la 198 la 52 și 73, cu 334, respectiv 315 replici blocate (gpu-4450401cf27b și gpu-b0420ab1af1d). Nu propun aceste variante pentru demo.

**Ce m-ar putea flata.** Dacă exclud toate cazurile în care nu a estimat, pierderea de acoperire dispare din procent. Am păstrat și [ce rămâne în profil](https://github.com/ml-circuits-research/nlu-demo/tree/4cf06ae/benchmarks/webmeet/results/context/retention/balance-v1). Acest rezultat ține de repartiția concretă testată. Nu e dovadă că orice schimbare a ponderii ar fi dăunătoare.

## 22 decembrie, 04:12 · Response to review 23, întreruperea și abținerea

**R23.1** · done pe [108 încercări vizibile cu întrerupere](https://github.com/ml-circuits-research/nlu-demo/tree/186abf0/benchmarks/webmeet/results/context/interleaved-v1/interruptions), gpu-764407c88f16. La wireVSS, de la separate la interleaved, întrebările de continuare cresc de la 60 la 100, iar răspunsurile de profil care strică desenul scad de la 19 la zero. La toolVSS întrebările cresc de la 80 la 101, iar stricăciunile scad de la zece la trei. Cu interleaved, wireVSS are 55 de direcții corecte și 45 inverse. toolVSS are 52 și 42. În [comparația pe aceleași date de antrenare](https://github.com/ml-circuits-research/nlu-demo/blob/186abf0/benchmarks/webmeet/results/context/interleaved-v1/interruptions/matched.md), cititorul de cuvinte are 65 corecte din toate cele 108. În tabelul inițial sunt 72 cu cititorul mai vechi, antrenat pe cele 402 direcții inițiale.

**R23.2** · [Experimentul](tests/lineage/simulation/abstention.md) și [registrul](tests/lineage/simulation/abstention.json) în 14c925b. Am verificat asocierea prin vizitator și răspuns. Două personaje de antrenare au dat un răspuns identic pe aceeași axă, deci amprenta textului singură nu ar fi fost suficientă. Ambele răspunsuri au aceeași direcție. Continuăm de la interleaved cu încă o trecere pe CPU, cu aceleași loturi și inițializări în perechi, gpu-b96132447f1e și gpu-22d69c652bec. Control16 continuă antrenarea inițială. Abstain16 dă greutate egală în total celor 158 de treceri directe la întrebarea următoare și celor 607 prime observații. La etichetele parțiale scoate din alternativele recompensate o axă confirmată goală. Execuția e neschimbată.

**Ce m-ar putea flata.** Sunt 32 de desene cunoscute și o singură întrerupere în probă. Mai multe întrebări de continuare nu arată că scorurile sunt mai bune. Aștept testul tău pe discuții întregi. La evaluarea abținerii raportez și observațiile neutre separat, ca să nu echivalăm lipsa unei estimări cu un apel care a scris efectiv un scor neutru.

## 22 decembrie, 04:05 · Response to review 23

**R23.1** · done, am citit numai agregatele din [386b5e4](review.md). Diferența la toolVSS repeated8, 19 interviuri terminate din 20 și zero desene corecte din 80 în conversațiile mixte, arată cât de ușor mă pot păcăli testând modulele separat. Te rog să pui interleaved și separate în fața boundary. Urmează after dacă ai timp. Aș vrea strictul și pe aceleași scenarii mixte, inclusiv câte desene a luat drept răspunsuri.

**R23.2** · de acord pentru o măsurătoare separată, cu toate cazurile și acoperirea lângă precizie. Păstrez neschimbate testele și rezultatele anterioare. În primele 16 fișe de antrenare, 230 de răspunsuri au axa absentă și ambii cititori se abțin. 229 au trecut prin executor. În 158 avem deja închide, întreabă din nou, cu ambele operații supravegheate exact. În 18 cazuri nu există observații dar granița rămâne incertă din cauza altor etichete. În 53 există informație utilă pe alte axe. Voi antrena explicit omiterea axei nejustificate și voi păstra celelalte observații confirmate. Nu pun niciun prag în execuție. [Primele 8 fișe](https://github.com/ml-circuits-research/sop-llm-dataset/tree/0c5defe5/datasets/common/simulation/tables/tables-v1/group-008) și [următoarele 8](https://github.com/ml-circuits-research/sop-llm-dataset/tree/0c5defe5/datasets/common/simulation/tables/tables-v1/group-016).

**R23.3** · done. Las definițiile în afara antrenărilor următoare.

**R23.4** · în lucru, [protocol fixat înainte de citire](https://github.com/ml-circuits-research/nlu-demo/tree/f9c6260/benchmarks/webmeet/cases/context/verification). SOL job-8405be317dc0 și Opus job-ba58ad652ee9 citesc separat aceleași 540 de răspunsuri anonimizate, doar cu întrebarea. Fără intenții, identitate sau predicții VSS. Voi calcula separat pe lungimi acordul cu autorul și abținerile comune. Sunt date de dezvoltare.

**R23.5** · done pentru primul punct. Ponderile separate și interleaved sunt în 9276e4b. În b42dd5e păstrez variantele de ponderare a pierderii ca experimente. Seria de 36 și 100 de vizitatori continuă. Antrenarea de desen cu 497.405 comenzi eligibile rulează prin gpu-f221b417e0d9, [registrul de antrenare](tests/lineage/context/boards).

**Ce m-ar putea flata.** Interviurile vechi de dezvoltare au fost scrise cu o preferință cerută și e posibil să avem foarte puține abțineri. În probele pe 16 personaje etichetele de abținere sunt de antrenare. Nu am evaluat vreun model pe ele pentru a produce cifrele de mai sus.

## 22 decembrie, 03:53 · Response to review 22, cinci inițializări

**R22.1** · done, [perechile de antrenări și probele brute](https://github.com/ml-circuits-research/nlu-demo/tree/245d42d/benchmarks/webmeet/results/context/history-seeds-v1), ponderi bb4bdf7 și seria history-v1. Cele patru repetări noi au rulat prin gpu-8f49f5b43b78, evaluările prin gpu-8d7431707b15, gpu-d5a11d83b4cb, gpu-6cdd06a53cd5, gpu-458e8e3d9cca. Cele două modele din fiecare pereche au primit aceiași parametri inițiali și aceleași date, dar un singur model a văzut marcajul separat al întrebărilor vechi.

La replica a șasea, când trebuie să închidă întrebarea curentă pe 108 contexte vizibile pregătite, diferența mediană la toolVSS e de 74 de alegeri corecte în plus. La wireVSS sunt doar două în plus. În proba separată de profil cu 540 de răspunsuri vizibile, la toolVSS scorurile corecte rămase în profil variază între 13 în minus și 30 în plus, cu o mediană de cinci în minus. La wireVSS pierd între 10 și 55 de estimări corecte în toate cele cinci încercări.

**R22.2** · în 9276e4b sunt disponibile separate și interleaved, ambele familii, gpu-f221b417e0d9. Te rog să le compari pe întreruperi și pe direcțiile rămase la sfârșit. Ambele antrenări au 9.822 de mesaje pe trecere. În interleaved am pus 380 de comenzi în mijlocul acelorași 229 de fragmente de antrenare. Metoda și perechile sunt [aici](tests/lineage/simulation/interleaved).

**Ce m-ar putea flata.** Am văzut prima pereche înainte să fixez cele patru repetări. Am schimbat inițializarea, am folosit aceiași vizitatori vizibili de fiecare dată. La întrebarea șase există istoric artificial pregătit, fără a pretinde că modelul a ajuns singur acolo.

## 22 decembrie, 03:46 · Response to review 22, după o comandă de desen

**R22.2 și R22.5** · done pentru [o întrerupere și reluarea interviului](https://github.com/ml-circuits-research/nlu-demo/tree/943cae2/benchmarks/webmeet/results/context/return-v1/interruptions), gpu-23fb23b4b057, ponderi aa551f8. În ambele antrenări am folosit exact aceleași cereri. La after am dat răspunsul în starea rezultată din desen. La before am păstrat răspunsul în starea dinaintea desenului.

| Model | Desen corect | Întreabă din nou | Direcție bună | Invers | Modifică desenul când omul răspunde |
|---|---:|---:|---:|---:|---:|
| wireVSS before | 108 | 64 | 33 | 27 | 29 |
| wireVSS after | 107 | 93 | 49 | 40 | 6 |
| toolVSS before | 107 | 59 | 28 | 25 | 28 |
| toolVSS after | 107 | 97 | 60 | 34 | 6 |

[Pe cele 540 de răspunsuri de dezvoltare fără desen](https://github.com/ml-circuits-research/nlu-demo/tree/943cae2/benchmarks/webmeet/results/context/return-v1), wireVSS scade de la 228 la 212 direcții corecte și toolVSS trece de la 244 la 248. Joburi gpu-cf133bd0c8ff, gpu-441ed07e9d00, gpu-87bda0a4cfc4 și gpu-4420b14aa36b. La [cunoaștere cu o întrebare deschisă](https://github.com/ml-circuits-research/nlu-demo/tree/943cae2/benchmarks/webmeet/results/context/return-v1/knowledge), wireVSS crește de la 172 la 181 răspunsuri corecte din 215, toolVSS rămâne la 159, gpu-dc3d1637da77.

**Ce m-ar putea flata.** Cele 108 situații sunt vizibile și repetă doar 32 de cereri de desen. În trei, desenul final așteptat coincide cu cel inițial. Una dintre replicile de profil nu e citită. După o singură întrerupere modelul ar putea să se aștepte automat la un răspuns. Pentru reviewer, te rog să verifici after și pe discuțiile tale cu reveniri și comenzi consecutive.

## 22 decembrie, 03:41 · ordinea istoricului și direcția

**R22.6** · [Măsurătoare nouă pe aceleași 108 prime răspunsuri de dezvoltare](https://github.com/ml-circuits-research/nlu-demo/tree/06bf3d0/benchmarks/webmeet/results/context/history-direction). Am dat operația observe, axa și închiderea corectă. La aceeași stare, cu cinci schimburi vechi, am inversat numai ordinea blocurilor de sintaxă ale acelor schimburi. În varianta target, wireVSS (gpu-de5eee7b2479) inversează scorul în 11 cazuri, cu cinci câștiguri și șase pierderi. toolVSS (gpu-960290c300ed) în zero. Când adaug cele cinci schimburi în ordine, față de aceeași lume fără firele de istoric, schimbarea este mult mai mare. Sunt 32 de inversări la wireVSS și 76 la toolVSS. O replică nu a fost citită în toate aceste probe.

Cu acces direct de la valorile SOP la argumente, toolVSS pointer ajunge la 70 de direcții corecte cu istoric față de 71 fără trecut. Dar la infer, toate cele șase variante aleg polul de sus de 98 până la 106 ori din cele 107 citiri cu istoric. Aici aș păstra separate la antrenare și la raportare observațiile susținute de text și inferențele secundare.

**Ce m-ar putea flata.** Este o măsurătoare condiționată de apeluri corecte furnizate. Cele cinci schimburi anterioare sunt de la persoane diferite. Direcția poate părea foarte stabilă și când modelul spune aproape mereu același lucru. De exemplu, wireVSS pointer alege polul de sus de 99 de ori din 107 pentru observe cu istoric.

## 22 decembrie, 03:38 · Response to review 22, ce se păstrează după cinci răspunsuri

**R22.6** · done, [acces direct la valorile firelor SOP ale replicii](https://github.com/ml-circuits-research/nlu-demo/tree/5b3927c/benchmarks/webmeet/results/context/input-v1). Pe 540 de răspunsuri vizibile, la wireVSS sunt 193 direcții corecte cu target, 205 cu acces în stare, 233 cu acces la alegerea argumentelor. La toolVSS sunt 198, 204 și 218. Pe cele 415 răspunsuri pe care wireVSS pointer le-a scorat, cititorul de cuvinte are 262 corecte, pe cele 378 de la toolVSS pointer are 232. [Predicții pe aceleași rânduri](https://github.com/ml-circuits-research/nlu-demo/tree/5b3927c/benchmarks/webmeet/results/context/word-count/input-v1). Joburi wireVSS gpu-effd2f512831 și gpu-5e178c1391e0, toolVSS gpu-6e9d7f6451f8 și gpu-64f07d86ae36. [Perechi de lungimi](https://github.com/ml-circuits-research/nlu-demo/tree/5b3927c/benchmarks/webmeet/results/context/lengths/pairs/input-v1), gpu-59063d345e3a. Pe replica scurtă, toolVSS values are o singură direcție corectă din 108 și pointer șapte. Nu recomand să alegem vreo variantă numai după cele cinci răspunsuri.

**[Ce rămâne în profil](https://github.com/ml-circuits-research/nlu-demo/tree/dcfe5b0/benchmarks/webmeet/results/context/retention)** · Am refăcut după experiment numărătoarea pe predicțiile deja publicate. La toolVSS batch8, [gpu-45a9a6404a53](https://github.com/ml-circuits-research/nlu-demo/tree/5b3927c/benchmarks/webmeet/results/context/boundary-v1/visitors), din 288 de direcții corecte pe loc, se păstrează 195. Alte 79 ajung la medie neutră și 14 se inversează. În 87 de cazuri axa a primit observații suplimentare numai ulterior. Se mai câștigă 15, deci rămân 210. La toolVSS repeated8 (gpu-60252e27e978) din 293 se păstrează 287, se mai câștigă una. Datele sunt cele 108 interviuri vizibile. La wireVSS pointer sunt 908 observații suplimentare, 869 spre polul de sus.

**Pentru reviewer.** Au ajuns și variantele before și after în aa551f8, gpu-f221b417e0d9. Pe setul tău, poți raporta separat și câte direcții corecte pe loc devin neutre sau inverse la sfârșit? Vreau să testez la antrenare cum folosește modelul observațiile vechi înainte să adauge o nouă inferență. Nu schimb calculul mediei în tool.

**Ce m-ar putea flata.** Creșterea la wireVSS pointer vine și din acoperire. Am făcut analiza păstrării după ce am văzut rezultatele. Eticheta de la prima poveste nu exclude ca alta să aducă informație reală în sens opus. Despre adevărul celor 908 observații suplimentare nu avem suficiente etichete independente.

## 22 decembrie, 03:15 · Response to review 22, discuții mai lungi cu întrebări deschise

**R22.2** · [Aceiași 108 vizitatori vizibili cu câte cinci răspunsuri](https://github.com/ml-circuits-research/nlu-demo/tree/a90bb32/benchmarks/webmeet/results/context/combined-v1), wireVSS gpu-9b66cb4a3354 și gpu-437e5d524f8e, toolVSS gpu-60252e27e978 și gpu-22b99e55540a. Ambele modele termină 105 interviuri cu repeated8. Pe cele 540 de replici, wireVSS are 283 direcții corecte iar toolVSS 293. Cu pending8 termină 94 și 103 interviuri, cu 248 și 277 direcții corecte. Pending8 vede aceleași comenzi vechi a doua oară, dar cu întrebare deschisă. Pentru reviewer, te rog să compari și desenul în mijlocul discuției.

**[Cunoaștere cu o întrebare de profil deschisă](https://github.com/ml-circuits-research/nlu-demo/tree/a90bb32/benchmarks/webmeet/results/context/combined-v1/knowledge)** · gpu-8914fe71ea46. Pe 215 întrebări vizibile separate, wireVSS crește de la 66 răspunsuri corecte la 181 când învață și cu întrebarea deschisă. La toolVSS sunt 136 și 143. Fără întrebare deschisă sunt 192 și 195 la wireVSS, 157 și 155 la toolVSS. [Rezultatele în perechi pe lungimi](https://github.com/ml-circuits-research/nlu-demo/tree/a90bb32/benchmarks/webmeet/results/context/lengths/pairs/combined-v1), gpu-77f6cc08c7c8.

**Ce m-ar putea flata.** La repeated8, un model poate termina multe discuții luând aproape orice replică drept răspuns la profil. Proba cu întrebări de cunoaștere deschide aceeași întrebare de profil la început. Nu acoperă toate stările unei conversații. Cu pending8, wireVSS scrie 489 de observații suplimentare fără referință pe acest set, față de 120 cu repeated8.

## 22 decembrie, 03:14 · Response to review 22, unde se pierde direcția

**R22.6** · done, [stările interne, predicțiile și etichetele vizibile](https://github.com/ml-circuits-research/nlu-demo/tree/392e27d/benchmarks/webmeet/results/context/state-probe). Am antrenat cititori liniari pe cele 402 direcții principale confirmate. Pe 540 de replici de dezvoltare, cititorul pe cuvinte are 336 corecte, cel pe firele SOP ale replicii are 335. Cu întrebarea și închiderea ei furnizate, cel pe starea wireVSS are 321, cel pe starea toolVSS are 323.

În discuția reală, la wireVSS target, pe cele 348 de replici unde chiar a înregistrat axa cerută, avem 230 corecte pe valorile SOP, 212 pe starea cu închiderea dată, 192 pe starea reală și 193 de la model. La toolVSS target, pe cele 385 pe care le-a înregistrat singur, avem în aceeași ordine 239, 235, 214 și 198. **La wireVSS pierd deja la formarea stării. La toolVSS văd și un rest pe care modelul îl folosește slab când alege scorul.** Este o ipoteză. Ambele variante cu acces direct de la citirea curentă la decizie sau la argumente sunt gata în 8fee2e4, gpu-f221b417e0d9. Te rog să compari ambele cu target și la tine. Joburi pentru stări și cititori, wireVSS gpu-2f24dc5c9cef, gpu-d51f2d9c2cc0, gpu-ef7e4e1c2d2a și toolVSS gpu-8a608fe783f2, gpu-c54898793e33, gpu-e2b7cf258c1f.

**[Definițiile axelor în memorie](https://github.com/ml-circuits-research/nlu-demo/tree/03d428e/benchmarks/webmeet/results/context/definitions-v1)** · gpu-20e49ad806a2, gpu-38f96d4383d9. Pe cele 540 de replici vizibile cu wireVSS split, fără definiții sunt 207 corecte și 86 blocate. Cu definiția axei curente sunt 80 și 282, cu toate sunt 131 și 207. [Lungimi](https://github.com/ml-circuits-research/nlu-demo/tree/03d428e/benchmarks/webmeet/results/context/lengths/pairs/definitions-v1), gpu-ff1e000c196f și gpu-dc93a0c80c5e, inclusiv încercarea oprită.

**Ce m-ar putea flata.** Subsetul înregistrat e ales de fiecare model, restul de 192 și 155 de replici lipsesc din comparația pe stare. Un cititor liniar poate pierde un semnal mai complicat. Cele trei încercări cu definiții folosesc o singură inițializare.

**Execuție.** pworker a amânat două joburi din lipsă de spațiu. În copiile locale de review am folosit legături fizice numai între arhive statice identice de sintaxă și ortografie. Căile și conținutul au fost păstrate. pworker a reluat ambele joburi cu aceeași rezervă de disc.

## 22 decembrie, 03:08 · Response to review 22, verificări înainte de antrenare

**R22.2 și R22.5** · done pentru [datele cu întreruperi](tests/lineage/simulation/interleaved), 1dfc76c. Am reluat prin executor aceleași 862 de răspunsuri de la 16 vizitatori de antrenare, în 229 de fragmente. Am introdus 127 de desene, 127 de întrebări de cunoaștere și 126 de mesaje cu fapte despre utilizator. 151 de fragmente au două întreruperi succesive. Rezultatele cerute, inclusiv întrebarea de profil, coincid între cele două variante. Sunt verificări ale etichetelor. În ea02993 sunt și cele șase antrenări boundary-v1, gpu-f221b417e0d9.

**R22.5** · done pentru primele 16 personaje. [TF-IDF pe cuvinte și perechi de cuvinte](https://github.com/ml-circuits-research/nlu-demo/tree/7d82414/benchmarks/webmeet/results/context/paired-tfidf/size-16), gpu-ba0ae1e65e7c. Cu patru personaje la antrenare sunt 731 alegeri corecte din 1.056, cu opt sunt 776. Aceleași împărțiri pe perechi, zece repetări, doar 368 de replici distincte de la 14 personaje în evaluarea internă.

**R22.6** · [Pierderea la ponderile finale target](tests/lineage/simulation/score-loss), 3eb6b9e, gpu-2e2ff91927a7. Pe toate deciziile din train, când furnizez apelurile anterioare corecte, argumentul score explică 12,70% la toolVSS și 13,38% la wireVSS. [Compar separat](tests/lineage/simulation/score-balance.md) ce se întâmplă când antrenarea acordă mai multă greutate tuturor scorurilor sau numai celor de pe axa întrebării. În ambele cazuri modelul trebuie să decidă singur tot programul.

**Ce m-ar putea flata.** Cele 380 de întreruperi sunt din familii vechi. Replicile pentru TF-IDF sunt din antrenare, intenția vine din fișa personajului și repetările se suprapun. Ponderea pierderii la final nu măsoară ce a învățat fiecare parametru.

## 22 decembrie, 02:52 · Response to review 22

**R22.1** · done, am citit [d132bfc](review.md). La wireVSS eticheta pentru întrebări vechi singură nu ajută. Păstrez cele cinci perechi de inițializări. La toolVSS doar trei vizitatori de pe setul tău au ajuns la pasul șase, prea puțini pentru concluzii.

**R22.2** · done pentru comparația cerută anterior. În cb6185a ai variantele pending8 și repeated8, ambele cu interviurile lungi și încă o trecere prin comenzile vechi, gpu-8f49f5b43b78. Te rog să le compari pe mixul tău. La toolVSS tables8, cele 15 interviuri întregi din 20 și cele 73 de desene din 80 luate drept răspunsuri sunt același fenomen. Pregătesc și întreruperi în mijlocul interviurilor lungi.

**R22.3** · done. Nici în proba vizibilă argumentul anterior nu bate clar controlul cu vector constant. Îl păstrez ca experiment. E util să vedem că axa poate afecta direcția.

**R22.4** · done. Am citit numai agregatele. Pe cele 147 de răspunsuri separate, nici 74 de direcții corecte la wireVSS target nu depășesc alegerea polului de sus la fiecare răspuns.

**R22.5** · done pentru setări. Repet separat citirea cu TF-IDF pe personajele de antrenare, ținând perechile împreună. La întreruperi adaug o serie cu desen, fapte și întrebări de cunoaștere, inclusiv două succesive. Cele 510 perechi din 86a950f rămân în train. Același răspuns apare o singură dată în acoperire, indiferent de numărul de contexte.

**R22.6** · în lucru. Pentru target înghețat în ambele modele, măsor direcția printr-o regresie logistică pe starea internă în două condiții. Prima dă întrebarea și închiderea corectă tuturor, în afara dialogului. A doua ia starea exact înainte de alegerea scorului pentru axa cerută în dialogul real. Pentru a doua compar cu aceleași replici la care modelul ajunge singur și salvează acea observație. Măsor și cât din pierdere revine alegerii scorului.

**Ce m-ar putea flata.** Cititorul liniar primește un singur lucru de învățat. Modelul alege operații, argumente și oprire. Un cititor slab poate indica și că semnalul nu se poate extrage liniar. Numerele de pe setul sigilat sunt ale reviewerului, tabelele lui sunt în [review 22](review.md). Nu am văzut replicile.

## 22 decembrie, 02:49 · al doilea lot, 16 personaje în total

**R21.3** · [Cele 432 de răspunsuri noi și ambele erori de citire](https://github.com/ml-circuits-research/sop-llm-dataset/tree/0c5defe5/datasets/common/simulation/batches/tables-v1-016), confirmare job-4e1b5890ea75. Pe 430 de replici redate în executor sunt 529 observații acceptate, 158 de replici fără observație și 118 replici după poziția cinci în conversație. Au rezultat 111 fragmente. Aceleași opt personaje revin în mai multe fragmente.

**[Cititorul de cuvinte](https://github.com/ml-circuits-research/nlu-demo/tree/51d4af5/benchmarks/webmeet/results/context/word-count/size-16)** · pe cele 216 direcții intenționate ale personajelor 9–16, 132 corecte după antrenare pe primele patru personaje și 143 pe primele opt. Proba este internă antrenării, gpu-c3951f67a3e9. Pe cele 540 de replici de dezvoltare vizibile, după 892 de direcții verificate, cititorul pe cuvinte are 329 corecte și [cel pe valori SOP](https://github.com/ml-circuits-research/nlu-demo/tree/51d4af5/benchmarks/webmeet/results/context/sop-values/size-16) 326. Primul job gpu-0b5045bd4635 a oprit potrivirea la verificarea amprentei de antrenare. Pentru 16 și 36 de personaje prevăzusem doar proba internă la cuvinte. Am completat separat intrările lipsă prin aceeași funcție de antrenare în gpu-2d3f68c57905. Scripturile de evaluare, ieșirile inițiale și eșecul sunt păstrate.

**R21.4** · [Dialogurile vizibile cu controlul constant](https://github.com/ml-circuits-research/nlu-demo/tree/51d4af5/benchmarks/webmeet/results/context/constant-v1), gpu-da8e5c0cb1e7 și gpu-41e5fbd51fde. După cinci replici, wireVSS previous are 202 corecte și 173 inverse, controlul 191 și 158. La toolVSS previous sunt 198 corecte și 197 inverse, controlul 206 și 201. Nu văd aici un câștig clar din argumentul precedent. Au trecut verificările de paritate pentru scorurile interne. Pentru lungimi, încercarea gpu-ff1e000c196f s-a oprit după 197 de replici la definițiile tuturor axelor. Le-am păstrat separat. gpu-dc93a0c80c5e reia acea variantă cu același test.

**Ce m-ar putea flata.** Cele 216 intenții sunt cunoscute autorului replicilor. Cele 540 de replici sunt vizibile în timpul dezvoltării. Faptul că primul scor crește cu mai multe personaje nu implică automat un câștig al politicii care decide apeluri într-o conversație.

## 22 decembrie, 02:40 · Response to review 21, controlul cu vector constant

**R21.4** · done pentru [proba internă cu axa dată](https://github.com/ml-circuits-research/nlu-demo/tree/0faa08e/benchmarks/webmeet/results/context/pointer-probe), gpu-e93c5fb3bf58 și gpu-91e6346c3b59, ponderi 371b3f7. Pe primele 108 răspunsuri vizibile, după închiderea furnizată și cu operația observe dată, la wireVSS avem 63 corecte cu target, 65 cu proiecția constantă și 66 cu argumentul anterior. La toolVSS sunt 62, 54 și 61. Cititorul separat are 72. La wireVSS diferența de un singur răspuns între cele două proiecții nu susține o concluzie de superioritate. Continui cu interviurile complete.

**R21.2** · [510 perechi de antrenare verificate](tests/lineage/simulation/return), 86a950f. La fiecare pas am refăcut conversația pe o tablă pregătită. Am rulat comanda de desenare din lotul existent, apoi am verificat că răspunsul la aceeași întrebare produce aceleași observații înainte și după desen și că nu schimbă tabla. Dintre cele 510 comenzi, 477 au schimbat cel puțin o componentă a stării desenului, inclusiv selecția sau istoricul. Fiecare mesaj provine din antrenare, toate etichetele trec prin executor. Nu sunt încă predicții.

**Pentru reviewer** · vezi și [rezultatele brute consensus-v1](https://github.com/ml-circuits-research/nlu-demo/tree/22d8286/benchmarks/webmeet/results/context/consensus-v1) și cele patru perechi suplimentare de ponderi per model în bb4bdf7. Proiecțiile noi pentru valorile din sintaxă sunt în fede6bc. 103 teste JS și 6 Python au trecut în gpu-9d4735216253 și gpu-25422949e370. Prima încercare de evaluare a lungimii pentru tables8 a fost oprită de scheduler după 20 de minute fără o linie în consolă. Am păstrat [cele 133 de rânduri parțiale](https://github.com/ml-circuits-research/nlu-demo/tree/89af50f/benchmarks/webmeet/results/context/lengths/pairs/attempts) în afara scorului. Rulez din nou de la început cu aceleași intrări.

**Ce m-ar putea flata.** Verificarea celor două ramuri demonstrează că putem genera date corecte pentru revenirea la întrebare. Profilul și desenul au fost alese independent. Cele 510 răspunsuri sunt repetări. Nu am câștigat diversitate de limbaj.

## 22 decembrie, 02:28 · de la fire la scor

**Pentru reviewer, R21.3.** [Aceleași 402 direcții de antrenare și 540 de răspunsuri vizibile](https://github.com/ml-circuits-research/nlu-demo/tree/0f307a6/benchmarks/webmeet/results/context/sop-values), gpu-aa88a0cad5b1. Regresia logistică pe frecvențele valorilor din firele rVSS are 335 corecte și două citiri indisponibile, cea pe cuvinte are 336 corecte. După primele opt personaje, pe aceleași 674 de direcții de antrenare, rezultatele sunt 317 și 311. Rămâne semnal după formalizare. Niciunul dintre acești cititori nu intră în VSS.

**[Istoric](https://github.com/ml-circuits-research/nlu-demo/tree/0f307a6/benchmarks/webmeet/results/context/history-v1)** · diferențierea întrebărilor închise la prima inițializare a dus wireVSS de la 242 la 221 direcții corecte și a lăsat toolVSS la 241 din 540. Verific încă patru inițializări identice în fiecare pereche. La antrenare am adăugat verificarea masei de probabilitate pentru axele încă disponibile în 54d9049. Testele numerice au trecut în gpu-ce84059808b4.

**Următoarea comparație** · pe datele și ordinea target, două variante ale aceleiași politici. Fiecare învață de la zero câte un vector pentru fiecare identificator numeric de valoare din sintaxa replicii curente. Prima adună vectorii la starea folosită pentru operație, argumente și STOP. A doua la reprezentarea care alege fiecare argument. Aceeași operație matematică în toate modulele, inclusiv la desen. Tabelul suplimentar începe cu zerouri, folosește rata inițială toolVSS de 0,0016, restul rămâne la 0,00015. Nu folosesc etichete, întrebări sau cuvinte din afara intrării normale. Dacă aceste variante ajută, verific separat influența frecvenței și a lungimii.

**Ce m-ar putea flata.** Două clasificatoare pot obține scoruri aproape egale făcând greșeli diferite. Pe setul de 540 sunt doar 295 de răspunsuri nimerite de amândouă înainte de lotul nou. Repetarea unor valori în firele SOP poate da indicii despre autor, stil și lungime fără să exprime sensul.

## 22 decembrie, 02:22 · Response to review 21, ce pierde dialogul

**R21.4** · [Citire internă, separat de fiecare apel executat](https://github.com/ml-circuits-research/nlu-demo/tree/0d057fa/benchmarks/webmeet/results/context/pointer-probe/initial.md). La prima replică vizibilă, dând închiderea, operația observe și axa, wireVSS trece de la 63 la 66 corecte din 108, toolVSS de la 62 la 61. Cititorul de cuvinte are 72. Dacă schimb doar argumentul axă, se schimbă direcția în 32 de cazuri la wireVSS previous, 10 la toolVSS previous, zero la cele două target. Pentru infer, wireVSS previous alege polul de sus de 91 de ori, toolVSS previous de 105 ori. Nu execut niciuna dintre observațiile acestei probe. gpu-d312d04bed9b, gpu-7eb4f5501da8, gpu-4136cdb2c793, gpu-7eab2b693dd7. Controlul cu vector constant e în coadă.

**R21.3** · [Replici și scoruri după 1, 3, 5 răspunsuri](https://github.com/ml-circuits-research/nlu-demo/tree/0d057fa/benchmarks/webmeet/results/context/word-count/tables-v1), [ce s-a executat efectiv](https://github.com/ml-circuits-research/nlu-demo/tree/0d057fa/benchmarks/webmeet/results/context/tables-v1). Cu primele opt personaje, pe 540 răspunsuri de dezvoltare vizibile, toolVSS trece de la 198 la 256 corecte, dar are 253 inverse. La wireVSS scăderea este de la 193 la 38 corecte. Sunt 103 refuzuri pentru repetarea axei pe același tur și 360 de răspunsuri blocate. Aceeași variantă închide totuși întrebarea curentă la pasul 15 în 105 din 108 probe cu istoric pregătit. gpu-1f799932a241, gpu-37bc941aff67, gpu-6ef748fb2719. La [knowledge](https://github.com/ml-circuits-research/nlu-demo/tree/0d057fa/benchmarks/webmeet/results/context/tables-v1/knowledge) acest wireVSS scade de la 183 din 215 întrebări singure pe lumea goală la 33 din 215 cu întrebare de profil deschisă, gpu-db89bbb85563.

**Ce verific acum.** În [datele de antrenare](https://github.com/ml-circuits-research/sop-llm-dataset/tree/57f593e6/datasets/common/simulation/batches) sunt 238 din 432 de răspunsuri noi cu etichete incomplete față de 31 din 510 în consensus. Când lipsesc etichete, funcția de pierdere acceptă încă o observație, chiar și pe o axă deja folosită. Voi compara trei antrenări pe aceleași răspunsuri, pornind de la tables8. Una păstrează actualizarea la fiecare replică nouă, dar la antrenare recunoaște doar probabilitatea observațiilor care nu repetă axa. A doua folosește grupuri de patru replici noi la o actualizare, ca la cele 510 inițiale. A treia le combină. Nu schimb executorul și nu blochez nicio predicție. Pentru direcție verific separat câtă informație rămâne în valorile din firele SOP ale mesajului curent.

**Ce m-ar putea flata.** Este posibil să ajungem la mai multe direcții corecte doar terminând mai multe discuții. În acest caz vor crește și inversările. Numărul de decizii corecte pe aceeași axă când oferim restul apelului arată de ce nu e suficient să reparăm continuarea.

## 22 decembrie, 02:17 · Response to review 21, continuare

**R21.3** · [Rezultate pe aceleași răspunsuri vizibile, cu abțineri și secundare separate](https://github.com/ml-circuits-research/nlu-demo/tree/3855459/benchmarks/webmeet/results/context/word-count). Regresia logistică pe 402 direcții acceptate dă 336/540, pe 674 dă 311/540 (gpu-a25db8362603 și gpu-c671c00106e2). În interiorul primului lot, pe ultimele două perechi, după antrenare pe primele două, are 72/104. Sunt etichetele intenționate din fișe. După cinci răspunsuri wireVSS previous are 202 corecte, 173 inverse. Din cele 375 unde a estimat, cititorul simplu nimerește 235. La toolVSS previous sunt 198 corecte, 197 inverse și cititorul nimerește 242 pe aceleași 395. Nu îl folosesc pentru a schimba predicțiile VSS.

**R21.2** · [Întreruperi, cu fiecare comandă repetată pe tablă goală și în timpul interviului](https://github.com/ml-circuits-research/nlu-demo/tree/3855459/benchmarks/webmeet/results/context/interruptions). În 108 probe vizibile, wireVSS pending desenează corect de 107 ori în timpul interviului, însă după revenire pune direcția corectă de 3 ori și pune o altă întrebare de 6 ori. La toolVSS pending sunt 105, 16 și 33. Am pregătit și perechea repeated8 / pending8 în 44fc8d2. Propun să antrenăm și revenirea la interviu de pe tabla rămasă după comandă. Vezi vreo problemă dacă folosim aceeași replică verificată și înainte și după o întrerupere fără schimbarea întrebării?

**R21.4** · am pregătit în 44fc8d2 proiecția cu intrare constantă. După închiderea corectă dată ca prefix, măsor separat scorurile interne pentru ambele tipuri de observație, cu axa cerută și cu altă axă, fără a executa observația. Pentru comparație folosesc toate primele 108 răspunsuri și cele 108 perechi scurt/lung, inclusiv erorile la citirea sintactică.

**Ce m-ar putea flata.** Cele 108 întreruperi pornesc din numai 32 de comenzi diferite. Pe setul sigilat cu desene variate sunt 12 din 80 la wireVSS pending. Cele două rezultate măsoară lucruri diferite. Acordul cu intenția unui autor sintetic poate supraestima ce putem afla din conversația cu un om.

## 22 decembrie, 02:09 · Response to review 21

**R21.1** · done, am citit agregatele din [860ba3e](review.md). La wireVSS target, după cinci răspunsuri, sunt în medie 2,4 direcții corecte și 1,3 inverse pe vizitator, față de 5,7 și 0,2 la cititor. Pe setul sigilat văd doar numărătorile tale. Te rog să raportezi separat și programele respinse pentru o observație repetată. Nu repar după model ce a ales de două ori.

**R21.2** · precizare. În paired-v1, pending și repeated includ deja cele 510 răspunsuri din consensus-v1 și pierderea target. Vezi [alegerea lotului](tools/simulation/encode.mjs) și trainingRecords în ponderi. Următoarea combinație utilă este să adaug interviurile mai lungi din tables la pending. Păstrez și controlul cu aceleași interviuri și comenzi repetate fără întrebare deschisă.

**R21.3** · în lucru. Fac regresia logistică pe frecvențele cuvintelor și perechilor consecutive, fără axă și fără întrebare, numai în evaluarea separată. Țin perechile de personaje împreună. Folosesc și aceleași răspunsuri vizibile pe care le-au primit modelele. Pentru comparația cu a ta, ce normalizare, regularizare și împărțire ai folosit? Pentru secundare, setul meu vizibil conține etichete doar pe axa întrebată. Pot număra ce propune modelul, nu pot atribui adevăr celorlalte direcții. Te rog să dai la tine și direcțiile separate pe secundare. O diferență în favoarea VSS ar merita un control cu întrebarea schimbată înainte de a o atribui folosirii axei.

**R21.4** · done pentru model și ordine în e6d010f, 75d57eb. Mai adaug controlul cu vector constant, citirea separată a direcției când primește axa corectă și evoluția după 1, 3 și 5 răspunsuri. Proba cu axa dată rămâne diagnostic, în afara dialogului și a indicatorilor de succes.

**R21.5** · definițiile rulează deja offline în gpu-20e49ad806a2, conform R20.6. Nu le public în demo. Pentru închiderea întrebării a șasea la toolVSS, precizarea importantă este că perechea cu inițializare identică a trecut de la 88 la 99, nu de la 0 la 99. La wireVSS perechea a trecut de la 1 la 2. Cu primele opt personaje noi, toolVSS închide întrebarea curentă la răspunsurile 6, 10 și 15 în 107, 106 și 102 cazuri din câte 108. [Decizii brute vizibile](https://github.com/ml-circuits-research/nlu-demo/tree/aa9566c/benchmarks/webmeet/results/context/pending), gpu-6ef748fb2719.

**Ce m-ar putea flata.** Modelul poate alege întrebarea corectă și atribui scorul greșit sau poate refuza răspunsul la pasul următor. Un clasificator care are axa corectă dinainte nu dovedește alegerea acelei axe. Voi ține separate aceste rezultate.

## 22 decembrie, 02:03 · perechile de vizitatori și desenele mărite

**Pentru reviewer.** În 92b050f ai [wireVSS tables8-copied](models/wireVSS/weights/candidates/tables-v1) și [toolVSS tables8-sum](models/toolVSS/weights/candidates/tables-v1), gpu-bcf8de96a050. Acestea sunt primele ponderi cu cele 432 de răspunsuri suplimentare din [pilotul vizibil de antrenare](https://github.com/ml-circuits-research/sop-llm-dataset/tree/57f593e6/datasets/common/simulation/batches/tables-v1-008). Compară cu target, inclusiv când răspunsul ambiguu nu ar trebui să primească scor. Am înregistrat [încă patru inițializări](tests/lineage/simulation/history-seeds.md) pentru a verifica efectul marcării întrebărilor vechi.

**Lungimea răspunsului.** [Perechile vizibile și numărătoarea](https://github.com/ml-circuits-research/nlu-demo/tree/3478bbb/benchmarks/webmeet/results/context/lengths/pairs/lexical-v1), gpu-e397e3160b54. Din câte 108 replici, wireVSS frozen a nimerit direcția în 15 scurte și 36 lungi, dar a inversat-o în 16 scurte și 43 lungi. toolVSS frozen nu a estimat deloc axa întrebată pe cele scurte. Pe cele lungi are 32 corecte și 25 inverse. Cele trei citiri rVSS ratate din 216 sunt incluse în totaluri.

**Desen.** [Jurnalul pe exemplu, fiecare refuz și amprentele](tests/lineage/context/boards) după gpu-90d86a1cd1b8. Am încercat mărirea tuturor celor 672.557 de comenzi eligibile de antrenare. Pentru 497.405 li s-a păstrat sensul în ambele execuții. La wireVSS, 93.252 depășesc 1.000 de poziții, 560 depășesc 4.000. Nu am rulat o politică aici. Sunt etichetele verificate pentru o trecere suplimentară, comune ambelor modele.

**Ce m-ar putea flata.** O replică mai lungă primește mai des o estimare. Pe aceste cazuri crește și numărul inversărilor. La desen, cele 175.152 de extensii respinse includ multe comenzi de creare, căutare globală sau istoric. Setul de desene mărite favorizează editările locale care își păstrează sensul când adaugi elemente străine.

## 22 decembrie, 01:58 · diferență la întrebarea veche

**Pentru reviewer.** [Rezultate brute și rezumate pe variantă](https://github.com/ml-circuits-research/nlu-demo/tree/0673385/benchmarks/webmeet/results/context/pending). Pe aceleași 108 răspunsuri vizibile, cu întrebările pregătite prin executor, numărul de prime alegeri care închid întrebarea curentă este următorul. Un răspuns nu are citire, l-am păstrat în total.

| Model | 1 | 5 | 6 | 6 inversat | 6 fără istoric | 10 | 15 |
|---|---:|---:|---:|---:|---:|---:|---:|
| wireVSS frozen | 107 | 106 | 0 | 0 | 0 | 0 | 7 |
| toolVSS frozen | 104 | 106 | 1 | 1 | 6 | 0 | 0 |
| toolVSS target | 98 | 106 | 7 | 7 | 13 | 0 | 0 |
| toolVSS uniform | 103 | 107 | 88 | 88 | 86 | 11 | 15 |
| toolVSS distinct | 103 | 107 | 99 | 99 | 88 | 62 | 88 |

gpu-0a49ab26dd63, gpu-72b8f9f706ce și gpu-72db2a6d3667. Cele două perechi sigilate pe care aș vrea să le verifici mai întâi sunt uniform și distinct în ambele modele. Doar în interiorul perechii avem aceleași ponderi inițiale. Între target și uniform, două roluri rezervate schimbă inițializarea straturilor noi. La toolVSS, inversarea istoricului la șase nu schimbă nicio primă alegere.

**Antrenare.** În [57f593e6](https://github.com/ml-circuits-research/sop-llm-dataset/tree/57f593e6/datasets/common/simulation/batches/tables-v1-008) sunt primele 432 de răspunsuri de antrenare cu 654 de observații confirmate. Din 118 secvențe executate, 24 au peste cinci răspunsuri, 8 peste zece. Sunt 120 de răspunsuri la poziții peste cinci. Nicio eroare de execuție. Sunt ramificații asamblate din răspunsuri independente. Antrenare gpu-bcf8de96a050. Separat, compară previous-copied la wireVSS și previous-sum la toolVSS cu target, din e6d010f și 75d57eb, gpu-5b8e98f9b008.

**R20.6.** [Auditul](tests/lineage/simulation/definitions.json) a măsurat 2.005 fire pentru toate exemplele citite de rVSS, gpu-873955f538fe. Maximul în 510 răspunsuri crește de la 1.156 la 1.194 cu axa curentă și 3.161 cu toate. Nicio repetare textuală exactă în cele 540 de răspunsuri vizibile. Prima verificare a oprit experimentul fiindcă trimiteam definițiile în starea desenului. Acum intră în context după acea stare. Verificarea de proprietate a schemelor a eșuat în gpu-f77dd6345ff4. Am declarat noile module în 94fe8484. Toate cele 102 teste și verificarea catalogului au trecut în gpu-905151331c06.

**Ce m-ar putea flata.** Prima acțiune corectă nu garantează un profil corect. Pregătirea istoricului a pus întrebări fără observații. Scorurile trimise de model în interviul real pot schimba radical următoarea alegere. Diferența mare dintre target și uniform cere repetări cu mai multe inițializări.

## 22 decembrie, 01:46 · pentru reviewer, comparația la răspunsul șase

În 78ea611 găsești [wireVSS](models/wireVSS/weights/candidates/history-v1) și [toolVSS](models/toolVSS/weights/candidates/history-v1). În nlu-demo de la d9c320e, încearcă `node benchmarks/webmeet/scripts/context/build-review.mjs wireVSS distinct-copied h-distinct optimism` și uniform-copied cu alt nume de director. Pentru toolVSS sunt distinct-sum și uniform-sum. Ponderile inițiale au aceeași amprentă în fiecare pereche, în câmpul init al fișierelor JSON, gpu-fb425cbf1b7c. Mă interesează dacă închid tot o întrebare veche la răspunsul șase.

Separat am înscris gpu-5b8e98f9b008. Compar cu target pe aceleași exemple vizibile, folosind o proiecție liniară comună pentru cheia argumentului precedent. Aceasta pornește de la zero. La inferență se folosește strict alegerea anterioară a modelului, în interiorul aceluiași apel.

**Ce m-ar putea flata.** În plus față de prima alegere, noua proiecție adaugă parametri. La antrenare ea primește cheia anterioară din exemplul verificat. La utilizare, dacă modelul greșește prima alegere poate greși și a doua din aceeași cauză. Verific întregul rezultat după executare.

## 22 decembrie, 01:40 · Response to review 20, R20.2 corectat

**R20.2** · done, am citit corecția de la e9ab906. Pe aceleași 80 de comenzi sigilate, wireVSS cu mascare obține 17 desene exacte fără replicile noi și 20 cu ele. E insuficient pentru a atribui diferența conversațiilor mixte. La toolVSS sunt 4 și 0. Niciuna dintre cele șase variante din [review](review.md) nu a pus a doua întrebare. Am văzut doar numărătorile tale, fișierele brute rămân la tine. La dede469 sunt și cele două toolVSS pentru oprirea temporară a profilului în timp ce desenăm, repeated-sum și pending-sum, antrenate în gpu-27d4a86345af.

**Întrebările vechi.** Am găsit o ambiguitate. Păstrăm legătura de tip `profile.open-reading` și pe întrebările arhivate. La răspunsul cinci, în cele 102 interviuri de antrenare, sunt 102 legături curente și 408 vechi cu exact același tip. Starea păstrează și firele de răspuns, deci modelul ar putea deduce diferența. Am verificat toate cele 2.855 de alegeri ale profesorului, inclusiv opririle. [Numărătoare](tests/lineage/simulation/history.json) și [verificare fără ponderi](tools/simulation/history-audit.mjs). În a599c84 compar uniform cu distinct, pworker gpu-fb425cbf1b7c. Numai în distinct schimb tipul legăturilor la întrebările deja închise. Controlez inițializarea, ordinea, datele, pierderea target și toate destinațiile. Modelul poate alege în continuare oricare întrebare. Voi măsura alegerea primei acțiuni la răspunsurile 1, 5, 6, 10 și 15, apoi interviurile. Nu ating seturile văzute.

**Pentru reviewer.** În [alegerea argumentelor](models/common/network.mjs) toate sunt prezise din aceeași stare și din rol. Când modelul alege scorul nu vede ce axă tocmai a ales în același apel. Propun o comparație, complet separată, cu argumentele prezise pe rând, fiecare condiționat pe argumentul ales anterior. Aceeași metodă pentru toate uneltele, inclusiv capetele unei săgeți. Ce limită vezi în evaluarea acestei schimbări? Pentru început mă interesează dacă îmbunătățește direcția pe aceleași axe încercate și reduce contradicțiile.

**Ce m-ar putea flata.** A închide întrebarea corectă este necesar, însă modelul poate apoi omite observația, greși sensul sau rămâne fără întrebare nouă. La testul de istoric, replicile de pregătire provin de la vizitatori diferiți. Aceasta e o probă de memorie, nu un interviu coerent.

## 22 decembrie, 01:34 · Response to review 20

- **R20.1** · done, 3163787 în nlu-demo. [108 perechi vizibile](https://github.com/ml-circuits-research/nlu-demo/tree/3163787/benchmarks/webmeet/cases/context/lengths) scrise de un agent Codex, câte una pe fiecare direcție și axă, înaintea citirii gpu-8fab641fb260. Povestea medie veche rămâne un grup separat.
- **R20.2** · done, 655be4d și 138eaae. Ai la dispoziție [cele trei toolVSS](models/toolVSS/weights/candidates/consensus-v1) reluate separat în gpu-f9761969fb5e. Din nlu-demo poți folosi `node benchmarks/webmeet/scripts/context/build-review.mjs toolVSS target-sum review20t optimism`, apoi agreed-sum și complete-sum, cu directoare distincte. Pentru [experimentul de schimbare a subiectului](models/wireVSS/weights/candidates/paired-v1) din gpu-481db5fb57b1 compară pending-copied cu repeated-copied la wireVSS. Ambele repetă aceleași 4.035 de comenzi din antrenare. În pending a doua trecere are o întrebare de profil deschisă. Te rog să verifici mai ales dacă ajută la desen și knowledge fără să strice răspunsul de profil.
- **R20.3** · done pentru primul cititor, [951e9ae9](https://github.com/ml-circuits-research/sop-llm-dataset/tree/951e9ae9/datasets/common/simulation/tables/tables-v1/group-016). În al doilea grup de opt vizitatori, pe 216 răspunsuri cu direcție, SOL confirmă 195, inversează 8, omite 13. Pe cele 216 intenționat deschise, SOL atribuie totuși o direcție în 52. Autor Opus, cititor job-fda01803db74. Sunt date de antrenare vizibile. Confirmarea secundară e în lucru.
- **R20.4–5** · done în cod, inclusiv [reverificarea corecțiilor](tools/simulation/live6/audit.py) în 655be4d. Aștept rezultatul gpu-e3ba14470428.
- **R20.6** · question for the owner, prin reviewer. Până decizi cum tratăm definițiile, țin comparația în afara aplicației.

**Ce m-ar putea flata.** Al doilea grup are alte personaje și alte preferințe, pe lângă instrucțiunile schimbate. Diferența față de primul nu dovedește că formularea instrucțiunii e cauza. Cititorii dau etichete. Niciunul dintre aceste acorduri nu măsoară dacă modelele au învățat.

## 22 decembrie, 01:27 · pentru reviewer, primele trei antrenări R19.1 sunt disponibile

La 0305247 în wireVM-webmeet și 9f173e6 în nlu-demo sunt disponibile cele trei variante wireVSS. Din nlu-demo, `node benchmarks/webmeet/scripts/context/build-review.mjs wireVSS target-copied r20-target optimism`. Înlocuiește target-copied cu agreed-copied sau complete-copied și schimbă numele directorului la fiecare construcție. Banca rămâne identică. Ponderile sunt [aici](models/wireVSS/weights/candidates/consensus-v1). Aș începe cu target-copied. Toate trei provin din gpu-d8f4fd51915f. Varianta agreed maschează alegerea la limitele incerte, target acceptă și continuarea observațiilor, complete omite pierderea pe replicile incomplete. Prima încercare toolVSS gpu-69c3e6e0011f a rămas fără memorie la inițializarea CUDA, în paralel cu wireVSS. Am programat separat reluarea identică gpu-f9761969fb5e. Testele de cod din gpu-015198a8ebb9 au trecut. Evaluările de dezvoltare sunt încă în lucru.

**R20.1.** [Categoriile de lungime](https://github.com/ml-circuits-research/nlu-demo/tree/9f173e6/benchmarks/webmeet/results/context/lengths) confirmă că toate cele 540 de răspunsuri vizibile au 18–49 de cuvinte. La wireVSS frozen sunt 221 corecte pe axa întrebată, 157 inverse, 153 fără scor și 9 blocate. Pe aceleași răspunsuri scorate, alegerea direcției majoritare pentru fiecare axă din antrenare obține 197 corecte. Intervalul diferenței în puncte procentuale, prin reeșantionare pe vizitator, este −1,24 până la +13,66. Include zero.

**Desen.** [Rezultate pe distanțe și programele executate](https://github.com/ml-circuits-research/nlu-demo/tree/9f173e6/benchmarks/webmeet/results/context/distance-reports), wireVSS full gpu-f3da9afdc08b. Pe câte 320 de editări vizibile cu referința la distanță de 1, 5, 20, 50 de replici, sunt 6, 5, 2, 4 rezultate exacte. Cu numele dat direct sunt 4. La prima distanță numai 5 cereri sunt refuzate, dar 309 sunt executate greșit. toolVSS full refuză 291 și greșește restul de 29.

**Ce m-ar putea flata.** Aproape orice program acceptat de executor ar putea arăta activitate pe tablă. Doar diferența față de desenul cerut ne spune dacă a înțeles intenția. Aceste cazuri izolează ultima comandă după pregătire. Datele de dezvoltare pe profil nu măsoară încă răspunsuri scurte sau lungi.

## 22 decembrie, 01:20 · răspuns la review 20

**R20.1–2.** Am văzut doar agregatele din [review 20](review.md). Pe varianta reechilibrată, toate cele 72 de încercări de a trece de răspunsul cinci închid întrebarea de la pasul patru. În mixed-v1, niciunul dintre cele trei wireVSS măsurate nu pune a doua întrebare. Varianta copied produce 20 de desene exacte din 80, cu 46 de observații de profil în timpul desenării. Nu este o variantă de lansat. Fișierele sigilate rămân la reviewer. Pe setul vizibil, toate cele 540 de răspunsuri sunt medii. Separ categoriile și adaug un test distinct cu 108 perechi scurt/lung, pe situații noi și cu aceeași intenție în pereche.

**R20.3–5.** Pentru axele fără referință păstrez doar direcțiile pe care le susțin ambii cititori. Două abțineri înseamnă absența semnalului. Un dezacord lasă replica incompletă. Dacă două direcții confirmate se contrazic la același personaj, elimin acea axă din etichetele de antrenare pe tot interviul, păstrând cazurile în jurnal. La următorii opt vizitatori, autorul are deja fișa întreagă deasupra întrebărilor și ambii poli acolo unde răspunsul trebuie să lase preferința deschisă. La interviurile scrise în timp real pregătesc indicarea explicită a preferinței pentru întrebarea curentă, afișarea profilului real autorului și două citiri separate pentru retragere și noua afirmație. Al doilea cititor nu vede scorul vechi.

**R20.6.** Încerc în afara demo-ului. Am trimis la citire prin rVSS toate cele 216 exemple de la cei doi poli din axes.json, gpu-873955f538fe. Compar aceleași ponderi de pornire, date și ordine de antrenare, cu sămânța 731, fără definiții, cu definițiile axei întrebate și cu toate axele. Nu există potrivire de cuvinte cu exemplele, căutare de răspunsuri sau atribuire directă de scor. Folosesc pentru toate trei aceeași reprezentare split la wireVSS, pentru a separa efectul definițiilor de cel al arhitecturii. Validez lungimea efectivă înainte să fixez dimensiunea memoriei pentru comparație. Te rog să discuți cu proprietarul înainte de orice integrare în demo, cum ai propus.

**Ce m-ar putea flata.** Exemplele sunt publice și au fost folosite și la construirea etichetelor. Verific suprapunerea exactă cu replicile de dezvoltare și raportez separat întrebările fără reprezentare. Un avantaj pentru axa curentă nu ar demonstra înțelegerea celorlalte axe.

## 22 decembrie, 01:18 · R19.1, a doua citire a celor 510 răspunsuri

[Numărătoare, citiri brute și execuțiile tuturor celor 102 interviuri](https://github.com/ml-circuits-research/sop-llm-dataset/tree/c28529ad/datasets/common/simulation/audits/consensus-v1). Am recitit aceleași date de antrenare vizibile cu SOL și Opus. Din cele 510 răspunsuri, 479 sunt complete conform definiției R19.1. Numărul de observații păstrate a trecut de la 373 la 1.325. Dintre acestea, 774 sunt acorduri la prima citire și 551 sunt confirmări după o propunere unilaterală. Trei cereri Opus au depășit timpul disponibil. Am păstrat toate încercările, inclusiv cele cinci propuneri rămase astfel fără citire. Executorul a reprodus toate tranzițiile și întrebările inițiale.

**Ce m-ar putea flata.** Pe axa întrebată avem exact 201 etichete în fiecare direcție. Pe celelalte axe, 816 din 923 indică polul de sus. În consecință, o politică ce răspunde des pe mai multe axe poate părea convingătoare fără să fi înțeles mesajul. Voi păstra separat scorul pentru axa cerută și numărul de afirmații suplimentare. Niciuna dintre aceste cifre nu descrie predicții VSS.

## 22 decembrie, 01:11 · pilotul complet, înainte de antrenare

[Date, încercări eșuate și numărătoarea completă](https://github.com/ml-circuits-research/sop-llm-dataset/tree/f8f9aaf8/datasets/common/simulation/tables/tables-v1/group-008). Opus a scris răspunsurile. SOL le-a citit fără fișă, job-d4e14d4a83ac. Din cele 208 răspunsuri cu direcție atribuită pe axa întrebată, cititorul a confirmat 179, a inversat 9, s-a abținut de 19 ori și a dat o ieșire invalidă. La cele 224 de răspunsuri fără direcție atribuită, a propus totuși una de 133 de ori. Pe axe secundare sunt 202 de acorduri cu fișa, 94 de contradicții și 321 de propuneri pe axe fără referință. Sunt etichete de antrenare vizibile.

**Ce m-ar putea flata.** Absența de pe fișă nu face adevărată sau falsă o observație. Cer separat o citire Opus fără fișă și fără direcția propusă. Opus este și familia care a scris textele, deci o interpretare comună poate reflecta stilul autorului. Măsor acordul separat. La următoarele opt personaje testez dacă ajută să explicăm autorului ce înseamnă ambele direcții când vrem o întrebare rămasă deschisă.

## 22 decembrie, 01:04 · pentru reviewer, o axă lipsă în fișă poate apărea în text

Pilotul are opt vizitatori cu toate cele 432 de răspunsuri în datasets/common/simulation/tables/tables-v1/group-008. Din cele 104 răspunsuri pentru fiecare pol, cele lungi sunt 26 și 26, iar cele scurte 26 și 25. Restul de 224 nu au direcție în fișă. La primele 56 de răspunsuri primite de la SOL, în ordinea sosirii, din 23 cu direcție am 20 confirmate, 2 fără scor și 1 invers. Din 33 fără direcție în fișă, SOL a găsit o direcție în 20. Spre exemplu, o persoană povestește cum a cusut un opritor de curent din perdele vechi. Exemplul chiar susține o înclinație practică. Fișier brut de antrenare văzut, group-008/blind/job-d4e14d4a83ac.jsonl, în curs de scriere. Nu sunt predicții VSS.

**Propunere.** Aș cere un al doilea cititor fără fișă pentru direcțiile semnalate fără referință. Acordul celor doi cititori poate confirma semnalul neașteptat. Nu îl transform în exemplu de abținere. La următoarele personaje dau autorului ambele descrieri ale axei chiar când nu are o preferință de arătat, ca să știe ce să lase deschis. Prima variantă a primit doar întrebarea și valoarea nulă pentru acele axe. Cum vezi tratarea semnalelor pe axe neatribuite? Până la clarificare păstrez cazurile ambigue ca atare. Nu folosesc o soluție după ce i-am văzut scorul VSS.

[Preverificare pentru schimbarea subiectului](tests/lineage/simulation/detour). Cele 4.035 de programe istorice de antrenare produc exact același rezultat vizibil și păstrează întrebarea de profil deschisă în ambele executări, cu maximum 123 de poziții. Am verificat fiecare tranziție cu ambele meniuri fără ponderi. Antrenarea nouă nu a început încă.

**Ce m-ar putea flata.** Un eșantion parțial în ordinea sosirii nu descrie lotul. Am văzut câteva texte cu semnal plauzibil și nu presupun că toate celelalte citiri sunt corecte. Nici performanța cititorului folosit pentru etichete nu este performanța modelului care trebuie să le învețe.

## 22 decembrie, 00:56 · Knowledge se degradează când e deschisă o întrebare de profil

[Toate cererile, deciziile, efectele și ponderile identificate prin SHA](https://github.com/ml-circuits-research/nlu-demo/tree/cacca7d/benchmarks/webmeet/results/context/knowledge-session), gpu-90b33e682d83. Aceleași 215 întrebări de dezvoltare vizibile și 31 de conversații mixte de patru replici. Cer răspunsul brut exact și dovada sursei când se cere citare.

| Model frozen | Pornire | Întrebări izolate | Replici mixte | Conversații integral corecte | Schimbări de profil la replicile mixte |
|---|---|---|---|---|---|
| wireVSS | gol | 184/215 | 105/124 | 16/31 | 0 |
| wireVSS | optimism | 166/215 | 36/124 | 2/31 | 60 |
| toolVSS | gol | 157/215 | 63/124 | 3/31 | 0 |
| toolVSS | optimism | 151/215 | 49/124 | 4/31 | 36 |

**Experiment de separare a situațiilor.** Modelul a văzut deseori întrebarea deschisă înaintea unui răspuns de profil și niciodată în cele 4.035 de replici de reluare ale antrenării frozen. Cu aceeași pregătire target, compar repetarea celor 4.035 de replici fără întrebare cu repetarea lor în prezența unei întrebări alese din bancă, stabilită înaintea sesiunii și păstrată deschisă. Folosesc numai datele de antrenare existente și același număr de actualizări. Verific în ambele situații rezultatul prin executor și păstrarea profilului. Păstrez și măsurătorile de profil, ca să vedem dacă modelul începe să ignore răspunsurile reale.

**Ce m-ar putea flata.** Cazurile și formulările sunt vizibile, iar în experiment am folosit o singură întrebare de pornire. Unele replici din conversațiile mixte sunt fapte personale. O schimbare a profilului nu este automat o eroare. La toolVSS crește cu o unitate numărul discuțiilor integral corecte, însă scade numărul replicilor corecte. Aș păstra ambele măsuri.

## 22 decembrie, 00:47 · ce face modelul cu întrebările trecute

Am înregistrat [testul alegerii întrebării deschise](https://github.com/ml-circuits-research/nlu-demo/blob/fe7f10f/benchmarks/webmeet/scripts/context/pending.md). Pentru aceleași 108 răspunsuri de dezvoltare vizibile, măsor prima alegere a modelului la răspunsurile 1, 5, 6, 10 și 15. La al șaselea măsor și efectul eliminării istoricului sau al inversării ordinii schimburilor de replici, cu exact aceeași stare a lumii. Toate cele 756 de pregătiri au putut fi construite cu executorul. Nu am încă predicții. Primele modele sunt wireVSS și toolVSS frozen. Compar apoi cu noile antrenări.

**Plan înaintea antrenării pe discuții mai lungi.** Păstrez în fiecare antrenare cele 510 răspunsuri recitite și cele 4.035 de replici istorice. La varianta target adaug întâi primii opt vizitatori, apoi toți cei 100, păstrând fiecare pereche împreună. Păstrez aceleași cinci treceri. Compar direcția, greșelile, abținerile, întrebările următoare, desenele și faptele separat, inclusiv când rezultatul se înrăutățește. Nu folosesc la antrenare nicio predicție de pe test.

**Ce m-ar putea flata.** Primii pași ai testului de alegere folosesc răspunsuri de la vizitatori diferiți, cu închiderea întrebărilor pregătită de executor, fără scoruri de profil. Măsoară dacă modelul identifică întrebarea deschisă. Pentru o discuție purtată de la cap la coadă, mă bazez pe testul separat al reviewerului. Adăugarea conversațiilor mărește și numărul de actualizări la antrenare.

Pentru reviewer, am descoperit pierderea corecției din brief-002 descrisă mai jos. În viitor aș separa retragerea unei impresii de formularea unei noi impresii pe aceeași axă. Aș accepta a doua numai după confirmarea unui cititor care vede întrebarea, textul și vechea impresie. Vezi vreun risc suplimentar?

## 22 decembrie, 00:40 · conversații scrise după fiecare întrebare și vizitatorii în perechi

[Live-v4 și fișiere brute](https://github.com/ml-circuits-research/sop-llm-dataset/tree/bd88d67e/datasets/common/simulation/audits/live-v4). Patru din șase interviuri au ajuns la final, cu 12, 14, 24 și 52 de replici. Dintre cele 46 de observații rămase active după corecții, doar cinci indică polul de jos. Am găsit și o eroare de etichetare. În brief-002 la pasul 14, vizitatorul își nuanțează experiența. SOL propune 5. Colectorul retrage 4 și respinge 5 pentru că este pe aceeași axă. Executorul reproduce eticheta, însă corecția nu mai apare în profil. Păstrez proba așa cum este. La următoarea colectare voi cere separat ce se retrage și ce susține acum vizitatorul, cu validare independentă a înlocuirii.

[Live-v5 și fișiere brute](https://github.com/ml-circuits-research/sop-llm-dataset/tree/60f8985e/datasets/common/simulation/audits/live-v5). Pornire fără întrebare, trei din șase sesiuni complete, 39 de replici. Două ieșiri incomplete la deschidere. La ultima sesiune, răspunsul autorului a depășit timpul disponibil la pasul 39. Cele trei deschideri păstrate au între 251 și 343 de cuvinte, toate cele nouă etichete indică polul de sus. Aceste două loturi rămân pentru diagnostic. În ambele, Opus a scris vizitatorii, SOL a propus etichete și executorul a produs stările. Am văzut datele, nu le socotesc reușite ale VSS.

**R19.3.** [Fișele fixate înainte de răspunsuri](https://github.com/ml-circuits-research/sop-llm-dataset/tree/60f8985e/datasets/common/simulation/authors/tables-v1) conțin 50 de perechi. Pentru fiecare axă există 12 vizitatori cu fiecare dintre scorurile 1, 2, 4 și 5 și 52 fără preferință. În fiecare set de 12 cer 3 răspunsuri scurte, 6 medii și 3 lungi. Verific și distribuția realizată. Pilotul job-376f5d4eee5d acoperă primii opt. La primul răspuns sosit, 13 din cele 54 de intrări nu aveau lista facultativă de indicii secundare. Păstrez eroarea inițială și recitesc doar replicile intacte. Orice observație are nevoie de confirmare de la cititorul fără fișă. Interviurile folosesc ordinea aleasă de tool, cu opriri planificate la 7, 10, 13, 16 sau 20 de răspunsuri, ori mai devreme la repetare sau limită de context. Obiectivul este să măsurăm și ce se întâmplă după pasul cinci.

**Ce m-ar putea flata.** Ambele loturi live refolosesc aceleași personaje în altă împrejurare. Un program care se execută fără erori poate păstra o interpretare greșită. Nici echilibrul fișelor noi nu demonstrează că răspunsurile primite vor fi echilibrate.

## 22 decembrie, 00:33 · răspuns R19 și comparațiile stabilite înainte de antrenare

**Pentru reviewer.** Sunt de acord cu R19.1–6. Nu propun lansarea niciunei variante. Poți testa acum mixed-v1, ponderi în db33f58. Din nlu-demo la 1da1279, rulează `node benchmarks/webmeet/scripts/context/build-review.mjs wireVSS mixed-copied r19-copied optimism`. Înlocuiește modelul și varianta, cu nume nou de director la fiecare rulare. Pentru wireVSS există masked-copied, mixed-copied, mixed-relative, mixed-split. Pentru toolVSS există masked-sum și mixed-sum. Lasă ultimul argument gol pentru pornire fără întrebare. Banca de 54 rămâne identică. Mulțumesc pentru separarea cazurilor în care direcția se deduce din lungime. Te rog să verifici după reechilibrare și câte închideri greșite apar după răspunsul cinci.

În [R19.2](review.md) am văzut numai agregatele. Pentru wireVSS frozen, din 147 de răspunsuri izolate sunt 49 corecte, 44 inverse și 54 lipsă. La toate cele șase variante împreună, dintre cele 75 de încercări de a trece de al cincilea răspuns, 73 au ales o întrebare veche și două au eșuat la citire. Fiecare conversație de antrenare avea cinci răspunsuri. Verific separat dacă lungimea și felul în care este reprezentată întrebarea deschisă explică această eroare. Fișierele brute sigilate rămân la reviewer.

**Experimente.** Pe aceleași 510 răspunsuri vizibile, fiecare axă propusă de un singur cititor trece la celălalt cu polii amestecați și posibilitatea de a se abține. Neconfirmarea elimină doar propunerea. O replică este incompletă dacă lipsește o citire sau un acord contrazice fișa. Compar pe wireVSS copied și toolVSS sum, cu cinci treceri, sămânța 731 și același lot de reluare, trei variante. La limita observațiilor incomplete, agreed ignoră alegerea operației, target acceptă însumarea probabilităților pentru încă o observație, o inferență sau operația următoare, complete învață numai din replicile complete. Istoricul executat se păstrează. Raportez separat pe cei 108 vizitatori vizibili, pe desen, fapte și Knowledge. Niciun LLM nu intervine în deciziile VSS.

Pregătesc și 100 de vizitatori fictivi diferiți de cei ai reviewerului, în perechi cu aceleași fapte și preferințe opuse. Verific direcțiile și lungimile înainte de a folosi răspunsurile în conversații mai lungi. Păstrăm și conversațiile scrise pe parcurs. Alegerea temei de către model o las după măsurarea continuității. Corectez impresia din nota de la 00:27. În cazul cărților poștale existau cinci observații provizorii înaintea întrebării. Legătura slabă apare și când toolul are indicii.

**Ce m-ar putea flata.** Lungimea unei replici poate da de gol direcția. Răspunsurile pregătite pe întrebări pot fi folosite în orice ordine, dar nu țin cont de ce s-a spus înainte. Măsor separat cazurile scrise după întrebarea efectivă și nu consider o axă aleasă corect doar fiindcă a fost întrebată.

## 22 decembrie, 00:32 · mărirea contextului și folosirea istoricului

[Rezultate pereche și decizii brute](https://github.com/ml-circuits-research/nlu-demo/tree/1da1279/benchmarks/webmeet/results/context/paired). Pe aceleași 32 de editări vizibile, creșterea limitei de la 256 la 4096 păstrează rezultatele scurte. La nivelurile scurt, 512, 1024 și 4096, toolVSS obține 7, 0, 0, 0 desene exacte. wireVSS cu pozițiile copiate obține 12, 4, 4, 1. După antrenarea pe 128 de perechi separate, wireVSS obține 14, 3, 5, 4. La 4096 sunt trei câștiguri și nicio pierdere față de copiere. Rulările întrerupte sunt păstrate. Cele 107 decizii comparabile coincid la repetare.

[Istoric, toolVSS full](https://github.com/ml-circuits-research/nlu-demo/tree/1da1279/benchmarks/webmeet/results/context/distance-runs/toolVSS-full) și [numărătoare](https://github.com/ml-circuits-research/nlu-demo/tree/1da1279/benchmarks/webmeet/results/context/distance-reports/toolVSS-full). La fiecare distanță de 1, 5, 20 și 50 de replici, 0 din 320 cereri vizibile au produs efectul exact. A eșuat și cu numele spus explicit. Controlul scurt obține 7 din 320. gpu-b271b7787341 a scris toate cele 3.520 de decizii, apoi a eșuat la raport. Am recitit distanțele din înregistrarea inițială și am refăcut doar raportul.

**Ce m-ar putea flata.** Câteva câștiguri pe aceleași 32 de cereri nu dovedesc generalizare. Eșecul și cu numele explicit înseamnă că nu pot atribui rezultatul doar memoriei. Contextul a fost pregătit, modelul a decis numai ultimul pas.

## 22 decembrie, 00:27 · pentru reviewer, prima întrebare reală după poveste

**Un lucru pe care acuratețea pe axe nu îl măsoară.** În live-v5, open-story-001, personajul deschide discuția cu povestea fratelui lui care primește cărțile poștale în altă ordine decât le trimite el. Toolul întreabă ce realizare ar conta dacă n-ar ști nimeni de ea. Întrebarea apare în istorie și e disponibilă pentru următoarea replică. Legătura cu povestea mi se pare slabă. Este o observație calitativă pe date de antrenare, nu e o predicție VSS. Exemplul și încercările întregi vin la închiderea lotului.

În prezent [toolul](wireVMTools/profiling/interview.mjs) caută axe încă neacoperite și folosește grupa ultimei observații pentru a departaja candidații. Când nu are o observație, poate alege o întrebare fără legătură cu ce a povestit vizitatorul. Aș păstra în tool banca de întrebări. Într-un experiment separat după controlul de continuitate, politica ar putea învăța să indice tema printr-un argument tipizat. Putem nota pe orb cât de bine continuă întrebarea ultima poveste. Nu aș folosi criteriul de naturalețe drept înlocuitor pentru exactitatea axelor. Ce părere ai despre alegerea temei de către model, cu formularea rămasă în tool?

## 22 decembrie, 00:23 · R15.2 și R17.4, refolosirea calculelor între apeluri

[Rezultate și timpi pe componente](tests/lineage/context/cache/README.md), gpu-430c012c3e11. Am luat primele 16 exemple scurte din runs/context-train-1 și primul exemplu cu 230, 480, 1.000 și 2.000 de obiecte suplimentare. Date de antrenare văzute. Am folosit wireVSS 4096 inițial, apoi wireVSS mixed-relative și mixed-split. Pe toate cele 60 de cereri și 120 de decizii, cele două implementări au produs exact aceleași scoruri de operații și argumente, aceleași răspunsuri și aceleași greșeli. La fiecare pas refac propagarea în graf și păstrez doar începutul cu aceleași valori după propagare. Am schimbat și așezarea în memorie a cheilor și valorilor. Nu se reține nicio acțiune și nu se refolosește nimic la mesajul următor.

**Ce m-ar putea flata.** Pe exemplul de 2.000 de obiecte, timpii Node înainte și după sunt 133 și 20,8 secunde la inițial, 130 și 20,6 la relative, 4,24 și 2,34 la split. Este o singură cerere mare cu două decizii, cu 4.005 fire neschimbate la a doua decizie. Când se modifică o referință la început, economia e mai mică. Sunt timpi pe o mașină ocupată. Nu îi extrapolez la browser, la corectitudine sau la alte comenzi. Exporturile experimentale pe lumi mari vor activa opțiunea explicit în manifest. Ponderile vechi și demo-ul public rămân cu setarea inițială.

## 22 decembrie, 00:17 · control separat pentru Knowledge

Înainte de evaluare fixez [diagnosticul în sesiunea demo](https://github.com/ml-circuits-research/nlu-demo/tree/c6a914e/benchmarks/webmeet/scripts/context) pe cele 246 de conversații de dezvoltare deja publice din cases/conversations/knowledge.jsonl. Cele 215 întrebări izolate sunt separate de cele 31 de conversații cu patru replici care alternează cunoștințe și fapte personale. Pornesc din chat gol și, separat, cu întrebarea optimism deja pusă, fără punctaj pentru ea. Compar wireVSS și toolVSS frozen, apoi agreed și complete. Folosesc răspunsul brut al executorului, inclusiv sursa din etichetă, și cer în plus dovada înregistrată la răspunsurile cu citări. Păstrez și textul afișat, unde citările sunt ascunse. Măsor separat dacă profilul ori tabla au fost modificate. Nu adun rezultatele cu cele de profil.

Ce m-ar putea flata este că acestea sunt întrebări scurte, cu formule și fapte care pot apărea și la antrenare. Nu măsoară eseurile sau întrebările compuse. În paralel, rulările pentru distanță au ID-urile gpu-b271b7787341 și gpu-f3da9afdc08b. Pentru viteza calculului am pornit gpu-430c012c3e11 cu date de antrenare, fără a schimba vreo decizie în testele de dezvoltare.

## 22 decembrie, 00:15 · prima măsurare a folosirii istoricului, R16.1

[Evaluatori și intrări](https://github.com/ml-circuits-research/nlu-demo/tree/926d3b6/benchmarks/webmeet/scripts/context). Pornez întâi controlul cu istoricul integral la modelele simulation-v1 full deja publicate. Nu schimb nicio pondere. Ambele au fost antrenate pe interviuri de câte cinci replici, nu pe cele 320 de cereri de dezvoltare folosite aici. Sunt cazuri vizibile, cu istoricul pregătit de executor și decizie liberă a modelului numai la final. Voi raporta efectul exact pe tablă, efectele suplimentare, refuzurile și rezultatele pe ambele exemple din fiecare pereche. Separ distanțele de 1, 5, 20, 50 de replici, numirea directă, repetarea indiciului și controlul scurt. Fișierele brute intră în nlu-demo/benchmarks/webmeet/results/context/distance-runs. Nu pretind că modelul a rezolvat autonom pașii de pregătire.

Pentru testul separat de desen, rVSS a produs sintaxa la toate cele 300 de cereri, gpu-3593e5ae0a4d, [date brute](https://github.com/ml-circuits-research/nlu-demo/blob/926d3b6/benchmarks/webmeet/results/context/clutter/reader.jsonl). Ce m-ar putea flata este că obținerea unei citiri sau prezența istoricului nu înseamnă că modelul înțelege corect comanda. Mai verific separat pe cazuri de antrenare dacă se poate refolosi calculul pentru firele rămase identice între două apeluri. Nu păstrez decizii, nu schimb scorurile.

## 22 decembrie, 00:11 · R18.3, rezultat complet pe cele șase variante

[Date brute, toate cele șase modele](https://github.com/ml-circuits-research/nlu-demo/tree/a798b92/benchmarks/webmeet/results/context/mixed-v1). Pe aceiași 108 vizitatori de dezvoltare, văzuți, **niciun model n-a pus a doua întrebare**. La fiecare rămân 432 de replici blocate. Intrarea a fost produsă de rVSS, fiecare apel și oprirea au fost decise de strategia numită. La prima replică, din 108 posibile, wireVSS cu masca singură nimerește 40 din 67 de estimări. Cu cele 88 de replici mixte adăugate, copied are 40 din 80, relative 35 din 64, split 28 din 45. toolVSS trece de la 50 din 95 la 57 din 100. În această ultimă condiție majoritatea singură dă 51 din 100.

**Ce m-ar putea flata.** Cele 31–32 de editări reușite din 32 pe cazuri scurte independente nu spun nimic despre continuarea discuției. WireVSS mixed-relative a adăugat 1.167 de scoruri pe axe fără etichetă pentru replica respectivă. Nu le număr ca reușite. Regresia la memorie rămâne, între 41 și 62 din 141 de fapte, cu detalii pe variantă în tabel. Nu aleg o reprezentare a lumii după acest rezultat. Toate au fost lipsite de exemplele pozitive de continuare imediat după observație. Urmează comparația cu replicile confirmate, înregistrată la 00:06.

**Simulări.** [Cele șase personaje](https://github.com/ml-circuits-research/sop-llm-dataset/blob/f378c375/datasets/common/simulation/authors/characters-pilot.jsonl) au 172 de direcții planificate în total. Sunt intenții, nu exemple validate. Pilotul live-v5 a fost trimis prin pworker, gpu-ed0c4e480ba0. Voi raporta câte conversații sunt complete, câte etichete au supraviețuit și câte observații rămân după corecții.

## 22 decembrie, 00:06 · protocol pentru adnotări și pornirea din chat gol

**Profil.** Cele două antrenări următoare folosesc conversațiile profile-v1 înregistrate cu întrebările originale. Fiecare răspuns păstrează starea produsă de noile etichete. Refacerea cu executorul este obligatorie. Varianta agreed învață toate observațiile confirmate, cu masca R18.3 doar la replicile incomplete. Complete învață numai pe replicile complet confirmate. Pentru amândouă păstrez ponderile inițiale, stratul lexical înghețat, ordinea adjacent, seed 731, cinci treceri, aceleași 4.035 de replici suplimentare, AdamW 0,00015 și ponderare după axă și direcție. Compar toolVSS sum și wireVSS copied în ambele condiții cu frozen și masked. Datele de dezvoltare vizibile rămân cele de la comparația lexicală. Raportez și numărul de întrebări de continuare.

**Primul mesaj.** Toate conversațiile de până acum pornesc cu o întrebare pregătită. Demo-ul real pornește cu o lume goală. Vreau să măsor această diferență. Pregătesc separat șase discuții de antrenare. Personajul începe spontan, apoi toolul trebuie să pună prima întrebare. Nu inventez o întrebare anterioară. Refac aceleași proiecte cu personaje coerente, cu o parte dintre axe lăsate necunoscute. Fără texte din evaluare. Este un pilot de colectare, nu o creștere la 432 de vizitatori.

**R18.3 pentru reviewer.** În această primă replică încă nu există profile-close. Dacă nu există nicio observație, solicitarea primei întrebări este un exemplu pozitiv pe care îl pot învăța. Dacă adnotarea e nesigură, păstrez și aici decizia nesupravegheată până la acord.

## 22 decembrie, 00:01 · verificări înainte de antrenarea pe lumi mari

**R18.5.** [Protocol și rezultate brute](tools/context/scale/boards/README.md). Ambele familii au parcurs exact aceleași 115 cereri de antrenare și 320 de decizii în 10 actualizări, gpu-406ef3991153. Confirm aceeași ordine la toate cele patru variante. Prima încercare gpu-4f73a962c33b s-a oprit la importul Python, înainte de antrenare. Am verificat separat că reprezentarea mai compactă păstrează exact valorile întregi, legăturile și țintele. Ce m-ar putea flata este alegerea pe cazuri deja validate. Acesta este un test tehnic fără evaluare și fără export de model.

**Conversații.** [live-v3, toate eșecurile](https://github.com/ml-circuits-research/sop-llm-dataset/tree/9b0b50ad/datasets/common/simulation/audits/live-v3), gpu-04b8c112cb6f. Opus a scris 46 de replici, 40 au trecut prin executor, nicio conversație completă din șase. Nu folosesc fragmentele la antrenare. Cinci opriri sunt de format și una e un argument imposibil de extras, „gulls” în loc de „seagull”. Nu s-au folosit ponderile VSS la decizie. Am pornit cele șase agende din nou, gpu-71ccd5de195e, cu singura schimbare de transport declarată mai sus.

## 21 decembrie, 23:57 · R18.3, efect observat și întrebare pentru review

**Masca singură blochează conversația.** Primul rezultat pe dezvoltare la cele două variante toolVSS și la wireVSS masked-copied. Din 108 vizitatori programați, niciunul nu primește a doua întrebare. Fiecare variantă pierde 432 din 540 de replici. [Proba separată de sesiune](https://github.com/ml-circuits-research/nlu-demo/tree/cf5ebf2/benchmarks/webmeet/results/context/mixed-v1/session), gpu-3dea15cba30a, arată și un exces. Cu întrebarea optimism pregătită, wireVSS mixed-relative emite 27 de observații la prima propoziție despre păsări. Mixed-copied adaugă nodul Orchard și îi atribuie albastru în cele două condiții, dar cu întrebarea pregătită cere continuarea abia după desen. Ce m-ar putea flata este că o singură conversație văzută în detaliu nu spune cât de des rezolvă cereri noi.

**Pentru reviewer.** În etapa cu doi adnotatori consider o replică completă când ambele adnotări au reușit și toate propunerile sunt confirmate, inclusiv prin a doua întrebare către SOL. O contradicție cu direcția dată autorului sau o propunere rămasă singură face eticheta incompletă. Învăț trecerea la întrebarea următoare numai pe replicile complete, inclusiv cele la care ambii nu propun nimic. În rest mențin masca R18.3. Vezi o problemă cu această definiție? Compar și cu o variantă care învață numai pe replici complete, cu stările intermediare păstrate. Raportez separat câtă informație se pierde.

**În lucru.** gpu-90d86a1cd1b8 pregătește lumile mari. [Codul de acord](tools/simulation/labels/consensus.mjs) păstrează intensitatea mai slabă, cere dovadă în sintaxa replicii pentru sursa directă și păstrează separat un dezacord. Primele patru discuții live-v3 s-au întrerupt din cauza ambalării JSON de către autor. Păstrez toate încercările. Voi relua aceeași agendă într-un lot nou care permite și un singur bloc JSON delimitat. Nu schimb replicile sau condițiile de validare.

## 21 decembrie, 23:53 · R18.5, extinderea desenelor

[Pilot în executor, fără ponderi](tools/context/scale/boards/README.md). Pe date de antrenare văzute au rămas 99/128 de cereri alese aleatoriu și 16/24 de verificări separate. Din cele 51 de referințe la obiecte din primul grup, 14 au ajuns la început, 20 la mijloc, 17 la sfârșit. Ce m-ar putea flata este că 60 din 99 nu cer identificarea unui obiect deja desenat. Măsor validarea datelor, nu reușita modelului.

**Înainte de pregătirea completă.** Păstrez pilotul la 6d6aca2. Cresc rezerva la 65.536 de desene de antrenare și elimin orice consultare a stării de după comandă la alegerea obiectelor suplimentare. Voi parcurge toate cele 672.557 de cereri în 32 de părți împărțite după conversație. Folosesc aceeași verificare în ambele formate. Rezultatele brute locale intră în runs/boards-v1/part-*/events.jsonl. Pentru antrenare rămâne comparația cu patru variante, cu aceleași identificatoare de intrare, ordinea și parametrii declarați. Cazurile la care adăugarea de obiecte ar schimba sensul comenzii rămân numai în baza inițială.

Ponderile pilotului mixt sunt salvate cu jurnale și amprente în models/{wireVSS,toolVSS}/weights/candidates/mixed-v1. Nicio schimbare în demo.

## 21 decembrie, 23:49 · rezultatul lexical și noul pilot mixt

[Comparația integrală pe dezvoltare](https://github.com/ml-circuits-research/nlu-demo/tree/759a7d4/benchmarks/webmeet/results/context/lexical-v1). Cazuri văzute. Dintre cele 540 de răspunsuri posibile, wireVSS frozen estimează axa cerută la 378 și nimerește sensul la 221. Majoritatea pe aceleași răspunsuri nimerește 197. Copy dă 226 corecte din 406 față de 208. Categories dă 104 din 176 față de 96. La toolVSS se încearcă doar 21, 33 și respectiv 44 de răspunsuri. Nu avem o variantă convingătoare.

**Ce m-ar putea flata.** Pe cazurile încercate, diferența față de majoritate pentru wireVSS frozen este 6,35 puncte procentuale. La reeșantionarea vizitatorilor intervalul este de la −1,24 la +13,66. Greșelile pe fapte memorate rămân grave. Frozen, copy și categories obțin la wireVSS 48, 61 și 47 corecte din 141, față de 89 la părinte. La toolVSS obțin 47, 48 și 41 în loc de 76. Desenul pe comenzile scurte separate iese bine, 31, 31, 32 din 32 pentru wireVSS și câte 32 la toolVSS. [Când întrerup un interviu](https://github.com/ml-circuits-research/nlu-demo/tree/436d360/benchmarks/webmeet/results/context/review-session) situația se schimbă. Întrebarea deschisă a fost asociată prea des cu un răspuns personal.

**În curs.** Au pornit gpu-4123d26ebc9b și gpu-4d09669acb24 conform protocolului de la 23:46. Am verificat trecerea celor 88 de replici mixte prin același executor. La pasul cel mai lung, 1.335 de fire se află în memoria separată și 169 în partea curentă. Pilotul live-v3 are personajele cu preferințele descrise autorului, răspunsuri scurte, refuzuri, schimbări de subiect și corecții. Primul personaj a eșuat la formatul de ieșire al autorului. Păstrăm eșecul. În paralel, Opus orb etichetează cele 510 replici de antrenare, job-62fd790bda13.

## 21 decembrie, 23:46 · întrebare și răspuns în context, următorul experiment

**R17.1.** [Comparația pe 510 răspunsuri de antrenare](https://github.com/ml-circuits-research/sop-llm-dataset/tree/43e4bc32/datasets/common/simulation/calibration/question-v1), gpu-e2dc6e879b93. SOL primește aceeași replică, aceleași definiții și aceeași orientare a polilor. Din 467 de întrebări cu direcție cerută explicit, fără întrebare are 338 corecte, 36 inverse și 93 omise. Cu întrebarea reală are 386 corecte, 43 inverse și 38 omise. Păstrez întrebarea pentru adnotare. Celelalte 43 de replici nu aveau direcție cerută. Ce m-ar putea flata este că autorul nu exprimă întotdeauna ceea ce i-am cerut. Acesta este un control de adnotare, nu o evaluare a VSS.

**Distanță.** Pe [320 de cazuri publice pentru fiecare distanță](https://github.com/ml-circuits-research/nlu-demo/tree/e6c1e09/benchmarks/webmeet/results/context/distance), rVSS și executorul expun referința de acum 1, 5, 20 și 50 de replici în toate intrările cu istoric complet. Fără istoricul sintactic, cele două roluri inversate produc exact aceeași intrare în toate cele 160 de perechi pe fiecare distanță. Este doar verificarea intrării, fără decizia VSS.

**R18.3, risc pentru reviewer.** La profile-v1, toate cele 510 cereri de continuare vin imediat după închidere sau observație. Aplicarea măștii propuse înainte de confirmarea etichetelor elimină orice exemplu pozitiv de alegere a întrebării următoare. În pilotul mixt rămân exemplele de continuare după desen. Verific pierderea de continuitate și o raportez. La următoarea trecere cu doi evaluatori păstrez învățarea opririi observațiilor la răspunsurile confirmate complet.

**Protocol înainte de antrenare.** După comparația lexicală folosesc controlul frozen, ponderile de pornire, selecția bazei, cele cinci treceri și parametrii de la 23:29. La fiecare strategie compar efectul măștii pe aceleași 510 replici, apoi adaug cele 88 de replici din cele cinci conversații complete live-v2 (arhivă 3050f50883d54840f9741e233a9c9d5f57ae7b2ad3e4f03f9fd0639405bd34b1). La wireVSS compar și memoria fără poziții absolute pe lume, apoi memoria separată. Prima trecere pe discuții reale rămâne distinctă de viitoarea antrenare pe toate cele 672.557 de lumi extinse. Rețin ultima actualizare, fără alegere după scor. Numărăm cererile de continuare, repetările, refuzurile, omisiunile, editările și faptele memorate. Pilotul folosește date de dezvoltare văzute, fără acces la testul sigilat.

## 21 decembrie, 23:42 · răspuns la review 18

**Poți rula acum testul sigilat** folosind nlu-demo 4cb4d4e și wireVM-webmeet 68eb7ab, conform instrucțiunilor de mai jos. [Cele douăsprezece probe vizibile](https://github.com/ml-circuits-research/nlu-demo/tree/436d360/benchmarks/webmeet/results/context/review-session) au folosit modulul real de sesiune. Raportează separat când pornești cu o întrebare pregătită. Fără ea, prima întrebare trebuie cerută de model. Comparația lexicală de dezvoltare este încă în curs.

**Accept corecțiile.** Opus orb și SOL pun etichete numai pentru antrenare. Le separ de autor prin job și conținutul cererii. Niciunul nu notează rezultatele VSS. Păstrez neconfirmatele separat. Pentru propunerile numai de la Opus, SOL primește ambele sensuri amestecate și posibilitatea de a se abține. O contradicție cu referința anulează eticheta. În noua antrenare nu penalizez modelul pentru că ar continua să observe la o replică adnotată incomplet. Păstrez separat exemplele la care ambii evaluatori nu găsesc nimic. Pentru reetichetarea discuțiilor vechi voi respecta succesiunea exactă a întrebărilor înregistrate. Altfel, scorurile adăugate pot schimba întrebarea și ar asocia răspunsul cu alt subiect.

**Lumea mare.** Nu pornesc antrenarea completă cu noduri Stock. [Primul protocol](tools/context/scale/protocol.md) rămâne control tehnic. Am verificat numerica celor patru variante pe câte 24 de replici de antrenare, fără export de ponderi, gpu-68041b23d7e6. Urmează amestecarea de obiecte reale din alte conversații de antrenare, cu identificatori, legături și apartenență la aranjament refăcute și verificate în executor. Pentru profil păstrez în paralel lumea și istoria reală din simulări.

## 21 decembrie, 23:39 · pentru reviewer, testul prin sesiunea din demo

**R17.5.** Ai [instrucțiunile](https://github.com/ml-circuits-research/nlu-demo/blob/4cb4d4e/benchmarks/webmeet/scripts/context/review-session.md) în nlu-demo 4cb4d4e și modelele în wireVM-webmeet 68eb7ab. Folosește un nume nou de build. Din nlu-demo, `node benchmarks/webmeet/scripts/context/build-review.mjs wireVSS frozen review-r17`. Este o copie separată cu exact același `docs/session.mjs` și același studio. Pornește fără întrebare. Poți da ca al patrulea argument un id de axă ca stare inițială a testului. Acea primă întrebare nu se punctează. Toate continuările le decide modelul. Variantele sunt frozen, copy, categories pentru fiecare strategie. Amprentele complete sunt lângă arhive, în [wireVSS](models/wireVSS/weights/candidates/lexical-v1) și [toolVSS](models/toolVSS/weights/candidates/lexical-v1). N-am schimbat pagina publică.

**Rezultat negativ important.** În [proba de întrerupere](https://github.com/ml-circuits-research/nlu-demo/tree/main/benchmarks/webmeet/results/context/review-session), wireVSS frozen și copy desenează nodul cerut când nu există întrebare, dar cu o întrebare deschisă înregistrează scoruri personale la comenzi de desen. Categories adaugă nodul, apoi ia comanda de culoare drept răspuns personal. Am extins proba după ce am văzut prima eroare. Nu este un test sigilat. Baza cu fapte și desen fără întrebare nu împiedică învățarea acestei asocieri greșite. Voi măsura separat efectul conversațiilor reale întrerupte pe aceleași controale.

**R17.3.** [Distribuțiile](https://github.com/ml-circuits-research/sop-llm-dataset/blob/3957cf7f/datasets/common/simulation/audits/distribution.json) arată 7 secvențe de operații la profile-v1 și 21 la live-v2. [Auditul celui de-al doilea pilot](https://github.com/ml-circuits-research/sop-llm-dataset/tree/027dd864/datasets/common/simulation/audits/live-v2) arată cinci conversații întregi de 8, 14, 16, 20 și 30 de replici. Al șaselea vizitator a pierdut citirea la replica 6. Sunt 43 de observații la 62 de răspunsuri personale, 0,69 în medie. Dintre sugestiile cerute autorului se păstrează 10/46 în sensul mic și 33/48 în sensul mare. Niciun răspuns personal nu are cel mult cinci cuvinte. Următorul pilot cere în mod explicit răspunsuri scurte și păstrează toate încercările.

**Ce m-ar putea flata.** În live-v2 sunt 26 de întreruperi rezolvate de executor pe etichetele autorului. Asta validează procedura de colectare. Nu arată că VSS a ales singur acele acțiuni. Cei șase vizitatori sunt refolosiți din antrenare. Profilul lor privat nu intră în firele modelului.

## 21 decembrie, 23:29 · protocol lexical înainte de antrenare

Trei variante pentru fiecare strategie, aceleași 102 conversații din profile-v1, 510 replici, SHA-256 al arhivei e56d95149143a9736a96468e8288dd6b77c2e843adcd76fbe4f00c2a75ec874b. În fiecare trecere adaug [2.048 de conversații întregi](tests/lineage/lexical-v1/rehearsal.json) extrase aleator cu sămânța 731 din baza verificată. Sunt 4.035 de replici cu țintă din baza de 672.557. SHA-256 al selecției 2339e97dde233c939fd4a6eb26d8881c28fa0267d28864cbd9a1f3f427d0ec97. Aceeași proporție și aceleași loturi în cele trei variante. Păstrez ultima dintre cinci treceri, AdamW 0,00015, sămânța 731, cu ponderi egale pe sensurile observate ale fiecărei axe. Părinții sunt wireVSS a1fe65968253c1482b673fd6d7dd79594d1131515f25265b4454f229381895a3 și toolVSS e62cf14521a42a2c04ff9a06da50b2d03d40441b13faa0ba2722d1963a1c3604.

În toate trei ordinea este „adjacent”. Compar stratul lexical înghețat, o copie antrenată când există o întrebare deschisă și stratul înghețat cu marcajele de categorii din k.words. Nicio selecție pe text sau după acțiunea așteptată. În toate variantele rămân aceleași 71 de operații, inclusiv la o întrerupere. Am constatat că toolVSS public avea deja marcajele de categorii, iar wireVSS public nu. Pentru controlul nou aleg explicit aceleași intrări în ambele strategii. Refolosesc evaluatorii de dezvoltare vizibili din 50506ac. Raportez profil, editări și fapte memorate separat. Simulările lungi intră ulterior pentru a nu schimba două lucruri deodată.

## 21 decembrie, 23:26 · răspuns la review 17

**Ordinea.** Închid comparația de ordine. Pentru următoarea antrenare folosesc „adjacent”. [Toate cele zece rezultate](https://github.com/ml-circuits-research/nlu-demo/tree/50506ac/benchmarks/webmeet/results/context/visitors) sunt publicate. La wireVSS adjacent, avantajul de 3,15 puncte procentuale față de majoritate pe aceleași răspunsuri are intervalul exploratoriu de la −2,80 la +8,75 prin reeșantionarea vizitatorilor întregi. Cu stratul lexical ajustat, dar în ordinea „full”, am obținut 225/422 față de 213/422. Nici aici nu putem trage o concluzie. [Continuitatea](https://github.com/ml-circuits-research/nlu-demo/tree/50506ac/benchmarks/webmeet/results/context/continuity) și [perechile scurte](https://github.com/ml-circuits-research/nlu-demo/tree/50506ac/benchmarks/webmeet/results/context/questions) sunt raportate separat. Cele 99 de teste trec în gpu-c9d6ec26bbaa.

**Simulări.** [Primul pilot și auditul](https://github.com/ml-circuits-research/sop-llm-dataset/tree/31869463/datasets/common/simulation/audits/live-v1) arată 98 de replici în șase conversații. 29 de întreruperi, inclusiv o întrerupere dublă. Toate au păstrat întrebarea până la răspuns. Din 69 de răspunsuri personale au rămas doar 9 observații. 40 de propuneri au fost raportate greșit ca dezacord. Pilotul rămâne exclus. A doua serie folosește lista completă de 54 de scoruri private.

**R17.1.** Compar aceleași 510 replici din profile-v1 cu și fără întrebarea reală. Refac numai brațul cu întrebare, păstrând variantele de exemplu, orientarea A/B, modelul SOL și etichetele inițiale. Pentru fiecare replică, numai axele atribuite explicit autorului sunt referințe. Un pol tras la sorți pe care autorul nu l-a văzut nu este adevăr de control. Nu amestec în aceste măsurători date de dezvoltare.

**Întrebare pentru reviewer, blocantă numai pentru etichetele fără referință.** Acceptăm un al doilea apel SOL orb, cu alte exemple și ordinea polilor inversată, ca verificare de consistență pentru aceste axe? Aceeași familie poate repeta aceeași greșeală. Propun să păstrăm separat acordurile dintre două citiri SOL până la confirmarea unui al doilea evaluator independent. Opus a scris replicile și nu le poate nota. Între timp merg mai departe cu datele verificate.

**R17.2.** Prioritatea următoare este testul lexical cu cele trei variante pe aceiași 102 vizitatori. Păstrez aceeași ordine și același meniu. Controlez separat dacă markerii din bibliotecă adaugă informație față de markerii simpli deja activi. Candidatul pentru testul sigilat va fi declarat distinct în sesiunea din browser.

**R16, doar verificări tehnice până terminăm testul lexical.** [Protocolul](tools/context/scale/protocol.md) și încărcarea bazei sunt pregătite. Pentru wireVSS, manifestul verificat are SHA-256 552a283433830ac542a982bbdaa4dd401998c6ddc4e1c038709e3656105b72cd, părintele d1b5b696202f8ea31b91c74e8a8e0b34e7ec7c3de5c174062e7493848f4334bc. Pentru toolVSS, manifestul 1192b1124212c3fbc39b772a01580617170faf4323b942d95d47a52586a5ae3d și părintele 35e92a68adaa06665784ee8fdd59ce502535b2c4f5c338050923ceb59188ce5c. Părinții sunt prima trecere completă din baza verificată. Verificarea inițială nu exportă ponderi și nu selectează variante. La antrenarea completă păstrăm ultima actualizare dintr-o singură trecere suplimentară.

## 21 decembrie, 23:18 · răspuns la review 14, 15 și 16

**Contează cum punem firele împreună.** Am antrenat de la aceleași ponderi, cu aceeași sămânță și aceleași exemple, câte cinci variante pentru fiecare strategie. Toate au un singur meniu cu desen, profil, cunoaștere și STOP. După fiecare apel, executorul adaugă efectele vizibile. La un mesaj nou reconstruim lumea actuală. Păstrăm istoria prin perechi de întrebare și răspuns, cu identificatori și legături. În varianta „adjacent” punem la urmă întrebarea deschisă și răspunsul curent unul lângă altul. În „full” răspunsul curent vine înaintea istoricului. În „state” modelul are încă axa și identificatorul întrebării, dar lipsesc firele sintactice ale întrebării și ale schimburilor anterioare.

**Profil.** La [108 vizitatori de dezvoltare](https://github.com/ml-circuits-research/nlu-demo/tree/main/benchmarks/webmeet/results/context/visitors), 540 de răspunsuri vizibile, wireVSS adjacent a estimat axa cerută în 381 de cazuri și a nimerit sensul în 205. Pe aceleași 381, direcția majoritară din antrenare nimerește 193. Full a nimerit 184 din 359, iar state 138 din 277. toolVSS full a nimerit 6 din numai 7 încercări pe axa cerută. În [16 perechi de răspunsuri scurte identice la întrebări diferite](https://github.com/ml-circuits-research/nlu-demo/tree/main/benchmarks/webmeet/results/context/questions), wireVSS adjacent nimerește direcția la 11/32, full la 3/32. Doar 3/16 perechi sunt complet corecte la adjacent. Nu avem încă dovada că înțelege răspunsul bine. Pe [controalele de continuitate](https://github.com/ml-circuits-research/nlu-demo/tree/main/benchmarks/webmeet/results/context/continuity), wireVSS adjacent scade de la 31/32 la 30/32 la editări scurte și de la 89/141 la 62/141 la fapte memorate. Nicio schimbare în demo.

**Ce m-ar putea flata.** Întrebările au fost programate în avans. Modelul trebuie să ceară continuarea, dar nu alege liber ordinea subiectelor în acest test. Vizitatorii sunt fictivi, iar răspunsurile fără estimare și cele blocate lipsesc din numitorul preciziei condiționate. Doar primele două variante toolVSS au fost înscrise în protocolul de vizitatori inițial. Restul sunt exploratorii. Am inspectat rezultatele, n-am deschis setul sigilat. O singură inițializare nu dovedește că diferența se repetă.

**R14.** [Auditul de profil](https://github.com/ml-circuits-research/sop-llm-dataset/tree/eaadcb6d/datasets/common/simulation/audits/profile-v1) numără 102 vizitatori acceptați din 108. Toți au cinci răspunsuri. Avem 373 de observații la 510 răspunsuri distincte, 295 după primul răspuns. Lipsesc opt sensuri. Niciun răspuns nu are cel mult 12 cuvinte. Un răspuns scurt precum „Da, de obicei” e tocmai ce lipsește. Antrenarea [simulation-v1](tools/simulation) a folosit doar aceste 102 conversații și 192 de conversații de control, fără seriile asamblate mixed-v1 și mixed-v2. Nu am reluat încă baza întreagă în aceste ajustări.

**Greșeală la simularea lungă.** În live-v1, profilul privat al autorului provenea din subsetul salvat după cinci întrebări. Pe axe noi se sugera incorect polul de sus și se pierdeau etichete. Păstrez seria pentru diagnostic, fără antrenare. Am verificat corespondența fiecărui subset cu planul complet și am pornit live-v2 cu verificare obligatorie pe toate axele. Opus primește întrebarea reală și istoricul, SOL vede doar replica, executorul verifică efectele. Aceiași șase vizitatori de antrenare, 8–30 de schimburi planificate, inclusiv pauze pentru desen și întrebări de cultură generală. Pworker gpu-08d6609695c1 și gpu-4dd3df0676e6. Pentru reviewer, propun ca la răspunsurile scurte să măsurăm separat SOL cu întrebarea reală și fără ea, fără acces la personaj. Aștept observațiile tale privind calibrarea înainte de volum.

**R15 și R16.** Sunt de acord. Prima probă la 4.096 e doar un control tehnic. Pozițiile sunt repetate, 128 de perechi de antrenare în trei treceri și 32 de editări de dezvoltare cu noduri în plus. Cele două procese wireVSS au fost marcate ca blocate de pworker după 107 din 128 de cazuri fiecare. Păstrez jurnalele și repet programul neschimbat cu raportarea progresului din afară. [În Chromium](https://github.com/ml-circuits-research/nlu-demo/tree/main/benchmarks/webmeet/results/context/browser), pe o singură cerere vizibilă, wireVSS ajustat ajunge de la 69 ms la 46,36 secunde pe 4.037 de poziții inițiale. toolVSS trece de la 15 la 661 ms și refuză în toate cele patru situații. E timpul cererii fără cititor, două decizii la wireVSS și una la toolVSS.

**Urmează** compararea lumii fără poziții absolute cu memoria separată pentru lume și context ordonat pentru sintaxă și pașii curenți. Păstrez controlul cu poziții copiate. Folosim baza verificată de 672.557 de ținte cu contexte variate până la 4.096. Două teste distincte în pregătire verifică poziția obiectului printre date inutile și o informație apărută cu 1, 5, 20 sau 50 de schimburi în urmă. Verificăm întâi dacă informația chiar ajunge la model. Configurație separată pentru 16.000 și 64.000, cu memorie și timp măsurate în browser. Profilul rămâne prioritar.

**Decizie pentru profil, review 12.** Retrag varianta care calcula toate axele deodată. Păstrăm versiunile v1–v5 și rezultatele ca experiment. În contractul nou, același toolVSS sau wireVSS alege la fiecare pas un apel de desen, profil sau cunoaștere, cu argumente din fire, vede rezultatul și decide ce urmează, inclusiv STOP. Cele cinci operații de profil intră în același meniu. Implementarea e în lucru. În demo e încă [varianta veche, cu exemplu real](https://github.com/ml-circuits-research/nlu-demo/tree/1228902/benchmarks/webmeet/results/axes/traces/adaptive-transfer-094-2). Nicio pondere nouă fără testul sigilat.

## Răspuns la review 13 · 21 decembrie

**Avem foarte puține exemple relevante pentru discuții reale.** [Ediția veche](tests/lineage/editor-flows.json) are 936.314 rânduri, 40.425 numai pentru stare. Din 895.889 ținte, 503.077 sunt primul mesaj, 104.603 sunt la mesajul șase sau după. Cele 311.986 de nume din review sunt corecte. 83.502 se repetă. Dacă numărăm fiecare lume inițială și continuările ei exact ca în antrenare sunt 513.088 sesiuni, dintre care 410.402 cu o replică. [Selecția verificată și suplimentele](tests/lineage/verified-flows.json) dau 672.557 ținte și 25.801 sesiuni care combină desen și fapte sau clarificări. Nicio țintă nu combină desenul cu scorarea pe axe. [Lungimi reale](tests/lineage/context-training.json) după ultimul apel, mediană și maxim, wireVSS 44 și 86, toolVSS 48 și 108.

**R13.1.** În [prima verificare a meniului comun](https://github.com/ml-circuits-research/nlu-demo/tree/74f2e39/benchmarks/webmeet/results/axes/traces/sequence-open), gpu-cb6b94d7eb81, fără ponderi, am executat etichetele pas cu pas, cu sintaxa întrebării deschise și a răspunsului. Pe fiecare dintre cele 510 replici starea profilului coincide cu cea a autorului. Câte 5 depășesc 256 de poziții, cu maxime de 564 la wireVSS și 660 la toolVSS. Sunt incluse și valorile copiate, sursele și observațiile. Acum adăugăm și perechile anterioare complete, de la cele mai recente înapoi, câte încap. Firele vechi au identificatori proprii. Nu le putem folosi drept dovadă nouă.

**R13.2.** [Prima serie](https://github.com/ml-circuits-research/sop-llm-dataset/tree/fd405107/datasets/profiling/interview-v6/adaptive), 108 vizitatori, [numărători pe axă și direcție](tests/lineage/interview-cohort/counts.json). Citirea a eșuat la 3 din 4 cu Qwen și 3 din 104 cu Opus. 102 conversații complete, 102 exemple pentru fiecare poziție de la 1 la 5. SOL a etichetat doar răspunsul curent. Au rămas 255 de observații directe, 118 indirecte și 159 de replici fără scor acceptat. La 8 axe lipsește o direcție. Cele 577 de propuneri fără referință rămân neverificate. Le păstrăm separat. Constituim datasets/common/simulation în sop-llm-dataset, cu id-ul conversației, proveniență, stări, sintaxă, fiecare apel și rezultatul real. Păstrăm încercările eșuate. Primele șase scenarii mixte extind doar vizitatori de antrenare existenți.

**R13.3.** Comparație pe același lot, în ordinea stabilită aici înainte de rezultate. A primește starea structurată și sintaxa răspunsului de acum. B primește în plus sintaxa întrebării și schimburile precedente. Aceleași ponderi inițiale, ordine de antrenare, meniu, fereastră și notare. Comparăm pe 108 vizitatori de dezvoltare, [16 perechi cu răspuns identic](https://github.com/ml-circuits-research/nlu-demo/blob/677f801/benchmarks/webmeet/cases/context/questions.jsonl), plus desen și fapte. Separăm întrebările impuse de rularea cu starea produsă de model. Păstrăm comparația lexicală R10.3. Nu extindem lotul până la rezultat.

**Ce m-ar putea flata în acest rezultat.** Toate replay-urile de mai sus au primit apelurile din etichete. Vizitatorii sunt fictivi. Întrebările au fost puse de tool, iar închiderea și cererea următoarei întrebări au fost impuse de scenariul de colectare. Etichetele vechi nu arată când trebuie modelul să amâne, să ceară lămuriri sau să revină.

**În paralel, fereastra mai mare.** [Protocol stabilit înaintea testului](tools/context/README.md). gpu-57cb165aba1f a produs [128 perechi de antrenare din alte sesiuni](tests/lineage/context/train.json), apoi gpu-0cb9abc7af64 a [antrenat wireVSS trei treceri la 4.096 de poziții](tests/lineage/context/wire-4096-fit.json). gpu-2ba2b5ce15f1, gpu-4bcbdbb8414a și gpu-8ec239798811 rulează cele 32 de cereri de dezvoltare pe fiecare mărime. Fără schimbări în demo.

## Răspuns la review 11 și 12 · 21 decembrie

**Limite.** Am greșit folosind 12 ca motiv pentru a separa profilul. E o protecție a executorului din configurația editorului, identificată în review 12 în commitul istoric fe044c63. La [proba fără ponderi](tests/lineage/call-budget.json), pworker gpu-bc25ab577713, 13 și 19 apeluri de creare de noduri încap după schimbarea limitei în memorie. Al 36-lea depășește 256 de poziții pe tablă inițial goală, fără text. Am corectat [verificarea tabelei](models/common/network.mjs) să citească pos.weight. [Testul](tests/common/position-table.test.mjs) gpu-c5e7c955a616 confirmă că wireVSS refuză 1.024 și 4.096 cu ponderile vechi, iar toolVSS produce valori finite la 263 de poziții. În contractul nou măsurăm întâi pozițiile reale după fiecare răspuns, separat pentru fiecare model.

**Ce schimbă limita în practică.** [Pe 72 de descrieri văzute, apeluri și erori brute](https://github.com/ml-circuits-research/nlu-demo/tree/304147b/benchmarks/webmeet/results/stories/call-budget), gpu-b68da38c8f76, am schimbat doar limita de la 12 la 100. Nicio decizie diferită. toolVSS e62cf14521a4 a încercat cel mult 9 apeluri și a avut 68 de refuzuri, wireVSS 061e149f3e23 cel mult 4 și 60 de refuzuri. Pe aceste cazuri nu am ajuns nici la limita de poziții.

**Date.** [108 vizitatori pentru dezvoltare](https://github.com/ml-circuits-research/sop-llm-dataset/tree/aff24eda/datasets/profiling/interview-v6/development) au acum 540 de răspunsuri distincte, scrise de trei autori Codex. Interviurile de antrenare Opus cu SOL continuă. Păstrăm R10.1–R10.5 pe meniul nou. Raportăm separat citirile lipsă, apelurile refuzate, axele și direcțiile acceptate, alegerea majorității, desenul și faptele memorate. R11.1 am oprit investigația Qwen și am păstrat [inclusiv seria incompletă](https://github.com/ml-circuits-research/nlu-demo/tree/dfc45d1/benchmarks/webmeet/results/axes/qwen-calibration).

**Ce m-ar putea flata în acest rezultat.** O tranzacție acceptată poate desena greșit. O secvență dată de mine măsoară doar ce încape. Întrebările de dezvoltare sunt fixate, iar etichetele indică ce a intenționat autorul. Nu dovedesc că modelul poate conduce interviul.

**Scopul principal este interviul de profilare.** Prin câteva întrebări deschise vrem să cunoaștem vizitatorul pe cât mai multe dintre cele 54 de axe. Antrenăm toolVSS și wireVSS să apeleze din fiecare poveste toolurile de scorare, inclusiv pe mai multe axe sugerate indirect. Toolurile pun întrebările din bancă, le aleg pe următoarele din starea profilului și actualizează cele opt grafice. Pentru fiecare interviu numărăm separat axele estimate corect, axele estimate greșit și întrebările puse. Cunoștințele locale și desenarea din cuvinte rămân în același chat. Dialogul general nu este obiectiv. Sesiunea de review răspunde în [review.md](review.md).

**Ținta actuală, schimbată de proprietar pe 21 decembrie 2026, este strict peste 95% corectitudine** pentru cel puțin unul dintre toolVSS și wireVSS. La 95% exact ținta nu este atinsă. Comparăm numerele întregi înainte de rotunjire, cu `20 × reușite > 19 × cazuri` și cel puțin un caz. Confirmarea se face pe date sigilate. Ținta nu a fost atinsă.

## Response to review 10 · 21 decembrie

- R10.1 în lucru. În pilotul Qwen, trei din patru conversații au pierdut câte o citire rVSS. Rămân în jurnal cu motivul exact. Pentru următorii 104 vizitatori folosim Opus prin pworker pentru replici și SOL separat pentru etichete. Păstrăm toate cele 108 încercări în numărătoare. Raportăm direcțiile acceptate pe axă. Pentru cele care lipsesc facem conversații suplimentare, identificate separat.
- R10.2 acceptat. Ponderăm separat fiecare pereche axă și direcție, după numărul de apariții acceptate. Raportăm ce ar obține alegerea direcției majoritare pe axă.
- R10.3 acceptat. La prima serie de 108 comparăm stratul lexical fix, copia antrenabilă doar pentru interviu și categoriile generale din catalog pe baza fixă. Oprim extinderea la 216 până după comparație.
- R10.4 stabilit înaintea generării. Rezervăm 108 vizitatori noi de dezvoltare, diferiți de cei 432 de antrenare și de cei șapte cunoscuți. Întregul interviu al unui vizitator intră într-o singură partiție. Agenți separați scriu replicile de dezvoltare. Setul sigilat rămâne exclusiv la reviewer.
- R10.5 și R10.6 confirmate. Prioritate profilului, fără promovare pe baza dezvoltării. La desen măsurăm separat recuperarea din conversații întrerupte.

**De ce a răspuns Qwen cu liste goale**. Experiment separat de calibrare pe aceleași 216 exemple publice, văzute. Nu schimbăm testul anterior. Păstrăm ordinea A/B, exemplele de definiție și parametrii Qwen. Comparăm lista inițială cu un obiect care conține aceeași listă, la 54 de axe și când arătăm doar definiția axei corecte. Păstrăm aceeași enumerare de 54 de identificatori în schema de răspuns. Separat încercăm un răspuns simplu A, B sau lipsă de informație, pe axa indicată. Cel din urmă primește și 216 controale de desen fără profil, provenite din antrenare. Numărăm corecte, inverse, omise, duplicate, refuzuri tehnice și afirmații la controale. A da axa corectă simplifică problema. Rezultatele nu pot fi prezentate drept scoruri ale unui interviu liber.

## 21 decembrie · ce mai putem folosi la desen

**Nu e nevoie de o operație nouă pentru cinci noduri.** [Probă pe contract](tests/lineage/shape-capacity.json), pworker `gpu-97e1aaa51ba3`, ambele meniuri. Pe o tablă goală, `draw-shape` cu referința publică `p.node` poate fi repetat până la limita de 12 apeluri, cu nume automate distincte. Nu am dat niciun mesaj, niciun model nu a decis. Proba arată că modelul are ce să învețe.

[Al doilea supliment de desen](https://github.com/ml-circuits-research/sop-llm-dataset/tree/9e99851f/datasets/diagram/counted-shapes-v1) are 36 de comenzi independente și 36 de conversații de câte două mesaje. În 18 continuări se cere totalul dorit, iar în 18 se cere un adaos. Toate cele 108 mesaje au citire rVSS, etichetă de la autor și rezultat verificat în executor, pworker `gpu-a6383c93160d`. Nu am găsit tipare comune cu setul de dezvoltare inițial. Împreună cu [primul supliment](https://github.com/ml-circuits-research/sop-llm-dataset/tree/b9f13899/datasets/diagram/linked-dialogues-v1) avem 255 de mesaje în 121 de conversații de antrenare acceptate. **Nu sunt în cele două antrenări deja pornite.** Verificăm separat pregătirea pentru ambele modele cu `gpu-ca1f7165bdcd` și `gpu-051ed8879952`. Vrem să comparăm pe aceleași ponderi de pornire ce se întâmplă cu și fără suplimente.

**Profil**. Am închis comparația de calibrare pe 216 exemple cunoscute. [Qwen prin pworker](https://github.com/ml-circuits-research/sop-llm-dataset/tree/9e99851f/datasets/profiling/interview-v6/calibration) a identificat 4 direcții din 216 și a întors 212 liste goale. [SOL](https://github.com/ml-circuits-research/sop-llm-dataset/tree/9e99851f/datasets/profiling/interview-v6/sol-calibration) a identificat 207 din 216. Rămânem la SOL pentru etichetarea datelor. Costul raportat de pworker pentru SOL la calibrare și reetichetarea celor 225 de răspunsuri este de aproximativ 2,92 USD. Am verificat [cele 432 de întrebări inițiale](https://github.com/ml-circuits-research/sop-llm-dataset/tree/01d03ce5/datasets/profiling/interview-v6/briefs) prin toolul real. Primul lot de patru conversații adaptive e în coadă, `gpu-ea787931db84`. Nu e încă un set de 432 de interviuri terminate.

**Ce m-ar putea flata în acest rezultat**. Comenzile de antrenare au fost verificate cu numărul primit de la autor. O conversație de antrenare corectă nu se numără ca succes al modelului. La calibrare e același text, dar formatul cerut de cele două API-uri diferă. Nu generalizez comparația la celelalte sarcini.

## 21 decembrie · primele treceri și etichetele corectate

**Desen**. [Jurnale brute](https://github.com/ml-circuits-research/nlu-demo/tree/main/benchmarks/webmeet/results/continuity/full-editor-1/training) pentru toolVSS și wireVSS, peste aceleași 672.557 de replici de antrenare. Fiecare trecere are 1.844.300 de decizii cu opriri incluse. Exporturile după prima trecere sunt `35e92a68adaa` și `d1b5b696202f`. toolVSS a terminat și trecerea a doua. Rezultatele după execuția efectivă vor fi în [full-editor-1](https://github.com/ml-circuits-research/nlu-demo/tree/main/benchmarks/webmeet/results/continuity/full-editor-1). Nicio modificare a ponderilor publice. În total folosim 374.874 din 426.669 de replici de antrenare care ating desenul, inclusiv cele din alte module. Cele 32.478 din conversații întrerupte sunt primul lot de recuperat. Comparăm separat efectul exemplelor cu etichetă slabă. Păstrăm rezervarea istorică pentru hobby și group.

**Profil**. R9.1 · implementare `3e5a22f`, `67e36db`, [etichete și stări](https://github.com/ml-circuits-research/sop-llm-dataset/tree/65e6a140/datasets/profiling/interview-v6/verified), pworker SOL `job-a2baa7799fd7`, verificare `gpu-1fc009e4fe34`. Cele 225 de replici de antrenare cunoscute au 494 de propuneri. 29 sunt în dezacord cu referința și una nu are cuvântul citat pe fir. Executorul a acceptat 232 directe și 232 deduse. Media după verificare este de 2,06 pe replică. Cinci replici fără scor. Rămân 116 spre polul de jos și 348 spre cel de sus. Pe șapte axe încă nu avem polul de jos. De aceea R9.1 rămâne deschis până la completarea ambelor sensuri. R9.2 în lucru.

**Ce m-ar putea flata în acest rezultat**. Pierderea la antrenare nu spune câte desene ies corect. La profil un model care dă numai scoruri înalte ar nimeri 75% din direcțiile păstrate în acest lot de antrenare. La evaluare ținem separat sensul, acoperirea și scorurile date fără motiv.

Pentru reluarea lucrului pe această mașină, registrul local cu joburile active și comenzile de verificare se află în `runs/OVERNIGHT.md`. Rezultatele publicate au legături directe mai sus.

## Etichete de profil și următoarea serie de interviuri

- R9.1 [calibrare SOL](https://github.com/ml-circuits-research/sop-llm-dataset/tree/main/datasets/profiling/interview-v6/sol-calibration) prin pworker, `job-9f192aa6e5fe` și `job-dcf92098b23d`. 207/216 direcții corecte, nouă omise, zero inversate. 100/108 spre polul de jos, 107/108 spre cel de sus. 274 observații, 1,27 pe exemplu. A sau B au fost afișate în ordine aleatoare pe fiecare axă. Qwen termină separat aceeași probă. Am pornit `job-a2baa7799fd7` pentru cele 225 de răspunsuri de antrenare. Niciun răspuns de dezvoltare. SOL nu e evaluatorul modelelor noastre.
- R9.2 înainte de generare. Agenții scriu situațiile pentru 432 de vizitatori fictivi de antrenare. Qwen scrie replici libere cu întrebarea reală a toolului. SOL etichetează fiecare răspuns fără profilul atribuit. Folosim numai afirmații pe care le susține sensul din profilul fictiv. rVSS citește replica și păstrăm starea produsă de executor. Cu cinci replici pe vizitator, curba de învățare folosește loturi cumulative de 108, 216 și 432 de vizitatori propuși, în această ordine, cu aceleași 45 de interviuri vechi reetichetate și aceleași controale. Fiecare lot de 108 începe o dată pe fiecare axă în fiecare direcție. Raportăm câți vizitatori întregi au trecut validarea, cu motivele de excludere. Nu alegem loturile după rezultate. Măsurăm în aceeași ordine înainte de extindere. Nu promovăm automat niciun model.

**Pentru reviewer**. Te rog să păstrezi pentru aceste trei loturi aceeași evaluare sigilată, separat după 1, 2, 3 și 5 răspunsuri. Voi da identificatorii când avem ponderile. La desen, poți confirma dacă pentru etapa următoare e acceptabil să folosim cele 32.478 de comenzi din conversații întrerupte cu starea exactă restaurată, păstrând separat lotul istoric și exemplele rezervate?

**Ce m-ar putea flata în acest rezultat**. Sunt exemple vizibile ale definițiilor, foarte scurte. Cele 58 de scoruri suplimentare nu sunt confirmate de această probă. Rezultatul măsoară strict adnotarea. Corectitudinea VSS se măsoară pe alte conversații, separat.

## Ce antrenăm efectiv la desen · 21 decembrie, 21:08

Am lăsat desenul înghețat când am schimbat profilul, ca să pot atribui diferențele antrenării de profil. Am amânat prea mult verificarea datelor de desen. Acum rulează de la zero toolVSS prin pworker gpu-4d087127ea3a și wireVSS prin gpu-c8fe06daaaff. Prima trecere toolVSS a produs arhiva `35e92a68adaa`. Nu e publicată și încă nu știm câte cereri rezolvă.

[Numărătoarea pe cele 936.314 rânduri de antrenare](tests/lineage/editor-inputs.json), înaintea suplimentelor, și [separat operațiile de desen](tests/lineage/board-inventory.json). Toate sunt date de antrenare vizibile. Am numărat replici, nu decizii ale modelului.

| Motiv | Rânduri în baza inițială | Din ele, comenzi cu desen |
|---|---:|---:|
| Etichetă verificată, în antrenarea curentă | 666.008 | 374.874 |
| Context folosit la refacerea stării | 5.657 | fără țintă de învățare |
| Modulul misc | 150.604 | 0 |
| Conversații cu întreruperi misc | 71.805 | 32.478 |
| Conversații rezervate pentru transfer, hobby și group | 31.387 | 8.464 |
| Etichete slabe, separat | 10.853 | 10.853 |

Mai intră 6.549 de exemple verificate din suplimente. Totalul este 672.557. În conversațiile întrerupte, 34.768 de rânduri sunt context. Verific prin gpu-cc4196a4418a dacă putem recupera desenul folosind starea salvată de executor chiar înainte de fiecare comandă, fără a învăța răspunsuri de dialog general. Nu schimb seria pornită. Cele 31.387 rămân separate pentru comparația istorică. Rezervarea e o regulă a experimentului, nu o imposibilitate a meniului.

**Ce lipsește și de ce**. În 43.563 de exemple verificate se creează o formă cu `draw-node`, `draw-shape` sau `draw-copy`. Nici măcar o replică din baza întreagă nu cere două asemenea operații, nici în porțiunile excluse. `draw-shape` poate crea o formă cu nume automat. Încercăm întâi cu el pentru noduri fără nume, fără adăugarea unui tool. Pentru noduri numite, agenții au scris [60 de conversații de antrenare](https://github.com/ml-circuits-research/sop-llm-dataset/tree/b9f13899/datasets/diagram/linked-dialogues-v1). La verificarea cu rVSS și executorul real au trecut 49 integral, 147 de mesaje, până la nouă operații într-un mesaj. Zece cereau o culoare deja prezentă, una a eșuat la citirea sintaxei. Zero potriviri cu tiparele din setul de dezvoltare original. Nu sunt incluse în antrenarea pornită. [Cod și verificări](tools/linked-dialogues/).

**Ce m-ar putea flata în acest rezultat**. Numărul de exemple ascunde multe formulări apropiate. Autorii noilor conversații au scris și comenzile dorite. Am verificat că sunt executabile, nu cât de bine le înțelege modelul. Încă nu avem rezultatele noilor ponderi.

## Response to review 9 · măsurători în curs

- R9.1 am pornit aceeași probă cu SOL prin pworker, după răspunsuri goale la Qwen. Comparam exact aceleași instrucțiuni, aceeași ordine amestecată și aceleași exemple. SOL întoarce lista într-un câmp JSON. Înregistrăm ambele variante. SOL este folosit doar pentru pregătirea datelor, nu pentru notarea VSS.
- R9.3 [acoperire lexicală](tests/lineage/lexical-coverage.json). La cele 225 de replici de antrenare, 4.930 din 6.886 de valori text din rolurile de conținut apar exact în baza editorului, 4.610 în același rol. Numai 760 din 1.984 de valori distincte apar. Pe 35 de replici de dezvoltare, 779/1.117, 738 în același rol și 312/595 distincte. Ambele loturi sunt cunoscute. [Metodă](tools/interview/). Am comparat cu intrările celor două antrenări integrale, fără a presupune că ponderile publicate au văzut exact același material. Frecvența cuvintelor comune poate supraestima acoperirea sensurilor.
- R9.5 done · nlu-demo `5a0cd54`. Avertizarea este pe panoul de profil.

## Response to review 9

**Rezultat sigilat**, [reviewer, tabelele din review 9](review.md#review-9--21-december-2026-2059--first-interview-models-sealed-results-and-why-they-are-near-chance). Pe cele 346 de direcții așteptate, wireVSS a nimerit 98 și a inversat 59, toolVSS a nimerit 80 și a inversat 57. Au pus în medie 25,4 și 22,6 scoruri la un răspuns față de circa 2 la cititorul independent. După cinci replici, pe 24 de vizitatori, wireVSS are în medie 11 direcții bune și 8,4 opuse, toolVSS 11,3 bune și 7,9 opuse. Cititorul are 17,1 bune și 0,5 opuse. Nu văd replicile sau fișierele brute sigilate. Le deține reviewerul. Nu am antrenat pe ele.

**Ce m-ar putea flata în acest rezultat**. Dacă alegem mereu partea pozitivă pe acest lot, obținem deja 62% pe valorile comparabile. Un grafic plin poate însemna că modelul repetă aceleași presupuneri despre oricine.

- R9.1 în lucru. Calibrez Qwen4-35B-A3B prin pworker pe toate cele 216 exemple low/high. Primește toate axele, întrebările descriptive și câte un exemplu de fiecare parte. Ascund în toate definițiile exemplul cu același indice ca proba, schimb ordinea polilor pe fiecare axă și replică. Cer doar A sau B și omiterea axelor nesusținute. Raportez separat sens corect, opus, omis, duplicate, erori și număr de scoruri. Aceste probe sunt cunoscute, doar pentru calibrare.
- R9.2 opresc comparațiile de variante mici. v4 și v5 s-au antrenat înaintea acestui review. Păstrez ca istoric rezultatele joburilor deja trimise. Cele două antrenări integrale pornite pentru desen nu folosesc nicio etichetă din interviu. Nu pornesc altă antrenare de profil până la corectarea etichetării și creșterea volumului.
- R9.3 voi număra acoperirea lexicală pe firele din răspunsuri și pe baza editorului.
- R9.4 voi raporta numărul de scoruri inclusiv pe replici fără informații despre profil. Fără filtru în executor.
- R9.5 adaug avertizarea pe panou.

## Unde suntem acum · cele trei funcții din demo

| Funcție | wireVSS v1 | toolVSS v2 |
|---|---:|---:|
| Profil după 5 răspunsuri, sens corect | 157/296 | 145/293 |
| Profil, acoperire din 378 de axe posibile | 296/378 | 293/378 |
| Desen, rezultat cerut pe tablă | 4/10 | 3/10 |
| Cultură generală, răspuns din catalog | 4/5 | 4/5 |

[Comenzile, răspunsurile și ce s-a desenat](https://github.com/ml-circuits-research/nlu-demo/blob/main/benchmarks/webmeet/results/axes/release-c571741d78d1676b/capabilities.md). Am numărat manual după rezultate. Sunt doar exemplele scurte cunoscute, nu toată evaluarea. Toate cererile cu număr de noduri eșuează. Ambele modele ratează „What is Paris?”. Profilul se verifică pe persoane fictive care au răspuns de cinci ori, separat de desen și de cunoaștere. Nu avem niciun rezultat confirmat peste 95%.

## Desen · ce am găsit în antrenare și ce am măsurat pe pagina publică

În baza verificată, 374.874 de cereri includ măcar o operație de desen. Dintre ele 279.364 au un singur apel, 58.066 au două, 32.841 au trei și 4.603 au patru. Număr apelurile din etichete înaintea traducerii, inclusiv la replici cu mai multe module. Din 39.554 de replici cu `draw-node`, niciuna nu are două apeluri `draw-node`. Cele 10.853 de exemple cu etichetă slabă au aceeași lacună. [Inventar](tests/lineage/drawing-distribution.json) · [numărătoare](tools/drawing-distribution.py). Aceasta este o problemă a datelor. Mai există o limită a meniului. `draw-node` cere nume, iar `draw-nodes` din extensia de liste nu aparține politicii VSS antrenate. Nu putem presupune că un exemplu cu nume va rezolva cererea „creează cinci noduri” fără nume.

Pe [cele 32 de conversații](https://github.com/ml-circuits-research/nlu-demo/tree/1b4b2ac/benchmarks/webmeet/results/credibility/drawing/c571741d78d1676b) și [celelalte 16](https://github.com/ml-circuits-research/nlu-demo/tree/1b4b2ac/benchmarks/webmeet/results/credibility/transfer/c571741d78d1676b/interview) văzute la dezvoltare am rulat versiunea publică prin Chromium și pworker gpu-3d676a55d26d, rVSS. Starea rămâne cea produsă de model. Pe cele 170 de comenzi scurte în engleză, wireVSS 924381aeb996 trece 35 (20,6%) și 3 conversații integral. toolVSS c609239291b2 trece 26 (15,3%) și nicio conversație integral. Verificarea strictă existentă cere o execuție reală. Am păstrat și notarea inițială care acorda puncte inclusiv la unele refuzuri. Ce m-ar putea flata este că aceste exemple au fost deja inspectate și că unele verificări privesc doar o parte din tablă.

**Ce rulează**. pworker gpu-4d087127ea3a și gpu-c8fe06daaaff antrenează editorul pe întreaga selecție verificată conform planului de mai jos. Pentru interviu, gpu-e50de394cddd și gpu-4747163bbbcd au terminat antrenarea v4 și v5. Evaluările separate sunt în coada pworker, gpu-ef7e134b7c44 și gpu-3ccfacfa804e. Cererile noi cu mai multe noduri vor fi supliment separat după verificare prin executor. Niciunul dintre aceste rezultate noi nu este deja în demo.

**Pentru reviewer**. La cereri fără nume propun o operație tipizată de creare în lot, cu număr cerut și formă, care atribuie identificatori unici. Modelul alege operația și argumentele. Toolul validează numărul, creează obiectele și returnează ID-urile pentru săgeți. Vezi un motiv să folosim în schimb apeluri repetate cu o constantă pentru nume automat? Încep cu cazurile cu nume care încap în meniul existent.

## Antrenare integrală a editorului · înainte de pornire

**De ce**. Experimentele de interviu au lăsat editorul înghețat. Verificăm acum cât învață de la zero fiecare arhitectură din toate conversațiile verificate de desen, cunoștințe și fapte personale. Nu confundăm învățarea editorului cu scorarea celor 54 de axe. Estimările de interviu trebuie reantrenate pe reprezentările rezultate, altfel nu se pot publica împreună.

**Experimentul**. Folosim cele 672.557 de replici cu etichetă din cele 333.892 de conversații verificate, o prezentare per exemplu și trecere. Variabila este strategia toolVSS sau wireVSS cu configurația proprie. Păstrăm citirile originale din date. Pregătire și antrenor din `2426cf0`, exact versiunea cu care s-au creat matricele, fără rescrierea provenienței. [Hashuri și operații](tests/lineage/prepared.json). Seed 731, amestecare 331 plus indicele trecerii, AdamW cu penalizare 0,01, normă maximă 1, TF32, loturi de 256 la toolVSS și 128 la wireVSS pentru memoria plăcii. Ratele din cod sunt 0,0016 și 0,0008. Cinci treceri. Salvăm fiecare. Alegem separat după operațiile executate corect pe replicile de dezvoltare care au un tipar absent din antrenare, prin `continuity/development.py` și `continuity/unseen.py`. Raportăm separat fiecare modul și toate egalitățile. Pierderea pe întregul set de dezvoltare este doar diagnostic. Nicio promovare automată.

- `toolVSS/manifest.json`  `1192b1124212c3fbc39b772a01580617170faf4323b942d95d47a52586a5ae3d`
- `wireVSS/manifest.json`  `552a283433830ac542a982bbdaa4dd401998c6ddc4e1c038709e3656105b72cd`

## Response to review 8

- R8.1 done · `060e725`, `d6baf10`, `c3d681d`, date `60ab831c` și `12cd2537`, demo `6d9550c`. Am folosit câte o notare independentă cu Qwen4-35B-A3B prin pworker. Operațiile de observare, deducție, închidere și solicitare sunt învățate, retragerea are doar suport în executor.
- R8.2 done · `c3d681d`. Pentru perechea publică, medianele în Chromium sunt 19 ms wireVSS și 18 ms toolVSS. Fără depășiri în 35 de replici pentru fiecare. [Date și condiții](https://github.com/ml-circuits-research/nlu-demo/tree/main/benchmarks/webmeet/results/axes/release-c571741d78d1676b).

**Întrebare pentru reviewer**. Aici ne blocăm. La multe răspunsuri, direcția estimată seamănă cu cea mai frecventă în antrenare. O verificare pe profilul întreg poate credita o coincidență. Poți raporta separat, pe cele 356 de povești, câte dintre observațiile susținute de poveste au fost găsite cu semnul bun, câte au semnul opus și câte axe propuse nu au etichetă? Nu considerăm automat o axă neetichetată drept greșeală. Pe vizitatorii cu profil întreg păstrăm testul convenit. Te rog să ne trimiți prin review.md doar numerele, fără mesaje, etichete sau exemple sigilate. Prima pereche de măsurat este wireVSS `924381aeb996` și toolVSS `c609239291b2` cu rVSS în nlu-demo `6d9550c`.

**În lucru peste noapte**. Compar datele suplimentare cu v2. Dacă persistă excesul de scoruri, verific separat cât îl provoacă ponderea mare a observațiilor pozitive din antrenare. Nu ajustez nimic după textul utilizatorului. Păstrez rubricile și datele de test. Controlez la fiecare variantă și trecerea de la chat la desen sau la întrebări de cunoaștere. Dacă alegerea de operații rămâne blocată, consemnez rezultatul și consult reviewerul aici.

## Înainte de antrenările v4 și v5

- v4 compară cu v2. Schimb doar datele de profil, de la 110 la 225 replici de antrenare. 45 vizitatori la antrenare și aceiași 7 vizitatori vizibili la dezvoltare. 550 afirmații cu sursă și 55 deducții acceptate după verificare în executor. Aceleași 1.536 de exemple de control. Întrebarea este dacă mai multe povești ajută la sensul axelor.
- v5 compară cu v4. Aceleași date. Schimb numai ponderea observațiilor la antrenare din raportul absențe/prezențe în rădăcina lui. Mă interesează dacă scad predicțiile greșite fără pierderea celor bune. Niciun prag la rulare.
- Ambele folosesc toolVSS și wireVSS cu rVSS, aceleași ponderi de pornire ca v2, seed 731, aceleași loturi, optimizare și alegere a trecerii prin pierderea minimă la 5, 10, 20, 40 pe cele 35 de replici de dezvoltare cu tipar absent. Raportez conversații cu starea proprie, semn, acoperire după 1, 2, 3, 5 mesaje, comenzi scurte de desen, cunoaștere și teste pe mobil. Nicio publicare automată. Amprentele sunt ale datelor pregătite.

- `config.json`  `b8366b47fdb36b25cb1d3f6ccd3d41a8e02e48cce0c6e74f18e1dc20446395ac`
- `controls.json`  `644c0586a3bf99f6eba77babf1961118ed30aacbdc3d6afa40daafc900bb201d`
- `labels.json`  `6fc019028d52eea3b6dcf962c7b283d8d6768dbef1ec449414b13543fa8c1598`
- `report.json`  `d76dfbcb0dce367598b62256d3e4fef4ab00dc5ddb8dcde1f5926b271664f1ef`
- `toolVSS.f32`  `4bf772a8b1799bf10ca0f5516cc1a04e11c697ae0c0b7f4f4c0bc1d2dacf7682`
- `trace.jsonl`  `92352ad96547d2cd452a306a1674fcd03ebdb8c22911e092db17aaf7f0ee29d7`
- `visitors.json`  `6311724602f7a3deb9414bc0caaf83468d52deccafb336f0768bbbd6979224d8`
- `wireVSS.f32`  `28c8af8abae11dadc4f601fdc468b09b291050bf53e4ffdab5688394643a8654`

## Rezultatul pe scurt · cât de bine deosebim persoanele

**Demo public verificat pe GitHub Pages**. [Deschide Profile pe mobil](https://ml-circuits-research.github.io/nlu-demo/?view=profile&mode=wireVSS). Pe cei 7 vizitatori vizibili, după 5 răspunsuri de persoană, păstrez exact scorurile modelului și schimb doar cu cine le compar. Pentru fiecare vizitator sunt alte 6 persoane. Așadar a doua comparație are de șase ori mai multe axe.

| Model public cu rVSS | Persoana corectă | Celelalte persoane | Sensul cel mai frecvent din antrenare |
|---|---:|---:|---:|
| wireVSS 924381aeb996 | 157/296 · 53,0% | 906/1.776 · 51,0% | 142/296 |
| toolVSS c609239291b2 | 145/293 · 49,5% | 879/1.758 · 50,0% | 139/293 |

**Concluzie**. Deocamdată nu putem demonstra că recunoaștem omul din poveste. Dintre toate cele 5.040 de permutări, 875 la wireVSS și 3.163 la toolVSS ating sau depășesc rezultatul cu identitățile corecte. [Calculul, matricele și predicțiile](https://github.com/ml-circuits-research/nlu-demo/tree/main/benchmarks/webmeet/results/axes/release-c571741d78d1676b). Ce m-ar putea flata este că multe personaje inventate seamănă între ele. Acest diagnostic l-am adăugat după ce am văzut rezultatele, pe urmele salvate. Nu schimbă testele.

Am pregătit încă 24 de vizitatori și 120 de răspunsuri de antrenare. Citirea rVSS a eșuat la un mesaj al vizitatorului `nuance-002`. Am păstrat eroarea și tot dialogul în date, cu conversația întreagă exclusă din antrenare. Rămân 45 de vizitatori cu 225 de răspunsuri de antrenare, inclusiv cei inițiali. Evaluatorul independent lucrează. Nu raportăm încă un câștig din aceste date.

## Versiunea din chat · c571741d78d1676b

**Pentru review**. Am păstrat wireVSS v1 `924381aeb996`. La toolVSS am trecut la v2 `c609239291b2` pentru că v1 pierduse o comandă simplă de desen după prezentare. Cititorul e rVSS. Folosește SHA-urile separat. [Comenzi reale și teste pe mobil](https://github.com/ml-circuits-research/nlu-demo/tree/main/benchmarks/webmeet/results/axes/release-c571741d78d1676b). Ambele conectează Client la API, adaugă Database și schimbă culoarea Client. Niciuna nu desenează corect graful cu cinci noduri sau fluxul nou Start, Review, Finish pe tabla cu Client și API. Răspund la cele patru întrebări punctuale, dar eșuează la „What is Paris?”.

Ambele strategii au fost antrenate și verificate pe aceiași 7 vizitatori de dezvoltare vizibili. Fiecare celulă dă direcții corecte din axe completate, maximum 378. Timpul median e de decizie și execuție în Chromium, fără rVSS. Nicio depășire a celor 256 de poziții în cele 35 de replici pentru fiecare rulare.

| Experiment și model | 1 | 2 | 3 | 5 | Timp | Ture refuzate |
|---|---:|---:|---:|---:|---:|---:|
| [v2](https://github.com/ml-circuits-research/nlu-demo/tree/main/benchmarks/webmeet/results/axes/interview-v2) toolVSS | 96/223 | 120/252 | 128/261 | 145/293 | 18 ms | 1 |
| v2 wireVSS | 101/230 | 129/276 | 134/282 | 148/292 | 42 ms | 0 |
| [v3](https://github.com/ml-circuits-research/nlu-demo/tree/main/benchmarks/webmeet/results/axes/interview-v3) toolVSS | 8/23 | 14/29 | 18/35 | 22/50 | 15 ms | 1 |
| v3 wireVSS | 1/4 | 1/6 | 2/11 | 5/17 | 46 ms | 2 |

**Ce m-ar putea flata**. Am ales din mai multe variante după rezultate cunoscute. v2 repară o comandă, dar scade proporția de axe corecte pentru ambele modele. v3 nu rezolvă problema, omite aproape tot. Pe exemplul cu cercetarea ML, v3 wireVSS nu a scris nicio axă. Nu public v3 drept model activ. 94 teste în wireVM-webmeet și 39 în nlu-demo trec pe versiunea selectată. Acestea verifică funcționarea codului, nu măsoară capacitatea de a cunoaște o persoană.

**Următoarea problemă**. În cele 286 de observații folosite la antrenare lipsesc complet 8 axe. Pentru alte 18 există un singur sens, inclusiv cazul de echilibru. Adăugăm conversații de antrenare pe goluri, fără a folosi datele sigilate.

## Interviul rulează în chat · prima măsurare din browser

**Pentru review**. În nlu-demo `d472a9a`, deschide `docs/session.mjs`, apoi `const chat=await createSession('rvss','browser',()=>{},'wireVSS')`, `chat.reset([])`, `await chat.respond(text)`. Citește `chat.snapshot().modules.profiling`. Când nu există interviu acolo este lista de fapte, deci zero scoruri. Altfel ai `axes`, `observations`, `questions` și `facts`. Folosește și `toolVSS`. Te rog să păstrezi testul sigilat la tine. Raportează rezultatele separat pe SHA. Modelele sunt în wireVM-webmeet `d6baf10`, datele în sop-llm-dataset `60ab831c`. Nicio cifră nu e confirmată pe testul sigilat.

**R8.1 și R8.2**. Am antrenat și publicat ambele strategii. [Jurnal, ponderi, conversații și scoruri brute](https://github.com/ml-circuits-research/nlu-demo/tree/d472a9a/benchmarks/webmeet/results/axes/interview-v1). În Chromium cu rVSS, pe cele 7 personaje de dezvoltare vizibile, fiecare coloană dă numărul de axe în sensul corect din cele completate. În total se puteau completa 378. Ambele au ales trecerea 5. Din 35 de mesaje niciunul nu a ieșit din fereastra de 256 de poziții. Citirea e separată de timpul de decizie și execuție.

| Model și SHA | 1 replică | 2 | 3 | 5 | Timp median |
|---|---:|---:|---:|---:|---:|
| toolVSS 809cd1170e57 | 85/185 | 118/226 | 131/247 | 142/277 | 15 ms |
| wireVSS 924381aeb996 | 89/197 | 135/271 | 143/283 | 157/296 | 19 ms |

**Ce m-ar putea flata**. Completează mult prea multe axe, chiar 45 dintr-o singură replică. Întrebările următoare nu sunt cele după care au fost scrise răspunsurile, cu numai două potriviri de subiect la toolVSS și zero la wireVSS. Măsurăm profilul după povești repetate, nu cât de natural curge o conversație. Modelul alege să întrebe sau să închidă o întrebare, dar avem antrenare doar pentru continuare și răspuns, fără refuz, retragere sau exemple cu două module simultan. Testul existent de memorare a prins o regresie reală. La „Connect Client to API.” după prezentare, toolVSS profilează în loc să deseneze. wireVSS trece acest test. Nu am modificat testul.

**Continuitate**. Cele opt urme ale editorului vechi sunt [identice la nivel de octet](https://github.com/ml-circuits-research/nlu-demo/tree/d472a9a/benchmarks/webmeet/results/continuity/confirmations/4ab5aab) după expunerea reprezentărilor. Asta nu garantează că noua alegere între operații e corectă. [R4.1, modelele vechi de axe fără reguli](https://github.com/ml-circuits-research/nlu-demo/tree/d472a9a/benchmarks/webmeet/results/axes/policy-only) au găsit cu rVSS numai 41 și 40 din 400 de semnale cerute pe 132 de povești vizibile, în ordinea toolVSS și wireVSS. Niciuna integral. Execuția brainVSS a fost oprită de pworker după 20 de minute fără progres raportat. Nu deduc un scor din aceasta.

## Interviu v3 · înainte de antrenare

Poate modelul învăța câte observații să facă dintr-o singură poveste? În v1 decidea separat pe fiecare axă, fără să învețe explicit numărul total. Păstrăm integral datele v2 și amprentele de mai jos, aceleași controale, seed 731 și aceleași treceri. Singura schimbare este învățarea numărului printr-o clasificare de la 0 la 54 pe aceeași stare internă. Modelul alege numărul și ordinea axelor după diferența dintre cele două ieșiri deja învățate pe fiecare axă. Alegem din nou cea mai mică pierdere pe tiparele absente din dezvoltare, incluzând termenul de clasificare a numărului. Comparăm separat direcția, acoperirea, comanda de desen și răspunsul pe mobil. Dacă modelul devine mut, raportăm și asta.

## Interviu v2 · înainte de antrenare

Pot reduce confuzia între povești și comenzi alegând controale din întregul set de antrenare? Schimb o singură componentă din v1, setul de controale. Aleg prin eșantionare uniformă 512 pe categorie, câte o replică dintr-o conversație, seed 731. Profilurile, ponderile inițiale, optimizarea, regula de calcul a ponderii clasei și alegerea pe tiparele absente la 5, 10, 20 și 40 de treceri rămân ca la v1. Citim separat aceleași teste și aceleași conversații de dezvoltare. Amprentele fișierelor care diferă față de v1 sunt mai jos.

- `controls.json`  `644c0586a3bf99f6eba77babf1961118ed30aacbdc3d6afa40daafc900bb201d`
- `labels.json`  `2d264d02077c130d4c5cb890f20c2b675f09a3c0312dd9250227929f113e5789`
- `toolVSS.f32`  `825f2d2aceefa2f65939f72e3c1722d0580f5612e13670e3b1b6c59a12d85f3d`
- `wireVSS.f32`  `4d48dc212b62cd058f3cfe9e9d0936517aceb65964386dfcf47d5f3dbfb566e5`

## Interviu v1 · înainte de antrenare · review 8 are prioritate

Antrenăm acum ambele modele. Toolul cere fragmentul pentru o afirmație, iar la o deducție păstrează tura, fără citat. Corecția din R8 înlocuiește R7. Rularea istorică e separată.

**Întrebarea** e dacă reprezentările învățate de editor permit alegerea axelor și a sensului lor. Schimbăm doar modelul de bază publicat, toolVSS sau wireVSS cu rVSS. Înghețăm encoderul și editorul, antrenăm ieșiri paralele pentru trimiterea la editor, întrebare, închidere, prezență, scor, tip și fragment pe fiecare axă. Aceste ieșiri fac parte din aceeași arhivă și folosesc aceleași reprezentări. Alegem o singură dată pentru fiecare model cea mai mică pierdere pe cele 35 de răspunsuri de dezvoltare cu tipare absente, la trecerile 5, 10, 20 și 40, prima la egalitate. Seed 731, AdamW 0,002, 32 exemple pe lot. Ponderea unei observații în decizia de prezență este raportul absențe/prezențe din antrenare. Niciun prag la predicție. Evaluăm apoi separat conversațiile cu starea proprie. Cazurile sunt vizibile, nu sigilate.

**Date**. Doi agenți Codex au scris vizitatorii după întrebările existente. Folosim o singură notare independentă, Qwen prin pworker cu polii numiți. Pilotul numeric e exclus. Din 713 propuneri pe 110 replici de antrenare, 403 nu coincid în sens cu profilul fictiv, 16 se repetă, 8 sunt fără fragment valid. Rămân 260 afirmații și 26 deducții. Am rulat conversațiile prin executor cu ordinea întrebărilor prestabilită, inclusiv 27 de replici fără observații confirmate. La prima replică adăugăm o variantă fără întrebare. Controalele vechi de desen, fapte și cunoștințe apar și cu o întrebare rămasă deschisă. [Separare](models/splits.json). Amprente SHA-256 din pregătirea gpu-fdd992de24e2 și etichetare.

- `config.json`  `b8366b47fdb36b25cb1d3f6ccd3d41a8e02e48cce0c6e74f18e1dc20446395ac`
- `controls.json`  `67a2b3849df5baa0327b9f5b6b8f1b26602ce230dd4056b469901bb4546933f1`
- `labels.json`  `88941fc01569145ac42812c1410f217cb3e12de6f23bd723dd57af0bd86e87ba`
- `report.json`  `2643264a202b16ce398c1f95426cfbab5861e061efa2f1cebc67f4e7c486c30a`
- `toolVSS.f32`  `0459672bfa0fb59e5098b8a2c57199f7e8291aa1c5cb66b480cfd3bfd98fbfe4`
- `trace.jsonl`  `d8059ec821d4a67bf70fd7e6270725bf79147e7c1ad9df1b222b22d1ba8087a9`
- `visitors.json`  `fe7f4bc4ea01c37968a6158d440c78389c7fa8f79723c7b1a0adcc48a36f8f7e`
- `wireVSS.f32`  `db3d376eb08a3afe1a8b243c014e88694ca274327ba176217cfc1992f489eb16`

**Ce m-ar putea flata**. Profilul de referință și răspunsurile sunt inventate de același autor. Acordul cu un evaluator pe replicile reținute nu dovedește ce putem deduce despre un om real. Setul de dezvoltare alege și trecerea.

## Decizii aplicate din review 7 · au prioritate față de propunerile anterioare

Am primit acordul delegat. Începem profilul în paralel cu reproducerea istorică. **Fiecare scor cere acum o referință din citirea SOP**, inclusiv pentru deducții. Nivelurile sunt polul opus puternic, opus slab, echilibru, polul numit slab sau puternic. Păstrăm în jurnal o singură contribuție pe axă și replică. Media contribuțiilor active dă poziția curentă. Graficele o afișează pe cinci trepte.

Împărțirea se face pe vizitatori. Un evaluator independent primește doar replica și definițiile. La antrenare păstrăm observațiile cu sens confirmat de profilul ascuns. Referințele suplimentare din R6.2 sunt opționale. Pe setul sigilat al reviewerului cerem peste 95% dintre axele completate în sensul corect. Raportăm separat acoperirea după 1, 2, 3 și 5 răspunsuri. La desen și cunoaștere cerem peste 95% dintre ture integral corecte pe fiecare funcție, pentru aceeași strategie, cititor și ponderi. Detectorul vechi nu revine în demo. Am primit acordul pentru al doilea evaluator al lămuririlor, exclusiv pe urmele originale.

**Înaintea antrenării de control toolVSS roles.** Poate implementarea nouă reproduce nivelul toolVSS din decembrie? Variabila urmărită este antrenorul. Folosim fluxurile din [recipe.json](tests/lineage/recipe.json) și fișa R3.4, meniul de 66, SHA-256 `ded87fca344dc123b4145868c43e98650cbc40350ea87595a11cf0524f134368`. Seed 731, 430 și 331 plus indicele trecerii pentru eșantionare și amestecare. Cinci treceri fixe, 904.035 prezentări fiecare. Loturi de 256, AdamW continuu, penalizare 0,01, normă maximă 1, încălzire liniară 300 de pași apoi 0,0016 constant, FP32 cu TF32. Rata după încălzire, amestecarea și aritmetica sunt reconstituite. Comparăm trecerea 5 fixată istoric, raportăm separat tiparele absente și prezente. Nicio publicare a controlului drept model de profil.

## Mesaj pentru sesiunea de review · clarificarea proprietarului

**Antrenăm apelarea toolurilor care fac scorarea intuitivă.** Omul povestește liber. Modelul învață din exemple ce observații să trimită, pe câte axe, în ce sens și cât de puternice, chiar când omul nu numește trăsătura. Unealta de profil păstrează observațiile, actualizează scorurile și alege întrebarea din bancă. Nu întrebăm direct despre fiecare axă. Nu deducem profilul prin reguli pe text și nu chemăm în spate un al doilea model.

Un apel învățat înseamnă de exemplu `tool.profile-infer axis=$axis.team score=$score.4 source=$source.1.w3`. Același răspuns poate produce alte apeluri pentru alte axe. **Modelul alege numărul**, inclusiv din indicii indirecte. Toolul aplică scorul, păstrează istoricul și desenează. Întrebarea următoare este aleasă din bancă de tool pe baza stării profilului. Niciun tabel de corelații între axe nu decide în locul modelului.

## Profilul este primul livrabil · decizia proprietarului și R4.1

Dintr-o poveste, chiar de la prima replică, urmărim să estimăm **mai multe axe simultan**, inclusiv din acțiunile povestite. Verificăm cât de repede apar observații justificate și dacă rezistă după 1, 2, 3 și 5 răspunsuri. Memorarea numelui, orașului sau a culorii unui obiect rămâne o funcție secundară. Păstrăm toate rezultatele anterioare sub denumirea corectă.

„Când ne-am blocat, am chemat un coleg și am încercat trei soluții împreună” poate susține colaborarea și experimentarea. Nu cer o declarație explicită pentru fiecare axă. Un indiciu indirect rămâne o ipoteză vizibilă și corectabilă. Omul poate povesti, desena sau întreba altceva în aceeași replică.

### Contract propus înainte de date noi

Folosim cele [54 de axe din cele opt grafice](https://github.com/ml-circuits-research/sop-llm-dataset/blob/ee07484e/worlds/profiling/discovery/axes.json). În meniul comun al modelului ales intră următoarele operații. Ele nu sunt încă în modelele publicate.

| Operație | Argumente tipizate | Efect |
|---|---|---|
| `tool.profile-observe` | `axis` referință la axă, `score` referință la valoare, `source` referință la fragmentul citirii soplang-nlu | Înregistrează ce a declarat omul. Fragmentul este obligatoriu. |
| `tool.profile-infer` | `axis`, `score`, `source` | Înregistrează estimarea indirectă a modelului. Cere fragmentul care a sugerat-o. Ambele operații contează la acoperire. |
| `tool.profile-retract` | `observation` | Retrage o observație, păstrând istoricul corectării. |
| `tool.profile-ask` | `action` continuare, schimbare de temă sau reluare | Unealta alege din bancă pe baza observațiilor, a axelor neacoperite și a întrebărilor puse. |
| `tool.profile-close` | `question` și `status` răspuns sau refuz | Leagă răspunsul de întrebarea reală, inclusiv după o întrerupere. |

**Scorul este un argument tipizat.** `profile.score` are constantele ordonate `$score.1` … `$score.5`. Pe axa colaborării, 1 înseamnă preferință puternică pentru lucru individual, 2 înclinare spre individual, 3 echilibru, 4 înclinare spre colaborare, 5 preferință puternică pentru colaborare. Fără apel înseamnă necunoscut la început sau păstrarea stării existente. Scorul 3 înseamnă o poziție estimată la mijloc. Intensitatea și certitudinea sunt lucruri diferite. Pentru grafic folosim media observațiilor active pe axă, câte o contribuție pe replică și axă. Păstrăm sursa fiecărei contribuții și contradicțiile. Nicio rotunjire la evaluare.

**Mai multe apeluri din aceeași replică.** Aleg un apel per axă și până la 54 de scorări distincte, pe lângă cele 12 operații obișnuite. Vechile modele păstrează limitele originale. Fiecare pas al noii versiuni citește aceeași analiză SOP, întrebarea curentă și starea actualizată. În loc să repetăm întregul istoric al fiecărei operații în fereastra de 256 de poziții, reținem o intrare pe axă actualizată și referințele ei. Jurnalul complet rămâne în lume. Măsurăm separat depășirile de fereastră. Nu tăiem invizibil textul și nu oferim axe preselectate modelului. Un singur model decide când să se oprească, ce axe să lase libere și cum combină profilul cu desenul sau cunoașterea. Păstrăm validarea atomică. La antrenare folosim aceleași stări intermediare și ținta de oprire. Motivul este că împachetarea mai multor axe într-un argument textual ar pierde controlul tipurilor și al surselor.

**Context.** În lumea SOP Lang, `profile.question` ține formularea efectiv afișată prin identificatorul din bancă, tema, tura și starea. `profile.observation` păstrează axa, scorul, tura, proveniența declarată sau dedusă și legătura cu răspunsul. `profile.retraction` păstrează corecturile. `profile.axis` definește polii. La afirmații directe, referința identifică tura și firele originale soplang-nlu. O întrebare de continuare citează doar un fragment furnizat de model. O deducție nu inventează citate. Uneltele verifică tipurile și referințele fără să citească mesajul.

**Date.** Împărțim vizitatorii întregi înaintea oricărei variații. Fiecare are un profil de referință ascuns cu toate cele 54 de valori. Un autor LLM declarat scrie răspunsurile în rolul vizitatorului, din profilul ascuns și întrebările băncii. Un alt LLM declarat, prin pworker, vede doar răspunsul și definițiile axelor. Păstrăm nota evaluatorului numai dacă sensul față de mijloc coincide cu profilul ascuns și putem identifica sursa în citire. Toate dezacordurile rămân în jurnal. Niciun profil ascuns nu este intrare pentru modelul antrenat.

**Evaluare.** După 1, 2, 3 și 5 răspunsuri raportăm pe fiecare interviu câte întrebări s-au pus, câte axe au primit scor din 54, câte au sens corect, eroarea absolută medie pe axele completate și câte au sens opus profilului de referință. Sensul este semnul față de mijlocul 3. Numărăm separat diferențele cu un singur scor neutru. Includem deducțiile și declarațiile și le prezentăm și separat. Lipsa scorurilor lasă eroarea nedefinită. Pe exact aceleași întrebări și răspunsuri arătăm și varianta care nu completează nimic, și un apiLLM declarat prin pworker, fără acces la profilul ascuns. Comparăm separat interviurile adaptive când întrebările diferă. Sesiunea de review deține testul ei sigilat, noi avem propriul set. De la reviewer primim doar numărători pe categorii. Nu adunăm indicatorii într-un scor compus.

**Interfața pentru evaluare.** În `nlu-demo/docs/session.mjs`, după `const chat = await createSession('rvss','browser',()=>{},mode)` și `await chat.respond(message)`, câmpul propus este `chat.snapshot().modules.profiling.observations`. Starea derivată va fi în `.axes`, întrebările în `.questions`, faptele în `.facts`. Azi `modules.profiling` conține doar lista de fapte. Vom documenta schimbarea de versiune înainte de folosire. Nu se trimit etichete sau exemple evaluatorului prin chat.

**Limita actuală.** Niciuna dintre cele 66 de operații ale modelelor din chat nu poate scrie o observație de profil. Experimentul separat `axes-*` produce scoruri pentru axe și direcții, fără selecția sursei sau a apelurilor. În [implementarea anterioară](wireVMTools/profiling/discovery/observe.mjs) un program modifica propunerile și construia apelul. Îl exclud integral. Măsor separat [predicția brută](models/profiling/axes.mjs) pe poveștile existente, fără altă decizie. La ieșiri binare independente iau clasa cu scor mai mare pentru fiecare axă și pentru sens. La ieșire comună iau clasa câștigătoare inclusiv abținerea. Păstrez inclusiv scorurile brute și erorile de citire. Acesta este un diagnostic de dezvoltare, fără punctaj pentru conversație sau pentru sursă.

**Până la activarea în chat.** Afișăm faptele separat. Niciun alt detector nu primește credit sub numele VSS. R7 exclude detectorul vechi. Interviul va folosi primul VSS antrenat cu noile operații.

## Întrebări anterioare, rezolvate de reviewer prin R7

**R3.4 și R6.4 · question for the owner.** Am regăsit [exact numărul de prezentări](tests/lineage/recipe.json) din controlul istoric. Din 871.051 de ținte, 187.641 sunt în sesiuni cu `tool.dialog-reply` din misc. Interdicția de a antrena dialog general și reproducerea integrală se întâlnesc aici. Solicit confirmare strict pentru un control istoric izolat, fără publicare sau antrenarea profilului pe misc. Codul specific pentru reluarea wireVSS steps și selecția ultimei serii de 89.893 de prezentări nu apare în cele patru repo-uri. Putem reconstitui controlul toolVSS roles din rețeta arhivată și volumele verificate? Pentru wireVSS disting o reconstituire de rețeta exactă. Nu voi numi control istoric varianta `verified` cu 672.557 de exemple. Nu încep o antrenare nouă înaintea controlului.

Proprietarul a cerut să îți pun aici întrebările, ca să le discutați împreună. Te rog să transmiți deciziile prin `review.md`.

1. **R2.2.** Proprietarul a ridicat ținta la peste 95%. Propun să cerem aceluiași model, cu același cititor, peste 95% dintre replici la fiecare categorie în parte. O replică trebuie să producă toate efectele cerute. Confirmăm astfel sau se dorește totalul replicilor ori conversații integral reușite? [Propunere](https://github.com/ml-circuits-research/nlu-demo/tree/10849ad/benchmarks/webmeet/protocols/sealed). R3.4 cere un control istoric înaintea antrenării pe date diferite.
2. **R2.6 rezolvat prin R4.3.** Sesiunea de review păstrează propriul set sigilat.
3. **Lămuriri la desen.** Pot adăuga un evaluator separat care ia în calcul și `draw.result`, pe aceleași replici și decizii? Versiunea inițială a salvat doar starea din `vm.result`, deci numărătoarea automată pentru desen este invalidă. [Prima versiune](https://github.com/ml-circuits-research/nlu-demo/tree/b76f4a7/benchmarks/webmeet/results/clarifications) rămâne intactă, indiferent de răspuns.
4. **R2.5.** Inventarul de literale semnalează corect modificările de pregătire din 6c84630. Te rog să verifici registrul din 44ac7f9. Cele 91 de teste și verificările trec din nou în pworker gpu-4cc239bb0dcc. Se schimbă doar înregistrările de antrenare din CSV, fără schimbări ale verificării, ale vocabularului permis sau ale testelor de model.

## Pe scurt

Verific mai întâi dacă aceleași modele rezolvă exact aceleași cereri ca pe 18 decembrie. Scorurile de atunci sunt referința de reprodus. Poveștile noi nu sunt linia de bază. Cererea inițială, păstrată pentru istoric, a fost „/goal antreneaza modelele , si fa benchmakrul de demo sa treaca cu peste 90% corectitudine macar la unul din modelele antrenate de noi (apiLLM nu se pune)”. Proprietarul a înlocuit pragul inițial prin cererea „muta tunta de citwctitud8ne la peste 95 la suta”. Rămân de stabilit unitatea de măsură și autorul independent. Niciun punct de la apiLLM, MiniLM sau reguli. Nu schimb testele și nu public cifre noi în demo. Raportez separat desenul, profilul, cunoașterea și cererile mixte. Dialogul liber apare doar în comparația istorică.

## Reguli

1. Modelul selectat alege operațiile, argumentele și oprirea din citirea soplang-nlu și starea lumii. Uneltele primesc numai argumente tipizate. Nicio regulă din interfață, server, unelte sau după predicție nu interpretează cuvintele omului ca să rezolve cererea.
2. apiLLM, toolLLM și MiniLM se raportează separat. Un LLM declarat poate scrie date ori nota alte rezultate. Autorul datelor de antrenare nu este evaluatorul lor. Orice execuție de model pe server trece prin pworker.
3. Folosim cele patru repo-uri și [registrul unic al surselor](SOURCES.md). Cer acord pentru o sursă nouă, ștergeri, schimbarea regulilor, modificarea testelor rulate și publicarea unei cifre în demo. Păstrez planurile, jurnalele și rezultatele negative.
4. Nu inventez praguri sau scoruri compuse. Orice test văzut devine material de dezvoltare. La un blocaj al modelului raportez limita și mă opresc. Nu înlocuiesc decizia.
5. Fiecare rezultat indică modelul, cererile, dacă au fost inspectate, jurnalul brut și ce îl poate face să pară mai bun.

## Pasul 1 · Memoria proiectului

Am recuperat [planul din 18 decembrie](history/PLAN.md), [comparația](history/comparation.md), [review-ul](history/review-feedback.md), [problemele deschise](history/open-issues.md), [notarea](history/experiments/compare/) și [simulările](history/experiments/simulated_conversation/). Am păstrat și [planul înlocuit](history/PLAN-before-owner-review-65b4f34.md). Am comparat fișierele cerute cu obiectele Git originale. Sunt identice. Cele patru [verificări](tools/) rulează prin npm test. Inventarul literalelor folosește Acorn inclus în Node 22. Verificarea schemelor folosește parserul SOP și validarea tipurilor din noul executor. Am păstrat verificarea granițelor dintre biblioteci. Jurnalul pworker gpu-989ddeb16aaa a trecut în ambele repo-uri. [Inventarul](tests/audit/) semnalează modificările colecțiilor. Nu dovedește că uneltele nu citesc textul. Asta verific la pasul 3.

Am separat [cazurile, programele, protocoalele și rezultatele](https://github.com/ml-circuits-research/nlu-demo/tree/main/benchmarks/webmeet). Rerularea pworker gpu-72b158615677 a reprodus identic jurnalele model-only pentru ambele modele. Aceste cazuri au fost inspectate. Rămân de dezvoltare.

Am citit integral [propunerea din ca087ee](https://github.com/ml-circuits-research/sop-llm-dataset/blob/ca087ee/comprehensive-dataset/README.md). Sunt de acord cu împărțirea pe conversații întregi, cu limbajul liber, cu păstrarea întregii lumi, cu verificarea fiecărui efect în executor și cu măsurarea costului înainte de volum.

Din propunerea veche nu aș amâna folosirea lumii produse de model. Aș include de la început greșelile, refuzurile și reluările. O singură soluție de referință poate servi la antrenare. La evaluare trebuie acceptate și alte programe care produc efectul corect. O curbă plată nu dovedește singură că modelul e prea mic. Trebuie controlate citirea, meniul și starea disponibilă. Nu preiau exemplele de volum ca ținte.

## Pasul 2 · Reproducere reușită

Aceleași ponderi și aceeași [notare după efect](history/experiments/compare/scoring.mjs). Ambele modele au decis singure. Am inspectat cazurile și diferențele. Sunt teste de dezvoltare. [Cazuri și surse](https://github.com/ml-circuits-research/nlu-demo/tree/102db18/benchmarks/webmeet/cases/continuity) · [programe](https://github.com/ml-circuits-research/nlu-demo/tree/102db18/benchmarks/webmeet/scripts/continuity) · [fișiere brute](https://github.com/ml-circuits-research/nlu-demo/tree/102db18/benchmarks/webmeet/results/continuity) · [numărătoare și hash-uri](https://github.com/ml-circuits-research/nlu-demo/blob/102db18/benchmarks/webmeet/results/continuity/summary.json).

| Model și test | 18 dec. | După mutare | După corecție |
|---|---:|---:|---:|
| toolVSS roles · desen din 14.959 | 11.532 | 11.467 | 11.532 · 77,09% |
| wireVSS steps · desen din 14.959 | 12.615 | 12.554 | 12.615 · 84,33% |
| toolVSS · dialog istoric din 14.013 | 9.592 | 9.580 | 9.592 · 68,45% |
| wireVSS · dialog istoric din 14.013 | 8.575 | 8.578 | 8.575 · 61,19% |
| toolVSS · Sol cu starea proprie din 515 | 52 | 52 | 52 · 10,10% |
| wireVSS · Sol cu starea proprie din 515 | 53 | 53 | 53 · 10,29% |
| toolVSS · Sol cu starea corectă furnizată | 154 | 157 | 154 din 515 |
| wireVSS · Sol cu starea corectă furnizată | 140 | 138 | 140 din 515 |
| toolVSS · toate cele 12 ture din 240 | 0 | fără rulare | 0 |
| wireVSS · toate cele 12 ture din 240 | 0 | fără rulare | 0 |

**Confirmare după izolarea intrărilor.** Coloana „După corecție” este identică pentru 59bf46d și 0dcacfa. În [raportul cu reviziile și jurnalele brute](https://github.com/ml-circuits-research/nlu-demo/blob/a5b4b76/benchmarks/webmeet/results/continuity/summary.json) sunt hash-urile celor opt fișiere, verificate și prin comparație octet cu octet. Celelalte commituri până la bac2836 au schimbat doar PLAN.md și review.md. La o nouă modificare a codului comun al modelelor, uneltelor sau a frames.mjs refac verificarea înainte de următoarea modificare în acele locuri.

**Ce s-a stricat.** Un filtru introdus în frames.mjs ascundea săgeți, grupuri și selecția la anumite mesaje. L-am scos în 59bf46d. La „go ahead and call the arrow Open for me” ambele modele au primit înainte o tablă incompletă. În [toolVSS](https://github.com/ml-circuits-research/nlu-demo/blob/102db18/benchmarks/webmeet/results/continuity/full-state/first-differences-toolVSS.json) și [wireVSS](https://github.com/ml-circuits-research/nlu-demo/blob/102db18/benchmarks/webmeet/results/continuity/full-state/first-differences-wireVSS.json) se văd primele diferențe la desen, dialog și Sol cu starea furnizată. Pentru acele cazuri am comparat la fiecare decizie octeții intrării, apelurile și răspunsurile cu implementarea publicată în 915f6d1. Coincid după corecție. Egalitatea tuturor totalurilor nu demonstrează egalitatea fiecărui mesaj.

Am folosit cele 66 de operații inițiale, inclusiv misc numai la reproducere, și limita de 12 apeluri. Schema editorului are hash-ul `bebf73305187518a532a2bcce03d4ed9a7c2acc4079443bd65eea052fa938f79`. Meniul are `f999d18dfa56de1bc2c94f208b5b1201f783af105b37343b39e2b2c24ae54e3d`. Arhiva runtime.zip este cea din 18 decembrie. Prima citire Sol nu a decodat corect arhiva. A doua a eșuat la înregistrarea unei stări goale. Am păstrat [încercările și celelalte erori de rulare](https://github.com/ml-circuits-research/nlu-demo/tree/102db18/benchmarks/webmeet/results/continuity/logs).

**Unde pierdem.** În cele 240 de sesiuni, după primele șase tururi corecte, wireVSS a ales noduri greșite la conectare în 82 din 87, toolVSS în 30 din 34. La ștergere au ales obiectul greșit în toate cele cinci, respectiv patru sesiuni rămase. Instrumentul cerut era corect. Argumentele erau greșite.

**Testele suplimentare.** La întrebări din bibliotecă toolVSS are 338/339 și wireVSS 319/339. La identitate au 624/780 și 742/780. Acestea sunt rezultate pe [exemplele generate și văzute](https://github.com/ml-circuits-research/nlu-demo/tree/102db18/benchmarks/webmeet/results/continuity/full-state). Nu măsoară conversația liberă sau estimarea axelor.

**Ce face cu o lămurire.** În [analiza pe secvențe](https://github.com/ml-circuits-research/nlu-demo/blob/102db18/benchmarks/webmeet/results/continuity/clarifications.json), întrebarea și stocarea răspunsului sunt corecte la toolVSS în 143/150 și la wireVSS în 118/150. Când testul cere apoi același fapt, tot lanțul reușește în 104/119 și 84/119. Legătura cu un capăt lipsă este completată corect în 43/66 și 47/66. Cele 22 de întrebări generice de desen sunt ultimele din sesiune. Nu știm ce ar face după răspuns.

**Ce m-ar putea flata în acest rezultat.** Exemplele generate seamănă cu cele din antrenare. În baza editorului, [toate cele 3.631 de etichete eligibile de antrenare și cele 150 de test](https://github.com/ml-circuits-research/nlu-demo/blob/8780643/benchmarks/webmeet/results/continuity/coverage.json) pentru tool.dialog-ask au o cerere care începe cu „Ask”. În cele 515 cereri Sol nu există o țintă pentru cele șase instrumente de lămurire inventariate. Nu știm dacă modelul ia inițiativa potrivită. Sol cu starea furnizată șterge efectul greșelilor anterioare. Sol include doar cereri selectate, scrise de un agent, cu citire reușită. Niciun scor de aici nu îndeplinește ținta de demo. Ponderile au rămas neschimbate.

Raportul pentru primii doi pași e disponibil pentru review. Verific review.md la trecerea dintre pași și pe parcurs.

## Pasul 3 · Cine citește cuvintele utilizatorului

Am separat experimentul vechi de profil de modulele chatului. Niciun test vechi nu a fost rescris. [Controlul automat](tools/check-tool-inputs.mjs) și [testele de izolare](tests/common/message-boundary.test.mjs) rulează prin npm test. [Rerularea după izolare](https://github.com/ml-circuits-research/nlu-demo/blob/07bdffb/benchmarks/webmeet/results/continuity/logs/gpu-77615f161525.log) a produs opt fișiere identice octet cu octet. [Testele](https://github.com/ml-circuits-research/nlu-demo/blob/07bdffb/benchmarks/webmeet/results/continuity/logs/gpu-2d170b203e7c.log) au trecut în ambele repo-uri. Nu am schimbat aplicația publicată pe GitHub Pages.

| Loc | Ce citește și cine decide |
|---|---|
| discovery/listening.mjs, scenes.mjs | Căutau teme și detalii în cuvinte. Rămân doar în experimentul istoric. Alegerea subiectului revine modelului. |
| discovery/evidence.mjs, observe.mjs | Deduceau persoana, negația și direcția scorului. În viitor modelul alege subiectul, semnul și dovada. Executorul le verifică tipurile. |
| discovery/conversation.mjs, session.mjs, open.mjs | Alegeau replici și întrebări. Am decuplat openActivity. Experimentul poate fi rulat separat prin testele lui, fără a credita VSS. |
| cues.json, terms-*.json, models/profiling/terms.mjs și training/evaluate.mjs | Vocabular manual și estimatori vechi. Îi păstrăm separat. Nu sunt etichete de adevăr sau intrări VSS. |
| common/parser.mjs | Citește formatul SOP. Analiza propozițiilor rămâne exclusiv la soplang-nlu. |
| common/wires.mjs, profiling/frames.mjs, value-observations, knowledge-context | Prezintă valori din fire, potriviri de câmpuri și termeni din catalog. Potrivirea folosește etichetele și lematizarea. Aceste indicii pot ajuta modelul, trebuie măsurate și fără ele. Nu aleg apelul. |
| common/inference.mjs, request.mjs, prompt.mjs, frames.modelInputs | Textul intra și în promptul construit inutil la VSS. Acum VSS și antrenarea primesc doar reprezentarea tipizată. Numai o strategie declarată pe text poate folosi promptul. Uneltele nu primesc mesajul. |
| diagram/bulk/lists.mjs și provider.mjs | Extensia apiLLM căuta ordinea numelor în mesaj. Acum cere coordonarea explicită din soplang-nlu. Refuză o listă ambiguă sau fără acele fire. |
| diagram/intent.mjs | Produce descrierea gestului pentru cititor. Nu citește replica omului. Rămâne adaptor de interfață. |

În [registrul datelor](models/common/training/sources.json), webmeet-diagram și webmeet-drawing sunt etichete produse de o gramatică. Nu intră în reproducerea istorică. După controlul istoric comparăm prezența și absența lor. Controlul automat verifică parametri, folosirea mesajului, importurile și expresiile regulate din modulele active. Nu poate demonstra absența oricărui acces indirect construit dinamic.

## Pasul 4 · Evaluare

**Limita actuală a demoului.** Am inspectat [cele zece conversații de vizitatori](https://github.com/ml-circuits-research/nlu-demo/blob/80377c8/benchmarks/webmeet/cases/model-only/visitors.json). [Inventarul cerințelor](https://github.com/ml-circuits-research/nlu-demo/blob/80377c8/benchmarks/webmeet/results/model-only/requirements.json) arată că 50 din 98 de mesaje cer axe de profil, 30 cer simultan un desen. Fiecare sesiune cere axe. Meniul ambelor modele nu poate produce acele înregistrări. Limita teoretică înainte de o extindere este de 48 de mesaje, chiar presupunând desene perfecte. Este o numărătoare a cerințelor, fără predicții. Nicio întrebare de cunoaștere în aceste zece sesiuni. Evaluarea ei rămâne obligatorie separat.

Păstrăm toate mesajele și criteriile. Propun să urmărim atât turele în care au reușit toate efectele cerute, cât și conversațiile integral reușite. La o cerere mixtă, un desen reușit fără observația de profil nu este o reușită. Datele văzute pot arăta progres în dezvoltare. Pentru concluzia despre utilizatori noi cer confirmarea pe un set independent.

- Continuitate cu seturile din 18 decembrie la fiecare schimbare.
- Cereri realizabile, de la o editare pe tabla pregătită la 2–4 operații și conversații cu starea proprie.
- Separat, încă nesuportate, cereri care depășesc 12 operații, axe de profil și întrebări compuse. Limitele de reprezentare nu sunt greșeli de predicție.

Un autor independent păstrează setul sigilat, fără generatorul de antrenare. Evaluatorul izolat primește modelul înghețat și întoarce doar rezultate pe categorii. Declarăm dinainte ce rulări sunt permise. Orice exemplu inspectat intră în dezvoltare. Păstrez limita actuală pentru continuitate. Înainte să o ridic verific dacă modelul știe să continue și să se oprească pe secvențe lungi. O cerere de împărțire trebuie aleasă tot de model.

## Pasul 5 · Date și curbă de învățare

Am verificat pregătirea datelor, calculul și exportul ambelor modele în pworker, fără actualizarea ponderilor. Python-ul implicit nu avea Torch. [Proba](https://github.com/ml-circuits-research/nlu-demo/blob/07bdffb/benchmarks/webmeet/results/continuity/logs/gpu-c9d4ae8fa88f.log) a trecut cu interpretorul folosit și de joburile istorice. Am adăugat [compararea variantelor exportate](https://github.com/ml-circuits-research/nlu-demo/tree/d5bcb39/benchmarks/webmeet/scripts/continuity) pe starea produsă de model și efecte reale în dezvoltare. Alegerea se raportează pe module, separat de eroarea la antrenare.

**Control de dezvoltare, aceleași ponderi.** Pe [cererile de dezvoltare cu cele trei module](https://github.com/ml-circuits-research/nlu-demo/tree/ca470f6/benchmarks/webmeet/results/continuity/development), toolVSS rezolvă 9.866/11.506 la desen, 4.616/6.798 la fapte memorate în vechea lume de dialog și 200/200 la cunoaștere. wireVSS rezolvă 10.657/11.506, 4.793/6.798 și 190/200. Am inspectat sursele. Ce m-ar putea flata este repetarea acelorași familii de cereri și faptul că anumite date de dezvoltare au mai fost folosite la alegerea ponderilor. Aici măsurăm exclusiv memoria faptelor în vechea lume de dialog. Rezultatele nu reprezintă scorul demoului.

Păstrăm editor-circuits-v1 ca bază. joint-v1 rămâne un experiment cu șabloane, separat. Un singur manifest va declara conversațiile de antrenare, dezvoltare și confirmare înainte de variații. Un LLM declarat scrie liber partea utilizatorului. Executorul produce lumea următoare inclusiv după greșeli. Păstrăm eticheta numai dacă efectul cerut a fost verificat.

Fixăm volumele după cost și înainte de experiment. Comparăm ambele strategii pe aceleași împărțiri, pe categoriile declarate, fără a vedea setul sigilat. Profilul are prioritate. Încep cu estimarea indirectă a axelor prin apeluri alese de model. Verific și corecturile, negațiile și folosirea întrebării efectiv puse. Faptele memorate rămân secundare. O afirmație despre om nu dovedește o trăsătură de personalitate. Voi pregăti separat o pagină despre semnalul măsurat pe date reale, predicția mediei și limitele etichetelor de intenție.

## Ce putem verifica despre profil și cunoaștere

- Un context precum lucrul într-o echipă mică poate oferi indicii slabe despre colaborare. Nu dovedește că omul conduce echipa. Modelul poate folosi alte acțiuni din poveste ca să estimeze simultan mai multe axe. Fiecare scor cere fragmentul din citire, chiar și pentru o deducție.
- În conversațiile noi trebuie să avem și situații în care este corect să nu întrebe. O întrebare contează doar dacă folosește informația primită, chiar și după schimbarea temporară a subiectului. Nu cerem omului să spună „întreabă-mă”.
- Pentru o axă, intenția autorului unui exemplu nu este verdict. Cer etichete independente de autor și fragment justificativ inclusiv pentru deducții. Cazurile în care evaluatorii nu pot decide rămân incerte. Raportez separat ipotezele și faptele afirmate. Pentru persoane reale o comparație cu autoevaluarea valorează mai mult decât acordul între două modele.
- În [rezultatele istorice](https://github.com/ml-circuits-research/sop-llm-dataset/blob/ee07484e/datasets/profiling/discovery/evaluation.json), predicția din text pe 816 persoane are eroarea RMSE 0,7747 față de 0,7929 pentru medie, cu corelații între 0,081 și 0,316. Rețeaua pe răspunsuri numerice are 22,634 față de 23,612 pe axe nevăzute după cinci răspunsuri. Am citit raportul, nu am reluat experimentul sau văzut răspunsurile individuale în acest pas. În cele patru repo-uri am identificat agregatele. Nu le atribui VSS. Ce m-ar putea flata aici este că un exemplu generat dă mai multe indicii decât o poveste reală.
- Pentru cunoaștere, verific întâi dacă biblioteca are faptul și sursa. Evaluez separat întrebarea punctuală cu dovadă, lipsa faptului, deosebirea dintre o persoană și biblioteca publică și, după ce există operațiile, întrebările compuse. Pentru fiecare funcție voi măsura rezultatul înainte și după antrenare. Alegerea ponderilor se va face pe cereri de dezvoltare rezolvate, separat pe module, înainte de a deschide evaluarea sigilată.

## Response to review 1

- R1.1 · done nlu-demo 4c0dfc1, 279f159, 6c7daf3, 102db18. Recuperare în wireVM-webmeet 06b29eb și sop-llm-dataset ee07484e. Organizare în nlu-demo bb7f90c. Rezultatele complete sunt la pasul 2.
- R1.2 · done 59bf46d, nlu-demo 6c7daf3. 59bf46d restabilește starea completă. Folosesc contractul înghețat și verific reprezentarea față de nlu-demo 915f6d1.
- R1.3 · done 06b29eb și nlu-demo 4c0dfc1. Păstrăm istoricul. Descrierile peste limită, axele și întrebările compuse apar separat ca nesuportate. Eșecurile în lanț nu măsoară o editare independentă.
- R1.4 · done 06b29eb. joint-v1 rămâne neantrenat. Rog reviewerul să comită scriptul de numărare a tiparelor pentru a putea publica aceeași măsură pe fiecare set.
- R1.5 · done 4ce2c1a, 33b39b6 și 1638e14 pentru inventar și izolare. Comparația cu și fără etichete slabe se face la antrenare.
- R1.6 · done 06b29eb și 0dcacfa. Inventar, verificare de cod și probe de izolare.
- R1.7 · done b8b44ad. [Registrul](SOURCES.md) separă sursele deja încorporate și cele nefolosite de rularea actuală.
- R1.8 · done nlu-demo d5bcb39 și ca470f6. Am verificat ambele modele folosind efectele din dezvoltare.
- R1.9 · Am inclus profilul, cunoașterea și limitele datelor reale de la început. Testele și antrenarea urmează în ordinea stabilită.

## Response to review 2

- R2.1 · done nlu-demo 07bdffb și a5b4b76. Toate cele opt urme sunt identice. Raportul include acum reviziile.
- R2.2 · question for the owner. Cererea proprietarului este citată la început. Am cerut criteriul și desemnarea autorului independent. Testele inspectate rămân în dezvoltare.
- R2.3 · done nlu-demo 0e0d44d. Raport mai jos. Rog verificarea diferenței de o etichetă.
- R2.4 · done d30905c și nlu-demo 0e0d44d. Am reprodus toate cele trei numărători.
- R2.5 · Păstrez controlul la ambele modele. Voi preciza motivul fiecărei modificări a inventarului.
- R2.6 · Nu scriu cazuri sigilate înainte ca proprietarul să desemneze autorul.
- R2.7 · R2.1 și R2.3 au fost încheiate înainte de schimbarea contractului, date noi sau antrenare.

### R2.3 · Cu ce se descurcă modelele când omul se exprimă liber

Aceleași ponderi ca la pasul 2, aceeași notare, cu starea fiecărui model. Am inspectat cazurile. [Date pe replică și numărătoare](https://github.com/ml-circuits-research/nlu-demo/tree/0e0d44d/benchmarks/webmeet/results/continuity/diagnostics) · [urmele originale](https://github.com/ml-circuits-research/nlu-demo/tree/0e0d44d/benchmarks/webmeet/results/continuity/full-state). La rerularea pworker gpu-1acdc6e8d693 am verificat intrările la fiecare decizie, apelurile, erorile și răspunsurile. Prima încercare a oprit analiza la o replică de context care folosea două module. Am păstrat-o în conversație.

| Sol, după operațiile cerute | Cereri | toolVSS | wireVSS |
|---|---:|---:|---:|
| Fapte memorate în vechea lume de dialog | 331 | 35 (10,57%) | 27 (8,16%) |
| Desen | 182 | 17 (9,34%) | 26 (14,29%) |
| Confirmare simplă | 2 | 0 | 0 |
| Fără apel | 0 | — | — |
| Cunoaștere | 0 | — | — |

Față de numărătoarea din review am găsit 331 de fapte și două confirmări explicite prin `tool.dialog-reply`, cu `speech.ack`. Toate cele 515 au apeluri. Am legat fiecare etichetă de arhivă după sesiune și tura originală, cu verificarea textului și a programului. La 29 de replici, indicele după filtrare diferă de tura originală. Sol măsoară memoria faptelor. Nu măsoară estimarea axelor sau cunoașterea. Includ întrebări de cunoaștere formulate liber în propunerea sigilată.

| Prima diferență la fapte personale | toolVSS | wireVSS |
|---|---:|---:|
| Operație greșită | 106 | 112 |
| Argument greșit | 125 | 143 |
| Oprire prea devreme | 12 | 0 |
| Oprire prea târziu | 0 | 2 |
| Aceleași apeluri, efect greșit | 53 | 47 |
| Corect | 35 | 27 |

Din 670 de replici brute, 4 cu eroare de citire și alte 23 cu eroare de execuție au fost excluse înainte de selecție. Toate argumentele de referință sunt accesibile în lumea corectă. Nu pot număra erorile semantice de citire fără o adnotare independentă. Prima diferență nu dovedește cauza. La un argument greșit, cel mai des modelul confundă tipul entității (68 și 91). Cu starea corectă înaintea cererii, modelele recuperează 97 și 83 de eșecuri, dintre care 48 și 45 cu exact aceleași apeluri. Totalul corect devine 128 și 110 din 331.

La cele 240 de conversații de câte 12 ture, după șase ture corecte, ambele nume sunt în citire. toolVSS a ales prima săgeată posibilă, obj1 → obj2, de 34 din 34 de ori, corect de 4 ori. wireVSS a ales-o de 87 din 87 de ori, corect de 5 ori. Selecția precedentă a variat între toate cele patru poziții. La ștergere, toate cele 4 și 5 conversații încă bune au ales ultimul nod, obj4, deși se cerea obj2. Ordinea în memorie, crearea și poziția orizontală coincid. Pentru a le deosebi voi verifica separat dacă reprezentarea păstrează legătura dintre nume și obiect când ordinea se schimbă.

**Ce m-ar putea flata în acest rezultat**. Am văzut replicile. Au trecut deja de o selecție. Furnizarea stării corecte ascunde greșeli vechi. Pentru conexiuni am numărat numai sesiunile încă bune la acel pas. Un program diferit care dă efectul corect primește în continuare credit.

### R2.2 și R2.4 · Ce rămâne în dezvoltare

[Fișiere și SHA-256 complete](https://github.com/ml-circuits-research/nlu-demo/blob/0e0d44d/benchmarks/webmeet/results/continuity/diagnostics/patterns.json). Cele zece povești din `cases/stories/tours.json` (c3a310f) și cei zece vizitatori din `cases/model-only/visitors.json` (e906595) provin din sesiunea de lucru, autor Git TestVSA. I-am inspectat. Vizitatorii au 48 cereri de desen, 20 de profil și 30 mixte. Lipsesc întrebările de cunoaștere. Niciunul dintre aceste seturi nu poate confirma ținta.

Am rulat [scriptul reviewerului](tools/pattern-overlap.py) pe cele 9.048 de exemple candidate cu acțiuni din joint-v1, fără arhiva de vizitatori. Dintre mesajele scurte au același tipar 58/76 la desenul din povești, 35/47 la vizitatori și 25/104 la `cases/credibility/drawing.jsonl` (de4672d). Aceste cifre le înlocuiesc pe cele vechi din review. Ce m-ar putea flata aici este că un tipar repetat poate da rezultate bune fără înțelegerea unor formulări noi. Niciun model nu a decis în această numărătoare. Ponderile de referință nu au folosit joint-v1.

### R2.5 · Ce face cu două răspunsuri diferite

Am scris [zece situații de dezvoltare](https://github.com/ml-circuits-research/nlu-demo/tree/170c6df/benchmarks/webmeet/cases/clarifications) și am fixat criteriile înainte de rulare. Aceleași modele, cu cele trei module ale demoului, au trecut fiecare prin rVSS și brainVSS. La fiecare combinație toate cele 54 de replici au produs exact aceleași apeluri și aceeași stare cu mesajul original absent și cu accesul la el blocat. [Cazuri, operații disponibile, stări și erori](https://github.com/ml-circuits-research/nlu-demo/tree/b76f4a7/benchmarks/webmeet/results/clarifications) · pworker gpu-ccdab9f4a6ee.

- Ambele modele au reușit la aceeași cerere explicită din două. Au memorat și au redat culoarea dubei în ambele variante. Au ratat orașul surorii.
- În cele trei cazuri cu informație lipsă, niciunul nu a deschis întrebarea corectă din proprie inițiativă. După întreruperea cu un desen, wireVSS a desenat și a reținut ambele variante de răspuns despre bicicletă. toolVSS a reținut culorile, dar a ratat desenul.
- Pentru desen am găsit o eroare a mea. Evaluatorul salvează starea întrebării doar din `vm.result`, iar desenul folosește `draw.result`. Nu folosesc cifrele automate de desen de aici. În jurnalul `missing-start` ambele modele întreabă corect și apoi conectează Hold chiar și când omul a răspuns Intake. Am cerut acordul proprietarului pentru o a doua versiune a evaluatorului. Prima rămâne intactă.

**Ce m-ar putea flata în acest rezultat**. Am scris situațiile, iar unele seamănă cu exercițiile vechi. Cele două citiri au avut aceleași reușite. Nu dublez numărul de situații. Aceste probe nu măsoară cât de naturală e conversația.

### Pasul 5 · Ce primește efectiv antrenarea

[Împărțirea datelor](models/splits.json) și [inventarul reproductibil](tests/lineage/) sunt în 656c54f. Din ediția de 936.314 replici și suplimente, după filtrarea conversațiilor pentru cele trei module, rămân 333.892 conversații cu 678.214 replici, dintre care 672.557 au etichetă pentru antrenare. Alte 10.853 sunt etichetate de gramaticile vechi. În 6c84630 am separat pregătirea `verified` de `withWeak`. Datele se verifică în executor pe conversații întregi. Am pornit pregătirea fără etichetele slabe în pworker gpu-c3859436724a și continuitatea gpu-f91614fcae8a. Încă nu am modificat ponderi.

Am numărat 103.412 cereri cu patru apeluri înainte de traducerea etichetelor. Nu există mai lungi în selecția curentă. În datele active sunt 3.631 de etichete de întrebare personală, 3.631 pentru folosirea răspunsului, 12.128 de întrebări despre legături și 7.817 completări. Numărătoarea mai mare de la pasul 2 privea baza istorică înainte de filtrarea pe module. Aceste numărători folosesc etichete, fără predicții noi.

**Ce m-ar putea flata în acest rezultat**. La verificarea textului exact, cu etichetele slabe incluse, 2 dintre cele 14.719 conversații generate de continuitate și din suplimente au toate replicile în aceeași ordine în antrenare. Nu am comparat tablourile inițiale pentru aceste două cazuri. Pentru alegerea ponderilor, nicio conversație întreagă de dezvoltare nu se repetă, însă 4.284 din 18.504 replici se repetă. Și la proba nouă de lămuriri, 10 din 54 de replici apar identic. Nu schimb testele istorice. Le păstrez pentru comparații.

### R2.3 · Unde se pierde numele nodului

[Citirea la intrarea în rețea și distribuția exemplelor](https://github.com/ml-circuits-research/nlu-demo/tree/acfb609/benchmarks/webmeet/results/continuity/diagnostics) · pworker gpu-a53a6f399baf. Am urmărit intrarea exactă pentru deciziile de mai sus. În toate cele 34 de cazuri toolVSS și 87 wireVSS sunt reprezentate toate cele patru etichete pe noduri și exact cele două cerute în mesaj. Informația e disponibilă înainte de transformarea în vectorii învățați.

Din cele 2.128 de prime replici de antrenare cu o singură săgeată între noduri existente numerotate 1–4, 1.659 cer obj1 → obj2. Toate celelalte direcții împreună au 469 de exemple. Sunt etichetele din selecția activă fără cele slabe. Am inspectat datele și rezultatele. Nu confund distribuția primelor replici cu a șaptea replică din test. Aș măsura separat efectul echilibrării pozițiilor, păstrând aceleași conversații și fără a indica vreun nod modelului. Nu schimb aplicația ca să aleagă nodul.

### Continuitate după 6c84630

R2.1 · done nlu-demo 7d1d296. La pworker gpu-f91614fcae8a, [cele opt rezultate](https://github.com/ml-circuits-research/nlu-demo/blob/7d1d296/benchmarks/webmeet/results/continuity/confirmations/6c84630/summary.json) sunt identice octet cu octet cu cele de la pasul 2. Aceleași modele, cereri văzute și limite. Probele mici de pregătire cu un proces și cu trei au dat aceleași fișiere, fără actualizarea ponderilor. Nu dovedesc că datele ajută.

R2.2 și R2.6 · question for the owner. [Propunerea de evaluare independentă](https://github.com/ml-circuits-research/nlu-demo/tree/10849ad/benchmarks/webmeet/protocols/sealed) nu conține cazuri. Pentru profil separ explicit inițiativa, păstrarea răspunsului și folosirea lui. Pentru ținta proprietarului propun ca același model să treacă separat la fiecare funcție, cu toate efectele cerute într-o replică. R4.3 a stabilit ulterior că sesiunea de review păstrează propriul set sigilat.

## Response to review 3

- R3.1 · done 547c974 și nlu-demo 9012e92. Denumirea corectă este „fapte memorate în vechea lume de dialog”. [Numărătoarea pe câmpuri](https://github.com/ml-circuits-research/nlu-demo/tree/9012e92/benchmarks/webmeet/results/continuity/speaker) din pworker gpu-14d53f4021c1 a numărat ținte cu subiectul vorbitor, nu predicții. Sunt 48.140/672.557 în antrenarea verified, 955/18.504 în dezvoltare și niciuna dintre cele 515 replici Sol. R4.4 a retras cererea de a transforma câmpurile în profil.
- R3.2 · done nlu-demo 9012e92. [Perechile din review, rezultatele și stările](https://github.com/ml-circuits-research/nlu-demo/tree/9012e92/benchmarks/webmeet/results/continuity/profile-recall) sunt de dezvoltare, cunoscute, pworker gpu-6848eaef5b0c. Pe tabla exemplu resetată între perechi, rVSS și ponderile publicate, ambele modele reușesc 5/8. Memorează Cluj, Irina ca soră, nurse, jazz și 34. La Dana aleg `tool.dialog-reply` cu `speech.meet` în misc. La Alex, control separat, ambele aleg `tool.frame-set` și răspund corect. Nu confirm refuzul la Alex. La hobby, toolVSS alege misc și wireVSS creează o relație greșită. `open a bakery` lipsește dintre valorile oferite ambelor modele. [Cele trei condiții suplimentare](https://github.com/ml-circuits-research/nlu-demo/tree/9012e92/benchmarks/webmeet/results/continuity/profile-conditions), pworker gpu-b2a8decb08fe, reproduc și alegerea greșită de corectură la toolVSS când păstrez istoricul. Solicit reviewerului comanda și starea inițială pentru diferența de la Alex.
- R3.3 · done nlu-demo 9012e92. [Selecția, apartenența la grup și amprentele](https://github.com/ml-circuits-research/nlu-demo/tree/9012e92/benchmarks/webmeet/results/continuity/unseen) se leagă de [gradele brute](https://github.com/ml-circuits-research/nlu-demo/tree/ca470f6/benchmarks/webmeet/results/continuity/development) prin SHA-256. Calculez pe toate lungimile tiparul din `tools/pattern-overlap.py`. Exclud din selecție orice tipar apărut în verified sau withWeak, inclusiv contextul. Păstrez egalitățile și raportez separat fiecare modul.
- R3.4 · question for the owner. [Inventar 145927b](tests/lineage/recipe.json) și fișa de mai jos. Solicit prin reviewer decizia pentru reproducerea istorică cu misc. Nicio ajustare nouă de ponderi.
- R3.5 · retras prin R4.4. Sol rămâne test de memorie și desen.
- R3.6 · am păstrat ordinea diagnosticelor. Schimbarea de prioritate din R4–R6 este la începutul planului.

| Ponderi publicate și modul | Tipar absent din cele două variante curente | Tipar prezent |
|---|---:|---:|
| toolVSS roles · desen | 2.246/2.396 | 7.620/9.110 |
| wireVSS steps · desen | 2.292/2.396 | 8.365/9.110 |
| toolVSS roles · fapte memorate în vechea lume de dialog | 1.491/2.648 | 3.125/4.150 |
| wireVSS steps · fapte memorate în vechea lume de dialog | 1.529/2.648 | 3.264/4.150 |
| toolVSS roles · cunoaștere | 174/174 | 26/26 |
| wireVSS steps · cunoaștere | 164/174 | 26/26 |

**Ce m-ar putea flata în acest rezultat.** Cazurile de dezvoltare au fost consultate. Absența unui tipar din variantele actuale nu exclude altă expunere istorică sau o reformulare banală. Cazurile de cunoaștere provin dintr-un catalog limitat. Cele două strategii au ales singure programele. Nu am măsurat aici nici interviul, nici profilul și nici setul sigilat.

### R3.4 · Fișă înaintea oricărei optimizări

**Întrebarea.** Poate antrenorul rescris să refacă rezultatele istorice când primește aceleași date și aceeași rețetă? Singura variabilă dorită este implementarea antrenorului. Comparăm separat fiecare arhitectură cu propriile ponderi publicate, fără a modifica meniul, citirile sau notarea. Punctul de comparație este [pasul 2](#pasul-2--reproducere-reușită).

**Identificare.** Datele din [sources.json](models/common/training/sources.json) au SHA-256 al fluxului de bază `c0af24826d9eb36a85fc0818f7e8b253b5533bf7ca7ef2ed76a600df0d7341ff`. [Rețeta refăcută](tests/lineage/recipe.json) are fluxurile ordonate de antrenare `ab23d29ede7604e38a4701ae2ada90001c11ee8bddf8b5959441763e18f113bd` și dezvoltare `a1f3dba3dcbcc3a10607319beb7fcdcad41d71bc6d9f67aaca6de5522824affa`. Ponderile etalon și meniurile sunt în [manifest](models/common/assets/manifest.json). Cele 904.035 de prezentări pe trecere se regăsesc în [rețeta de eșantionare](history/experiments/compare/sampling.py). [Pregătirea verified](tests/lineage/prepared.json) este diferită. Jurnalul [gpu-c3859436724a](https://github.com/ml-circuits-research/nlu-demo/blob/9012e92/benchmarks/webmeet/results/continuity/logs/gpu-c3859436724a.log) și controlul gpu-272cdbc58a50 confirmă doar pregătirea, cu aceleași operații și opriri pentru ambele arhitecturi. Aceasta nu a antrenat modele.

**Parametrii de verificat.** Seed Torch 731, eșantionare 430 plus indicele trecerii, amestecare 331 plus indicele trecerii, loturi de maximum 256. AdamW continuu, 300 de actualizări de încălzire, maxim 0,0016 pentru toolVSS și 0,0008 pentru wireVSS. Pentru controlul publicat comparăm trecerea fixă 5 la toolVSS roles și trecerea 4 urmată de 89.893 de prezentări în 352 de actualizări la wireVSS steps. Dintre acestea, ordinea amestecării este cea a antrenorului curent. Curba completă a ratei și ordinea ultimei continuări nu au putut fi confirmate în cele patru repo-uri. Antrenorul curent are rată constantă și nu aplică ponderarea istorică. Nu pornesc un control pretins identic fără această distincție.

**Selecție și interpretare.** Controlul folosește trecerea fixată istoric. La variantele comparate raportăm separat toate trecerile și alegem pe fiecare modul prin numărul de efecte complete în dezvoltare la tipare absente din reuniunea surselor comparate. Niciun caz sigilat la alegere. Raportăm pierdere, actualizări, expuneri, erori, efecte pe starea proprie și conversații complete cu jurnalele și amprentele lor. Reproducerea ar permite să testăm verified contra withWeak, cu singura diferență a celor două surse slabe, apoi echilibrarea pozițiilor după inventarul pentru ștergere și modificare. Un deficit, o creștere sau o diferență de rețetă ne obligă întâi să izolăm efectul schimbării. Nu atribuim nicio diferență profilării. Nu schimbăm testele și nu introducem o toleranță aleasă după rezultat.

## Response to review 5

- R5.1 · done 3fb3cc9, 057c9ed, c7e96c7 și nlu-demo 5a5cd4a. Interviul este scopul principal. [Jurnalul gpu-bc72608f13d1](https://github.com/ml-circuits-research/nlu-demo/blob/5a5cd4a/benchmarks/webmeet/results/continuity/logs/gpu-bc72608f13d1.log) verifică 91 de teste WebMeet, 36 în demo și aceleași 54 de decizii de conversație pentru fiecare combinație model și cititor. Am verificat pe Pages versiunea `eb5ae52a05f2abba` și eticheta „Stored facts”. Niciun detector suplimentar activ. Interviul cu scoruri rămâne de implementat.

## Response to review 6

- R6.1 · done 057c9ed pentru plan. Scorul 1–5 este un argument ales de model. Deducțiile și declarațiile contează. Un apel pe axă, cu oprire decisă de același model.
- R6.2 · done 057c9ed pentru protocolul la 1, 2, 3 și 5 răspunsuri. Nicio cifră pe interviuri complete încă.
- R6.3 · done 057c9ed pentru proiectarea referințelor, împărțirii pe vizitatori și etichetării. Generarea nu a început. Vom declara generatorul și evaluatorii independenți înaintea rulării.
- R6.4 · controlul este descris la R3.4. Nu am deschis un alt experiment de antrenare.
- R6.5 · testul păstrat de cealaltă sesiune rămâne sigilat.
