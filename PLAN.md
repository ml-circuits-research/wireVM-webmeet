# Plan: desenarea în WebMeet

Starea e în [status.md](status.md). Review-ul din [review.md](review.md) vine o dată la trei ore sau când îl cere proprietarul; îl citesc după fiecare review nou. Planul și starea se rescriu cel puțin o dată pe oră cât se lucrează. Ce spune review-ul se măsoară, nu se ia de bun. Scris pe 25 decembrie, 09:15.

## Hotărârile proprietarului

- **24 decembrie, 04:45.** Cuvintele de domeniu stau în unelte; mașina virtuală lucrează numai cu ce e generic în limbă și cu starea conversației. Regulile și listele nu se înmulțesc.
- **09:25–12:25.** Se publică un model care face mult mai mult bine și câteva greșeli; pragul e să nu strice: fără ștergeri necerute, fără noduri schimbate la întâmplare. Eșecurile sunt date lipsă (le scrie Opus 5.5) sau capabilități lipsă în unelte.
- **14:00–23:55.** Layout, drag, povești în Replay, serii, conectare automată, id-uri, versiuni major.minor.build, bifa Auto-draw, timpul pe replică, replici variate. Publicare rar, testare local.
- **25 decembrie, 00:00.** Contradicțiile din date le rezolv eu, cât mai logic, și le notez.
- **07:30–08:30.**
  - De acord în principiu cu o operație pe o mulțime de noduri. Proprietarul propune o mulțime de mulțimi cu etichete, iar eticheta să nu fie text. Răspunsul meu: o căutare întoarce un tabel, eticheta e locul rândului, iar o operație primește un rând sau un loc dintr-un rând. Nu construiesc până nu spune că e mulțumit de formă.
  - „auto-draw” să fie recunoscut de model: aprobat.
  - Cu bifa oprită pagina tot desena din vorbe: de reparat.
  - Replicile de desen să fie propoziții întregi.
  - Timpul să stea lângă răspuns, cu un contor care crește cât durează.
  - Viteza: 15–28 de secunde pe telefon Android, în Chrome, pentru câteva propoziții.

## Unde suntem

Pe pagină: **wireVSS 2.2.172** (25 decembrie, 09:12). Două publicări azi-dimineață pe modelul de la 2.2.170, fiecare verificată întâi local în browser: 2.2.171 la 08:40 (reparații) și 2.2.172 (replici ca propoziții, rezultatul afișat parte cu parte, o redenumire necerută oprită).

| Găsit la 2.2.170 | Acum |
| --- | --- |
| „Remove every red node.” ștergea primele patru noduri, oricare ar fi culoarea | Căutarea „toate de un fel” ține seama de descriere: doar nodurile roșii |
| O întrebare despre desen („Is every node a rectangle?”) schimba forma tuturor nodurilor (review 03:45) | Un mesaj care e numai întrebare nu schimbă nimic |
| Ștergeri în șir pe tot desenul la o cerere de aranjare (review 03:45) | Toate de un fel se șterg doar dacă mesajul are un cuvânt de ștergere |
| Cu Auto-draw oprit, 10 din 20 de propoziții obișnuite desenau | 0 din 20; cererile directe desenează ca înainte |
| Timpul stătea lângă întrebare și nimic nu se mișca în timpul lucrului | Timpul sub răspuns; contor care crește |
| Replica la o editare era numele operației („node gather dust.”) | Propoziție: „I added “Billing”.”, „I made “Mila” gold.” |
| Nimic nu se vedea până la sfârșitul unui mesaj lung | Replica și desenul fiecărei părți apar când e gata partea |
| „… Leo hugged Biscuit.” redenumea nodul Biscuit în Leo | Unealta refuză un nume pe care mesajul nu îl dă |
| Fiecare pas al modelului recalcula partea de la început | Refolosește calculul pașilor dinainte: rețeaua e de 2,4 ori mai rapidă pe un mesaj lung, cu aceleași apeluri și răspunsuri pe circa 1.700 de mesaje |

Unde se duce timpul, măsurat pe mesajul de șase propoziții al proprietarului, pe calculatorul de lucru: citirea sintaxei 0,5–0,75 s, rețeaua 1,09 s (0,44 s cu refolosire), uneltele și mașina virtuală 0,02 s. Modelul are aceeași mărime ca la 2.1.168. Telefonul e de vreo 15 ori mai lent.

## Ce urmează, în ordine

1. **Versiunea următoare a modelului (majoră, 3.0)**, de publicat doar cu acordul proprietarului:
   - cuvintele bifei („auto-draw”, „autodraw”, „enable”, „disable”, „untick”) vizibile pentru model; azi „Turn auto-draw off.” desenează un nod numit „auto-draw” (6 formulări bune din 12);
   - date noi, scrise de Opus 5.5 și trecute prin verificator: 120 de conversații cu bifa spusă pe nume, 60 cu figura de aranjare față de forma nodului („a triangle layout” față de „make every node a triangle”), 60 cu „toate nodurile roșii”.
2. **Tabelul de mulțimi** (hotărârea de la 07:30), după răspunsul proprietarului. Până atunci „toate nodurile” rămâne câte un apel pe nod, cel mult cinci-șase.
3. **Viteză, mai departe**: citirea sintaxei devine partea cea mai mare (ține de soplang-nlu; notez acolo măsurătoarea); buclele rețelei scrise în JavaScript mutate în WebAssembly; starea conversației calculată o dată pe mesaj.
4. Rămase din review: „Give the whole drawing a triangle layout.” pune forma pe noduri (se repară cu datele de la 1); „Spread the nodes out evenly.” trage săgeți necerute prin unealta de conectare; aranjarea a doar câtorva noduri numite; liste cu linii marcate.

## Ce vreau verificat la următorul review

1. Regulile noi din 2.2.171 și 2.2.172 (`parameters/references.mjs`, `negation.mjs`, `index.mjs`, `request.mjs`, până la `282c1ab`): opresc șirurile necerute de pe seturile ascunse? refuză cereri bune?
2. Cu Auto-draw oprit, uneltele de nod și săgeată desenează doar la cerere (`request.mjs`): e în limitele regulii de integritate? Unealta refuză, nu alege altă operație.
3. Refolosirea calculelor pe pagină: aceleași apeluri ca fără ea și pe seturile ascunse?
4. Versiunea 11 de execuție schimbă textul rezultatului unei editări, pe care modelul îl vede: 48 de mesaje din circa 1.700 au alte apeluri, cu aceleași totaluri. Cum arată pe seturile ascunse?

## Scăpări cunoscute, spuse dinainte

- „Toate nodurile …” schimbă cel mult cinci-șase noduri.
- Comutatorul Auto-draw nu se salvează cu desenul; undo nu îl schimbă.
- `sketch` desenează și greșeli de citire și ia „she” drept subiectul desenat ultimul.
- Două antrenări aproape identice diferă cu până la 15 puncte pe un set: orice comparație de date cere aceeași sămânță sau două rulări.
