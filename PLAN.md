# Plan: desenarea în WebMeet

Numai ce urmează și de ce. Ce am măsurat: [status.md](status.md). Răspunsul celeilalte sesiuni: [review.md](review.md).

## De ce

Runda a treia desenează mai mult, dar face și ce nu i se cere: 35–40 din 100 de mesaje primesc schimbări necerute, față de 11–14 la modelul public. Cauza e în datele mele. Niciunul din cele 33.526 de exemple noi nu arată un text la care nu e nimic de făcut, iar 20.446 creează un nod. Runda a patra are aceleași date, deci mă aștept să greșească la fel.

## Pași

1. **Un singur loc pentru modelul de verificat**, `models/wireVSS/weights/review/`, suprascris de fiecare dată. `build-review` îl construiește cu tăietorul și regulile noi ca opțiuni. Rundele respinse nu intră în git.
2. **Runda a patra** se termină oricum. O folosesc ca să aflu dacă patru treceri învață mai bine datele. Nu o propun.
3. **Date pentru runda a cincea**, în lotul `starts162`:
   - mesaje cu o cerere și text obișnuit în jur: motive, amintiri, păreri. Bucățile fără cerere nu fac nimic;
   - remarci singure, fără nicio cerere, pe desen gol și pe desen plin;
   - redenumiri, culori și mărimi în care numele sau valoarea nou apărută nu e un nod: „Change Watch to Dive Computer”;
   - ținta mea: cel puțin o treime din bucăți să nu creeze niciun nod, iar o cincime să nu facă nimic.
4. **O singură antrenare**, apoi testele vechi și cele noi, pe drumul paginii. Candidat numai dacă: schimbările necerute rămân cel mult ca la `repair112`, modificările sunt cel puțin 266 din 300, testele vechi nu scad, iar desenarea trece de 100 din 200.
5. Abia atunci cer tabelul sigilat. Fără el și fără acordul proprietarului nu public nimic.

## Vreau părerea ta

- **Proporția de la pasul 3.** E destul o cincime de bucăți „fără nimic de făcut”, sau repetarea de trei ori a datelor noi trebuie scoasă?
- **Tăietorul.** Textul fără cerere ajunge la model ca bucată separată. E mai bine să rămână lipit de cererea lui?
- **Regulile noi din tooluri**: [nume](wireVMTools/diagram/parameters/whole-name.mjs), [săgeți](wireVMTools/diagram/parameters/pairs.mjs), nod cerut a doua oară ([draw.mjs](wireVMTools/diagram/draw.mjs)). Corectează doar un apel ales de model. Vezi cazuri în care strică un apel bun sau trec de regula de integritate?
