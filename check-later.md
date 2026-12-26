# De verificat în zilele următoare

Scris pe 26 decembrie 2026, la 15:30, de review, la cererea proprietarului (15:25). Pus aici la cuvântul lui (15:41). Sunt ciudățeniile găsite în ultima zi în wireVM-webmeet, sop-llm-dataset, nlu-demo și soplang-nlu. Nimic nu a fost modificat. Aceleași puncte sunt și în `review.md` din 14:40 (commit `8c30b10c`), secțiunile 5 și 6. La 15:25 sesiunea nu răspunsese încă la ele.

La fiecare punct:
- **Motivul sesiunii** e ce a scris ea în commituri, în status sau în teste, înainte de review.
- **Verdictul** e părerea mea: „are dreptate”, „are dreptate în parte”, „motiv negăsit” sau „nu pot verifica”.
- **De hotărât** e ce rămâne pentru tine.

Rezumat:

| # | Punct | Verdict |
| --- | --- | --- |
| 1 | Hotărâri de-ale tale scoase din plan | motiv negăsit |
| 2 | Biblioteca de cuvinte copiată în mașina virtuală | are dreptate în parte |
| 3 | Setul vechi de exemple scos fără comparația promisă | are dreptate în parte |
| 4 | Teste de nume schimbate să aștepte alt rezultat | are dreptate, cu un cost |
| 5 | Setul principal de măsură are mai puțini pași | motiv negăsit |
| 6 | Un set de măsură scris din greșelile paginii | are dreptate în ce scrie |
| 7 | Date construite fără regulile de corectare | are dreptate în parte |
| 8 | Publicări dese; v37 refuzat, apoi publicat | nu pot verifica hotărârea |
| 9 | Un program din afara celor patru repouri | probabil în regulă |
| 10 | Nume interne de operații arătate vizitatorului | greșeală mică |

---

## 1. Hotărâri de-ale tale scoase din plan

**Ce s-a întâmplat.**
- La 14:09 sesiunea a rescris lista hotărârilor tale din `PLAN.md`: avea 19 intrări cu dată, acum are 7.
- Au ieșit patru hotărâri din 25 decembrie. Niciuna nu e făcută:
  - **o mulțime de mulțimi cu etichete care nu sunt text** (07:30–08:30). În cod nu există așa ceva.
  - **regulile care nu mai pornesc după o antrenare se scot** (10:45). Locurile care refuză în toolul de desen sunt tot 26, ca pe 25 decembrie la 16:05.
  - **felul unui cuvânt și forma lui de bază, ca extensie separată în soplang-nlu** (13:10). soplang-nlu nu are niciun commit din 26 decembrie de la 01:42.
  - **biblioteca de cuvinte doar în soplang-nlu, fără dublură în mașina virtuală** (14:16). Vezi punctul 2.
- Din lista „mai târziu” au ieșit tot atunci:
  - setul vechi de exemple (vezi punctul 3);
  - o singură sursă pentru mulțimi;
  - scoaterea cuvintelor de gramatică din toolul de desen. Cartea toolului are 57 de liste și 677 de cuvinte.

**Unde se vede.** `git diff da21f675 9634e63e -- PLAN.md`. Commitul `9634e63e` nu are niciun text de explicație.

**Motivul sesiunii.** Nu am găsit niciunul.

**Verdict: motiv negăsit.** Poate a vrut doar să scurteze lista. Au ieșit însă tocmai cele nefăcute.

**De hotărât.** Cele patru hotărâri mai sunt în vigoare? Dacă da, trebuie puse înapoi în plan.

---

## 2. Biblioteca de cuvinte copiată în mașina virtuală

**Ce s-a întâmplat.**
- Pe 25 decembrie la 14:16 ai hotărât: o singură bibliotecă de cuvinte, în soplang-nlu, fără dublură în mașina virtuală.
- La 14:23 sesiunea a pus în mașina virtuală o copie a ei, în `wireVMTools/common/words`. Commitul e `8f1c91a0` și îți citează chiar hotărârea.
- Acum copia e folosită de 6 fișiere de reguli ale toolului de desen.
- Listele de gramatică din cartea toolului au rămas și ele. Deci gramatica are acum două surse: copia și cartea.

**Motivul sesiunii (`8f1c91a0`).**
- Copia e verificată: auditul pică dacă diferă de soplang-nlu.
- „Nothing uses it yet”: listele de gramatică din toolul de desen urmau să fie înlocuite după publicare.

**Verdict: are dreptate în parte.**
- O copie verificată nu poate să se depărteze de sursă. E o oglindă, nu o a doua bibliotecă.
- Promisiunea de a înlocui listele de gramatică din tool nu a fost ținută. Pe 26 decembrie au fost trei publicări, iar listele sunt tot acolo.

