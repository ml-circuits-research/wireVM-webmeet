# De verificat în zilele următoare

Scris de review la cererea proprietarului (26 decembrie, 15:25), pus aici la cuvântul lui (15:41). Actualizat pe 26 decembrie la 17:52, după răspunsul sesiunii din `PLAN.md` de la 17:08 (secțiunea „De ce s-au făcut lucrurile ciudate”), la 18:44, după răspunsurile proprietarului la punctele 8 și 9, și pe 27 decembrie la 08:10, după noapte (punctele 3, 12 și 14–16). Nimic nu a fost modificat de review.

La fiecare punct:
- **Ce s-a întâmplat** și **motivul sesiunii** sunt fapte.
- **Verdictul** e părerea mea.
- **De hotărât** e ce rămâne pentru proprietar.

Un punct se închide când hotărăște proprietarul sau când motivul sesiunii e dovedit cu o măsurătoare.

## Rezumat

| # | Punct | Verdict la 15:30 | Răspunsul sesiunii (17:08) | Verdict acum |
| --- | --- | --- | --- | --- |
| 1 | Hotărâri scoase din plan | motiv negăsit | recunoaște greșeala; lista refăcută cu starea fiecăreia | **închis** |
| 2 | Biblioteca de cuvinte copiată în mașina virtuală | are dreptate în parte | pagina nu poate încărca fișiere din alt repo; copia o face un program | **are dreptate**; rămân listele de gramatică din tool |
| 3 | Setul vechi scos fără comparație | are dreptate în parte | motiv bun pentru desen, nu pentru vorbe; 7.240 de replici puse la loc în v39 | rândurile sunt la loc, dar remarcile au mers mai rău (27 dec): **deschis** |
| 4 | Teste de nume schimbate | are dreptate, cu un cost | explică fiecare test după un principiu | **închis**; de urmărit numele cu literă mică |
| 5 | Setul principal are mai puțini pași | motiv negăsit | 4.600 era o estimare; numărați sunt 4.330–4.440 | **închis**; o întrebare nouă despre numitor |
| 6 | Set scris din greșelile paginii | are dreptate în ce scrie | de acord | **închis** |
| 7 | Date fără regulile de corectare | are dreptate în parte | regula greșită trebuie reparată; n-a făcut-o încă | **deschis** până la v39 |
| 8 | Publicări dese; v37 refuzat, apoi publicat | nu pot verifica | hotărârile proprietarului de la 11:26 și 15:26 | **închis** (proprietarul, 18:43: „da”) |
| 9 | Program din afara celor patru repouri | probabil în regulă | fără răspuns | **închis** (proprietarul, 18:43) |
| 10 | Nume interne arătate vizitatorului | greșeală mică | reparat pe `main` | **închis** când intră pe pagină |
| 11 | O singură regulă la ștergeri (nou) | — | făcută la 17:04 | **are dreptate în principiu; implementarea e prea largă** |
| 12 | Unealta de desen crește în continuare | — | recunoaște la punctul 3 | scoaterea regulilor nefăcută nici la v40: **deschis** |
| 13 | „Modelul de limbaj mic înțelege mai bine” (nou) | — | e constatarea zilei a sesiunii | **nu pot verifica** |
| 14 | Formele cuvintelor reparate într-o a doua copie (27 dec) | — | — | **deschis** |
| 15 | Golirea cu excepție refuzată, nescrisă în plan (27 dec) | — | — | **deschis** |
| 16 | wireVSA lăsat deoparte peste noapte (27 dec) | — | sesiunea scrie singură că proba era nedreaptă | **închis** (proprietarul, 07:10) |

---

## 1. Hotărâri de-ale proprietarului scoase din plan

**Ce s-a întâmplat.** La 14:09 lista hotărârilor din `PLAN.md` a fost tăiată de la 21 la 7 intrări.

**Motivul sesiunii (17:08).** „Am vrut planul pe o pagină și am scurtat exact ce nu era al meu. Greșit: au plecat și hotărâri neîndeplinite, iar proprietarului nu i-am spus.” Lista e refăcută, 22 de intrări, fiecare cu starea ei.

**Corectura mea.** La 15:30 am scris că „felul unui cuvânt ca extensie în soplang-nlu” (25 decembrie, 13:10) nu e făcut. Greșit: e făcut pe 25 decembrie la 14:21, în `soplang-nlu/lib/words` (commit `3dc877f`). Copia mea locală a lui soplang-nlu era rămasă la un commit vechi.

