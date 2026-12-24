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

Pe pagină: **wireVSS 2.1.168** (21:31). Făcut din lista de la 20:40: bifa Auto-draw (schimbă starea direct), fără butonul de legare, timpul pe replică, exemplul cu eroare de sintaxă, legarea în alte cuvinte (12 din 20 față de 2). **Nefăcut**: profilul, comutatorul spus cu numele „auto-draw”, negațiile, layouturile.

### Ce a găsit review-ul de la 21:08

- **Negații**, 72 de mesaje ascunse: desen exact în 27; lucrul exclus e făcut în 15, iar în 8 e șters chiar nodul protejat. „Toate în afară de X”: 0 din 12.
- **Cu o întrebare a interviului deschisă**, o cerere de desen primește apeluri de profil (`profile-retract` în 3 mesaje, `profile-close` în 2), iar același mesaj desenează altfel („make 5 nodes” face un nod „5”). Seturile mele de dezvoltare rulează toate fără întrebare deschisă, deci nu vedeau asta.
- O greșeală de tastare în „nodes” pierde cererea; grupurile spuse printr-o proprietate („odd nodes”, „the rest”) nu merg.
- Pe seturile ascunse vechi 2.0.167 nu a stricat: schimbări 631 · 128 · 27 față de 617 · 142 · 27; ștergeri necerute 2 din 504 față de 3; layouturi 17 din 56 față de 0.

### Ordinea de lucru în noaptea asta

1. **Protecție la negație, în unelte, din sintaxă** (review 1 și 4): un apel care schimbă sau șterge un nod pe care mesajul îl pune sub o negație e refuzat, cu explicație; nota „I did nothing for X” nu numește nodul exclus. Verificat pe rândurile învățate și pe un set propriu de negații, scris separat.
2. **„Toate în afară de X”** (review 2): căutarea „all nodes” scade excepția citită din propoziție.
3. **Întrebare deschisă a interviului** (proprietar 1, review 6): generatorul de rânduri rulează conversațiile și cu o întrebare deschisă. O cerere de desen nu atinge profilul. O frază de poveste despre vorbitor e răspuns: închide întrebarea, pune scorul (etichetat de Opus 5.5), schițează, pune întrebarea următoare. Unealta de profil nu deschide două întrebări într-un mesaj și nu închide o întrebare pusă în același mesaj. Seturile de dezvoltare se rulează și cu întrebare deschisă.
4. **Date scrise de Opus 5.5**, în perechi cu și fără negație, pentru fiecare fel din tabelul review-ului; comutatorul în multe forme („turn auto-draw off”, „disable auto draw”); grupuri prin proprietate.
5. **Layout**: vederea se potrivește pe desen; la aplicarea unui layout ordinea nodurilor e aleasă ca săgețile să se încrucișeze cât mai puțin. Modelul nu vede pozițiile, deci nu cere antrenare.
6. **Antrenare și măsurare**, cu toate suitele vechi, inclusiv cele de profil, pe care nu le-am rulat la ultimele runde. Greșeala e a mea: așa a ajuns profilul la zero fără să-l văd.
7. Pentru soplang-nlu (`known-failures.md`): „Neither A nor B”, „No arrow from A to B”, „Only A”, fraza cu trei verbe sub un subiect.

Rămân de la 20:20: contradicția din date la „X → Y” (112 rânduri vechi îl învață ca redenumire; recomand să fie mereu săgeată și aștept un cuvânt înainte să le scot); „every morning” ca nod; faptele personale (79 din 124).

## Ce vreau verificat la următorul review

1. **2.1.168** (`21dbbe3e…`, în locul de review) pe seturile ascunse, cu și fără întrebare deschisă, și pe cele 72 de negații.
2. Protecția la negație și „toate în afară de X”, când sunt în git: oprește cazurile, strică cereri bune?
3. Bifa Auto-draw schimbă starea fără model: e în regulă ca permisiune a conversației, sau trebuie să treacă prin model?

## Scăpări cunoscute, spuse dinainte

- Comutatorul nu se salvează cu desenul: la reîncărcarea paginii e din nou pornit. Undo nu îl schimbă.
- `sketch` desenează și greșeli de citire (un timp fără prepoziție ca nod) și ia „she” drept subiectul desenat ultimul.
- „Fă la fel și pentru X” cere ca mașina virtuală să țină minte ultima operație.
- Layoutul în jurul unui nod numit („hub with X in the centre”) nu e declarat în date.
- Două antrenări aproape identice diferă cu până la 15 puncte pe un set: orice comparație de date cere aceeași sămânță sau două rulări.
