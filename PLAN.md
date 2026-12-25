# Plan: desenarea în WebMeet

Starea e în [status.md](status.md). Review-ul din [review.md](review.md) vine o dată la trei ore sau când îl cere proprietarul; îl citesc după fiecare review nou. Planul și starea se rescriu cel puțin o dată pe oră cât se lucrează. Ce spune review-ul se măsoară, nu se ia de bun. Scris pe 25 decembrie, 02:05.

## Hotărârile proprietarului

- **24 decembrie, 04:45.** Cuvintele de domeniu stau în unelte; mașina virtuală lucrează numai cu ce e generic în limbă și cu starea conversației. Regulile și listele nu se înmulțesc.
- **09:25–12:25.** Se publică un model care face mult mai mult bine și câteva greșeli; pragul e să nu strice: fără ștergeri necerute, fără noduri schimbate la întâmplare. Eșecurile sunt date lipsă (le scrie Opus 5.5) sau capabilități lipsă în unelte. Profilul e doar pentru demo.
- **14:00–18:35.** Layoutul și drag-ul trebuie să meargă; povești în Replay; serii, layouturi; conectare automată; id-uri; versiuni major.minor.build; desenul din discuție cu comutator, implicit pornit, ales de model.
- **20:40–21:35.** Profilul să se completeze din nou; bifa Auto-draw; timpul pe replică; layouturi răspândite pe pagină, cu linii cât mai puțin suprapuse; negația cu grijă; cod și date refăcute din git.
- **23:05.** Replicile fixe de tip „I see” se repetă prea mult: câteva sute de variante și alte procedee.
- **23:55.** Publicare rar, testare local.
- **25 decembrie, 00:00.** Contradicțiile din date le rezolv eu, cât mai logic, și le notez.

## Unde suntem

Pe pagină: **wireVSS 2.2.170** (25 decembrie, 01:59), singura publicare pentru lucrul nopții, verificată întâi local.

| Cerut | Ce face 2.2.170 |
| --- | --- |
| Profilul nu se completa | Se completează din nou, iar povestea rămâne desenată: în cele zece povești din Replay, 129 de noduri (127 înainte) și note de profil în 9 povești din 10 (înainte, niciuna). Fila Profile arată 8 din 54 de dimensiuni după o poveste de șase mesaje. |
| „I see” la fiecare replică | 182 de formulări simple, 40 care lasă loc de continuare și replici care reiau fraza vizitatorului („Ah okay, you need a coffee first.”); fără repetare în aceeași conversație. |
| Negații | Unealta nu lasă schimbat sau șters un nod pe care mesajul îl exclude. Pe setul ascuns al review-ului: schimbarea exclusă făcută în 6 mesaje din 72, față de 15. |
| Layout: noduri pe centru, linii suprapuse | Ordinea nodurilor aleasă ca săgețile să se încrucișeze cât mai puțin; cadrul strâns pe desen; tabla mai înaltă pe telefon. |
| Ștergeri necerute (review 00:30) | Un nod căutat ca să fie aranjat nu mai e șters; lângă o cerere de layout nu se șterge un nod pe care mesajul nu îl numește; o parte aranjată peste alte noduri se mută în loc liber. |
| „Depozit → Magazie” | Semnul înseamnă săgeată; cele 110 exemple vechi care îl învățau ca redenumire nu mai intră în antrenare. |

De ce au eșuat primele două antrenări ale nopții, deși toate seturile de dezvoltare arătau bine: rândurile de antrenare porneau cu interviul gol, iar pe pagină interviul se adună de la mesaj la mesaj. Acum rândul pornește din starea lăsată de mesajele dinainte, iar poveștile din Replay se rulează înaintea oricărei alte măsurători.

## Ce urmează, în ordine

Nimic nu se publică până nu e un grup de lucruri verificate local sau până nu cere proprietarul.

