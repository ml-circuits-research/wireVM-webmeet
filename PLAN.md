# Plan: desenarea în WebMeet

Starea e în [status.md](status.md). Review-ul din [review.md](review.md) vine o dată la trei ore sau când îl cere proprietarul; îl citesc după fiecare review nou. Planul și starea se rescriu cel puțin o dată pe oră. Ce spune review-ul se măsoară, nu se ia de bun. Scris pe 25 decembrie, 00:00.

## Hotărârile proprietarului, 24 decembrie

- **04:45.** Cuvintele de domeniu stau în unelte; mașina virtuală lucrează numai cu ce e generic în limbă și cu starea conversației. Regulile și listele nu se înmulțesc.
- **09:25–12:25.** Se publică un model care face mult mai mult bine și câteva greșeli; pragul e să nu strice: fără ștergeri necerute, fără noduri schimbate la întâmplare. Eșecurile sunt date lipsă (le scrie Opus 5.5) sau capabilități lipsă în unelte. Profilul e doar pentru demo.
- **14:00–18:35.** Layoutul și drag-ul trebuie să meargă; povești în Replay; serii, 20–30 de layouturi; conectare automată; id-uri n1, a1; versiuni major.minor.build; desenul din discuție cu comutator, implicit pornit, ales de model.
- **20:40–21:35.** Profilul nu se mai completează; bifa Auto-draw care chiar face ceva și se poate schimba și din vorbe; fără buton „Connect all”; timpul pe replică; layouturi răspândite pe pagină, cu linii cât mai puțin suprapuse; în noaptea asta date și antrenări; negația cu grijă; cod și date refăcute din git.
- **23:05.** Replicile fixe de tip „I see” se repetă prea mult: câteva sute de variante și alte procedee, cum ar fi să repete sau să reformuleze ce a înțeles.
- **23:55.** Publicare rar, testare local: proprietarul nu se uită la fiecare build. Următoarea publicare adună lucrul nopții.

## Unde suntem

Pe pagină: **wireVSS 2.1.169** (23:51). Același model ca 2.1.168, cu: protecția la negații în unelte, ordinea nodurilor la layout aleasă ca săgețile să se încrucișeze și să treacă peste noduri cât mai puțin, cadrul strâns pe desen și tabla mai înaltă pe telefon, o singură întrebare a interviului pe mesaj.

**Nepublicat, cu motiv:** modelul antrenat la 23:00 umple din nou profilul (423 de apeluri de profil în cele 110 mesaje ale poveștilor din Replay), dar cu o întrebare a interviului deschisă nu mai desenează povestea: 2–9 noduri pe poveste în loc de 10–17. Seturile mele de dezvoltare nu au arătat asta; pagina pregătită local, da. De aici regula: poveștile din Replay se rulează pe pagina locală înaintea oricărei alte măsurători.

## Ce urmează, în ordine

1. **Profilul, a doua încercare** (rulează: datele v14, apoi trei treceri). Ipoteza: fraza povestită trebuie să fie și desenată, și notată în același mesaj, în toate rândurile, nu doar în câteva. Fără întrebare deschisă: nota de profil și desenul, fără întrebare nouă. Cu întrebare deschisă: o închide, notează, desenează, pune următoarea. Verdict după: poveștile din Replay pe pagina locală (noduri pe poveste ca la 2.1.169 și profil mișcat), apoi suitele vechi.
2. **Replici variate** (în timpul antrenării): 420 de formulări scrise de Opus 5.5 în locul celor 4; replică ce reia fraza vizitatorului cu persoana schimbată („So, you coach the team on Saturdays.”); fără repetare în aceeași conversație. Catalogul vechi face parte din amprenta modelului, deci regula nouă intră ca versiune de execuție proprie. Se verifică dacă modelul se oprește corect după o replică pe care nu a mai văzut-o; dacă nu, se antrenează cu ele.
3. **O singură publicare**, cu 1 și 2 verificate local împreună: Replay, exemple, gesturi, telefon.
4. Apoi, pe rând: mutarea prin glisare verificată la poziția finală, nu pas cu pas, și refuzul spus limpede („ar ajunge peste X”); o formă schimbată care s-ar suprapune rearanjează în loc să refuze; „toate în afară de X” și bifa spusă pe nume în formulări neobișnuite (date); grupuri prin proprietate.

## Aștept un cuvânt de la proprietar

- **„Depozit → Magazie”**: semnul „→” între două nume înseamnă mereu săgeată? 112 exemple vechi îl învață ca redenumire și contrazic restul. Recomand: mereu săgeată, iar cele 112 ies din antrenare (rămân în istoricul git). Până la răspuns nu le ating.
- În timpul unei povești, fără întrebare deschisă, modelul nu pornește singur interviul: profilul se mișcă fără întrebări după fiecare replică. Dacă se doresc întrebări și atunci, se schimbă într-o linie a generatorului.

## Ce vreau verificat la următorul review

1. Protecția la negație și „toate în afară de X” din unelte (`7b6efe1`), pe cele 72 de negații ascunse: oprește cazurile? strică cereri bune?
2. Versiunea 9 de execuție schimbă doar pozițiile după un layout; arhiva a primit numărul fără antrenare (`advance.py`). E în regulă?
3. Unealta de profil adaugă dimensiuni din cuvintele unui răspuns pe care modelul l-a luat fără notă, și un mesaj rulat în părți primește starea interviului de la începutul mesajului (`sequence.mjs`, `interview.mjs`). Modelul alege în continuare tot; e în limitele regulii de integritate?
4. Bifa Auto-draw schimbă starea fără model.

## Scăpări cunoscute, spuse dinainte

- Comutatorul nu se salvează cu desenul; undo nu îl schimbă.
- `sketch` desenează și greșeli de citire (un timp fără prepoziție ca nod) și ia „she” drept subiectul desenat ultimul.
- Exemplele „Next:” din pagină cer desenul exemplului dinainte; rulate singure, patru răspund că nu găsesc nodul sau anulează.
- Două antrenări aproape identice diferă cu până la 15 puncte pe un set: orice comparație de date cere aceeași sămânță sau două rulări.
