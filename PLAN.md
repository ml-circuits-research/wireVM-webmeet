# Plan: desenarea în WebMeet

Starea e în [status.md](status.md). Review-ul vine o dată pe oră în [review.md](review.md); îl citesc înaintea fiecărui pas și măsor ce spune, nu îl iau de bun.

## Hotărârile proprietarului, 24 decembrie

- **04:45.** Cuvintele de domeniu stau în unelte; mașina virtuală lucrează numai cu ce e generic în limbă și cu starea conversației. Regulile și listele nu se înmulțesc.
- **09:25–09:50.** Rămâne versiunea 7. Se publică un model care face mult mai mult bine și câteva greșeli; pragul e să nu strice: fără ștergeri necerute, fără noduri schimbate la întâmplare. Eșecurile sunt date lipsă: Opus 5.5 scrie cereri de felurile neacoperite. Filtre simple în unelte sunt binevenite.
- **11:00–11:40.** Profilul e pentru demo: unealta de profil alege singură scoruri, cu cuvinte-cheie și corelații.
- **12:25.** Publică întâi, repară după. Făcut: 12:34 și, cu corecții, 13:56.
- **14:00–14:30.** După testul lui de mână: layoutul și drag-ul nu merg și trebuie antrenate; poveștile din „Replay tests” trebuie refăcute, mai spectaculoase și mai coerente; „create 5 nodes with labels A1..A5”; cereri vagi „fă-mi o diagramă în formă de …” cu număr ales de noduri, etichete automate (L1..L10), încă 20–30 de layouturi.
- **15:00–15:20.** „Săgeți interesante” înseamnă: conectare automată și etichete automate pe săgeți. Id-uri automate pentru fiecare element (n1, a1), scrise mic și gri, cu un comutator, și afișate în popup-ul de proprietăți.

- **16:55.** Metoda rămâne: eșecurile din folosire reală se împart în exemple lipsă (le scrie Opus 5.5) și capabilități lipsă în unelte.
- **17:00–17:05.** Versiuni în loc de numele lotului: major.minor.build. Major: se schimbă lista de unelte a modelului sau ce vede modelul. Minor: model nou antrenat. Build: contor intern care continuă de la 162 și crește la fiecare build, publicat sau intern. Azi: 1.0.162 (12:34), 1.0.163 (13:56), 1.1.164 (16:28, pe pagină); runda de pe GPU e 1.2.165. Important e să se știe care e release-ul curent.

- **18:10–18:20.** Desenul din discuție devine abilitate cu comutator. O stare a lumii, „desenează din discuție: pornit / oprit”, schimbată dintr-un buton al desenului și din vorbe; implicit pornit. Pornit: o frază de poveste e schițată (personaje și lucruri ca noduri, verbe ca săgeți cu etichetă, layout potrivit). Oprit: uneltele nu desenează nimic din discuție, doar comenzile explicite. Butoanele mici ale desenului au iconițe, nu text.

## Ce urmează, în ordine

Pe pagină: **wireVSS 1.2.165** (17:52): mai puține ștergeri necerute, săgețile se pot scoate, toate cele 32 de layouturi în meniu, exemple noi, versiune în loc de numele lotului.

1. **Versiunea 2.0: unelte noi în lista modelului.** Trei cereri ale proprietarului cer același pas: legarea automată după figură cu etichete automate (15:00), schițarea poveștii (18:10) și comutatorul ei, din buton și din vorbe (18:20). Lista de unelte a modelului e fixă în arhivă (72 de intrări), iar starea comutatorului trebuie să fie vizibilă modelului. Ordinea: (a) citesc cum s-au făcut lărgirile de meniu dinainte și scriu aici ce se schimbă în schemă, în arhivă și în pachete; (b) lărgesc meniul fără să schimb ce știe modelul și verific că cele șase seturi dau aceleași numere; (c) uneltele, cu teste; (d) exemple scrise de Opus 5.5, cu comutatorul pornit și oprit; (e) antrenare, măsurare, release 2.0. Până atunci o frază de poveste nu trebuie să deseneze nimic.
2. **Poveștile din Replay tests**: zece povești noi sunt scrise, cu layout-figură la final. Le public când modelul le duce de la primul mesaj: mai trebuie exemple cu începutul „I'm Tomasz. I keep bees …” și cu eticheta pusă sigur pe săgeată.
3. **Ce mai scapă la desen**: „Run the flow from left to right”; „Make me a pyramid of 10 nodes” într-o frază; „Label a4 as hot”; eticheta spusă liber; „Stop 1 through Stop 6” cu un nod în plus.
4. **Faptele personale** (55 din 124): au scăzut cu datele de desen. Exemple noi sau antrenare cu pondere pe ele.
5. **Liste „1) A 2) B”** și semnele de interval pierdute la citire: sunt în `known-failures.md` din soplang-nlu.
6. **Cele 72 de exemple lungi de desen** (o diagramă întreagă într-un mesaj) au fost scoase din pagină, fiindcă modelul nu duce niciunul. Rămân ca țintă: când trec, se întorc.

## Ce vreau verificat în review

1. **1.2.165** (`c0e85a2a…`, în locul de review): seturile ascunse de desen, de layout, de liste și serii, cele 72 de cereri de ștergere. Publicat înaintea tabelului, pe regula proprietarului de la 12:25.
2. **Filtrul de golire** (`156705b`) și lista lui de cuvinte: e excesiv sau greșit? Oprește cele 3 goliri văzute de tine?
3. **`conv-q`** (contraexemple și scoaterea unei săgeți) și scoaterea lui `conv-n`: confirmă seturile tale scăderea ștergerilor necerute?
4. **Pagina publică**: meniul cu 32 de layouturi, drag-ul, id-urile, exemplele noi.

## Scăpări cunoscute, spuse dinainte

- Ștergerea unei săgeți nu există ca operație învățată; cererea e refuzată cu explicație.
- „Fă la fel și pentru X” cere ca mașina virtuală să țină minte ultima operație.
- „Drop Parser, it remains unused.” e refuzat pe nedrept: cititorul dă același loc lui „unused” și lui „definitely”.
- Layoutul în jurul unui nod numit („hub with X in the centre”) nu e declarat în date.
- Două antrenări aproape identice diferă cu 15 puncte pe un set: orice comparație de date cere aceeași sămânță sau două rulări.
