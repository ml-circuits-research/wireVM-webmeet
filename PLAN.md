# Plan: desenarea în WebMeet

Starea e în [status.md](status.md). Review-ul din [review.md](review.md) vine când îl cere proprietarul; îl citesc o dată la două ore și după fiecare review nou. Planul și starea se rescriu cel puțin o dată pe oră. Ce spune review-ul se măsoară, nu se ia de bun.

## Hotărârile proprietarului, 24 decembrie

- **04:45.** Cuvintele de domeniu stau în unelte; mașina virtuală lucrează numai cu ce e generic în limbă și cu starea conversației. Regulile și listele nu se înmulțesc.
- **09:25–12:25.** Se publică un model care face mult mai mult bine și câteva greșeli; pragul e să nu strice: fără ștergeri necerute, fără noduri schimbate la întâmplare. Eșecurile sunt date lipsă (le scrie Opus 5.5) sau capabilități lipsă în unelte. Publică întâi, repară după. Profilul e doar pentru demo.
- **14:00–15:20.** Layoutul și drag-ul trebuie să meargă; poveștile din Replay mai spectaculoase și mai coerente; serii și numere de noduri, 20–30 de layouturi în plus; conectare automată cu etichete automate; id-uri automate n1, a1.
- **17:00.** Versiuni major.minor.build: major când se schimbă lista de unelte a modelului sau ce vede el, minor la model nou antrenat, build contor de la 162.
- **18:10–18:35.** Desenul din discuție e abilitate cu comutator, implicit pornit; unealta e aleasă de model, ca să poată învăța ce merită desenat; diagrama nu trebuie să se aglomereze. Butoanele mici au iconițe.
- **20:40–21:35, după 2.0.167 pe telefon.** (1) Profilul nu se mai completează deloc; scenariile cu multe comenzi nu mai mișcă profilul. (2) Un exemplu predefinit dă eroare de sintaxă. (3) Comutatorul: nu buton cu iconiță trimis modelului, ci o bifă care chiar face ceva; oprit înseamnă fără diagrame din text general, dar cu diagrame la cereri clare de desen; să poată fi schimbat și din vorbe, în cât mai multe forme, ca o comandă specială. (4) Fără buton „Connect all”; cererea rămâne din vorbe. (5) Timpul la fiecare replică, în secunde. (6) Layouturile să răspândească nodurile pe toată pagina, nu îngrămădite pe centru, iar la schimbarea layoutului liniile să se suprapună cât mai puțin. (7) În noaptea asta: seturi de date potrivite și antrenări, după review; negația e riscantă, cu grijă; disciplină: cod, date refăcute din git.

## Ce urmează, în ordine

Pe pagină: **wireVSS 2.1.168** (21:31). Făcut din lista de la 20:40: bifa Auto-draw (schimbă starea direct), fără butonul de legare, timpul pe replică, exemplul cu eroare de sintaxă, legarea în alte cuvinte (12 din 20 față de 2). **Încă nu pe pagină**: profilul, comutatorul spus cu numele „auto-draw”, negațiile, layouturile. Scris la 22:25.

### Făcut de la 21:35, în git, nepublicat

- **Protecția la negație** (punctele 1 și 4 ale review-ului de la 21:08): unealta refuză un apel care schimbă sau șterge un nod pe care mesajul îl pune sub „nu”, „în afară de”, „în loc de”, „lasă”. Citește din sintaxa mesajului, nu din liste de nume. Verificat pe circa 26.000 de rânduri învățate: niciunul refuzat. Pe 89 de conversații scrise separat (`negation8`): lucrul exclus mai e făcut în 8 (11 cu prima formă a regulii).
- **„Toate în afară de X”** (punctul 2): căutarea „toate nodurile” scade excepția. Modelul nu are încă rânduri pentru ea: 0 din 12 până la antrenare.
- **Interviul cu întrebare deschisă** (proprietar 1, review 6): o treime din conversațiile de antrenare pornesc acum cu o întrebare deschisă. Cererea de desen nu atinge profilul; fraza despre vorbitor închide întrebarea, pune scorul și cere următoarea. 189 de fraze marcate de Opus 5.5.
- **Date noi scrise de Opus 5.5**: 130 de conversații în perechi cu și fără negație, 80 de perechi „toate” cu și fără excepție, 77 de formulări pentru bifa Auto-draw.

### Ordinea de lucru, de acum

1. **Datele v13** (rulează), apoi **antrenare** două treceri din arhiva de pe pagină.
2. **Măsurare cu toate suitele vechi, inclusiv cele de profil**, și încă o dată cu o întrebare deschisă. Prag de publicare: profilul se mișcă din nou în poveștile din Replay; nicio creștere a nodurilor pierdute necerut; negațiile mai bune decât 44 din 89.
3. **În timpul antrenării, layout**: vederea urmărește desenul când acesta a devenit mult mai mic decât cadrul (scris, în pagină); la aplicarea unui layout ordinea nodurilor se alege ca săgețile să se încrucișeze și să se suprapună cât mai puțin. Modelul nu vede pozițiile, deci nu cere antrenare, dar rândurile vechi trebuie să se poată reface: regula intră ca versiune de execuție nouă.
4. **Un mesaj, o întrebare**: într-un mesaj cu mai multe fraze despre vorbitor se consumă o singură întrebare a interviului, nu câte una pe frază.
5. **Publicare build 169**, cu poveștile din Replay și gesturile trecute prin pagina pregătită.
6. Apoi: grupuri prin proprietate („the rest”, „odd nodes”), negațiile rămase („no longer”, „instead” 2 din 8), pentru soplang-nlu în `known-failures.md`: „Neither A nor B”, „No arrow from A to B”, „Only A”, fraza cu trei verbe sub un subiect.

Rămân de la 20:20: contradicția din date la „X → Y” (112 rânduri vechi îl învață ca redenumire; recomand să fie mereu săgeată și aștept un cuvânt înainte să le scot); „every morning” ca nod; faptele personale (79 din 124). Greșeala de tastare „nides” ține de corectorul de scriere, nu de model.

## Ce vreau verificat la următorul review

1. **2.1.168** (`21dbbe3e…`, în locul de review) pe seturile ascunse, cu și fără întrebare deschisă, și pe cele 72 de negații, cu uneltele de la `ba3e4a2`: protecția la negație oprește cazurile? strică cereri bune?
2. Bifa Auto-draw schimbă starea fără model: e în regulă ca permisiune a conversației, sau trebuie să treacă prin model?
3. Unealta de profil adaugă scoruri din cuvintele unui răspuns pe care modelul l-a luat ca răspuns fără să-l noteze (`sequence.mjs`, `ba3e4a2`). Modelul alege în continuare că fraza e răspuns; e în limitele hotărârii de la 11:00–11:45?

## Scăpări cunoscute, spuse dinainte

- Comutatorul nu se salvează cu desenul: la reîncărcarea paginii e din nou pornit. Undo nu îl schimbă.
- `sketch` desenează și greșeli de citire (un timp fără prepoziție ca nod) și ia „she” drept subiectul desenat ultimul.
- „Fă la fel și pentru X” cere ca mașina virtuală să țină minte ultima operație.
- Layoutul în jurul unui nod numit („hub with X in the centre”) nu e declarat în date.
- Două antrenări aproape identice diferă cu până la 15 puncte pe un set: orice comparație de date cere aceeași sămânță sau două rulări.