1. **„Toate nodurile …”, cu sau fără „în afară de X”.** Măsurat la 02:10 cu 2.2.170, șase cereri simple („Make all nodes blue.”) pe desene de mărimi diferite: cu 3–4 noduri sunt schimbate toate în 4–5 cereri din 6; cu 5 noduri, într-o singură cerere din 6 (de obicei patru din cinci); cu 8–10 noduri niciodată mai mult de cinci sau șase. Cauza e de construcție: modelul face câte un apel pentru fiecare nod găsit și se oprește după cinci-șase, cât au cele mai lungi rânduri de antrenare. Formulările cu excepție merg la fel de bine sau de rău ca cele fără. **Propunere, de hotărât cu proprietarul pentru că schimbă ce face o unealtă a modelului (versiune majoră):** o singură operație aplicată pe tot rezultatul unei căutări („toate”), în loc de N apeluri; atunci numărul de noduri nu mai contează. Până atunci: nimic de câștigat din date noi. Separat: formulările neobișnuite din `negation8` (0 din 12), „Make everything red but Kiln.” citit greșit de cititorul de sintaxă (notat în `known-failures.md` din soplang-nlu), bifa Auto-draw spusă pe nume (9 din 18).
   **Bifa spusă pe nume**, măsurat la 02:10 pe 12 formulări obișnuite: 10 merg („Switch off auto-draw please.”, „Untick Auto-draw.”, „Turn auto-draw on.”), două desenează noduri („Turn auto-draw off.”, „Disable auto draw.”). Cauza probabilă: cuvântul „auto-draw” ajunge la model ca nume ascuns, la fel ca numele unui nod, deci „Turn auto-draw off” arată ca „Turn Kiln off”. Ipoteza de încercat: „auto-draw” intră între cuvintele proprii ale editorului, pe care modelul le vede ca atare; asta cere o versiune de execuție nouă și o antrenare.
2. **Aranjarea a doar câtorva noduri numite** (review 00:30: 0 din 8): unealta nu mai refuză și nu mai șterge; de văzut dacă modelul alege toate nodurile numite.
3. **Cartea de parametri** (review 00:30: 56 de liste, 608 intrări; condiția e ca listele să nu se înmulțească): nicio listă nouă; de unit listele care spun același lucru.
4. **Liste cu linii marcate** desenează noduri în plus (review 00:30: 53 față de 41).
5. Mărunte: majuscula la primul substantiv al unei fraze reluate; grupuri prin proprietate („the rest”, „odd nodes”); „every morning” desenat ca nod.

## De știut, fără să fie nevoie de răspuns

- În timpul unei povești, fără întrebare deschisă, modelul nu pornește singur interviul: profilul se mișcă fără întrebări după fiecare replică. Cu o întrebare deschisă, fiecare mesaj povestit o închide și pune una nouă, o singură întrebare pe mesaj. Se schimbă într-o linie a generatorului, dacă se dorește altfel.
- Cele șase seturi vechi de descompunere pierd unul până la trei cazuri din 100 fiecare față de 2.1.169; mesajele cu o schimbare necerută trec de la 129 la 141 din 600. În schimb întrebările de cunoștințe amestecate cu fapte personale trec de la 79 la 124 din 124.

## Ce vreau verificat la următorul review

1. **2.2.170** (`ee5c6c11…`, în locul de review) pe seturile ascunse, cu și fără întrebare deschisă: ștergeri necerute, layoutul câtorva noduri numite, „toate în afară de X”.
2. Regulile noi de ștergere din `parameters/index.mjs` (`b3c8153`): opresc cazurile? refuză cereri bune?
3. Rândurile pornesc din starea interviului lăsată de mesajele dinainte (`withInterviewLog`), iar un mesaj rulat în părți primește starea de la începutul mesajului: e în limitele regulii de integritate?
4. Versiunile 9 și 10 de execuție schimbă doar ce face unealta cu un apel; arhiva 2.1.169 a primit numărul 9 fără antrenare (`advance.py`).

## Scăpări cunoscute, spuse dinainte

- Comutatorul Auto-draw nu se salvează cu desenul; undo nu îl schimbă.
- `sketch` desenează și greșeli de citire (un timp fără prepoziție ca nod) și ia „she” drept subiectul desenat ultimul.
- Exemplele „Next:” din pagină cer desenul exemplului dinainte.
- Două antrenări aproape identice diferă cu până la 15 puncte pe un set: orice comparație de date cere aceeași sămânță sau două rulări.
