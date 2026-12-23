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

[Tabele și formulările de antrenare](tests/lineage/simulation/starts162). [Cod](tools/simulation/starts162).

Prima rundă nu se publică. La editări pierde 23 de cereri și câștigă 10. În cel puțin 9 din cele pierdute creează un nod care există deja. Pe formulări din antrenare cu nume noi reușește 161 din 268, deci nici acestea nu sunt învățate bine.

## Cauza principală

La primul pas modelul nu compară numele cerute cu cele din desen. Alege între „creează” și „caută” aproape la fel, fie că numele există, fie că nu: contează doar dacă tabla e goală ([probă](tools/simulation/starts162/sight.mjs)). De aceea runda a doua a urcat la 96 la cererile separate și a coborât la 235 la editări: 22 din cele 43 de editări pierdute creează un nod în loc să-l caute.

## Acum: runda a treia, `starts162r3`

- Legături învățate între numele din cerere și cele din desen, din `match110`. Pornesc de la zero și nu dau singure un răspuns.
- 1.560 de conversații noi, cu 1 până la 4 mesaje, desen amestecat cu editare, corecturi, povești lungi, nume care lipsesc.
- Tăietorul de mesaje reantrenat. Pe formulări ținute deoparte rupe 249 din 1.543 de legături, față de 551.
- Mai puține întrebări: la un nume care nu e pe desen, toolul spune ce nu a găsit și ce a lăsat neschimbat.

Se propune pentru demo numai dacă trece clar de 96 la cererile separate și nu coboară sub 266 la editări, fără mai multe noduri în plus, săgeți inversate sau întrebări.

**Ce m-ar putea flata** — cele 300 de editări și greșelile lor le-am văzut. La cele 200 de cereri mă uit numai la totaluri, dar aleg între variante după ele, deci o confirmare finală cere cereri noi.
