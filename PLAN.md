# Plan: desenarea în WebMeet

Starea e în [status.md](status.md). Review-ul vine o dată pe oră în [review.md](review.md); îl citesc înaintea fiecărui pas și măsor ce spune, nu îl iau de bun.

## Hotărârile proprietarului, 24 decembrie

- **04:45.** Cuvintele de domeniu stau în unelte; mașina virtuală lucrează numai cu ce e generic în limbă și cu starea conversației. Regulile și listele nu se înmulțesc.
- **09:25–09:50.** Rămâne versiunea 7. Se publică un model care face mult mai mult bine și câteva greșeli; pragul e să nu strice: fără ștergeri necerute, fără noduri schimbate la întâmplare. Eșecurile sunt date lipsă: Opus 5.5 scrie cereri de felurile neacoperite. Filtre simple în unelte sunt binevenite.
- **11:00–11:40.** Profilul e pentru demo: unealta de profil alege singură scoruri, cu cuvinte-cheie și corelații.
- **12:25.** Publică întâi, repară după. Făcut: 12:34 și, cu corecții, 13:56.
- **14:00–14:30.** După testul lui de mână: layoutul nu merge deloc și trebuie antrenat; drag-ul nu merge; poveștile din „Replay tests” desenează slab și trebuie refăcute, mai spectaculoase și mai coerente, după ce văd cum rulează; „create 5 nodes with labels A1..A5” să meargă; să meargă și cereri vagi, „fă-mi o diagramă în formă de …” cu numărul de noduri ales, etichete puse automat (L1..L10) ca să fie ușor de redenumit, cu încă 20–30 de layouturi diverse pe care unealta de desen știe să le așeze și să le lege cu săgeți interesante.

## Ce urmează, în ordine

1. **Runda de acum** (date construite, apoi pe GPU): layout spus liber și de la butoane, mutare cu pixeli (drag), etichete pe săgeți, poveste urmată de desen. Modelul de pe pagină continuă trei treceri cu toate datele. Măsor pe cele șase seturi, pe suitele vechi, pe cele zece povești și pe cererile de layout și de gest prin pagina construită. Dacă nu strică ce merge, release.
2. **Drag-ul cu atingere**: îl încerc în browser, cu atingere emulată, pe modelul nou. Dacă gestul nici nu pornește, e defect de pagină și îl repar acolo.
3. **Layouturi noi, 20–30**: cu regula de acum, un layout nou e un cuvânt în cartea uneltei plus geometria lui în editor. Întâi verific ipoteza reviewerului: las două layouturi afară din antrenare și văd dacă modelul copiază cuvântul, cum copiază o culoare. Apoi scriu geometriile: contururi (romb, triunghi, stea, cruce, hexagon), linii (arc, zigzag, scară, spirală, val, diagonală), umpleri (piramidă, două coloane, două rânduri, scară dublă).
4. **Serii și număr de noduri**: „A1..A5”, „10 nodes” cu etichete L1..L10. Modelul nu poate scrie nume pe care nu le vede, deci seria o desface unealta de noduri, din citire: două capete cu un semn de interval, sau un număr. Cere schimbarea contractului uneltei (mai multe noduri dintr-o chemare) și exemple.
5. **Săgeți după formă** („leagă-le în inel”, „lanț”, „fiecare cu următorul”): unealtă pentru săgeți pe toate nodurile, în ordinea formei. Unealta nu există în meniul modelului; un meniu nou înseamnă conversia arhivei. O proiectez după pașii 3 și 4.
6. **Poveștile din Replay tests**: le rescriu când modelul le poate duce: desen mai bogat, forme și culori, etichete pe săgeți, un layout la sfârșit, fără cereri pe noduri care nu există. Rămân material de dezvoltare, nu de antrenare.
7. **Rămase**: faptele personale despre un animal (76 din 124; antrenarea finală le avea 124, deci ține și de noroc); liste scrise „1) A 2) B” sau cu asterisc (citirea: le trec în `known-failures.md` din soplang-nlu); abținerea unde modelul e nesigur.

## Ce vreau verificat în review

1. **Regulile noi din unelte** (`7f77da7`): layoutul citit din cuvântul mesajului, în cartea uneltei; săgeata găsită după capete. Sunt excesive sau greșite?
2. **Refuzurile de săgeată** (`8b231aa`) și regula de ștergere cu „it keeps crashing” (`8a49fc4`, `a910e8b`), pe seturile ascunse.
3. **Datele rundei**: `conv-o` și `gestures` din lotul `starts162`. Propozițiile gesturilor sunt generate cu funcția paginii, nu scrise; e în regulă ca date de antrenare?
4. Seturile tale ascunse de layout și de liste, pe modelul rundei, când e în locul de review.

## Scăpări cunoscute, spuse dinainte

- Ștergerea unei săgeți nu există ca operație învățată; cererea e refuzată cu explicație.
- „Fă la fel și pentru X” cere ca mașina virtuală să țină minte ultima operație.
- „Drop Parser, it remains unused.” e refuzat pe nedrept: cititorul dă același loc lui „unused” și lui „definitely”.
- Layoutul în jurul unui nod numit („hub with X in the centre”) nu e declarat în date.
- Două antrenări aproape identice diferă cu 15 puncte pe un set: orice comparație de date cere aceeași sămânță sau două rulări.
