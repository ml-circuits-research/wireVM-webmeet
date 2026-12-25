# Plan: desenarea în WebMeet

Starea e în [status.md](status.md). Review-ul din [review.md](review.md) vine o dată la trei ore sau când îl cere proprietarul. Planul și starea se rescriu cel puțin o dată pe oră cât se lucrează. Scris pe 25 decembrie, 11:03.

## Hotărârile proprietarului

- **24 decembrie.** Cuvintele de domeniu stau în unelte, iar regulile și listele nu se înmulțesc. Se publică un model care face mult mai mult bine și câteva greșeli; pragul e să nu strice (fără ștergeri necerute, fără noduri schimbate la întâmplare). Versiuni major.minor.build. Publicare rar, testare local.
- **25 decembrie, 00:00.** Contradicțiile din date le rezolv eu, cât mai logic, și le notez.
- **07:30–08:30.** De acord în principiu cu o operație pe o mulțime de noduri; proprietarul propune o mulțime de mulțimi cu etichete care nu sunt text. „auto-draw” să fie recunoscut de model. Replicile de desen să fie propoziții. Timpul lângă răspuns, cu contor. Viteza pe telefon.
- **10:38.** Se pierde prea mult timp cu verificările: după o schimbare în unelte, doar verificarea rapidă; setul întreg o dată, înaintea unei publicări; publicări mai rare.
- **10:45.** Prea multă atenție pe greșeli și prea mult cod în unelte; multe greșeli vin din faptul că modelul a văzut prea puține date. **De acum: date mai multe și mai bune, nu reguli noi.** Reguli doar pentru acțiuni distructive, pentru o setare aleasă de vizitator și pentru erori ale uneltei. După antrenare, regulile care nu mai sunt declanșate se scot.

## Unde suntem

Pe pagină: **wireVSS 2.2.173** (25 decembrie, 10:40), al treilea build de azi pe modelul de la 2.2.170. De la 02:00 încoace s-au reparat în unelte și pe pagină: căutarea „toate cele roșii”, întrebările care schimbau desenul, bifa Auto-draw nerespectată, timpul și contorul, viteza (rețeaua de 2,4 ori mai rapidă pe mesaje lungi), replicile ca propoziții, rezultatul afișat parte cu parte, interviul care oprea povestea.

**Ce spun măsurătorile despre cauză.** Modelul rezolvă 99% din rândurile văzute la antrenare, 89% din aceleași cereri cu alte nume și 58% din formulările nevăzute. Seria de ieri cu un sfert, jumătate și toate formulările scrise dă 31%, 36% și 42% pe formulări nevăzute: circa șase puncte la fiecare dublare, fără plafon. Regulile de azi-dimineață au oprit greșeli, dar seturile de dezvoltare au rămas la 885–888 din 1.349.

**Cod în unelte:** 12.300 de linii scrise; la unealta de desen, 2.460 pentru editor și 2.230 pentru regulile care citesc formularea, plus 56 de liste cu 661 de cuvinte. Regulile au crescut cu 1.425 de linii în trei zile.

## Ce urmează, în ordine

1. **Antrenare pe date mai multe, cu operația pe rând (versiunea 13 de execuție).** În lucru acum.
   - Date: 1.201 conversații noi scrise de Opus 5.5 la 10:50–11:00, pe familiile slabe (cereri simple în formulări neobișnuite, referiri, mesaje care continuă, aranjări, liste, „toate nodurile” cu și fără excepție, povești cu mai multe persoane, desen amestecat cu editare). Total în lot: 7.673.
   - Operația pe rând: o căutare „toate …” întoarce și rândul nodurilor găsite; culoarea, forma, mărimea și ștergerea pot primi rândul întreg. Un singur apel în loc de unul pe nod. Merge în unealtă și în constructorul de exemple.
   - Modelul vede și cuvintele bifei Auto-draw (versiunea 12, măsurată azi: 17–18 formulări din 24 față de 11).
   - Se măsoară întâi poveștile, apoi tot. E versiune majoră: se publică doar cu acordul proprietarului.
2. **A doua rundă de date**, în scriere acum: alte 16 fișiere (negații, lucru pe săgeți, serii și numărări, bifa în mijlocul altor lucruri, figură față de formă, „toate cele de un fel”, schimbări de părere, notație cu săgeți tastate). Intră în antrenarea de după.
3. **După antrenare: care reguli de azi mai sunt declanșate.** Cele care nu mai sunt se scot.
4. **Viteză, mai departe**: citirea sintaxei e partea cea mai mare (ține de soplang-nlu); buclele rețelei din JavaScript în WebAssembly; starea conversației calculată o dată pe mesaj.

## Ce vreau verificat la următorul review

1. 2.2.173 pe seturile ascunse: șirurile necerute, ștergerile, bifa oprită.
2. Versiunea 11 schimbă textul rezultatului unei editări, pe care modelul îl vede; pe seturile mele 48 de mesaje din circa 1.700 au alte apeluri, cu aceleași totaluri.
3. Regulile adăugate azi (`references.mjs`, `negation.mjs`, `index.mjs`, `request.mjs`, `interview.mjs`): care opresc ceva pe seturile ascunse și care refuză cereri bune?

## Scăpări cunoscute

- „Toate nodurile …” schimbă cel mult cinci-șase noduri până la versiunea 13.
- Bifa Auto-draw spusă pe nume merge în 11 formulări din 24; numele ei nu mai devine nod.
- Comutatorul Auto-draw nu se salvează cu desenul.
- Două antrenări aproape identice diferă cu până la 15 puncte pe un set: orice comparație cere aceeași sămânță sau două rulări.