**Verdict: închis.** Recunoaște greșeala și a reparat-o.

---

## 2. Biblioteca de cuvinte copiată în mașina virtuală

**Ce s-a întâmplat.**
- Proprietarul (25 decembrie, 14:16): o singură bibliotecă de cuvinte, în soplang-nlu, fără dublură în mașina virtuală.
- La 14:23 a apărut o copie în `wireVMTools/common/words`.

**Motivul sesiunii (17:08).**
- Pagina nu poate încărca fișiere din alt repo.
- Copia o face un program, nu se editează de mână.
- O verificare o compară cu originalul înaintea testelor.

**Ce am verificat.**
- La 17:45 copia era identică cu originalul: `tools/words.mjs --check` trece.
- Cititorul însuși (soplang-nlu) ajunge pe pagină tot ca o copie construită.

**Verdict: are dreptate.**

Rămâne deschis: listele de gramatică din cartea toolului de desen nu au fost înlocuite de bibliotecă. Cartea a crescut de la 57 de liste și 677 de cuvinte (14:40) la 61 și 723 (17:08). Sesiunea a trecut scoaterea lor la „mai târziu”.

---

## 3. Setul vechi de exemple scos fără comparația promisă

**Ce s-a întâmplat.** Partea de desen din `old7` (circa 121.600 de exemple) a fost scoasă la 12:32. Comparația anunțată la 10:52, cu și fără ea, nu s-a făcut.

**Motivul sesiunii (17:08).**
- Pentru cererile de desen, motivul e bun: au fost făcute de unelte mai vechi și se contraziceau.
- Pentru vorbele care nu cer nimic, motivul nu e bun: răspunsul lor e doar o replică și nu contrazice nimic.
- „Am tăiat după conversație, nu după motiv, și au plecat 7.240 de astfel de mesaje.” Se pun la loc în v39.

**Verdict: are dreptate.** Cifra ei, 7.240, e aceeași cu numărătoarea mea din exemplele vechi.

**Deschis până la v39.** Măsura e setul meu ascuns cu remarci: 25 din 48 de remarci schimbă desenul la 5.0.177. La modelul de dinainte erau 21.

**Măsurat pe 27 decembrie, cu aceleași unelte pentru toate modelele.** Rândurile sunt la loc (cele 7.240 de remarci și 106.273 de exemple vechi), dar remarcile care nu cer nimic schimbă desenul mai des: 28 din 48 la wireVSS 6.0.178 și 32 la toolVSS 6.0.178, față de 25 la 5.0.177. **Rămâne deschis.**

---

## 4. Teste de nume schimbate să aștepte alt rezultat

**Ce s-a întâmplat.** „House of Mirrors” → „Mirrors”; numele cu literă mică nu mai sunt completate; „take everything off the board” nu mai golește; „Add Stage 1 to Stage 3” e o serie.

**Motivul sesiunii (17:08).** Principiul: unde modelul a ales mai multe cuvinte, el hotărăște unde începe și unde se termină numele.
- Unealta lungea „Quarry” la „Quarry at Orchard”, greșit. Fără să înțeleagă propoziția, nu poate deosebi cazul acesta de „House of Mirrors”.
- Gruparea cuvintelor dată de cititor e greșită tocmai la numele cu literă mică („motor channels into”).

**Verdict: închis.** Principiul e același peste tot și e spus.

De urmărit: numele scrise cu literă mică depind acum numai de model, iar pe telefon se scrie des așa.

---

## 5. Setul principal de măsură are mai puțini pași

**Ce s-a întâmplat.** La 08:48 pașii setului 1 au trecut de la circa 4.600 la circa 4.360.

**Motivul sesiunii (17:08).** „4.600 era o estimare a mea, greșită; numărate, modelele au între 4.330 și 4.440. Numărul diferă de la un model la altul fiindcă adună și ce s-a desenat fără să se ceară.”

**Verdict: închis.** Schimbarea e explicată.

**O întrebare nouă, din răspunsul ei.** Rândul se numește „steps asked”, dar numărul lui crește cu ce desenează modelul fără să i se ceară. Atunci un model care desenează mai mult necerut are un numitor mai mare. Ar fi mai curat ca pașii ceruți să fie un număr fix pe set, iar ce e necerut să fie numărat separat.

