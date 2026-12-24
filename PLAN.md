# Plan: desenarea în WebMeet

Starea e în [status.md](status.md). De la 16:58 review-ul din [review.md](review.md) nu mai vine din oră în oră, ci când îl cere proprietarul; ce spune se măsoară, nu se ia de bun.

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

Pe pagină: **wireVSS 1.2.166** (18:02): arhiva din 1.2.165, cu iconițe pe butoanele mici și versiunea în antetul chatului.

### 1. Versiunea 2.0: trei unelte noi

Ce am aflat citind codul (18:10–18:25): lista modelului are 67 de unelte ale editorului și 5 de profil; o unealtă pusă **la coada listei** nu mută nimic din ce știe modelul, iar codul are deja un precedent (`tool.draw-connect`, neantrenat). În arhivă cresc doar trei tabele, cu câte un rând pe unealtă; rândurile vechi se copiază neschimbate. Pachetele de antrenare vechi rămân bune.

| Unealtă | Ce primește de la model | Ce hotărăște unealta |
| --- | --- | --- |
| **links**: leagă nodurile după figură | selecția de noduri, ca la layout | perechile, după layoutul curent sau după cuvântul din mesaj (inel închis, lanț, raze din centru, piramidă …); etichete automate E1, E2 … |
| **sketch**: schițează ce spune o propoziție | subiectul propoziției | nodurile și săgețile: subiect —verb→ complement; „eu” devine numele spus de vorbitor; layoutul potrivit formei; refuză dacă comutatorul e oprit |
| **discussion**: comutatorul | nimic în afară de starea desenului | pornit sau oprit, după cuvintele mesajului; butonul paginii trimite aceeași frază prin model |

Modelul nu vede comutatorul: alege `sketch` la o frază de poveste, iar unealta refuză când e oprit. Așa nu se schimbă ce vede modelul.

Pași, fiecare cu verificarea lui:
1. **Făcut (18:35).** Uneltele și testele lor, cu apeluri date de mână. `sketch` sare peste comenzi, întrebări, negații, expresii puse înaintea subiectului („In August …”) și peste „it”/„them” ca obiect.
2. **Făcut (18:35–18:45).** Lista lărgită la 75 și arhiva lărgită: aceleași apeluri, răspunsuri și desene ca arhiva publicată pe 41 de replici; proba de antrenare de 30 de pași pornește și păstrează 1.484 din 1.500 rânduri de control.
3. **Făcut (18:54).** Date scrise de Opus 5.5: 180 de conversații pentru legare, diagrame „în formă de …” și comutator; 200 de povești, cu o treime din fraze lăsate nedesenate ca diagrama să nu se aglomereze; 127 de fraze vechi de poveste, până acum învățate ca „nu desena”, rejudecate ca schițe; frazele celor două butoane noi ale paginii.
4. **În lucru.** Rândurile pentru versiunea 8, apoi antrenarea pornind de la arhiva publicată. Măsurat: cele șase seturi de azi (nu au voie să scadă), ștergerile necerute, și uneltele noi pe pași, pe 60 de conversații nevăzute scrise separat: reușit, ignorat, greșit, schițe necerute.
5. Pagina: butonul „leagă tot”, comutatorul, poveștile din Replay, release 2.0. Modificările paginii sunt scrise și așteaptă arhiva.

### 2. Restul

- **Ce mai scapă la desen**: „Run the flow from left to right”; „Make me a pyramid of 10 nodes” într-o frază; „Label a4 as hot”; eticheta spusă liber; „Stop 1 through Stop 6” cu un nod în plus.
- **Faptele personale** (55 din 124): au scăzut cu datele de desen.
- **Liste „1) A 2) B”** și semnele de interval pierdute la citire: în `known-failures.md` din soplang-nlu.
- **Cele 72 de exemple lungi de desen** au fost scoase din pagină, fiindcă modelul nu duce niciunul. Când trec, se întorc.

## Ce vreau verificat la următorul review

1. **1.2.165** (`c0e85a2a…`, în locul de review): seturile ascunse de desen, de layout, de liste și serii, cele 72 de cereri de ștergere.
2. **Filtrul de golire** (`156705b`): oprește cele 3 goliri văzute pe seturile ascunse?
3. **`conv-q`** și scoaterea lui `conv-n`: confirmă seturile ascunse scăderea ștergerilor necerute?
4. **Proiectul 2.0** de mai sus: unde vezi o ocolire a modelului sau o unealtă care hotărăște în locul lui.

## Scăpări cunoscute, spuse dinainte

- „Fă la fel și pentru X” cere ca mașina virtuală să țină minte ultima operație.
- „Drop Parser, it remains unused.” e refuzat pe nedrept: cititorul dă același loc lui „unused” și lui „definitely”.
- Layoutul în jurul unui nod numit („hub with X in the centre”) nu e declarat în date.
- Două antrenări aproape identice diferă cu 15 puncte pe un set: orice comparație de date cere aceeași sămânță sau două rulări.
- `sketch` va desena și greșeli de citire (un „One morning” ca personaj). Le număr pe poveștile din Replay înainte de release.
