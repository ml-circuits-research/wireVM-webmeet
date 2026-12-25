# Plan: desenarea în WebMeet

Starea e în [status.md](status.md). Review-ul din [review.md](review.md) vine o dată la trei ore sau când îl cere proprietarul. Planul și starea se rescriu cel puțin o dată pe oră cât se lucrează. Scris pe 25 decembrie, 12:37.

## Hotărârile proprietarului

- **24 decembrie.** Cuvintele de domeniu stau în unelte, iar regulile și listele nu se înmulțesc. Se publică un model care face mult mai mult bine și câteva greșeli; pragul e să nu strice (fără ștergeri necerute, fără noduri schimbate la întâmplare). Versiuni major.minor.build. Publicare rar, testare local.
- **25 decembrie, 00:00.** Contradicțiile din date le rezolv eu, cât mai logic, și le notez.
- **07:30–08:30.** De acord în principiu cu o operație pe o mulțime de noduri; proprietarul propune o mulțime de mulțimi cu etichete care nu sunt text. „auto-draw” să fie recunoscut de model. Replicile de desen să fie propoziții. Timpul lângă răspuns, cu contor. Viteza pe telefon.
- **10:38.** Se pierde prea mult timp cu verificările: după o schimbare în unelte, doar verificarea rapidă; setul întreg o dată, înaintea unei publicări; publicări mai rare.
- **10:45.** Prea multă atenție pe greșeli și prea mult cod în unelte; multe greșeli vin din faptul că modelul a văzut prea puține date. **De acum: date mai multe și mai bune, nu reguli noi.** Reguli doar pentru acțiuni distructive, pentru o setare aleasă de vizitator și pentru erori ale uneltei. După antrenare, regulile care nu mai sunt declanșate se scot.

## Unde suntem

Pe pagină: **wireVSS 2.2.173** (25 decembrie, 10:40), al treilea build de azi pe modelul de la 2.2.170.

**Propus pentru 3.0.174, aștept cuvântul proprietarului** (versiune majoră): a doua trecere a antrenării `runs/v18`, pe 8.860 de conversații scrise (2.610 de azi), cu operația pe rând și cu cuvintele bifei vizibile. Pagina e construită local și verificată în browser.

| Ce se măsoară | Pe pagină | Propus |
| --- | ---: | ---: |
| „Toate nodurile” pe un desen de 10 noduri: toate schimbate | 0 din 6 | 5 din 6 |
| Toate nodurile de un fel, exact | 2 din 8 | 8 din 8 |
| Bifa Auto-draw spusă pe nume | 11 din 24 | 21 din 24 |
| Negații: desen exact, din 89 | 43 | 50 |
| Schițe din poveste, din 80 | 48 | 55 |
| Povești din Replay pe pagină: noduri · săgeți | 129 · 123 | 136 · 131 |
| Desene întregi pe cele șase seturi, din 1.349 | 888 | 889 |
| Un nod pierdut sau redenumit necerut, din 1.049 | 12 | 14 |

Ce nu e mai bine: cele șase seturi vechi sunt pe loc; în poveștile din Replay modelul nou a întors o dată o săgeată necerut; referirile scad cu trei desene din 160.

**Ce spun măsurătorile despre cauză.** Modelul rezolvă 99% din rândurile văzute la antrenare, 89% din aceleași cereri cu alte nume și 58% din formulările nevăzute. Seria de ieri cu un sfert, jumătate și toate formulările dă 31%, 36% și 42%: circa șase puncte la fiecare dublare.

**Date azi:** 3.791 de conversații noi scrise de Opus 5.5, în patru runde; lotul are 10.041 (6.250 aseară).

## Ce urmează, în ordine

1. **Publicarea 3.0.174**, la cuvântul proprietarului. Tot atunci se alege între trecerea propusă și antrenarea `runs/v20` (aceleași setări, plus runda a treia de date, 1.181 conversații pe familiile cu cele mai multe eșecuri), care se termină pe la 12:50.
2. **Încă date, țintit.** Pe feluri de cerere, cele mai slabe la modelul propus: un graf întreg dintr-un singur mesaj (33 din 75), mai multe mesaje la rând (14 din 39), „celălalt” și „cel nou” (4 din 20 fiecare), numărul de ordine (4 din 20), „amândouă” (7 din 20).
3. **Două capabilități care lipsesc în unealtă, nu date:** „același lucru și pentru X” (0 din 20: modelul nu vede mesajul dinainte, iar registrul conversației nu ține ultima operație) și nodul numit printr-o săgeată, „cel spre care arată A” (0 din 20: căutarea nu citește săgețile).
4. **Regulile de azi care nu mai au de lucru se scot.** Pe seturi și povești refuză ceva doar trei reguli; pe probe mai sunt necesare cea pentru numele care spune ce a făcut cineva și cea pentru bifa oprită. Celelalte se judecă după următorul review, pe seturile ascunse.
5. **Viteză, mai departe**: citirea sintaxei e partea cea mai mare (ține de soplang-nlu); buclele rețelei din JavaScript în WebAssembly; starea conversației calculată o dată pe mesaj.

## Ce vreau verificat la următorul review

1. 2.2.173 pe seturile ascunse: șirurile necerute, ștergerile, bifa oprită.
2. Versiunea 11 schimbă textul rezultatului unei editări, pe care modelul îl vede; pe seturile mele 48 de mesaje din circa 1.700 au alte apeluri, cu aceleași totaluri.
3. Regulile adăugate azi (`references.mjs`, `negation.mjs`, `index.mjs`, `request.mjs`, `interview.mjs`): care opresc ceva pe seturile ascunse și care refuză cereri bune?

## Scăpări cunoscute

- Până la 3.0.174, „toate nodurile …” schimbă cel mult cinci-șase noduri, iar bifa spusă pe nume merge în 11 formulări din 24.
- Comutatorul Auto-draw nu se salvează cu desenul.
- Două antrenări aproape identice diferă cu până la 15 puncte pe un set: orice comparație cere aceeași sămânță sau două rulări.