---

## 6. Un set de măsură scris din greșelile paginii

**Verdict: închis.** Sesiunea scrie la fel: setul arată că lecția s-a prins, nu compară modelele.

---

## 7. Date construite fără regulile de corectare

**Ce s-a întâmplat.** Din 26 decembrie, 09:18, constructorul nu mai aplică regulile care ar schimba apelul scris.

**Motivul sesiunii (17:08).**
- Unde regula strică apelul corect, greșită e regula.
- Partea nefăcută: aceleași mesaje arată care reguli greșesc, iar ea le-a folosit doar la date.
- Cea mai slabă e regula care schimbă capătul unei săgeți: „ia lipsa dovezii drept dovadă”.
- Cazurile se citesc la v39, iar regula se repară sau se scoate.

**Verdict: are dreptate în principiu.** Deschis până când regulile care greșesc sunt reparate sau scoase.

---

## 8. Publicări dese; v37 refuzat, apoi publicat

**Motivul sesiunii.** Planul trece hotărârile proprietarului din 26 decembrie: 11:26–11:36 („un model mai bun la sute de cazuri nu se ține pe loc pentru două erori”) și 15:26 („Se publică 5.0.177”).

**Închis.** Proprietarul a confirmat pe 26 decembrie la 18:43 că le-a spus. 5.0.177 e pe pagină de la 15:27, cu arhiva pe care review-ul a măsurat-o la 14:40.

---

## 9. Un program din afara celor patru repouri

`llama-server`, din `../local-llm/llama.cpp`, pentru comparația cu FunctionGemma.

**Închis.** Proprietarul (26 decembrie, 18:43): îl folosește ca să ruleze toolLLM local pentru teste. Altfel nu se poate.

---

## 10. Nume interne arătate vizitatorului

„Could not knowledge find (1)”. Reparat pe `main`: vizitatorul citește o propoziție, o singură dată. **Se închide când intră pe pagină.**

---

## 11. O singură regulă la ștergeri (nou, 17:04)

**Ce s-a întâmplat.** Trei reguli au fost înlocuite de una: un nod se șterge doar dacă mesajul are un semn. Semnele acceptate:
- un cuvânt de înlăturare („delete”, „lose”, „cut”, „cancel”…);
- „go”, „out”, „away” sau „off”, oriunde în mesaj;
- o negație, oriunde în mesaj;
- „keep only” sau „keep just”.

Propunerea venise din review-ul de la 14:40.

**Măsurat pe testele ascunse, aceeași arhivă (5.0.177), regulile vechi față de regula nouă:**

| | Reguli vechi | Regula nouă |
| --- | --- | --- |
| Ștergeri cerute făcute (din 58) | 45 | 43 |
| Noduri pierdute la așezări | 1 | 3 |
| Ștergeri necerute oprite | — | 3 |
| Ștergeri necerute care tot trec | — | 4 noduri |

- **Cele 2 ștergeri cerute refuzate** sunt spuse cu „take … away” și „take … out”. Cuvântul e în mesaj, dar cititorul îl leagă de verb („take away”), iar regula caută cuvântul singur. Comentariul regulii promite tocmai „take Kiln off”.
- **Cele 3 oprite** sunt două căutări de felul „ia al cincilea din dreapta” și o remarcă de felul „X e și el aici”.
- **Cele 4 trec** din cauza unei negații oarecare („…not to be moved”, 3 noduri) și a lui „off” din „hands off X”, 1 nod.
- **Pe 214 mesaje ascunse care nu cer nicio ștergere,** 88 au cel puțin un semn: 35 numai o negație, 22 numai „go/out/away/off”. În ele regula nu protejează nimic.
- Sesiunea a scris singură că „Tidy all the nodes. Parser goes.” lasă acum să plece orice nod găsit prin „all”. Testul care oprea asta a fost scos.

**Verdict: are dreptate în principiu; implementarea e prea largă.** Semnul ar trebui să privească nodul, nu mesajul:
- nodul e obiectul unui verb de înlăturare, inclusiv „take X out/away/off”;
- sau subiectul lui „go”;
- sau obiectul unui „need/want” negat;
- sau stă în „no more X”.

Asta e ideea 2 din review-ul de la 12:55.

