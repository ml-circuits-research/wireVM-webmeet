# Plan: desenarea în WebMeet

Starea e în [status.md](status.md). Review-ul vine o dată pe oră în [review.md](review.md); îl citesc înaintea fiecărui pas și măsor ce spune, nu îl iau de bun.

## Hotărârile proprietarului, 24 decembrie

- **04:45.** Cuvintele de domeniu stau în unelte; mașina virtuală lucrează numai cu ce e generic în limbă și cu starea conversației. Regulile și listele nu se înmulțesc.
- **09:25–09:50.** Rămâne versiunea 7. Se publică un model care face mult mai mult bine și câteva greșeli; pragul e să nu strice: fără ștergeri necerute, fără noduri schimbate la întâmplare. Eșecurile sunt date lipsă: Opus 5.5 scrie cereri de felurile neacoperite. Filtre simple în unelte sunt binevenite.
- **11:00–11:40.** Profilul e pentru demo: unealta de profil alege singură scoruri, cu cuvinte-cheie și corelații.
- **12:25.** Publică întâi, repară după. Făcut: 12:34 și, cu corecții, 13:56.
- **14:00–14:30.** După testul lui de mână: layoutul și drag-ul nu merg și trebuie antrenate; poveștile din „Replay tests” trebuie refăcute, mai spectaculoase și mai coerente; „create 5 nodes with labels A1..A5”; cereri vagi „fă-mi o diagramă în formă de …” cu număr ales de noduri, etichete automate (L1..L10), încă 20–30 de layouturi.
- **15:00–15:20.** „Săgeți interesante” înseamnă: conectare automată și etichete automate pe săgeți. Id-uri automate pentru fiecare element (n1, a1), scrise mic și gri, cu un comutator, și afișate în popup-ul de proprietăți.

## Ce urmează, în ordine

1. **Antrenarea de pe GPU** (fără `conv-n`, cu serii, număr de noduri și figuri): măsor cele șase seturi, suitele vechi, cererile de layout, gest, etichetă și serie, și poveștile. Pragul: nodurile șterse necerut să nu treacă de cele 11 de pe pagină. Dacă trece, release cu schimbările de pagină (id-uri, drag cu degetul, id în titlul proprietăților).
2. **`conv-n` rămâne afară** până are contraexemple: aceleași fraze scurte („X goes gold”, „X as well”) care nu șterg. Le scrie Opus 5.5.
3. **Conectarea automată după figură, cu etichete** (cererea de la 15:00): unealtă nouă, făcută ca layoutul, pe selecția tuturor nodurilor și un cuvânt din mesaj. Nu e în lista de unelte a modelului: cere meniu nou și conversia arhivei. Întâi citesc cum s-au făcut lărgirile de meniu dinainte.
4. **Poveștile din Replay tests**: zece povești noi sunt scrise (Opus 5.5), cu layout-figură la final. Le public când modelul le duce: mai trebuie exemple cu prima frază de felul „I'm Tomasz. I keep bees …” și cu etichete puse sigur pe săgeată.
5. **Rămase**: „Run the flow from left to right”; eticheta spusă liber („the link between A and B should say …”); liste „1) A 2) B” (citirea; trecut în `known-failures.md` din soplang-nlu); faptele personale despre un animal; abținerea unde modelul e nesigur.

## Ce vreau verificat în review

1. **Uneltele noi** (`c3128df` serii, `6d23677` și `2b66eb5` id-uri, `44e673f` și `78e4860` layout): sunt excesive sau greșite? Regula de serie ghicește unde citirea pierde semnul („A1.. A5” față de „A1, A2”).
2. **`conv-n`**: confirmă seturile tale ascunse că ștergerile necerute cresc cu el și scad fără el?
3. **Modelul rundei**, când e în locul de review: seturile ascunse de layout și de liste, cele 72 de cereri de ștergere.
4. **`conv-p`** (serii, număr de noduri, figuri).

## Scăpări cunoscute, spuse dinainte

- Ștergerea unei săgeți nu există ca operație învățată; cererea e refuzată cu explicație.
- „Fă la fel și pentru X” cere ca mașina virtuală să țină minte ultima operație.
- „Drop Parser, it remains unused.” e refuzat pe nedrept: cititorul dă același loc lui „unused” și lui „definitely”.
- Layoutul în jurul unui nod numit („hub with X in the centre”) nu e declarat în date.
- Două antrenări aproape identice diferă cu 15 puncte pe un set: orice comparație de date cere aceeași sămânță sau două rulări.
