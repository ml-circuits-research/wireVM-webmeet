# Plan: desenarea în WebMeet

Starea e în [status.md](status.md). Review-ul din [review.md](review.md) vine o dată la trei ore sau când îl cere proprietarul. Planul și starea se rescriu cel puțin o dată pe oră cât se lucrează. Scris pe 25 decembrie, 13:01.

## Hotărârile proprietarului

- **24 decembrie.** Cuvintele de domeniu stau în unelte, iar regulile și listele nu se înmulțesc. Se publică un model care face mult mai mult bine și câteva greșeli; pragul e să nu strice (fără ștergeri necerute, fără noduri schimbate la întâmplare). Versiuni major.minor.build. Publicare rar, testare local.
- **25 decembrie, 00:00.** Contradicțiile din date le rezolv eu, cât mai logic, și le notez.
- **07:30–08:30.** De acord în principiu cu o operație pe o mulțime de noduri; proprietarul propune o mulțime de mulțimi cu etichete care nu sunt text. „auto-draw” să fie recunoscut de model. Replicile de desen să fie propoziții. Timpul lângă răspuns, cu contor. Viteza pe telefon.
- **10:38.** Se pierde prea mult timp cu verificările: după o schimbare în unelte, doar verificarea rapidă; setul întreg o dată, înaintea unei publicări; publicări mai rare.
- **10:45.** Prea multă atenție pe greșeli și prea mult cod în unelte; multe greșeli vin din faptul că modelul a văzut prea puține date. **De acum: date mai multe și mai bune, nu reguli noi.** Reguli doar pentru acțiuni distructive, pentru o setare aleasă de vizitator și pentru erori ale uneltei. După antrenare, regulile care nu mai sunt declanșate se scot.
- **12:40.** Fără grabă cu publicarea: proprietarul testează spre seară. Aleg varianta cea mai bună și o public în după-amiaza asta.
- **13:00.** Din propunerile review-ului de la 12:55 se iau cele care au sens. Reguli în unelte cât mai puține și mai compacte, cu sprijin de la mașina virtuală. Datele, documentația despre cum se fac lucrurile, construirea și arhitectura se țin în ordine.

## Unde suntem

Pe pagină: **wireVSS 2.2.173** (25 decembrie, 10:40).

**Propus pentru 3.0.174:** a doua trecere a antrenării `runs/v18` (operația pe rând, cuvintele bifei vizibile, 8.860 de conversații). Review-ul de la 12:55 a măsurat-o pe seturile ascunse:

| Ce se măsoară | Pe pagină | Propus |
| --- | ---: | ---: |
| „Toate în afară de X”, schimbări făcute, din 50 | 7 | 25 |
| Negații: schimbări cerute făcute, din 112 | 46 | 67 |
| Aranjare cerută, făcută, din 56 | 18 | 23 |
| Schimbări pe un desen, 204 pași: reușiți · greșiți · necerute | 169 · 6 · 29 | 164 · 4 · 26 |
| Ștergeri cerute, făcute, din 58 | 39 | 33 |
| Noduri șterse necerut | 2 | 6 |

Slăbiciuni găsite de review: de patru ori o formă pusă pe toate nodurile la o cerere de aranjare (21 de schimbări necerute); două ștergeri de rând, 12 noduri, oprite doar de regula de azi; ștergerile spuse blând scad.

**Date azi:** 4.363 de conversații noi scrise de Opus 5.5, în cinci runde; lotul are 10.613 (6.250 aseară). O a șasea rundă mică (forme la plural) e în scriere.

**În lucru acum:** toate rândurile se reconstruiesc într-o singură construcție (`runs/v22`), după ce am găsit că exemplele cu o formă la plural („into circles”) erau aruncate; urmează antrenarea pe tot.

## Ce urmează, în ordine

1. **Antrenarea `runs/v22` pe toate datele, măsurată și publicată ca 3.0.174** în după-amiaza asta, cu varianta cea mai bună dintre `v18`, `v20`, `v21`, `v22`.
2. **Bucla peste o mulțime trece în mașina virtuală** (review, 6.3). Azi e în unealta de desen, pentru trei operații numite într-o listă. În mașină, orice loc care primește un obiect primește și o mulțime, iar unealta e chemată o dată pe nod, pe drumul pentru un singur nod.
3. **O singură regulă pentru ștergeri în locul celor cinci** (review, 5.2): un nod pleacă doar dacă e obiectul unei propoziții care cere ștergerea; altfel vizitatorul e întrebat, nu refuzat.
4. **Registrul de mulțimi cu etichete în starea conversației**, ținut de mașină (review, 6.1 și 6.2; forma propusă de proprietar): pomenite, schimbate, create, găsite, excluse. Din el se rezolvă „the new one”, „the rest”, „them”, iar apoi „same for X” (0 din 20 azi).
5. **Cuvintele de gramatică într-un singur loc, la mașina virtuală** (review, 5.4): 292 din cele 664 de cuvinte ale uneltei de desen sunt gramatică generală; trec într-o carte comună, folosită și de unealta de profil. Tot aici: listele se citesc pe locul din propoziție, nu oriunde în mesaj (review, 5.1).
6. **Date pentru golurile din review:** întrebări despre desen care primesc răspuns (cere operații noi în formatul de scriere: descrie un nod, numără, descrie desenul), ștergeri spuse blând, aranjare față de formă pe tot desenul.
7. **Documentația** (`docs/index.html`, `docs/ro.html`, nescrise din 21 decembrie): versiunile de execuție, drumul datelor de la cerința către scriitor până la antrenare, construirea unei versiuni a paginii, mulțimile și regulile uneltei de desen.
8. Notat în soplang-nlu ca cerere, nu făcut aici: felul unui cuvânt dependent, pronumele ca nucleu și forma de bază a verbului ar scoate circa 110 cuvinte din liste (review, 5.5).
9. **Viteză, mai departe**: citirea sintaxei; buclele rețelei din JavaScript în WebAssembly.

## Ce vreau verificat la următorul review

1. 2.2.173 pe seturile ascunse: șirurile necerute, ștergerile, bifa oprită.
2. Versiunea 11 schimbă textul rezultatului unei editări, pe care modelul îl vede; pe seturile mele 48 de mesaje din circa 1.700 au alte apeluri, cu aceleași totaluri.
3. Regulile adăugate azi (`references.mjs`, `negation.mjs`, `index.mjs`, `request.mjs`, `interview.mjs`): care opresc ceva pe seturile ascunse și care refuză cereri bune?

## Scăpări cunoscute

- Până la 3.0.174, „toate nodurile …” schimbă cel mult cinci-șase noduri, iar bifa spusă pe nume merge în 11 formulări din 24.
- Comutatorul Auto-draw nu se salvează cu desenul.
- Două antrenări aproape identice diferă cu până la 15 puncte pe un set: orice comparație cere aceeași sămânță sau două rulări.
