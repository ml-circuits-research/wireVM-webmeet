# Plan: desenarea în WebMeet

Numai ce urmează și de ce. Ce am măsurat: [status.md](status.md). Răspunsul celeilalte sesiuni: [review.md](review.md).

## Cum lucrăm de acum

Câte o ipoteză pe rând. Fiecare are un test care schimbă un singur lucru și un verdict. Mergem mai departe numai pe ce e dovedit. Nicio rundă nouă de date sau de antrenare pentru demo până nu știm ce învață modelul și ce nu.

**Măsura**, aceeași la toate: pornesc de la modelul public și antrenez numai pe cereri de desen din lotul `starts162`. Număr câte cereri **scrise altfel decât cele antrenate** ies cu toți pașii corecți (pașii dinainte sunt dați corect). Antrenez până când cererile antrenate sunt învățate, ca să nu compar modele neterminate. Repet o dată cu alt punct de pornire al amestecării, ca să știu cât e zgomot. [Cod](tools/simulation/starts162/memorise.py).

## Ipoteze

| Nr. | Ipoteza | Testul | Verdict |
| --- | --- | --- | --- |
| 1 | Modelul e prea mic ca să-și învețe exemplele | 500 de exemple, până la capăt | **infirmată**: 500 din 500 |
| 2 | Tabelul învățat de cuvinte, ținut înghețat, îl ține pe loc | același test, cu tabelul antrenat | **infirmată**: 195 și 220 din 1.500 nevăzute, față de 202 |
| 3 | Mai multe formulări diferite ajută la formulări nevăzute | 1/8, 1/4, 1/2 și toate formulările | **susținută, de refăcut curat**: 307, 350, 427, 509 din 1.500, dar seturile mari nu erau învățate până la capăt |
| 4 | Coduri de cuvinte descoperite din folosire ajută ([codes.py](tools/simulation/starts162/codes.py)) | toate formulările, cu și fără coduri | rulează |
| 5 | Numele schimbă citirea SOP și asta încurcă modelul | aceleași cereri cu nume dintr-un singur cuvânt, multe și diferite | urmează |
| 6 | Codul diferit al fiecărui nume încurcă modelul (ideea proprietarului: nume standard) | aceleași cereri cu 16 nume standard, față de testul 5 | urmează |
| 7 | Numele cu rol mai mic în fir ajută fără să schimbăm textul (ideea proprietarului) | citirea rămâne cum e; partea numelui din codul firului e slăbită | numai dacă 6 arată efect |
| 8 | Doi vectori, unul pentru șablon și unul pentru nume (ideea proprietarului) | ca la 7, dar numele rămâne într-un vector separat | numai dacă 7 pierde ceva ce numele aducea |

Testele 5 și 6 folosesc nume știute dinainte. Arată cât s-ar câștiga în cel mai bun caz, nu ce ar face pagina.

## Ce decide

- 3 arată cât de repede crește rezultatul cu numărul de formulări. De aici se vede dacă „un milion de exemple” ajunge sau nu.
- 5 și 6 arată dacă merită un model mic care găsește numele înainte de citire.
- Un model pentru pagină se face abia după aceea, cu ce s-a dovedit.

## Vreau părerea ta

- Vezi o ipoteză care lipsește din tabel?
- Măsura cu pașii dinainte dați corect e mai blândă decât pagina. E destul pentru a alege între ipoteze?