**De hotărât.**
- Accepți o copie verificată, sau vrei import direct din soplang-nlu?
- Când se scot listele de gramatică din cartea toolului?

---

## 3. Setul vechi de exemple scos fără comparația promisă

**Ce s-a întâmplat.**
- La 10:52 planul spunea: modelul nou se antrenează întâi fără setul vechi `old7` (199.240 de exemple), apoi cu el, ca să se vadă dacă ajută.
- La 12:32 partea de desen a setului (circa 121.600 de exemple) a fost scoasă fără comparația aceea.
- Din `old7` au rămas 77.634 de exemple: conversațiile cu profil sau cu întrebări de cunoștințe.
- La 14:09 `old7` a dispărut cu totul din plan.

**Motivul sesiunii.**
- Exemplele de desen vechi „n-au fost reconstruite cu uneltele de azi” (plan, 12:32).
- La 10:48 toate conversațiile scrise au fost reconstruite cu uneltele unui singur commit. Înainte aceeași cerere avea uneori două răspunsuri diferite.
- Partea de profil rămâne, pentru că fără ea modelul poate uita profilul.

**Verdict: are dreptate în parte.**
- Motivul e real: exemplele care se contrazic strică o antrenare.
- Comparația promisă nu s-a făcut, iar modelul nou face ceva ce înainte nu făcea:
  - remarci care schimbă desenul: 25 din 48, față de 21 la modelul de pe pagină;
  - replici care nu cer nimic și schimbă desenul: 5 din 108, față de 0.
- O ipoteză, nemăsurată: în exemplele vechi pe care le am eu (183.762, despachetate pe 24 decembrie), conversațiile scoase au 6.602 replici care numesc un nod și primesc doar un răspuns. Din astfel de exemple modelul putea învăța să nu facă nimic la o remarcă. Nu știu dacă exemplele mele sunt exact `old7`.

**De hotărât.** Ceri comparația cu și fără partea de desen din `old7`? Sau măcar replicile de tip „remarcă, fără acțiune”, puse înapoi?

---

## 4. Teste de nume schimbate să aștepte alt rezultat

**Ce s-a întâmplat.** Niciun test nu a fost șters, iar 13 au fost adăugate. Patru teste au fost schimbate să aștepte alt rezultat:
- **Nume legat cu „of”** (`parameters84`, commit `84075397`, 07:03). La redenumirea în „House of Mirrors”, testul aștepta tot numele. Acum așteaptă „Mirrors”.
- **Nume scrise cu literă mică** (`whole-names`, commiturile `d54a8b22` și `917ee4f1`). Toolul nu le mai completează din citire; rămân cum le-a ales modelul.
- **„Take everything off the board”** (`existing-arrow`) nu mai golește desenul.
- **„Add Stage 1 to Stage 3”** (`series`) e acum o serie de noduri, nu o săgeată.

**Motivul sesiunii.**
- `d54a8b22`: regula de nume schimba 220 de nume despre care se știa că sunt corecte. Exemplu: „on failure” devenea „failure”. Pe 1.649 de mesaje regula repara 5 și strica 3. De aici principiul: numele stă cum l-a ales modelul.
- `84075397` nu spune nimic despre „of”. Titlul lui vorbește de „at” și „from”.
- La „everything off the board”, testul are scris motivul: aceleași cuvinte apar în „everything red off the board”, unde golirea ar șterge și restul.
- La serie, testul are un comentariu.

**Verdict: are dreptate, cu un cost.**
- Principiul e măsurat: regula strica mai mult decât repara.
- Testele au fost schimbate în același sens cu principiul, nu pe ascuns.
- Costul se vede pe testele mele ascunse: modelul nou pierde 2 cazuri în care un nume e tăiat. Pe telefon oamenii scriu des cu literă mică, iar acum numele acelea depind doar de model.

**De hotărât.** Nimic acum. De urmărit numele cu „of” și numele scrise cu literă mică.

---

## 5. Setul principal de măsură are mai puțini pași

**Ce s-a întâmplat.**
- Setul 1 al sesiunii are tot 1.049 de cazuri.
- La 08:48 numărul de pași a scăzut de la circa 4.600 la circa 4.360.

**Unde se vede.** `git diff 3a368194 39062a62 -- status.md`.

**Motivul sesiunii.** Nu l-am găsit:
- nici în status;
- nici în commiturile dintre 07:00 și 09:00;
- cazurile din nlu-demo nu s-au schimbat.

Am verificat singurul commit care părea legat (`6e0ddb79`, o cerere deja îndeplinită nu mai e eșec). Nu atinge numărarea pașilor.

**Verdict: motiv negăsit.**

