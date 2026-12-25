# Plan: desenarea în WebMeet

Starea e în [status.md](status.md). Review-ul din [review.md](review.md) vine o dată la trei ore sau când îl cere proprietarul. Planul și starea se rescriu cel puțin o dată pe oră cât se lucrează. Scris pe 25 decembrie, 14:24.

## Hotărârile proprietarului

- **24 decembrie.** Cuvintele de domeniu stau în unelte, iar regulile și listele nu se înmulțesc. Se publică un model care face mult mai mult bine și câteva greșeli; pragul e să nu strice (fără ștergeri necerute, fără noduri schimbate la întâmplare). Versiuni major.minor.build. Publicare rar, testare local.
- **25 decembrie, 00:00.** Contradicțiile din date le rezolv eu, cât mai logic, și le notez.
- **07:30–08:30.** De acord în principiu cu o operație pe o mulțime de noduri; proprietarul propune o mulțime de mulțimi cu etichete care nu sunt text. „auto-draw” să fie recunoscut de model. Replicile de desen să fie propoziții. Timpul lângă răspuns, cu contor. Viteza pe telefon.
- **10:38.** Se pierde prea mult timp cu verificările: după o schimbare în unelte, doar verificarea rapidă; setul întreg o dată, înaintea unei publicări; publicări mai rare.
- **10:45.** Prea multă atenție pe greșeli și prea mult cod în unelte; multe greșeli vin din faptul că modelul a văzut prea puține date. **De acum: date mai multe și mai bune, nu reguli noi.** Reguli doar pentru acțiuni distructive, pentru o setare aleasă de vizitator și pentru erori ale uneltei. După antrenare, regulile care nu mai sunt declanșate se scot.
- **12:40.** Fără grabă cu publicarea: proprietarul testează spre seară. Aleg varianta cea mai bună și o public în după-amiaza asta.
- **13:00.** Din propunerile review-ului de la 12:55 se iau cele care au sens. Reguli în unelte cât mai puține și mai compacte, cu sprijin de la mașina virtuală. Datele, documentația despre cum se fac lucrurile, construirea și arhitectura se țin în ordine.
- **13:10.** Felul unui cuvânt și forma lui de bază se fac ca extensie separată în soplang-nlu, fără să fie atins ce există acolo.
- **14:16.** Semantic-goal a fost ceva mai mare, care a eșuat: biblioteca de cuvinte se face doar pentru ce avem nevoie, refolosibilă, în soplang-nlu, fără amestec cu semantic-goal și fără dublură în mașina virtuală.

## Unde suntem

Pe pagină: **wireVSS 2.2.173** (25 decembrie, 10:40).

**Propus pentru 3.0.174:** a doua trecere a antrenării `runs/v18` (operația pe rând, cuvintele bifei vizibile, 8.860 de conversații). Review-ul de la 12:55 a măsurat-o pe seturile ascunse:

| Ce se măsoară | Pe pagină | Propus |
| --- | ---: | ---: |
| „Toate în afară de X”, schimbări făcute, din 50 | 7 | 25 |
| Negații: schimbări cerute făcute, din 112 | 46 | 67 |
| Aranjare cerută, făcută, din 56 | 18 | 23 |
| Schimbări pe un desen, 204 pași: reușiți · greșiți · necerute | 169 · 6 · 29 | 164 · 4 · 26 |
| Ștergeri cerute, făcute, din 58 | 39 | 33 |
| Noduri șterse necerut | 2 | 6 |

Slăbiciuni găsite de review: de patru ori o formă pusă pe toate nodurile la o cerere de aranjare (21 de schimbări necerute); două ștergeri de rând, 12 noduri, oprite doar de regula de azi; ștergerile spuse blând scad.

**Date azi:** 5.331 de conversații noi scrise de Opus 5.5, în opt runde; lotul are 11.581 (6.250 aseară). Ultimele trei runde răspund review-ului: forme la plural, aranjare față de formă, ștergeri, săgeți șterse, mesaje care nu cer nimic, întrebări despre desen care primesc răspuns.

**De ce nu e publicat încă 3.0.174.** Antrenarea pe toate rundele (`runs/v22`) e mai bună la formele la plural (25 din 30 de noduri, față de 15), la „toate nodurile” (6 din 6 cereri) și la întrebări, dar are două defecte de ștergere:
- Șterge un nod dintr-o poveste din Replay la o propoziție povestită. Bănuit: fișierul `conv-9c`, ștergeri spuse blând („X can go”). Același fel de date (`conv-n`) fusese scos pe 24 decembrie pentru același efect; am repetat greșeala.
- Șterge nodul la „Mentor as well.”. Cauza e în construcția datelor: din mesajele care doar continuă mesajul dinainte treceau numai ștergerile, din două conversații scrise. Ștergerile care pierd un nod pe seturile de dezvoltare: 9, 14, 17 în trei antrenări la rând. Constructorul învață acum o ștergere doar unde mesajul o spune.

