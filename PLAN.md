# Plan: desenarea în WebMeet

Starea e în [status.md](status.md). De la 16:58 review-ul din [review.md](review.md) nu mai vine din oră în oră, ci când îl cere proprietarul; ce spune se măsoară, nu se ia de bun.

## Hotărârile proprietarului, 24 decembrie

- **04:45.** Cuvintele de domeniu stau în unelte; mașina virtuală lucrează numai cu ce e generic în limbă și cu starea conversației. Regulile și listele nu se înmulțesc.
- **09:25–12:25.** Se publică un model care face mult mai mult bine și câteva greșeli; pragul e să nu strice: fără ștergeri necerute, fără noduri schimbate la întâmplare. Eșecurile sunt date lipsă (le scrie Opus 5.5) sau capabilități lipsă în unelte. Publică întâi, repară după. Profilul e doar pentru demo.
- **14:00–15:20.** Layoutul și drag-ul trebuie să meargă; poveștile din Replay mai spectaculoase și mai coerente; serii și numere de noduri, 20–30 de layouturi în plus; conectare automată cu etichete automate; id-uri automate n1, a1.
- **17:00.** Versiuni major.minor.build: major când se schimbă lista de unelte a modelului sau ce vede el, minor la model nou antrenat, build contor de la 162.
- **18:10–18:35.** Desenul din discuție e abilitate cu comutator: o stare, schimbată din buton și din vorbe, implicit pornit; oprit, nu se desenează nimic din discuție. Unealta e aleasă de model (neuronal), ca să poată învăța ce merită desenat; o diagramă nu trebuie să se aglomereze. Butoanele mici au iconițe.

## Ce urmează, în ordine

Pe pagină: **wireVSS 2.0.167** (20:08), cu trei unelte noi: leagă tot, schițează ce spune o poveste, comutatorul. Starea și cifrele: [status.md](status.md).

**În lucru, runda 2.1 (pornită 20:12):** 212 conversații noi de la Opus 5.5 pentru cele patru slăbiciuni măsurate (legarea în alte cuvinte, cererea într-o singură frază cu număr și formă, contraexemple unde nimic nu se șterge sau redenumește, poveste lângă comandă în același mesaj); rândurile se reconstruiesc, apoi două treceri pornind de la 2.0.167. Se publică dacă nodurile pierdute necerut scad sub 14 și seturile vechi nu scad. Din cele 60 de contraexemple scrise, 16 au fost scoase: pusesem în cererea către Opus formulări din cazurile de dezvoltare, iar el le-a repetat. Greșeala e a mea; am comparat tot ce a scris cu toate seturile de cazuri înainte de folosire.

1. **Ștergeri și redenumiri necerute: 14 cazuri din 1.049, față de 8 la 1.2.165.** Citite la 20:20: 11 sunt ștergeri, 3 redenumiri. Două filtre încercate pe rândurile învățate și respinse:
   - *„șterge numai dacă mesajul are un cuvânt de ștergere”*: 1.623 din 14.518 mesaje învățate cu ștergere nu au niciun astfel de cuvânt („X can go”, „take X off the board”, „Stair Set: out.”). Lista ar trebui să cuprindă „go”, „out”, „off”, adică exact cuvintele care produc ștergerile greșite. Unealta rămâne cum e: nu ține o listă de cuvinte de ștergere.
   - *„X → Y nu e redenumire”*: datele vechi învață chiar asta în 112 rânduri („Shared-Coast → GrandFord.” = redenumire), iar lotul de azi învață același semn ca săgeată spre un nod nou. E o contradicție în date, nu o greșeală de model. **Recomand** ca semnul de săgeată să însemne mereu săgeată și redenumirea să ceară un cuvânt de numire; atunci cele 112 rânduri vechi ies din antrenare. Aștept un cuvânt de la proprietar înainte să le scot.
   Restul sunt cazuri de model: contraexemple noi (o comandă de culoare sau de ordine după o mențiune nu șterge nimic), ca la `conv-q`. Pe pagină orice ștergere cere confirmare; redenumirea nu.
2. **Legarea pe formulări neobișnuite: 2 din 20.** Mai multe conversații scrise de Opus 5.5 (alte verbe, cererea într-o frază cu număr și formă), antrenare scurtă pornind de la 2.0.167, măsurat pe aceleași 53 de conversații nevăzute.
3. **Schița: 48 din 80.** Cazurile ratate sunt mai ales o frază de poveste lângă o comandă în același mesaj și subiectul arătat cu alte cuvinte decât cele declarate. Exemple pentru primul fel; pentru al doilea, unealta acceptă deja mai multe forme.
4. **Aglomerarea**: 7 schițe nedeclarate pe 121 de mesaje. Dacă pe folosire reală diagramele ies încărcate, modelul va arăta spre fiecare verb, nu spre subiect.
5. **Mărunte**: „gave 2” ca etichetă la al doilea verb identic; „every morning” ca nod (vine din citire, e în `known-failures.md`); „Give me nine nodes.” primește un număr ca răspuns; „Run the flow from left to right”; faptele personale (55 din 124).
6. **Neverificat la acest build**: compararea paginii cu calea de încărcare pe cele 421 de cazuri; o rulez la următorul build.

## Ce vreau verificat la următorul review

1. **2.0.167** (`03e132bc…`, în locul de review): seturile ascunse de desen, de layout, de liste și serii, cele 72 de cereri de ștergere. Publicat înaintea tabelului, pe regula proprietarului de la 12:25.
2. **Uneltele noi**: e undeva o ocolire a modelului sau o unealtă care hotărăște în locul lui? `sketch` hotărăște ce desenează pentru subiectul ales de model; `discussion` citește din cuvinte dacă e oprit sau pornit.
3. **Datele noi**: `conv-l`, `conv-h` și cele 127 de fraze vechi învățate acum ca schițe (`overlay/sketch.jsonl`): învață ceva greșit ca întreg?
4. **Creșterea de la 8 la 14 a nodurilor pierdute necerut**: o confirmă seturile ascunse?

## Scăpări cunoscute, spuse dinainte

- Comutatorul nu se salvează cu desenul: la reîncărcarea paginii e din nou pornit. Undo nu îl schimbă.
- `sketch` desenează și greșeli de citire (un timp fără prepoziție ca nod) și ia „she” drept subiectul desenat ultimul.
- „Fă la fel și pentru X” cere ca mașina virtuală să țină minte ultima operație.
- Layoutul în jurul unui nod numit („hub with X in the centre”) nu e declarat în date.
- Două antrenări aproape identice diferă cu până la 15 puncte pe un set: orice comparație de date cere aceeași sămânță sau două rulări.
