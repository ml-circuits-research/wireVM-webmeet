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

## Unde suntem

Modelul ușor, șapte treceri pe 200.335 de rânduri de desen: scor 82 la formulări învățate cu nume noi, 64 la cereri noi, 50 la trimiteri fără nume, 79 la schimbări pe desen (modelul din pagină: 10, 19, 11, 82). Își învață datele (96 din 100). Tăierea mesajului contează puțin. Pe testele vechi face mai mult din ce se cere, dar și mai multe schimbări necerute, mai ales unde o parte a mesajului depinde de alta (32 față de 14 din 100).

## Ce urmează, în ordine

1. **Schimbările necerute în mesaje cu părți dependente.** Ipoteză: fără istoric, partea a doua nu știe ce a făcut prima și creează din nou. Test: aceleași mesaje date întregi, fără tăiere; dacă scad, tăierea e cauza la acest model și mesajul se dă întreg. Apoi registrul de candidați (pasul 5).
2. **Formulări noi** (scor 64, neschimbat de antrenare): varietate de formulări în date, nu treceri în plus.
3. **Profil și cunoștințe** în versiunea 2 (pasul 4 de mai jos), fără de care modelul nu poate fi propus.

## După aceea

4. Conversațiile de profil și de cunoștințe, aduse la forma de rând a lotului `repair112` și adăugate; testele lor arată dacă varianta ușoară le ține. La profil, întrebarea deschisă trebuie să rămână vizibilă.
5. Registrul de candidați în starea lumii pentru trimiterile fără nume („both”, „the other one”, „there”, prin săgeată); toolul de căutare îl citește.
6. Datele întâmplătoare din rezultatele toolurilor (poziție, lățime, înălțime) scoase din ce vede modelul.
7. Lista cuvintelor de structură refăcută din toate datele, ca versiune nouă.
8. Un model ajunge în `models/review/candidate.zip` numai cu: schimbări necerute cel mult ca la `repair112`, scor la schimbări cel puțin 82, testele vechi, cunoștințele și profilul nu mai jos. Publicarea cere tabelul sigilat și acordul proprietarului.

## Întrebări pentru review

1. Versiunea 2 ascunde desenul și istoricul. Pe cereri de construire, în laborator, pierderea e de 1–2 puncte la formulări învățate și circa 4 la formulări noi. Vezi în testele ascunse cazuri care nu se pot rezolva fără ele, în afara pronumelor?
2. Rândurile vechi care dau alt desen cu toolurile noi (3.621) sunt lăsate afară. E corect, sau trebuie reetichetate?
