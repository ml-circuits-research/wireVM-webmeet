# Plan: desenarea în WebMeet

Starea e în [status.md](status.md). Review-ul din [review.md](review.md) vine o dată la trei ore sau când îl cere proprietarul. Planul și starea se rescriu cel puțin o dată pe oră cât se lucrează. Scris pe 25 decembrie, 13:40.

## Hotărârile proprietarului

- **24 decembrie.** Cuvintele de domeniu stau în unelte, iar regulile și listele nu se înmulțesc. Se publică un model care face mult mai mult bine și câteva greșeli; pragul e să nu strice (fără ștergeri necerute, fără noduri schimbate la întâmplare). Versiuni major.minor.build. Publicare rar, testare local.
- **25 decembrie, 00:00.** Contradicțiile din date le rezolv eu, cât mai logic, și le notez.
- **07:30–08:30.** De acord în principiu cu o operație pe o mulțime de noduri; proprietarul propune o mulțime de mulțimi cu etichete care nu sunt text. „auto-draw” să fie recunoscut de model. Replicile de desen să fie propoziții. Timpul lângă răspuns, cu contor. Viteza pe telefon.
- **10:38.** Se pierde prea mult timp cu verificările: după o schimbare în unelte, doar verificarea rapidă; setul întreg o dată, înaintea unei publicări; publicări mai rare.
- **10:45.** Prea multă atenție pe greșeli și prea mult cod în unelte; multe greșeli vin din faptul că modelul a văzut prea puține date. **De acum: date mai multe și mai bune, nu reguli noi.** Reguli doar pentru acțiuni distructive, pentru o setare aleasă de vizitator și pentru erori ale uneltei. După antrenare, regulile care nu mai sunt declanșate se scot.
- **12:40.** Fără grabă cu publicarea: proprietarul testează spre seară. Aleg varianta cea mai bună și o public în după-amiaza asta.
- **13:00.** Din propunerile review-ului de la 12:55 se iau cele care au sens. Reguli în unelte cât mai puține și mai compacte, cu sprijin de la mașina virtuală. Datele, documentația despre cum se fac lucrurile, construirea și arhitectura se țin în ordine.
- **13:10.** Felul unui cuvânt și forma lui de bază se fac ca extensie separată în soplang-nlu, fără să fie atins ce există acolo.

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

**Date azi:** 5.331 de conversații noi scrise de Opus 5.5, în opt runde; lotul are 11.581 (6.250 aseară). Ultimele trei runde răspund review-ului: forme la plural (283), aranjare față de formă pe tot desenul, ștergeri spuse blând, ștergeri de două-trei noduri, săgeți șterse, mesaje care nu cer nimic (458), întrebări despre desen care primesc răspuns (227, cu două operații noi în formatul de scriere).

**În lucru acum:** antrenarea `runs/v22` (`gpu-0c61584c4bb8`, 372.052 de rânduri, trei treceri, gata pe la 14:25) pe toate rundele. Reconstrucția completă a rândurilor am oprit-o la jumătate: mai dura 20 de minute și aducea doar exemplele cu forme la plural din fișierele vechi; rămâne pentru antrenarea următoare.

**Făcut din lista review-ului, de la 13:00:**
- Bucla peste o mulțime de noduri e a mașinii virtuale (`wireVMTools/common/sets.mjs`); unealta de desen editează un singur nod. A dispărut din unealtă lista celor trei operații și bucla ei. Șase fâșii de rânduri reconstruite ies identice octet cu octet.
- În soplang-nlu, un modul adăugat (`lib/word-detail.mjs`): clasa unui cuvânt de gramatică, numerale, forma de bază a verbului, singularul substantivului. Cititorii și sintaxa lor nu sunt atinși.
- O eroare a uneltei: o formă la plural („diamonds”) era înțeleasă doar pentru primul nod al mesajului. Reparată.
- Documentația are o secțiune despre desen, în engleză și română.

## Ce urmează, în ordine

1. **Antrenarea `runs/v22` măsurată și publicată ca 3.0.174** în după-amiaza asta, cu varianta cea mai bună dintre `v18`, `v20`, `v21`, `v22`. Înainte de publicare scot regulile care nu mai refuză nimic pe seturile măsurate.
2. **O singură regulă pentru ștergeri în locul celor cinci** (review, 5.2): un nod pleacă doar dacă mesajul îi cere ștergerea; altfel vizitatorul e întrebat. Pagina întreabă deja înaintea oricărei ștergeri, deci regula se sprijină pe asta. O fac după publicare și o judec pe seturile ascunse ale review-ului, fiindcă schimbă o acțiune distructivă.
3. **Registrul de mulțimi cu etichete în starea conversației**, ținut de mașină (review, 6.1, 6.2, 6.4; forma propusă de proprietar): pomenite, schimbate, create, găsite, excluse. „Toate în afară de X” devine o diferență de mulțimi făcută înaintea apelurilor, nu un refuz pe fiecare nod.
4. **Cuvintele de gramatică scoase din unealtă** (review, 5.4, 5.5): unealta întreabă modulul din soplang-nlu. Cere ca pagina să încarce tabelele de cuvinte, adică o versiune nouă a pachetului cititorului.
5. **Răspunsurile la întrebări ca propoziții.** Acum sunt brute („rug (rounded, grey, medium, x=320, y=0) → Side table”). Modelul vede textul răspunsului, deci e o versiune nouă de execuție, cu măsurare.
6. **Întrebări despre număr** („câte noduri sunt?”): operația există, dar nu înțelege pluralul; se leagă de punctul 4.
7. **Reconstrucția tuturor rândurilor și o antrenare pe ele**, cu tot ce s-a reparat azi în unealtă.
8. **Viteză, mai departe**: citirea sintaxei; buclele rețelei din JavaScript în WebAssembly.

## Ce vreau verificat la următorul review

1. 2.2.173 pe seturile ascunse: șirurile necerute, ștergerile, bifa oprită.
2. Versiunea 11 schimbă textul rezultatului unei editări, pe care modelul îl vede; pe seturile mele 48 de mesaje din circa 1.700 au alte apeluri, cu aceleași totaluri.
3. Regulile adăugate azi (`references.mjs`, `negation.mjs`, `index.mjs`, `request.mjs`, `interview.mjs`): care opresc ceva pe seturile ascunse și care refuză cereri bune?

## Scăpări cunoscute

- Până la 3.0.174, „toate nodurile …” schimbă cel mult cinci-șase noduri, iar bifa spusă pe nume merge în 11 formulări din 24.
- Comutatorul Auto-draw nu se salvează cu desenul.
- Două antrenări aproape identice diferă cu până la 15 puncte pe un set: orice comparație cere aceeași sămânță sau două rulări.
