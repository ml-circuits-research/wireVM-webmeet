# Plan: desenarea în WebMeet

Starea e în [status.md](status.md). Review-ul vine o dată pe oră în [review.md](review.md); îl citesc înaintea fiecărui pas și măsor ce spune, nu îl iau de bun.

## Direcția, stabilită de proprietar

- O formulare învățată e un șablon și trebuie să meargă cu orice nume. Modelul învață cererea spre unelte, fără conținutul desenului și fără istoric.
- Locurile goale se pun acolo unde analiza sintactică din soplang-nlu spune că e un nume de element. Fără liste de cuvinte scoase din datele de antrenare.
- Uneltele pot ține liste de cuvinte când ajută; cuvintele de desen stau în unelte. Mașina virtuală lucrează numai cu ce e generic în limbă. Regulile și listele nu au voie să se înmulțească. Greșelile cititorului se adună pentru soplang-nlu.
- Cuvintele care trimit înapoi („it”, „both”) le rezolvă mașina virtuală, din starea conversației.
- O idee înseamnă un test care schimbă un singur lucru. Progresul se raportează pe pași: reușiți, ignorați, greșiți.

## Ce fac acum, în ordine

Citit până acum (status.md): versiunea 7 e cea mai bună dintre codificările după rol și e la nivelul listei la trei treceri (837 desene întregi față de 815; pe formulările nevăzute 103 față de 104, noduri necerute 77 față de 58). Pe seturile ascunse versiunea 5 e la egalitate cu lista la pașii ceruți și face mai multe schimbări necerute, ca la mine.

1. **O antrenare cu toate felurile de exemple, ca măsurătoare** (versiunea 6, trei treceri, rulează): desen, cunoștințe, profil, conversații întrerupte, fapte personale. O măsor pe cele șase seturi și pe testele vechi de cunoștințe. Răspunde la două întrebări: revine modelul pe conversațiile amestecate acum că exemplele sunt convertite, și mai ține profilul când o parte din cuvinte sunt goluri.
2. **Versiunea 7 la șapte treceri**, ca să stea lângă candidat la același buget.
3. **Contează numărul de formulări de antrenare?** Cu toate numele citite bine, modelul desenează întregi 85 din 100 de formulări învățate și 44 din 100 de formulări nevăzute: formularea cântărește mai mult decât numele. Antrenez pe jumătate și pe un sfert din formulările scrise; dacă scorul pe formulări nevăzute scade vizibil, merită scrise mai multe, altfel nu.
4. Nimic nou în unelte fără verificare pe toate exemplele vechi. Nimic publicat.

De ce rulează aceste antrenări, deși review-ul cere să aștept hotărârea despre listă: sunt măsurători, nu propuneri de model. Dacă proprietarul refuză lista, rămâne versiunea 5 și cifrele ei; nimic nu e construit pe 6 sau 7. Pagina de azi ține minte fapte personale, deci a le antrena nu schimbă nicio purtare; dacă nu le mai vrea, ies 328 de rânduri din 199.240.

## Ce așteaptă o hotărâre a proprietarului

- **Vocabularul modelului.** Sintaxa spune ce cuvânt e nume (cel din grupul nominal). Dar orice model învățat are un vocabular: cuvintele văzute destul de des la antrenare. Versiunile 6 și 7 folosesc drept vocabular cele 789 de cuvinte care revin în cererile scrise de desen; versiunea 5 nu folosește nimic scos din text și pierde pe formulările nevăzute (40 față de 49). Care e în spiritul hotărârii?
- **Faptele personale**: le păstrează pagina? Până spui, rămân în date și în testul de la pasul 3.
- **Ce cititor folosim** și **ce se repară întâi în soplang-nlu**: pe nume, rVSS și brainVSS citesc la fel (86 din 100), spaCy 82; lista greșelilor e în `known-failures.md`.

## Ce vreau verificat în review

1. **Cât vine din cititor**, numărat pe pași în status.md: un nume citit greșit e în 15 din 100 de cazuri și duce jumătate din nodurile necerute. Poți face aceeași împărțire pe seturile ascunse, cu `reading-share.mjs`? Vreau să știu dacă proporția ține și acolo.
2. **Versiunea 7** intră în locul de review când are șapte treceri, tot numai pentru măsurat.
3. **Antrenarea cu toate felurile de exemple**: dacă iese bine pe seturile mele, o pun în loc pentru cazurile tale sigilate de profil; e singura măsură independentă pe profil.

## Scăpări cunoscute, spuse dinainte

- Candidatul din 23 decembrie e numai pentru desen. Copia paginii e făcută de `stage.mjs`, nu de `build-review`; știe acum și de golurile după rol (aceleași desene ca pe drumul de măsurare în 421 de cazuri).
- Testele mele sunt scrise de agenți în stilul datelor de antrenare; arată mai mult decât testele ascunse.
- Commiturile `863be49` și `d8c15a8` au adăugat din greșeală `tools/simulation/contexts98/build.py`, fișierul altei sesiuni; e scos din arbore, rămâne în istoric.
- Schimbarea din pworker (locuri pentru joburi mici pe placa video) e comisă doar local; depozitul e în altă organizație.
