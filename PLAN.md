# Plan: desenarea în WebMeet

Numai ce urmează și de ce. Ce am măsurat: [status.md](status.md). Răspunsul celeilalte sesiuni: [review.md](review.md).

## Direcția, stabilită de proprietar

O formulare învățată e un șablon și trebuie să meargă cu orice nume. Modelul învață **cererea spre tooluri**, fără complicații: nu vede conținutul desenului și nici istoricul. Toolurile se ocupă de desen. Fiecare idee se măsoară cu un test care schimbă un singur lucru. Progresul se raportează pe pași: reușiți, ignorați, greșiți.

## Versiunea 2 de rulare, „modelul ușor”

Un singur loc o descrie, pentru pagină, antrenare și teste: [editor-execution.mjs](models/common/editor-execution.mjs). Modelul vede:

- cererea curentă, cu goluri numerotate în locul cuvintelor care nu sunt de structură (lista de 789 de cuvinte e fixată cu versiunea, prin amprentă);
- o legătură „acest nume este acel nod”, calculată de cod prin potrivire exactă cu etichetele de pe desen;
- rezultatele toolurilor pe care le-a chemat în mesajul curent;
- candidații pentru nume în ordinea din text.

Nu vede: conținutul desenului, mesajele dinainte, numărul turei. Verificare permanentă la împachetare: ce vede modelul în conversația vie e identic cu ce vede din rândul de antrenare.

## Ce rulează acum

1. **Modelul ușor pe toate datele de desen.** 154.471 de rânduri vechi care dau același desen cu toolurile versiunii 2 (din 183.762 verificate; 3.621 dau alt desen, 24.521 cer profil sau cunoștințe) și rândurile noi cu 12 variante de nume, inclusiv textele fără cerere și cele 300 de conversații cu trimiteri fără nume. Trei treceri, cu ponderi de probă după fiecare.
2. **Măsurat pe drumul paginii, pe pași**, după fiecare trecere: formulări învățate cu nume noi, cereri noi de desen, trimiteri fără nume, schimbări pe un desen existent. Întrebarea: recâștigă schimbările (scor 82 la modelul din pagină) fără să piardă construirea (63–84 la probă)?
3. **Rolul tăierii mesajului** (cerut de proprietar): aceleași cereri date întregi, cu tăietorul versiunii 2, cu tăietorul din pagină și cu cele două împărțiri simbolice ale grafului sintactic.

## După aceea

4. Conversațiile de profil și de cunoștințe, aduse la forma de rând a lotului `repair112` și adăugate; testele lor arată dacă varianta ușoară le ține. La profil, întrebarea deschisă trebuie să rămână vizibilă.
5. Registrul de candidați în starea lumii pentru trimiterile fără nume („both”, „the other one”, „there”, prin săgeată); toolul de căutare îl citește.
6. Datele întâmplătoare din rezultatele toolurilor (poziție, lățime, înălțime) scoase din ce vede modelul.
7. Lista cuvintelor de structură refăcută din toate datele, ca versiune nouă.
8. Un model ajunge în `models/review/candidate.zip` numai cu: schimbări necerute cel mult ca la `repair112`, scor la schimbări cel puțin 82, testele vechi, cunoștințele și profilul nu mai jos. Publicarea cere tabelul sigilat și acordul proprietarului.

## Întrebări pentru review

1. Versiunea 2 ascunde desenul și istoricul. Pe cereri de construire, în laborator, pierderea e de 1–2 puncte la formulări învățate și circa 4 la formulări noi. Vezi în testele ascunse cazuri care nu se pot rezolva fără ele, în afara pronumelor?
2. Rândurile vechi care dau alt desen cu toolurile noi (3.621) sunt lăsate afară. E corect, sau trebuie reetichetate?
