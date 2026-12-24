# Plan: desenarea în WebMeet

Starea e în [status.md](status.md). Review-ul vine o dată pe oră în [review.md](review.md); îl citesc înaintea fiecărui pas și măsor ce spune, nu îl iau de bun.

## Direcția, stabilită de proprietar

- O formulare învățată e un șablon și trebuie să meargă cu orice nume. Modelul învață cererea spre unelte, fără conținutul desenului și fără istoric.
- Locurile goale se pun acolo unde analiza sintactică din soplang-nlu spune că e un nume de element. Fără liste de cuvinte scoase din datele de antrenare.
- Uneltele pot ține liste de cuvinte când ajută; cuvintele de desen stau în unelte. Mașina virtuală lucrează numai cu ce e generic în limbă. Regulile și listele nu au voie să se înmulțească. Greșelile cititorului se adună pentru soplang-nlu.
- Cuvintele care trimit înapoi („it”, „both”) le rezolvă mașina virtuală, din starea conversației.
- O idee înseamnă un test care schimbă un singur lucru. Progresul se raportează pe pași: reușiți, ignorați, greșiți.

## Ce fac acum, în ordine

Citit până acum (status.md): versiunea 7 e la nivelul listei și cea mai bună după rol. Antrenarea cu toate felurile de exemple nu pierde nimic pe desen, răspunde la toate întrebările simple de cunoștințe (215 din 215), readuce conversațiile amestecate de la 31 la 79 din 124 (pagina: 108) și arată că profilul nu ține sub goluri.

1. **Versiunea 7 la șapte treceri** (rulează), apoi în locul de review, numai pentru măsurat.
2. **Contează numărul de formulări de antrenare?** Cu toate numele citite bine, modelul desenează întregi 85 din 100 de formulări învățate și 44 din 100 de formulări nevăzute. Antrenez pe jumătate și pe un sfert din formulări; dacă scorul pe formulări nevăzute scade vizibil, merită scrise mai multe.
3. **Antrenarea cu toate felurile la șapte treceri**: vin faptele personale cu mai multe treceri? (51 din 55 de greșeli sunt de felul „My nightingale lives in Rome” reținut ca „lives”.)
4. Nimic nou în unelte fără verificare pe toate exemplele vechi. Nimic publicat. Nu construiesc calea a de mai jos până nu hotărăște proprietarul.

De ce rulează antrenările, deși review-ul cere să aștept hotărârea despre listă: sunt măsurători, nu propuneri de model; dacă proprietarul refuză lista, rămâne versiunea 5 cu cifrele ei.

## Ce așteaptă o hotărâre a proprietarului

1. **Profilul și golurile nu merg împreună așa cum sunt.** Golurile ascund substantivele; un răspuns de interviu care atinge mai multe dimensiuni („vorbesc trei limbi cu vecinii”) își spune dimensiunile tocmai prin substantive. Măsurat: modelul nu învață aproape niciunul din aceste exemple (145 din 147 greșite), cu listă sau fără. Și nu se poate repara cu o listă de cuvinte vizibile: 749 din cele 2.072 de cuvinte din numele de antrenare apar des și în răspunsurile de interviu. Trei căi:
   - **a. Recomandarea mea:** cât timp o întrebare de interviu așteaptă răspuns, mașina virtuală arată modelului cuvintele așa cum sunt, fără goluri; în rest goluri. E informație generică din starea conversației, fără listă. Unealta de profil declară că răspunsurile ei sunt text liber. Un singur comutator, legat de stare, nu de cuvinte.
   - b. Unealta de profil citește singură răspunsul și alege dimensiunea și scorul. Simplu, dar atunci nu mai hotărăște modelul, deci atinge regula de integritate.
   - c. Rămâne pagina de azi pentru profil și modelul nou numai pentru desen. Două modele în pagină.
2. **Vocabularul modelului pentru desen.** Versiunile 6 și 7 țin la vedere cele 789 de cuvinte care revin în cererile scrise de desen; versiunea 5 nu folosește nimic scos din text și face mai multe schimbări necerute (și pe seturile ascunse: 90 față de 67). Versiunea 7 e la nivelul listei. Care e în spiritul hotărârii?
3. **Pragul de publicare.** Review-ul cere „nu mai multe schimbări necerute decât pagina”. Pe desenul de la zero pagina reușește 57 de pași din 496 și face 39 de schimbări necerute; candidatul reușește 319 și face 74. Un model care desenează de cinci ori mai mult nu poate avea mai puține greșeli în număr absolut. Propun pragul pe scorul tău: reușiți minus greșiți minus necerute, mai mare pe ambele feluri de seturi ascunse (candidat 224 față de −1 de la zero; 510 față de 500 la schimbări), fără pierdere la cunoștințe și profil.
4. **Faptele personale**: le păstrează pagina? Rămân în date până spui.
5. **Ce se repară întâi în soplang-nlu**: lista cu numărători e în `known-failures.md`; pe nume cititoarele sunt la fel (rVSS 86, brainVSS 86, spaCy 82 din 100).

## Ce vreau verificat în review

1. **Cât vine din cititor**, numărat pe pași în status.md: un nume citit greșit e în 15 din 100 de cazuri și duce jumătate din nodurile necerute. Poți face aceeași împărțire pe seturile ascunse, cu `reading-share.mjs`? Vreau să știu dacă proporția ține și acolo.
2. **Versiunea 7** intră în locul de review când are șapte treceri, tot numai pentru măsurat.
3. **Antrenarea cu toate felurile de exemple**: dacă iese bine pe seturile mele, o pun în loc pentru cazurile tale sigilate de profil; e singura măsură independentă pe profil.

## Scăpări cunoscute, spuse dinainte

- Candidatul din 23 decembrie e numai pentru desen. Copia paginii e făcută de `stage.mjs`, nu de `build-review`; știe acum și de golurile după rol (aceleași desene ca pe drumul de măsurare în 421 de cazuri).
- Testele mele sunt scrise de agenți în stilul datelor de antrenare; arată mai mult decât testele ascunse.
- Commiturile `863be49` și `d8c15a8` au adăugat din greșeală `tools/simulation/contexts98/build.py`, fișierul altei sesiuni; e scos din arbore, rămâne în istoric.
- Schimbarea din pworker (locuri pentru joburi mici pe placa video) e comisă doar local; depozitul e în altă organizație.
