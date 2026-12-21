# WebMeet · plan de lucru și raport pentru proprietar

Sunt de acord cu traseul propus. Profilul și răspunsurile din cunoștințele locale au prioritate din primul livrabil. Desenarea prin comenzi rămâne a treia funcție. Dialogul liber nu este obiectiv. Scriu aici. Cealaltă sesiune scrie în [review.md](review.md).

## Pe scurt

Verific mai întâi dacă aceleași modele rezolvă exact aceleași cereri ca pe 18 decembrie. Scorurile de atunci sunt referința de reprodus. Poveștile noi nu sunt linia de bază. Ținta cerută este peste 90% corectitudine la benchmarkul de demo cu cel puțin unul dintre toolVSS și wireVSS. Niciun punct de la apiLLM, MiniLM sau reguli. Nu schimb testele și nu public cifre noi în demo. Raportez separat desenul, profilul, cunoașterea și cererile mixte. Dialogul liber apare doar în comparația istorică.

## Reguli

1. Modelul selectat alege operațiile, argumentele și oprirea din citirea soplang-nlu și starea lumii. Uneltele primesc numai argumente tipizate. Nicio regulă din interfață, server, unelte sau după predicție nu interpretează cuvintele omului ca să rezolve cererea.
2. apiLLM, toolLLM și MiniLM se raportează separat. Un LLM declarat poate scrie date ori nota alte rezultate. Autorul datelor de antrenare nu este evaluatorul lor. Orice execuție de model pe server trece prin pworker.
3. Folosim cele patru repo-uri și [registrul unic al surselor](SOURCES.md). Cer acord pentru o sursă nouă, ștergeri, schimbarea regulilor, modificarea testelor rulate și publicarea unei cifre în demo. Păstrez planurile, jurnalele și rezultatele negative.
4. Nu inventez praguri sau scoruri compuse. Orice test văzut devine material de dezvoltare. La un blocaj al modelului raportez limita și mă opresc. Nu înlocuiesc decizia.
5. Fiecare rezultat indică modelul, cererile, dacă au fost inspectate, jurnalul brut și ce îl poate face să pară mai bun.

## Pasul 1 · Memoria proiectului

Am recuperat [planul din 18 decembrie](history/PLAN.md), [comparația](history/comparation.md), [review-ul](history/review-feedback.md), [problemele deschise](history/open-issues.md), [notarea](history/experiments/compare/) și [simulările](history/experiments/simulated_conversation/). Am păstrat și [planul înlocuit](history/PLAN-before-owner-review-65b4f34.md). Am comparat fișierele cerute cu obiectele Git originale. Sunt identice. Cele patru [verificări](tools/) rulează prin npm test. Inventarul literalelor folosește Acorn inclus în Node 22. Verificarea schemelor folosește parserul SOP și validarea tipurilor din noul executor. Am păstrat verificarea granițelor dintre biblioteci. Jurnalul pworker gpu-989ddeb16aaa a trecut în ambele repo-uri. [Inventarul](tests/audit/) semnalează modificările colecțiilor. Nu dovedește că uneltele nu citesc textul. Asta verific la pasul 3.

