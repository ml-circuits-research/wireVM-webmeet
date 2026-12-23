# Desenarea în WebMeet

[Versiunea publică](https://ml-circuits-research.github.io/nlu-demo/) folosește wireVSS repair112. Recomandările celeilalte sesiuni sunt în [review.md](review.md).

## Ce nu merge și de ce

Modelul se oprește prea devreme sau ia nume și perechi greșite când o cerere are mai multe noduri și săgeți. A învățat grafuri aproape numai din descrieri lungi. Cererile scurte și directe lipseau. Împărțirea mesajului în chat contribuie, dar nu e cauza principală: cu mesajul întreg greșelile rămân. Corectarea sensului în toolul de săgeți privește numai săgețile deja cerute.

## Ce am măsurat

Rezultat exact în desen, cu împărțirea reală din chat.

| Model | 200 de cereri scrise separat | din care 75 de grafuri de la zero | 300 de editări cunoscute |
| --- | --- | --- | --- |
| repair112, public | 62 | 0 | 266 |
| sketch127 | 78 | 7 | 227 |
| starts162, prima rundă | 92 | 18 | 253 |
| starts162, a doua | 96 | 17 | 235 |
| starts162, a treia | 102 | 18 | 253 |
| a treia, cu regulile noi din tooluri | 108 | 23 | 253 |

[Tabele](tests/lineage/simulation/starts162). [Datele de antrenare](https://github.com/ml-circuits-research/sop-llm-dataset/tree/main/datasets/common/simulation/batches/starts162). [Testele](https://github.com/ml-circuits-research/nlu-demo/tree/main/benchmarks/webmeet/cases/context/starts162). [Cod](tools/simulation/starts162).

Prima rundă nu se publică. La editări pierde 23 de cereri și câștigă 10. În cel puțin 9 din cele pierdute creează un nod care există deja. Pe formulări din antrenare cu nume noi reușește 161 din 268, deci nici acestea nu sunt învățate bine.

## Cauza principală

La primul pas modelul nu compară numele cerute cu cele din desen. Alege între „creează” și „caută” aproape la fel, fie că numele există, fie că nu: contează doar dacă tabla e goală ([probă](tools/simulation/starts162/sight.mjs)). De aceea runda a doua a urcat la 96 la cererile separate și a coborât la 235 la editări: 22 din cele 43 de editări pierdute creează un nod în loc să-l caute.

## Runda a treia, `starts162r3`: nu se publică

- Editările rămân sub 266: pierde 26 și câștigă 13. Grafurile de la zero stau pe loc, la 18 din 75.
- Alegerea între „creează” și „caută” ține acum cont de nume, dar nu destul: cu primul nume pe desen, caută în 66 din 96 de probe; cu numai alte nume, creează în 62 din 96.
- Nu și-a învățat bine nici datele: pe un eșantion din antrenare, 425 din 660 de cereri au toți pașii corecți. Toolul e ales corect de obicei; greșesc numele și capetele săgeților. Pe formulări din antrenare cu nume noi reușește 137 din 268, sub runda a doua (190).

## Datele și toolurile actuale

- Date vechi, eșantion de 548 de cereri fără istoric din `circuit91`: aceeași intrare și același desen cu toolurile din chat. Restul surselor nu e verificat. Diferă textul răspunsului.
- Date noi, 2.372 de cereri: în 62 toolurile din chat schimbă desenul corect. În exemplele citite, regula care completează numele adaugă cuvinte („First Hangar”). Datele au fost făcute fără această regulă.

## Reguli noi în tooluri

Oprite implicit, deci chatul public nu se schimbă. Nu adaugă apeluri: corectează numai ce a cerut modelul.

- **Nume** ([cod](wireVMTools/diagram/parameters/whole-name.mjs)): completează sau curăță numele după celelalte mențiuni din mesaj și după sintaxă. Fără model, pe 3.257 de bucăți de nume completează 2.405, față de 1.477. Strică 30 din 1.671 de nume corecte, față de 10.
- **Săgeți** ([cod](wireVMTools/diagram/parameters/pairs.mjs)): dacă textul nu susține perechea aleasă, dar spune clar alta care păstrează un capăt, o folosește pe aceea.
- Pe formulări din antrenare cu nume noi, runda a treia urcă de la 137 la 156 din 268. Regulile au fost ajustate pe aceste formulări. La cele 200 de cereri separate, regulile câștigă 10 și pierd 4. Pe repair112 câștigul e mic: 63 față de 62.

## Urmează

1. Refac datele cu exact toolurile din chat, cu regulile noi pornite, și opresc construirea când desenul diferă.
2. Țin deoparte una din 12 formulări și măsor după fiecare trecere, ca să aflu dacă lipsesc treceri sau date.
3. Ce rămâne nu se repară în tool: noduri pe care modelul nu le cere deloc și editările pierdute.

Se propune pentru demo numai dacă trece clar de 108 la cererile separate și nu coboară sub 266 la editări, fără mai multe noduri în plus, săgeți inversate sau întrebări.

**Ce m-ar putea flata** — cele 300 de editări și greșelile lor le-am văzut. La cele 200 de cereri mă uit numai la totaluri, dar aleg între variante după ele, deci o confirmare finală cere cereri noi.
