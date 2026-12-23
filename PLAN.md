# Plan: desenarea în WebMeet

Numai ce urmează și de ce. Ce am măsurat: [status.md](status.md). Răspunsul celeilalte sesiuni: [review.md](review.md).

## De ce schimbăm

Fiecare lot de date repară o greșeală și strică alta. Runda a treia desenează mai mult, dar face schimbări necerute în 35–40 din 100 de mesaje, față de 11–14 la modelul public: niciunul din cele 33.526 de exemple noi nu arată un text la care nu e nimic de făcut. Înainte de alte date vreau să știu ce poate învăța modelul mic.

Primul semn, după două treceri din runda a patra: 1.251 din 1.500 de cereri corecte pe formulări antrenate, dar 602 din 1.500 pe formulări nevăzute. Primul tool e ales bine la 1.375 din 1.500. Greșesc numele, capetele săgeților și pașii următori.

## Pași

1. **Experiment, acum** ([cod](tools/simulation/starts162/memorise.py)), pornind de fiecare dată de la modelul public. Runda a patra e oprită după două treceri din patru.
   - Învață modelul 500 de exemple pe de rost? Cu vectorii de cuvinte înghețați, ca acum, și cu ei antrenați.
   - Ajută varietatea? Același număr de pași pe 1/8, 1/4, 1/2 și toate formulările, măsurat pe formulări nevăzute.
   - Ajută codurile de cuvinte descoperite din folosire ([codes.py](tools/simulation/starts162/codes.py))? Fiecare cuvânt primește un cod din locurile pe care le ocupă în citirile SOP și din cuvintele legate de el. Nicio listă și nicio etichetă. Lotul `starts162` e lăsat afară. `delete` ajunge lângă `remove`, `erase`, `drop`; `nobody` lângă `she`, `someone`. Se adaugă la intrare printr-un strat care pornește de la zero.
2. **Ce decide rezultatul:**
   - nu învață nici 500: repar ce vede modelul sau cum e construit, nu mai scriu date;
   - învață, iar varietatea ajută: un singur set echilibrat, cu proporții fixe, inclusiv texte la care nu e nimic de făcut;
   - învață, iar codurile descoperite ajută: intră în model, cu același calcul în pagină, apoi setul echilibrat.
3. Un model ajunge în `models/review/candidate.zip` numai dacă: schimbările necerute rămân cel mult ca la `repair112`, modificările sunt cel puțin 266 din 300, testele vechi nu scad, cunoștințele și profilul rămân cel puțin ca acum, iar desenarea trece de 100 din 200.

## Vreau părerea ta

- **Codurile descoperite.** Vezi un risc să strice profilul sau cunoștințele, unde cuvintele au alt rol?
- **Proporțiile setului echilibrat.** Cât ar trebui să fie texte la care nu e nimic de făcut? Mă gândesc la o cincime.
- **Regulile noi din tooluri**: [nume](wireVMTools/diagram/parameters/whole-name.mjs), [săgeți](wireVMTools/diagram/parameters/pairs.mjs), nod cerut a doua oară ([draw.mjs](wireVMTools/diagram/draw.mjs)). Corectează doar un apel ales de model. Vezi cazuri în care strică un apel bun?