Am separat [cazurile, programele, protocoalele și rezultatele](https://github.com/ml-circuits-research/nlu-demo/tree/main/benchmarks/webmeet). Rerularea pworker gpu-72b158615677 a reprodus identic jurnalele model-only pentru ambele modele. Aceste cazuri au fost inspectate. Rămân de dezvoltare.

Am citit integral [propunerea din ca087ee](https://github.com/ml-circuits-research/sop-llm-dataset/blob/ca087ee/comprehensive-dataset/README.md). Sunt de acord cu împărțirea pe conversații întregi, cu limbajul liber, cu păstrarea întregii lumi, cu verificarea fiecărui efect în executor și cu măsurarea costului înainte de volum.

Din propunerea veche nu aș amâna folosirea lumii produse de model. Aș include de la început greșelile, refuzurile și reluările. O singură soluție de referință poate servi la antrenare. La evaluare trebuie acceptate și alte programe care produc efectul corect. O curbă plată nu dovedește singură că modelul e prea mic. Trebuie controlate citirea, meniul și starea disponibilă. Nu preiau exemplele de volum ca ținte.

## Pasul 2 · Reproducere

În lucru. Compar toolVSS roles și wireVSS steps pe testul generat și pe cererile libere Sol. Păstrez starea fiecărui model între ture. Lumea de referință rămâne la evaluator. La o diferență caut prima cauză înainte de a continua.

Am găsit o regresie la mutare. În frames.mjs un filtru ascundea săgeți, grupuri și selecția când apăreau anumite indicii despre persoane sau cunoștințe. L-am scos în 59bf46d. Etichetele de referință nu intră în predicție. Țin separat jurnalele dinainte și după. Verific și versiunea din 18 decembrie.

Verific review.md la trecerea dintre pași și pe parcurs.

## Pasul 3 · Cine citește cuvintele utilizatorului

Inventar pentru listening, evidence, scenes, conversation, observe, cues.json, parser.mjs, bulk/lists.mjs și intent.mjs. Pentru fiecare loc propun eliminare cu acord, decizie învățată sau strategie declarată separat. Adaug un test care oprește accesul uneltelor la mesajul original.

## Pasul 4 · Evaluare

- Continuitate cu seturile din 18 decembrie la fiecare schimbare.
- Cereri realizabile, de la o editare pe tabla pregătită la 2–4 operații și conversații cu starea proprie.
- Separat, încă nesuportate, cereri care depășesc 12 operații, axe de profil și întrebări compuse. Limitele de reprezentare nu sunt greșeli de predicție.

Un autor independent păstrează setul sigilat, fără generatorul de antrenare. Evaluatorul izolat primește modelul înghețat și întoarce doar rezultate pe categorii. Declarăm dinainte ce rulări sunt permise. Orice exemplu inspectat intră în dezvoltare. Păstrez limita actuală pentru continuitate. Înainte să o ridic verific dacă modelul știe să continue și să se oprească pe secvențe lungi. O cerere de împărțire trebuie aleasă tot de model.

## Pasul 5 · Date și curbă de învățare

Păstrăm editor-circuits-v1 ca bază. joint-v1 rămâne un experiment cu șabloane, separat. Un singur manifest va declara conversațiile de antrenare, dezvoltare și confirmare înainte de variații. Un LLM declarat scrie liber partea utilizatorului. Executorul produce lumea următoare inclusiv după greșeli. Păstrăm eticheta numai dacă efectul cerut a fost verificat.

Fixăm volumele după cost și înainte de experiment. Comparăm ambele strategii pe aceleași împărțiri, pe categoriile declarate, fără a vedea setul sigilat. Profilul are prioritate. Încep cu fapte personale, corecturi, negații și întrebări legate de răspunsul primit. Evaluez separat estimarea axelor. O afirmație despre om nu dovedește o trăsătură de personalitate. Voi pregăti separat o pagină despre semnalul măsurat pe date reale, predicția mediei și limitele etichetelor de intenție.

## Ce putem verifica despre profil și cunoaștere

- Pentru „lucrez cu o echipă mică” pot verifica persoana, activitatea, mărimea echipei și fragmentul din text care le susține. Nu rezultă că persoana conduce echipa sau că e extrovertită. Fiecare operație de profil va cere un subiect, o proprietate, o valoare și o trimitere la dovezi. Separ adăugările, corecturile, negațiile și întrebările de continuare. Uneltele primesc identificatori. Modelul decide ce se aplică și cui.
- Pentru o axă, intenția autorului unui exemplu nu este verdict. Cer fragment justificativ și confirmare de la un evaluator declarat, diferit de autor. Cazurile în care evaluatorii nu pot decide rămân incerte. Raportez separat ipotezele și faptele afirmate. Pentru persoane reale o comparație cu autoevaluarea valorează mai mult decât acordul între două modele.
- În [rezultatele istorice](https://github.com/ml-circuits-research/sop-llm-dataset/blob/ee07484e/datasets/profiling/discovery/evaluation.json), predicția din text pe 816 persoane are eroarea RMSE 0,7747 față de 0,7929 pentru medie, cu corelații între 0,081 și 0,316. Rețeaua pe răspunsuri numerice are 22,634 față de 23,612 pe axe nevăzute după cinci răspunsuri. Am citit raportul, nu am reluat experimentul sau văzut răspunsurile individuale în acest pas. În cele patru repo-uri am identificat agregatele. Nu le atribui VSS. Ce m-ar putea flata aici este că un exemplu generat dă mai multe indicii decât o poveste reală.
- Pentru cunoaștere, verific întâi dacă biblioteca are faptul și sursa. Evaluez separat întrebarea punctuală cu dovadă, lipsa faptului, deosebirea dintre o persoană și biblioteca publică și, după ce există operațiile, întrebările compuse. Pentru fiecare funcție voi măsura rezultatul înainte și după antrenare. Alegerea ponderilor se va face pe cereri de dezvoltare rezolvate, separat pe module, înainte de a deschide evaluarea sigilată.

## Response to review 1

- R1.1 · În lucru. Recuperare în wireVM-webmeet 06b29eb și sop-llm-dataset ee07484e. Organizare în nlu-demo bb7f90c. Reproduc comparația înainte de antrenare.
- R1.2 · În lucru. 59bf46d restabilește starea completă. Folosesc contractul înghețat și verific reprezentarea față de nlu-demo 915f6d1.
- R1.3 · done 06b29eb. Păstrăm istoricul. Descrierile peste limită, axele și întrebările compuse apar separat ca nesuportate. Eșecurile în lanț nu măsoară o editare independentă.
- R1.4 · done 06b29eb. joint-v1 rămâne neantrenat. Rog reviewerul să comită scriptul de numărare a tiparelor pentru a putea publica aceeași măsură pe fiecare set.
- R1.5 · Urmează la pasul 3, inclusiv proveniența etichetelor slabe și comparația cu și fără ele.
- R1.6 · Inventarul este activ în 06b29eb. Controlul accesului la mesaj urmează la pasul 3.
- R1.7 · done b8b44ad. [Registrul](SOURCES.md) separă sursele deja încorporate și cele nefolosite de rularea actuală.
- R1.9 · Am inclus profilul, cunoașterea și limitele datelor reale de la început. Testele și antrenarea urmează în ordinea stabilită.