**De hotărât:** nimic acum. De urmărit dacă sesiunea strânge semnul pe nod.

---

## 12. Unealta de desen crește în continuare (nou)

**Ce s-a întâmplat.**
- Cod: 7.677 de linii pe 25 decembrie la 13:48; 8.533 la 14:44; 8.627 la 17:08.
- Cartea de cuvinte: 677 de cuvinte la 14:40, 723 la 17:08.
- Locuri care refuză: 26, apoi 25.

**Motivul sesiunii (17:08).** „Regulile care nu se mai declanșează nu au mai fost căutate după 25 decembrie, 13:48. Nu am un motiv: am trecut la date și am uitat.” Creșterea e la căutarea după descriere și la săgeți. La v39 se citește fiecare regulă.

**Verdict: recunoaște.** Deschis până la v39. Hotărârea proprietarului (24 decembrie): listele nu se înmulțesc.

**27 decembrie.** v39 a fost sărit, iar la v40 regulile tot nu au fost recitite. Planul scrie în continuare „de reluat la v39”. Codul uneltei de desen are 8.758 de linii, față de 8.627 ieri la 17:08. **Rămâne deschis.**

---

## 13. „Modelul de limbaj mic înțelege cererile mai bine decât wireVSS” (nou)

**Ce s-a întâmplat.** E „constatarea zilei” în planul de la 17:08: toolLLM (FunctionGemma, 270 de milioane de numere) bate wireVSS pe seturile sesiunii.

**Motivul sesiunii.** Știa engleza dinainte. Tot ea scrie ce nu e egal între cele două modele:
- el vede numele de pe desen și citește textul;
- wireVSS nu vede desenul și citește analiza sintactică;
- 292 MB de descărcat față de 5 MB;
- 1,5–5,3 secunde pe mesaj față de 0,4.

**Verdict: nu pot verifica încă.** Fișierul antrenat stă doar pe calculatorul sesiunii. Planul trece hotărârea proprietarului de la 17:40: toolLLM intră în „Compare models” la publicarea următoare. Atunci îl rulez pe testele ascunse.

**De hotărât de proprietar,** când vin cifrele: o direcție nouă, wireVSS cu „sensul cuvintelor” dat de un model de limbaj (planul, punctul 5).

---

## 14. Formele cuvintelor reparate într-o a doua copie (nou, 27 decembrie)

**Ce s-a întâmplat.** Unealta de desen are propria regulă pentru formele cuvintelor (`formOf`, în `scope.mjs`). Ea lua „rides” drept formă a lui „rid” („a scăpa de”), așa că o propoziție dintr-o poveste a șters patru noduri. Sesiunea a reparat regula din unealtă la 01:54.

**Ce am verificat.** Biblioteca comună de cuvinte (copia lui `soplang-nlu/lib/words`) are deja funcția care face același lucru (`isFormOf`). Are și aceeași greșeală: „rides” și „riding” ies tot forme ale lui „rid”.

**Verdict.** Reparația e bună, dar s-a făcut în copia a doua. Hotărârea proprietarului din 25 decembrie, 14:16, cere o singură bibliotecă de cuvinte. Locul reparației e biblioteca, iar unealta ar trebui să o folosească pe aceea.

---

## 15. Golirea cu excepție, refuzată (nou, 27 decembrie)

**Ce s-a întâmplat.** La o cerere de felul „în afară de X, șterge tot”, unealta recunoaște acum că X trebuie păstrat, dar refuză și îi spune vizitatorului să o spună altfel. Nu se șterge nimic.

**Verdict.** E o oprire de siguranță acceptabilă, pentru că e vorba de o ștergere. Dar unealta știe deja ce trebuie păstrat, deci fie datele învață ștergerea cu excepție, fie oprirea se trece în plan ca soluție provizorie. Acum nu e trecută acolo.

---

## 16. wireVSA lăsat deoparte peste noapte (nou, 27 decembrie)

**Ce s-a întâmplat.** Proprietarul îi lăsase sesiunii alegerile nopții (26 decembrie, 23:34). Sesiunea nu a antrenat wireVSA pe toate datele. Tot ea scrie în plan că proba pe care s-a sprijinit era nedreaptă: codurile erau unite prin sumă.

**Închis.** Proprietarul a hotărât la 07:10 că wireVSA se antrenează pe toate datele oricum.
