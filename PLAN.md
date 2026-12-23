# Desenarea în WebMeet

## Ce s-a întâmplat

Am primit cerința să măsor și rezultatul acceptabil. Am acordat prea multă greutate potrivirii perfecte. Am comparat prea multe variante înainte să verific ce primește modelul la fiecare pas. Antrenarea e oprită. [Versiunea publică](https://ml-circuits-research.github.io/nlu-demo/) folosește wireVSS repair112.

Am găsit o nepotrivire între antrenare și chat. În [generator](tools/simulation/sketch127/design.mjs#L92-L102) toate nodurile sunt create înaintea săgeților. Chatul poate despărți fraza imediat după primul nod. În [datele efectiv folosite](tests/lineage/simulation/continuation160/published.json) la repair112 și la sketch127, din 4.911 exemple cu un nod și istoric, 4.711 încep cu profile-close. Niciunul nu cere o săgeată. Numărătoarea acoperă etapele respective de antrenare, fără modelul inițial.

[Exemplu real](tests/lineage/simulation/continuation160/example.json) — după primul nod, wireVSS a căutat al doilea nume în desen. Numele era corect. Trebuia să creeze nodul. Cu fraza întreagă a creat ambele noduri și legătura, dar a omis mărimea primului.

## Ce am schimbat

Toolul de săgeți verifică sensul între cele două noduri alese de model. Dacă lipsește indicația locală, poate consulta fraza întreagă în SOP. Cititorul păstrează și `<-`. Am corectat extinderea numelor. [Măsurători și date brute](tools/simulation/continuation160/README.md). Pe apelurile arhivate ale repair112, 17 direcții reparate, zero corecte pierdute din 1.280 de apeluri cu două noduri distincte. Rezultatul privește numai sensul săgeții.

## Următoarea încercare

1. Refolosim [descrierile deja scrise](review.md). Le împărțim exact ca în demo și obținem apelurile prin executor. Acoperim perechi cu niciun nod, un nod sau ambele deja create. Păstrăm ordinea cererilor, a răspunsurilor reale și a efectelor în desen. Includem cereri de creare, simple mențiuni și căutări fără rezultat. Verificăm exemplele după împărțirea efectivă din chat.
2. Antrenăm același wireVSS să prezică și modificările cerute, din diferența între desenul inițial și cel verificat. După fiecare apel vede ce mai lipsește. Modelul decide în continuare operațiile, argumentele și oprirea.
3. Pe conversații noi raportăm separat rezultatul exact, cel utilizabil, omisiunile, inversările și distrugerile. Evaluăm alternativele ambigue separat. Renunțăm la idee dacă nu obținem mai multe rezultate utile fără mai multe greșeli grave.

**Ce m-ar putea flata** — am văzut cererile de dezvoltare. Corectarea unui apel poate schimba deciziile următoare. Un desen început de la zero nu verifică protecția unui desen existent.
