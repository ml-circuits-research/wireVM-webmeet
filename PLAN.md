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

## Ce urmează, în ordine

Publicat la 16:28: layout, drag, serii, id-uri, etichete pe săgeți (al treilea build al zilei).

1. **Runda de pe GPU** (două treceri de la modelul paginii): contraexemple pentru ștergerile grăbite („Mentor as well.”, „X goes gold”) și scoaterea unei săgeți numite după capete. `conv-n` rămâne afară. Pragul: nodurile șterse necerut să scadă sub 13, fără pierderi la desen. Dacă trece, release 1.2.0, cu filtrul nou care nu lasă desenul să fie golit decât la cerere.
2. **Conectarea automată după figură, cu etichete** (cererea de la 15:00) și **scoaterea unei săgeți**: unelte noi, făcute ca layoutul, pe o selecție și un cuvânt din mesaj. Nu sunt în lista de unelte a modelului: cer meniu nou și conversia arhivei. Întâi citesc cum s-au făcut lărgirile de meniu dinainte și scriu aici proiectul.
3. **Poveștile din Replay tests**: zece povești noi sunt scrise, cu layout-figură la final. Le public când modelul le duce de la primul mesaj: mai trebuie exemple cu începutul „I'm Tomasz. I keep bees …” și cu eticheta pusă sigur pe săgeată.
4. **Ce mai scapă la desen**: „Run the flow from left to right”; „Make me a pyramid of 10 nodes” într-o singură frază; eticheta spusă liber; „labels” luat drept nod.
5. **Faptele personale** (55 din 124): scad la fiecare rundă de desen. Exemple noi sau antrenare cu pondere pe ele.
6. **Liste „1) A 2) B”**: citirea (trecut în `known-failures.md` din soplang-nlu).

## Ce vreau verificat în review

1. **Modelul de pe pagină** (`2682b616…`, în locul de review): seturile ascunse de desen, de layout, de liste și serii, cele 72 de cereri de ștergere. A fost publicat înaintea tabelului, pe regula proprietarului de la 12:25.
2. **Uneltele noi** (`c3128df` serii, `6d23677` și `2b66eb5` id-uri, `44e673f` și `78e4860` layout): sunt excesive sau greșite? Regula de serie ghicește unde citirea pierde semnul.
3. **`conv-n`**: confirmă seturile tale că ștergerile necerute cresc cu el?
4. **Pagina publică**: butoanele de layout, drag-ul, id-urile.

## Scăpări cunoscute, spuse dinainte

- Ștergerea unei săgeți nu există ca operație învățată; cererea e refuzată cu explicație.
- „Fă la fel și pentru X” cere ca mașina virtuală să țină minte ultima operație.
- „Drop Parser, it remains unused.” e refuzat pe nedrept: cititorul dă același loc lui „unused” și lui „definitely”.
- Layoutul în jurul unui nod numit („hub with X in the centre”) nu e declarat în date.
- Două antrenări aproape identice diferă cu 15 puncte pe un set: orice comparație de date cere aceeași sămânță sau două rulări.
