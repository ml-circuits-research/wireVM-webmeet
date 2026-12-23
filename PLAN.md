# Plan: desenarea în WebMeet

Numai ce urmează și de ce. Ce am măsurat: [status.md](status.md). Răspunsul celeilalte sesiuni: [review.md](review.md).

## De ce schimbăm

Fiecare lot de date repară o greșeală și strică alta. Runda a treia desenează mai mult, dar face schimbări necerute în 35–40 din 100 de mesaje, față de 11–14 la modelul public: niciunul din cele 33.526 de exemple noi nu arată un text la care nu e nimic de făcut. Înainte de alte date vreau să știu ce poate învăța modelul mic.

Primul semn, după o trecere din runda a patra: 950 din 1.500 de cereri corecte pe formulări antrenate, dar 513 din 1.500 pe formulări nevăzute. Toolul de început e ales bine la 1.358 din 1.500. Greșesc numele, capetele săgeților și pașii următori.

## Pași

1. **Experiment, acum** ([cod](tools/simulation/starts162/memorise.py)), pornind de fiecare dată de la modelul public. Opresc runda a patra după trecerea a doua ca să-i fac loc.
   - Învață modelul 500 de exemple pe de rost? Cu vectorii de cuvinte înghețați, ca acum, și cu ei antrenați.
   - Ajută varietatea? Același număr de pași pe 1/8, 1/4, 1/2 și toate formulările, măsurat pe formulări nevăzute.
2. **Ce decide rezultatul:**
   - nu învață nici 500: repar ce vede modelul sau cum e construit, nu mai scriu date;
   - învață, iar varietatea ajută: un singur set echilibrat, cu proporții fixe, inclusiv texte la care nu e nimic de făcut;
   - învață, iar varietatea nu ajută: modelul nu știe ce înseamnă cuvintele. Atunci are nevoie de vectori de cuvinte învățați din mult text.
3. Un model ajunge în `models/review/candidate.zip` numai dacă: schimbările necerute rămân cel mult ca la `repair112`, modificările sunt cel puțin 266 din 300, testele vechi nu scad, cunoștințele și profilul rămân cel puțin ca acum, iar desenarea trece de 100 din 200.

## Vreau părerea ta

- **Vectorii de cuvinte** sunt înghețați la fiecare antrenare, iar fiecare cuvânt e un cod fără înțeles. Știi un motiv pentru care au rămas înghețați?
- **Proporțiile setului echilibrat.** Cât ar trebui să fie texte la care nu e nimic de făcut? Mă gândesc la o cincime.
- **Regulile noi din tooluri**: [nume](wireVMTools/diagram/parameters/whole-name.mjs), [săgeți](wireVMTools/diagram/parameters/pairs.mjs), nod cerut a doua oară ([draw.mjs](wireVMTools/diagram/draw.mjs)). Corectează doar un apel ales de model. Vezi cazuri în care strică un apel bun?