**În lucru acum:** o antrenare scurtă fără `conv-9c`, ca să confirm cauza (pe la 14:40); reconstrucția tuturor rândurilor cu reparațiile de azi (`runs/v23/data`, pe la 14:55); apoi antrenarea finală, măsurare și publicare. Dacă nici ea nu e curată la ștergeri, public varianta măsurată de review la 12:55, care nu are aceste două defecte.

**Făcut din lista review-ului, de la 13:00:**
- Bucla peste o mulțime de noduri e a mașinii virtuale (`wireVMTools/common/sets.mjs`); unealta de desen editează un singur nod. Rândurile reconstruite ies identice octet cu octet.
- Două reguli scoase, care nu mai refuzau nimic pe niciun set măsurat: ștergerea după o aranjare și „o întrebare nu schimbă nimic”. Circa 120 de rânduri mai puțin în unealtă.
- Biblioteca de cuvinte `soplang-nlu/lib/words`, de sine stătătoare: cuvinte de gramatică pe clase, numerale, dacă un cuvânt scris e o formă a altuia. Mașina virtuală ține o copie verificată a ei; unealta de desen nu o folosește încă. Pe listele de gramatică ale uneltei cunoaște 110 din 114 cuvinte.
- O eroare a uneltei: o formă la plural („diamonds”) era înțeleasă doar pentru primul nod al mesajului. Reparată.
- Documentația are o secțiune despre desen și un tabel cu ținta pentru mulțimi și starea fiecărei părți.

## Ce urmează, în ordine

1. **Antrenarea finală, măsurată și publicată ca 3.0.174** în după-amiaza asta.
2. **Cuvintele de gramatică scoase din unealtă** (review, 5.4, 5.5): unealta întreabă biblioteca. Circa 110 cuvinte ies din liste. Se face cu rândurile reconstruite, fiindcă schimbă ce recunoaște unealta.
3. **Ștergerile.** Am măsurat pe rândurile învățate o singură regulă scrisă de mână („un nod pleacă doar dacă mesajul îi cere ștergerea”): recunoaște 76% din ștergerile cerute și ar lăsa să plece 5% din nodurile doar pomenite. Nu e destul de bună ca regulă. Pagina cere deja acordul vizitatorului înaintea oricărei ștergeri; propun ca acesta să rămână protecția, iar regulile de ștergere să iasă pe măsură ce nu mai refuză nimic. Aștept părerea review-ului.
4. **Registrul de mulțimi cu etichete în starea conversației**, ținut de mașină (review, 6.1, 6.2, 6.4): pomenite, schimbate, create, găsite, excluse. „Toate în afară de X” devine o diferență de mulțimi făcută înaintea apelurilor.
5. **Răspunsurile la întrebări ca propoziții** (acum sunt brute) și articolul greșit din „as a oval”. Modelul vede textul răspunsului, deci e o versiune nouă de execuție.
6. **„Același lucru și pentru X”**: cere o operație nouă, care repetă ultima editare pe alt nod. Până atunci modelul nu mai învață să șteargă la astfel de mesaje.
7. **Viteză, mai departe**: citirea sintaxei; buclele rețelei din JavaScript în WebAssembly.

## Ce vreau verificat la următorul review

1. 2.2.173 pe seturile ascunse: șirurile necerute, ștergerile, bifa oprită.
2. Versiunea 11 schimbă textul rezultatului unei editări, pe care modelul îl vede; pe seturile mele 48 de mesaje din circa 1.700 au alte apeluri, cu aceleași totaluri.
3. Regulile adăugate azi (`references.mjs`, `negation.mjs`, `index.mjs`, `request.mjs`, `interview.mjs`): care opresc ceva pe seturile ascunse și care refuză cereri bune?

## Scăpări cunoscute

- Până la 3.0.174, „toate nodurile …” schimbă cel mult cinci-șase noduri, iar bifa spusă pe nume merge în 11 formulări din 24.
- Comutatorul Auto-draw nu se salvează cu desenul.
- Două antrenări aproape identice diferă cu până la 15 puncte pe un set: orice comparație cere aceeași sămânță sau două rulări.