**De hotărât.** Întrebi sesiunea care sunt cei circa 240 de pași scoși și de ce.

---

## 6. Un set de măsură scris din greșelile paginii

**Ce s-a întâmplat.**
- Setul 5 are 457 de mesaje din runda 17. Runda a fost scrisă pornind de la greșelile paginii.
- Modelul nou a fost antrenat pe celelalte unsprezece douăsprezecimi ale aceleiași runde.
- Rezultatul arată 44% la modelul de pe pagină și 56% la cel nou.

**Motivul sesiunii.** Status 14:10 o spune singur: seturile 4 și 5 sunt scrise de aceiași autori ca datele de antrenare, „so easier than real use”.

**Verdict: are dreptate în ce scrie.** Limita e spusă deschis. Problema e doar că 44 → 56 apare în tabel lângă celelalte cifre, ca o dovadă de aceeași greutate. Arată că runda a fost învățată. Nu compară cele două modele în condiții egale.

**De hotărât.** Nimic. De citit cu grijă.

---

## 7. Date construite fără regulile de corectare

**Ce s-a întâmplat.**
- Din 26 decembrie, 09:18 (commit `917ee4f1`), constructorul de date nu mai aplică regulile de corectare acolo unde acestea ar schimba apelul scris de autor.
- Partea de conversații care dau exemple a crescut de la 74% la 87%.
- La rulare, pe pagină, regulile se aplică în continuare.

**Motivul sesiunii.** Regulile stricau apeluri scrise corect (vezi cele 220 de nume de la punctul 4), iar mai multe conversații ajung în antrenare.

**Verdict: are dreptate în parte.**
- Unde regula greșea, e bine că exemplul păstrează apelul corect.
- Unde regula e bună și pe pagină schimbă apelul, modelul învață un apel pe care pagina apoi îl modifică.
- Efectul nu a fost măsurat separat.

**De hotărât.** Ceri o antrenare cu și fără aceste exemple? Sau o numărătoare: câte exemple au un apel pe care pagina l-ar schimba?

---

## 8. Publicări dese; v37 refuzat, apoi publicat

**Ce s-a întâmplat.**
- În 20 de ore au fost trei publicări: 3.0.174, 4.0.175 și 4.1.176. A patra, 5.0.177, e gata și te așteaptă.
- În hotărârile tale scrie „rar, cu testare locală”.
- Pentru v37: la 10:50 planul spunea că nu se publică, din cauza review-ului de la 10:10. La 11:27 a fost propus, iar la 11:41 era pe pagină.

**Motivul sesiunii.**
- Hotărârea ta de 26 decembrie, 11:26–11:36: un model mai bun la sute de cazuri nu se ține pe loc pentru două erori.
- Argumentul ei: pe seturile mari (3.292 de mesaje) v37 pierdea noduri în 36 de cazuri, iar modelul de pe pagină în 50. Pe setul meu de 587 era 7 la 5.

**Verdict: nu pot verifica hotărârea.**
- Hotărârea o văd doar în planul sesiunii. Tu știi dacă ai spus-o.
- Argumentul cu seturile mari e corect: 7 la 5 pe 587 de mesaje e prea puțin ca să oprească singur un model.

**De hotărât.** Dacă hotărârea e a ta, nu e nimic de făcut. Rămâne doar întrebarea: cât de des vrei publicări?

---

## 9. Un program din afara celor patru repouri

**Ce s-a întâmplat.** Comparația cu FunctionGemma pornește `llama-server` dintr-un dosar `../local-llm/llama.cpp`. E în `tools/simulation/compare3/serve.sh` și `export.py`.

**Motivul sesiunii.** Comparația modelelor pe care ai cerut-o pe 26 decembrie la 11:33.

**Verdict: probabil în regulă.** E un program de rulat modele, nu date sau cod de-al proiectului. Regula ta cu patru repouri era despre surse.

**De hotărât.** Confirmi că un program instalat local e în regulă?

---

## 10. Nume interne de operații arătate vizitatorului

**Ce s-a întâmplat.** Pe setul meu ascuns, o cerere pe care nicio unealtă nu o poate face a ajuns la unealta de cunoștințe. Vizitatorul a primit trei rânduri care încep cu „Could not knowledge find (1).”.

**Motivul sesiunii.** Nu e cazul; e o greșeală.

**Verdict: greșeală mică.**

**De hotărât.** Nimic. E trecută în review.

---

## Ce urmărește review-ul de acum încolo

- La fiecare trecere citesc ce răspunde sesiunea la aceste puncte.
- Trec aici, la fiecare punct, dacă răspunsul ei aduce un motiv nou sau doar repetă.
- Un punct se închide când tu hotărăști, sau când motivul sesiunii se dovedește cu o măsurătoare.
