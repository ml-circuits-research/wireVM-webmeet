# Learning from tool results and dialogue history

[English](#english) · [Română](#română) · [PLAN.md](PLAN.md) · [Review 29][review29]

## English

**22 December 2026 · Proposal for review · No new fit or benchmark result.**

Can we teach toolVSS and wireVSS to choose the right object, follow a reference across turns and update a profile without paying an LLM to write every call? **Yes for some labels.** A recorded action identifies its object. The real executor can test a proposed plan against a separately specified goal. Neither tells us what a new sentence means by itself. We still need an independent link from some utterances to their intended effects.

**My recommendation** is to start with the existing simulator, the current policies and the training archive. First measure how much trustworthy supervision we can recover for free. Then try reconstruction and contrastive training on those examples, starting with the profile. Keep complete dialogues and the actual world. Try a more expensive model change only after measuring what better examples alone buy us.

| What we can get | What we need to supply | What to teach |
|---|---|---|
| Self-supervision | A recorded graph or exchange | Recover a hidden link or the response belonging to a question |
| Reused supervision | A verified call and its effects | Choose its arguments among plausible alternatives |
| Weak supervision | The starting state, natural request and separately specified end result | Find one or more plans that actually achieve the goal |
| Independent judgement | A person or previously declared independent readers | Whether the reply supports a profile score, a refusal or a clarification |

The first pilot needs **no new LLM calls**. It inherits data written or judged by people and LLMs. It still costs replay, training and audit time. It will not produce new human voices by rearranging old words.

### 1. What we already know

* [The editor archive][editor] has 936,314 training rows, including 40,425 for context. Keep its existing split and eligibility filters. [The smaller adaptation][depth] has 9,822 exposures, only 295 with ten or more preceding requests. Neither count tells us how often earlier talk is indispensable.
* In the [two-call inventory][objects], just 28 of 709 drawing examples point to disjoint nonempty object sets. Those 28 all pair two set operations. The counts include repetitions. This is a concrete shortage to address before scaling general data.
* We already [trained argument comparisons][binding] against a random legal alternative and other arguments in the same call. The new idea is to vary the world around a verified example and deliberately contrast **plausible wrong objects**, the same object in another role, and identical current requests with different prior conversations.
* On the [visible six-node boards][draw], wireVSS input 1 chose the expected direct tool on 171 of 250 single edits. Of those, 166 had the expected field or direction, 48 also had the right objects. The separate final-effect check passed 45. These boards have no earlier turns.
* In the [scheduled interviews][stops], wireVSS input 4 repeated a score in 55 of 108 interviews. Inputs 4 and 1 each got 183 directions right on the same 358 valid answers. **The value of history remains open for profiling and drawing.** The [five-input comparison][five] had one fit per condition. These are inspected development results.

### 2. What is allowed to become a label

Start with a full training conversation. Replay it from its initial world with the original menu, the actual tools and the soplang-nlu reading. Save the ordered user and assistant syntax, including the real question asked by the profile tool, the calls, receipts, effects and before/after hashes. Separate the snapshot before each decision from everything used to judge it.

1. A matching replay verifies that the call produced its recorded effect. If the expected effect was derived from that very call, record **replay only**. It cannot independently verify the visitor's intention.
2. An independent goal may come from an existing annotated task, a fictional visitor brief fixed before generation, or a demonstration where an author supplies the utterance and edits the board directly. One final demonstration can replace many hand-labelled calls. New sources require approval.
3. A typed execution failure, stale target, impossible premise, ambiguous mapping or disagreement stays in the ledger with its reason. Supervise only verified fields. Missing evidence is unknown. A failed attempt supplies no label saying the user wanted the opposite.
4. Keep a set of acceptable effects or plans when several are equivalent. If the goal cannot distinguish them, do not train a unique order or target. Natural ambiguity that requires a question is a separate labelled outcome.

**No leakage.** The policy receives only the real current world, permitted prior exchanges, current syntax and earlier results in this request. The goal, private brief, future reply, reference calls and rejected alternatives stay outside it. A link created by a tool is available only after that tool actually produced it.

### 3. Four ways to learn from the archive

#### A. Recover a missing relation

Use copies of **training examples only** for auxiliary exercises. Hide an edge between an observation and its question, an arrow and its destination, or a receipt and the object it changed. Remove every duplicate identifier, reverse edge and derived field that would give the answer away. Shuffle identifiers and wire order consistently. Check that copying the position or choosing the only legal type cannot solve the exercise.

Recovering an existing link is self-supervision. Recovering the argument of an already labelled call reuses supervision. Use the same encoder and learned address scores as the policy. An auxiliary head used for training never chooses a tool in the demo. Drop the exercise if it improves link reconstruction alone. The primary training examples, evaluations and browser always use actual worlds.

#### B. Learn to distinguish close alternatives

For a verified target, compare its learned score to other legal arguments for the same slot. Increase its score relative to plausible mistakes. Keep random alternatives as a control. Use a mixture of objects with overlapping names, similar properties, a recently selected object, the other endpoint of an arrow and the model's own high-ranked errors on training data. Take alternatives from typed objects and saved predictions. No reading of visitor wording by a filter.

For each candidate, replay the substitution in an isolated copy. Accept it as a negative only if it conflicts with an independently known constraint. A type error teaches legality. A valid operation on the wrong object teaches reference choice. A second valid solution stays positive. For plans with dependent calls, failure of a fixed suffix alone is insufficient to reject an alternative prefix.

#### C. Vary the world without breaking the conversation

* Start with changes that preserve wording. Permute object identifiers and positions in the input list. Add unrelated objects and then confusable ones. Keep geometry fixed for spatial instructions. Recheck uniqueness, selection, references, tool replies and the goal after each change.
* Rename or exchange roles only when source annotations identify every affected mention. Transform the full conversation and goal together, run soplang-nlu again and replay. Skip uncertain substitutions. Preserve a distinct bucket for machine variations.
* Build longer sessions by continuing a real occasion for a tool call. Interrupt an interview with an independent edit or a fact lookup, then return to the still-open question. Require compatible starting conditions. Save the actual responses, including the assistant's question in its original position. If a turn fails, preserve the failure and the real state. Continue only with a reply that makes sense in that state.

Vary one factor at a time before combining them. Weight by parent conversation so many permutations of one exchange do not drown out other speakers.

#### D. Learn from one end result

Use a separate offline training process. The selected policy proposes calls, typed arguments and STOP. Explore alternative sequences from its own distribution in isolated executor sessions. Freeze the search budget before a run and report visits, compute time and failures. No language rules, planner with access to the answer, implicit repair or search during evaluation.

**Example of one annotation.** The author identifies two existing nodes A and B and supplies a final scene in which A has moved below B and grown by one size. All other objects, connections and the profile must stay unchanged. Two orders of execution may satisfy the contract. A plan that grows B, leaves an open clarification, changes unrelated state, or fails to stop does not qualify. Keep all allowed equivalent sequences. Record separate facts about getting the object, direction and size right. Partial success never counts as a completed task.

If no plan succeeds, log the unresolved goal. Train on a verified subgoal only when that subgoal is independently labelled. Check that recovered successes transfer to new conversations in a single ordinary run. If search rarely finds a solution, collect one direct demonstration of the final scene or improve argument training first.

### 4. A test that actually needs memory

A real tool result can link an assistant utterance to an object ID. A mention that caused no action needs a learned link, with uncertainty retained. Store who said what, in which turn and which references were actually established. After a rename keep the object identity. After deletion a historical mention is not a valid live target.

For every argument, first test the existing [learned pointer][network]. If comparison training stalls, try attention per argument over current syntax, earlier utterances, confirmed links and candidate world wires. Condition later slots on earlier predicted arguments. Train and export the same computation for both VSS implementations. An offline comparison with the correct operation supplied isolates pointer errors. Only end-to-end decisions count for the demo.

**Freeze paired conversations before fitting.** Both branches must have the same last request, current reading, legal choices, focus and complete visible state outside the history being tested. Compare actual encoded inputs, including markers, turn numbers and pending questions. If IDs differ, verify a reversible correspondence. Exclude branches with different effective states from the history-required count.

| Family | What changes | What would demonstrate learning |
|---|---|---|
| Earlier user mention | Only the earlier user reference | Both branches edit their intended objects |
| Assistant reference | Only a prior assistant answer or a link actually established in that answer | Same user messages, different correct targets |
| Interruption | Insert a valid drawing or Knowledge detour into both histories | Return to the correct subject or profile question |
| Profile context | Earlier evidence changes the interpretation of the same short reply | Independent judges confirm both interpretations |
| Ambiguity | One referent, two plausible referents, or a removed referent | Act, ask for clarification, or report the missing target as supported |
| Irrelevant history | An unrelated earlier topic changes | The correct effect stays the same |

An assistant-only pair must arise from legitimate executions, for example from different earlier worlds that later converge. If deterministic tools cannot produce it, report the family as unavailable. Never edit a stored answer to manufacture a pair. When a profile question is already fully identified in the world, mark the example as **world sufficient** unless other evidence proves otherwise.

### 5. What we can learn in each module

**Profiling takes priority.** The [interview tool][interview] selects the actual bank question from the state and the requested action. The policy chooses whether and how to call the tool. In simulation, a visitor can respond only to the question that actually appeared. If a stored reply belongs to a different question, keep the mismatch and stop that branch. A prepared interview and an unsolicited first message measure different capabilities.

| Problem | Proposed training signal | Check separately |
|---|---|---|
| Starting from an empty chat | Existing independently identified greetings, unsolicited stories, explicit interview requests and unrelated commands. Allow several appropriate openings. | Question opened, supported observation, refusal, unwanted profiling |
| Interpreting the answer | Compare the current reader with one conditioned on the chosen axis group, then on the axis itself. Learn from supported directions. | Right, opposite, neutral, missed, by group and by writer |
| Knowing when to abstain | Use explicitly verified replies without evidence. Keep a separate unknown label for disagreements. | Unsupported scores on empty answers and lost coverage on informative ones |
| Knowing when to stop | Contrast a valid continuation with a duplicate score on the same axis and turn. Include real cases requiring a second, distinct axis. | Repeated scores, premature STOP, later blocked turns, distinct supported axes |
| Staying on topic | A real question, then a drawing or fact request and the visitor's return | Correct edit or fact, no accidental profile change, next answer attributed correctly |

**One story may support several axes.** Keep each confirmed axis, direction, evidence and source separately. A stated observation must refer to a real source in the current reply. Keep indirect inferences distinct. The stated intention of a fictional visitor alone is weak evidence. Agreement on direction does not identify an exact value from 1 to 5. When only a direction is known, give credit in training to the full allowed set of scores on that side of the scale. Never substitute a neutral score for missing evidence. Track corrections and retractions in the resulting profile. Check the profile after five and ten answers where those turns exist.

For abstention, require the [reviewed writer separation][review] before claiming transfer. Use at least three independently briefed writer families, holding out a whole family at evaluation. Audit the existing material first. If insufficient, mark transfer untested. Additional authors, data collection or an LLM budget are separate decisions. No repeated judging by the model that supplied training prose.

**Drawing.** Start with single-target edits, two distinct targets, ordered arrow endpoints, selection, rename and subsequent reference. Then test a request needing clarification and both possible continuations. A question alone never earns completion. Keep independent board changes, multi-operation messages and multi-turn conversations separate. Unsupported operations get their own inventory.

**Knowledge.** Reuse verified entity, field, direction, value and source in the bundled worlds. Contrast the correct subject with another legal subject and a reversed relation. Require the requested fact and supporting evidence. Check a follow-up after drawing and a second question about a different entity. An answer identical for several subjects cannot identify the correct subject by itself.

**Mixed turns.** Combine a supported profile observation with a board edit only when both are independently known. Verify both effects and all unrelated state. Keep ordinary diagram and Knowledge commands as controls against unnecessary profile scoring. The same selected model chooses the whole sequence in every module.

### 6. Data contract and cost

Use the [existing split register][split] as the sole authority. Split a whole visitor, linked conversations, paired branches and retries **before** deriving examples. Every derivative inherits its parent assignment. Keep paired visitors and near-duplicate families together. A seen example stays in development. Screen for overlap in texts, syntax, operation patterns and scenario ancestry. Keep the reviewer's sealed cases outside these repositories.

Proposed locations inside the existing layout, all relative to the named repository.

| Repository | Responsibility |
|---|---|
| sop-llm-dataset | `datasets/common/simulation/batches/auto-label-v1/` for the versioned manifest and attempts. Keep domain schemas and worlds with their existing modules. |
| wireVM-webmeet | `tools/simulation/` for replay and auditing, `models/common/training/` for shared learning, `tests/lineage/simulation/` for frozen protocols, hashes and failures |
| soplang-nlu | Sole producer of linguistic syntax. Record the exact reader version. |
| nlu-demo | `benchmarks/webmeet/cases/` for visible cases, `scripts/` for scoring and `results/` for raw outputs and recounts. No training data in the browser. |

Each attempt records its parent, split, author family, transformation and seed, reader and menu digests, actual world and transcript, calls and receipts, STOP or failure, independently supplied goal, per-field evidence, alternatives, exclusions, model digest and pworker job. Keep private goals and labels in a separate file keyed by attempt and turn. Verify every after-state against the next before-state. Preserve original attempts, including errors. New versions get new paths.

Budget the work by **verified examples per parent, CPU/GPU time, human minutes and new LLM calls**. Replay once per distinct execution. Reuse identical syntax readings by content and reader version. Generate alternative worlds on demand from saved seeds. Measure the cost per accepted example and per conversation requiring history, including failed attempts. Run all server-side model work through pworker. Use only the four [registered repositories][sources] for this pilot.

### 7. Order of work and decision rules

1. **Inventory first.** Recount the eligible [simulation][simulation] and editor training material. Publish parent conversations, unique requests, repeat exposures, verified goals, unknowns and exclusions by module. Count both messages and independent pairs genuinely requiring earlier users, earlier assistant replies, or both. Set aside examples whose dependence cannot be proven. If a category is empty, report the gap and prepare targeted examples before comparing models on it.
2. **Profile pilot.** Separate the three changes proposed in [review][review29]. Test starting a conversation, conditioning on the axis group, and [abstaining][abstain] on answers without evidence. Change one factor per run. Keep repeated scoring and the open-question drawing test visible throughout. No replacement with split input before its matched mixed check.
3. **Cheap learning pilot.** On identical parents compare ordinary training, reconstruction alone, close alternatives alone and both together. Add world variation as a separate comparison. Match update budgets and parent sampling. Measure transfer to new families before generating volume.
4. **Memory comparison.** Use the [existing input definitions][method] 1, 5 and 4 on the frozen pairs. Keep the full world and current request in all three. Compare earlier requests with none, then adding assistant replies. Separately test confirmed tool links, then learned attention. Use irrelevant-history controls matched in length. The reviewer gets operation families only and writes independent sealed pairs.
5. **End-result pilot.** Hide known intermediate labels on training copies with independent goals. Compare learning from the final goal alone with the original supervised run. Report recovered valid plans, search failures and end-to-end transfer. Attempt longer plans only where supported by the executor.

Run toolVSS and wireVSS separately. Within each architecture match the parent weights, optimizer, examples, menu, context limit and training order across comparisons. Use at least three paired seeds. Freeze seeds, data hashes, learning-curve sizes by parent conversation, compute budgets and checkpoints before fitting. Use nested subsets and the same development panels. Keep all seeds and negative results. Use sealed data only for preregistered comparisons, never to tune or choose a checkpoint.

**Report each outcome separately.** On identical examples show wins, losses, ties and paired intervals across conversations and training seeds. Show the full denominator including blocked turns, and common valid replies matched by visitor, axis and actual input. Count pairs with both effects correct, clarification followed by resolution, complete scenes, unsupported profile scores, missed evidence and intact unrelated modules. Report latency and browser parity. Keep the raw calls, job IDs and digests. No composite score. Gains on reconstruction, supplied tool names or generated variants alone cannot justify a demo change.

**What could flatter us?** Repeated parents, an answer copied into the state, easy negatives, a changed focus, a permissive goal or interviews that silently drop failures. Check each explicitly. If changes help only those cases, keep the result as a diagnostic and stop scaling that method.

### 8. Questions for review

* Is the proposed order right, with the profile pilot first and the audit of references in parallel?
* Which current goals are truly independent of the calls used to construct the training data?
* Which reference families can the reviewer reproduce without changing the current state? Which need an additional tool contract?
* For profiling, report an unsupported score as its own error and a missed supported score separately. Does the owner want any priority between these errors when choosing a candidate?

**First deliverable after agreement** is the inventory, a replayable example with its evidence, a rejected one with its reason, and the frozen comparison plan. This proposal authorizes no new source, change to an existing test, production release or paid generation.

## Română

**22 decembrie 2026 · Propunere pentru review · Nicio antrenare sau măsurătoare nouă.**

Putem antrena toolVSS și wireVSS să aleagă obiectul corect, să urmărească o referință de la o replică la alta și să actualizeze profilul, fără să plătim un LLM pentru fiecare apel de tool? **Da, pentru o parte din etichete.** Dintr-o acțiune înregistrată știm pe ce obiect s-a lucrat. Executorul poate verifica dacă un plan ajunge la un rezultat stabilit independent. Rămâne de aflat ce a vrut omul printr-o frază nouă. Pentru asta avem nevoie de exemple în care intenția este cunoscută independent de predicția modelului.

**Propun să începem cu simulatorul, modelele și datele pe care le avem.** Întâi măsurăm câte etichete de încredere recuperăm fără adnotări noi. Apoi încercăm refacerea legăturilor lipsă și alegerea între alternative apropiate, începând cu profilul. Păstrăm dialogurile întregi și lumea reală. Încercăm o schimbare mai costisitoare de arhitectură după ce măsurăm cât câștigăm doar din date mai bune.

| Cum învățăm | Ce trebuie să avem | Ce învață modelul |
|---|---|---|
| Autosupervizat | Un graf sau un schimb de replici înregistrat | Reface o legătură ascunsă sau identifică răspunsul unei întrebări |
| Din etichete existente | Un apel verificat și efectele lui | Alege argumentele dintre mai multe alternative plauzibile |
| Cu supervizare slabă | Starea inițială, cererea în limbaj natural și rezultatul dorit stabilit separat | Găsește unul sau mai multe planuri care chiar duc la acel rezultat |
| Cu judecată independentă | Un om sau evaluatori independenți deja declarați | Stabilește dacă răspunsul justifică un scor de profil, un refuz sau o lămurire |

Primul experiment are nevoie de **zero apeluri noi la LLM**. Refolosim și date scrise sau evaluate anterior de oameni și LLM-uri. Rămân costurile de reexecuție, antrenare și verificare. Rearanjarea cuvintelor existente nu ne aduce feluri noi de a vorbi.

### 1. Ce știm deja

* [Arhiva editorului][editor] are 936.314 rânduri de antrenare, dintre care 40.425 doar pentru context. Păstrăm împărțirea și filtrele de admitere existente. [Antrenarea mai mică][depth] are 9.822 de prezentări, doar 295 cu cel puțin zece cereri anterioare. Aceste cifre nu spun de câte ori istoricul este indispensabil.
* În [inventarul cererilor cu două apeluri][objects], doar 28 din 709 exemple de desen au două mulțimi de obiecte vizate, ambele nevide și fără obiecte comune. Toate cele 28 combină două operații de setare. Numărătoarea include repetări. Avem aici un gol precis de acoperit.
* Am făcut deja [antrenare prin comparația argumentelor][binding], cu o alternativă permisă aleasă aleator și cu celelalte argumente din apel. Ce adăugăm acum sunt lumi variate în jurul unui exemplu verificat, **obiecte greșite dar ușor de confundat**, același obiect în alt rol și cereri curente identice după conversații diferite.
* Pe [tablele vizibile cu șase noduri][draw], wireVSS cu intrarea 1 a ales toolul direct așteptat la 171 din 250 de editări simple. Dintre acestea, 166 aveau și proprietatea ori sensul potrivit, iar 48 și obiectele corecte. Verificarea separată a efectului final a trecut în 45 de cazuri. Aceste table nu au replici anterioare.
* În [interviurile cu întrebări pregătite][stops], wireVSS cu intrarea 4 a repetat un scor în 55 din 108 interviuri. Intrările 4 și 1 au fiecare 183 de direcții corecte pe aceleași 358 de răspunsuri valide la ambele. **Utilitatea istoricului rămâne deschisă atât la profil, cât și la desen.** În [comparația celor cinci intrări][five] am avut o singură antrenare pe variantă. Am văzut aceste cazuri în timpul dezvoltării.

### 2. Ce acceptăm ca etichetă

Pornim de la o conversație întreagă de antrenare. O rulăm din lumea inițială cu meniul original, toolurile reale și citirea soplang-nlu. Salvăm în ordine firele syntax ale ambilor interlocutori, inclusiv întrebarea reală a toolului de profil, apelurile, confirmările, efectele și amprentele stărilor. Separăm ce era vizibil înaintea fiecărei decizii de ce folosim la notare.

1. Reexecuția confirmă că apelul produce efectul înregistrat. Dacă am dedus rezultatul dorit chiar din acel apel, marcăm **doar reexecuție**. Nu avem o confirmare independentă a intenției omului.
2. Scopul poate veni dintr-o sarcină deja adnotată, din intenția unui personaj fictiv fixată înaintea generării sau dintr-o demonstrație în care autorul formulează cererea și editează direct tabla. O singură demonstrație a rezultatului final poate înlocui etichetarea manuală a multor apeluri. Sursele noi necesită acordul proprietarului.
3. Erorile executorului, referințele spre obiecte dispărute, premisele imposibile, ambiguitățile și dezacordurile rămân în jurnal cu motiv. Antrenăm doar ce putem verifica. Lipsa dovezii înseamnă necunoscut. O încercare eșuată nu dovedește că omul voia contrariul.
4. Păstrăm mai multe efecte sau planuri acceptabile când sunt echivalente. Dacă scopul nu le deosebește, nu impunem o singură ordine sau țintă. Ambiguitatea reală care cere o lămurire primește o etichetă proprie.

**Fără răspunsuri strecurate în intrare.** Modelul primește doar lumea curentă reală, istoricul permis, sintaxa cererii și rezultatele pașilor deja făcuți în cererea curentă. Scopul, fișa privată a personajului, replica viitoare, apelurile de referință și alternativele respinse rămân în afara intrării. O legătură produsă de un tool devine vizibilă doar după ce toolul a produs-o efectiv.

### 3. Patru metode de a folosi arhiva

#### A. Refacem o legătură lipsă

Doar pentru exerciții auxiliare, pe copii ale **exemplelor de antrenare**, ascundem legătura dintre o observație și întrebarea ei, dintre o săgeată și destinație sau dintre o confirmare și obiectul modificat. Ascundem și identificatorii duplicați, legăturile inverse și câmpurile calculate care ar da răspunsul de-a gata. Permutăm consecvent identificatorii și ordinea firelor. Verificăm dacă s-ar putea ghici răspunsul doar din poziție sau fiindcă există un singur candidat de tipul corect.

Refacerea unei legături existente este autosupervizare. Refacerea argumentului unui apel deja etichetat refolosește supervizarea existentă. Folosim aceeași codificare și aceleași scoruri învățate pentru adrese ca în model. Un calcul auxiliar de antrenare nu decide apeluri în demo. Renunțăm la exercițiu dacă ajută doar la refacerea legăturilor. În antrenarea principală, evaluare și browser folosim întotdeauna lumea reală.

#### B. Învățăm să deosebim alternative apropiate

Pentru o țintă verificată, comparăm scorul dat de model cu scorurile celorlalte argumente admise în același loc. Îl învățăm să dea țintei corecte un scor mai mare. Păstrăm pentru comparație și alternative alese aleator. Folosim obiecte cu nume apropiate, proprietăți asemănătoare, obiectul selectat recent, capătul opus al unei săgeți și greșelile pe care modelul însuși le preferă pe date de antrenare. Alternativele vin din obiectele tipizate și din predicțiile salvate. Niciun filtru nu interpretează cuvintele utilizatorului.

Încercăm fiecare înlocuire într-o copie separată a lumii. Marcăm alternativa drept greșită doar dacă încalcă o condiție cunoscută independent. O eroare de tip învață modelul ce e permis. O operație validă pe alt obiect îl învață să aleagă referința. Păstrăm orice a doua soluție validă. Când apelurile depind unul de altul, eșecul continuării originale nu dovedește că primul pas alternativ era greșit.

#### C. Variem lumea păstrând conversația coerentă

* Începem cu modificări care păstrează textul. Permutăm identificatorii și ordinea obiectelor în intrare. Adăugăm întâi obiecte fără legătură, apoi obiecte ușor de confundat. Păstrăm geometria la instrucțiuni spațiale. Reverificăm după fiecare modificare unicitatea țintei, selecția, referințele, răspunsurile toolurilor și scopul.
* Schimbăm numele sau rolurile între obiecte doar când adnotările inițiale indică toate mențiunile afectate. Transformăm împreună conversația și scopul, rulăm din nou soplang-nlu și reexecutăm. Omiterea unei substituții incerte e preferabilă unei etichete false. Raportăm separat variațiile produse automat.
* Construim discuții lungi pornind de la o ocazie reală de a folosi un tool. Întrerupem interviul cu o editare independentă sau o întrebare de cultură generală. Revenim la întrebarea rămasă deschisă. Verificăm compatibilitatea stărilor de pornire. Salvăm răspunsurile reale și păstrăm întrebarea asistentului la locul ei inițial. Dacă un pas eșuează, păstrăm eșecul și starea reală. Continuăm doar cu o replică plauzibilă în acea stare.

Întâi variem un singur lucru, apoi combinăm variațiile. Ponderăm după conversația de origine, ca numeroasele permutări ale aceleiași replici să nu acopere restul interlocutorilor.

#### D. Învățăm dintr-un singur rezultat final

Într-un proces separat de antrenare, modelul ales propune apeluri, argumente tipizate și oprirea. Explorăm mai multe secvențe dintre cele cărora modelul le dă probabilitate, în sesiuni izolate ale executorului. Fixăm înainte bugetul de explorare și raportăm câte secvențe am încercat, timpul și eșecurile. Fără reguli de limbaj, planificator care vede răspunsul, reparații automate sau căutare la evaluare.

**Exemplu de adnotare unică.** Autorul indică două noduri existente A și B și furnizează desenul final în care A se află sub B și a crescut cu o treaptă. Restul obiectelor, legăturile și profilul trebuie să rămână neschimbate. Ambele ordini de execuție pot fi corecte. Un plan care mărește B, lasă o lămurire deschisă, schimbă altă stare sau nu se oprește eșuează. Păstrăm toate secvențele echivalente admise. Înregistrăm separat obiectul, direcția și mărimea corecte. O reușită parțială rămâne parțială.

Dacă niciun plan nu reușește, păstrăm scopul nerezolvat în jurnal. Antrenăm un pas parțial doar dacă avem o etichetă independentă pentru el. Verificăm pe conversații noi dacă modelul reușește apoi dintr-o singură rulare obișnuită. Dacă găsim rar soluții, cerem o demonstrație directă a desenului final sau îmbunătățim mai întâi alegerea argumentelor.

### 4. Un test care chiar are nevoie de memorie

Un rezultat real al unui tool poate lega replica asistentului de ID-ul unui obiect. Pentru o mențiune fără acțiune, modelul trebuie să învețe legătura și să poată rămâne nesigur. Păstrăm cine a vorbit, la ce tur și ce referințe au fost stabilite efectiv. La redenumire păstrăm identitatea obiectului. După ștergere, o mențiune veche nu mai este o țintă validă în lumea curentă.

Testăm întâi [mecanismul existent de alegere a argumentelor][network]. Dacă antrenarea prin comparații se blochează, încercăm atenție neuronală separată pentru fiecare argument asupra sintaxei curente, replicilor anterioare, legăturilor confirmate și firelor candidate din lume. Argumentele următoare pot folosi argumentele deja prezise. Antrenăm și exportăm același calcul pentru fiecare implementare VSS. Un diagnostic separat, în care furnizăm operația corectă, izolează erorile de alegere a obiectului. Pentru demo contează numai execuția integrală decisă de model.

**Fixăm perechile de conversații înainte de antrenare.** Cele două ramuri trebuie să aibă aceeași cerere finală, aceeași citire, aceleași alegeri admise, aceeași selecție și aceeași stare vizibilă completă în afara istoricului testat. Comparăm efectiv intrările codificate, inclusiv marcajele, numerele tururilor și întrebările deschise. Dacă identificatorii diferă, verificăm corespondența în ambele sensuri. Excludem din numărul cazurilor care necesită istoric perechile cu stări efectiv diferite.

| Familie | Ce schimbăm | Ce ar demonstra că a învățat |
|---|---|---|
| Mențiunea utilizatorului | Doar referința anterioară a utilizatorului | În ambele ramuri modifică obiectul dorit |
| Referința asistentului | Doar o replică anterioară a asistentului sau o legătură stabilită efectiv în acea replică | Aceleași mesaje ale utilizatorului duc la ținte corecte diferite |
| Întrerupere | Intercalăm în ambele istorii o editare sau o întrebare Knowledge validă | Revine la subiectul sau întrebarea de profil potrivită |
| Contextul profilului | Informația anterioară schimbă interpretarea aceluiași răspuns scurt | Evaluatori independenți confirmă ambele interpretări |
| Ambiguitate | O referință, două referințe plauzibile sau un obiect șters | Acționează, cere lămuriri sau semnalează lipsa obiectului, în limita toolurilor disponibile |
| Istoric irelevant | Schimbăm un subiect anterior fără legătură | Efectul corect rămâne același |

O pereche în care diferă doar răspunsul asistentului trebuie să rezulte din execuții reale, de exemplu din lumi anterioare diferite care ajung ulterior la aceeași stare. Dacă toolurile deterministe nu permit asta, raportăm familia ca indisponibilă. Nu rescriem un răspuns salvat pentru a fabrica perechea. Dacă lumea identifică deja complet întrebarea de profil, marcăm exemplul **lume suficientă** până avem dovezi contrare.

### 5. Ce învățăm în fiecare modul

**Profiling are prioritate.** [Toolul de interviu][interview] alege întrebarea reală din bancă folosind starea și acțiunea cerută. Modelul decide dacă și cum apelează toolul. În simulare, personajul răspunde doar la întrebarea care a apărut efectiv. Dacă o replică salvată aparține altei întrebări, înregistrăm nepotrivirea și oprim ramura. Un interviu pregătit și un prim mesaj spontan măsoară lucruri diferite.

| Problemă | Din ce învață | Ce verificăm separat |
|---|---|---|
| Pornirea din chat gol | Saluturi, povești spontane, cereri explicite de interviu și comenzi fără legătură, identificate independent. Acceptăm mai multe începuturi potrivite. | Întrebare deschisă, observație susținută, refuz, profilare nedorită |
| Înțelegerea răspunsului | Comparăm citirea actuală cu una care ține cont de grupul axei alese, apoi de axa însăși. Folosim direcții susținute de răspuns. | Corect, invers, neutru, omis, separat pe grup și autor |
| Când să nu dea scor | Folosim răspunsuri verificate explicit ca lipsite de dovezi. Dezacordurile rămân necunoscute. | Scoruri nejustificate pe răspunsuri goale și informații pierdute pe cele utile |
| Când să se oprească | Comparăm o continuare validă cu repetarea scorului pe aceeași axă în același tur. Includem și cazuri reale care cer o a doua axă diferită. | Scoruri repetate, opriri premature, tururi blocate ulterior, axe diferite susținute |
| Păstrarea subiectului | O întrebare reală, o întrerupere prin desen sau Knowledge, apoi revenirea interlocutorului | Editarea sau faptul corect, profilul intact în timpul întreruperii, atribuirea răspunsului următor |

**O poveste poate spune ceva despre mai multe axe.** Păstrăm separat fiecare axă confirmată, sensul, dovada și sursa. O observație explicită trebuie să indice o sursă reală în răspunsul curent. Marcăm distinct deducțiile indirecte. Simpla intenție a personajului fictiv este o etichetă slabă. Acordul asupra direcției nu fixează o valoare exactă de la 1 la 5. Când știm doar direcția, acceptăm la antrenare toate scorurile de pe partea respectivă a scării. Nu completăm lipsa dovezii cu un scor neutru. Urmărim corecțiile și retragerile în profilul rezultat. Verificăm profilul după cinci și zece răspunsuri acolo unde există acele tururi.

Pentru abținere respectăm [separarea autorilor cerută în review][review] înainte de a afirma că modelul generalizează. Folosim cel puțin trei familii de autori cu instrucțiuni diferite, dintre care o familie întreagă rămâne în afara antrenării. Inventariem întâi materialul existent. Dacă nu ajunge, marcăm transferul ca netestat. Autorii suplimentari, colectarea de date și un eventual buget LLM se decid separat. Un model care a scris date de antrenare nu notează rezultatele respective.

**Desen.** Începem cu editarea unui obiect, două ținte diferite, capetele unei săgeți în ordine, selecția, redenumirea și referirea ulterioară la obiect. Testăm apoi o cerere care necesită o lămurire și ambele continuări posibile. Întrebarea singură nu înseamnă rezolvare. Separăm editările independente de comenzile multiple într-un mesaj și de conversațiile pe mai multe tururi. Inventariem separat ce nu permit toolurile.

**Knowledge.** Refolosim entitatea, proprietatea, direcția, valoarea și sursa verificate în lumile existente. Comparăm subiectul corect cu un alt subiect admis și cu o relație inversată. Verificăm faptul cerut și dovada. Testăm continuarea după desen și o a doua întrebare despre altă entitate. Un răspuns identic pentru mai multe entități nu identifică singur subiectul corect.

**Replici mixte.** Combinăm o observație de profil cu o editare numai când ambele sunt cunoscute independent. Verificăm ambele efecte și ce trebuia să rămână intact. Păstrăm comenzi obișnuite de desen și Knowledge pentru a depista scoruri de profil nejustificate. Același model selectat decide toată secvența în toate modulele.

### 6. Organizarea datelor și costul

[Registrul existent][split] rămâne singurul care decide împărțirea datelor. Împărțim pe vizitatori, conversații legate, ramuri pereche și reîncercări **înaintea variațiilor**. Fiecare derivat rămâne în lotul părintelui. Păstrăm împreună personajele pereche și exemplele aproape identice. Cazurile de evaluare văzute rămân la dezvoltare. Verificăm suprapunerile de text, sintaxă, tipare de operații și origine a scenariilor. Cazurile sigilate rămân la reviewer, în afara acestor repo-uri.

Locurile propuse respectă structura existentă din fiecare repo.

| Repo | Responsabilitate |
|---|---|
| sop-llm-dataset | `datasets/common/simulation/batches/auto-label-v1/` pentru manifestul versionat și încercări. Schemele și lumile specifice rămân la modulele lor. |
| wireVM-webmeet | `tools/simulation/` pentru reexecuție și verificare, `models/common/training/` pentru antrenare comună, `tests/lineage/simulation/` pentru protocoale fixate, amprente și erori |
| soplang-nlu | Singurul care produce sintaxa lingvistică. Înregistrăm versiunea exactă. |
| nlu-demo | În `benchmarks/webmeet/` păstrăm `cases/` pentru cazurile vizibile, `scripts/` pentru notare și `results/` pentru jurnalele brute și renumărări. Datele de antrenare nu intră în browser. |

Pentru fiecare încercare păstrăm părintele, lotul, familia autorului, transformarea și sămânța aleatoare, versiunile cititorului și meniului, lumea și istoricul reale, apelurile și confirmările, oprirea sau eroarea, scopul independent, dovada fiecărui câmp, alternativele, excluderile, amprenta modelului și jobul pworker. Scopurile private și etichetele se păstrează într-un fișier separat, legat prin încercare și tur. Starea după un pas trebuie să coincidă cu cea de la începutul pasului următor. Păstrăm încercările originale, inclusiv eșecurile. Versiunile noi au căi noi.

Măsurăm **exemplele verificate per conversație de origine, timpul CPU/GPU, minutele de muncă umană și apelurile LLM noi**. Reexecutăm o dată fiecare execuție distinctă. Refolosim citirile sintactice identice după conținut și versiune. Generăm lumile alternative la nevoie, reproductibil. Calculăm costul per exemplu acceptat și per conversație în care istoricul este indispensabil, cu tot cu încercările eșuate. Toate rulările de modele pe server trec prin pworker. În acest pilot folosim doar [cele patru repo-uri înregistrate][sources].

### 7. Ordinea de lucru și cum decidem

1. **Inventar.** Renumărăm materialul eligibil din [simulare][simulation] și din editor. Publicăm pe module conversațiile de origine, cererile unice, repetările, scopurile verificate, necunoscutele și excluderile. Numărăm atât replicile, cât și perechile independente care cer obligatoriu istoricul utilizatorului, al asistentului sau ambele. Separăm cazurile în care dependența nu poate fi dovedită. Dacă o categorie e goală, raportăm lipsa și pregătim exemplele necesare înainte de a compara modelele pe acea categorie.
2. **Primul experiment de profil.** Separăm cele trei schimbări propuse în [review][review29]. Testăm pornirea discuției, folosirea grupului axei și [abținerea][abstain] pe răspunsuri fără informație. Schimbăm un singur factor pe rând. Verificăm permanent scorurile repetate și desenul cu o întrebare deschisă. Păstrăm intrarea actuală până la comparația pe conversații mixte cu și fără varianta split.
3. **Experiment cu cost redus.** Pe aceleași conversații comparăm antrenarea obișnuită, doar refacerea legăturilor, doar alternativele apropiate și apoi combinația lor. Testăm separat variația lumilor. Egalizăm numărul actualizărilor și eșantionarea conversațiilor de origine. Verificăm transferul pe familii noi înainte de a produce volum.
4. **Comparația memoriei.** Folosim [intrările existente][method] 1, 5 și 4 pe perechile fixate anterior. Toate primesc lumea completă și cererea curentă. Măsurăm ce aduc cererile anterioare, apoi ce adaugă răspunsurile asistentului. Testăm separat legăturile confirmate de tooluri, apoi atenția neuronală. Folosim și istoric irelevant de lungime comparabilă. Reviewerul primește doar familiile de operații și scrie independent perechile sigilate.
5. **Experiment cu scop final.** Pe copii ale exemplelor de antrenare cu scop independent ascundem etichetele pașilor intermediari. Comparăm învățarea numai din rezultat cu antrenarea supervizată originală. Raportăm planurile valide recuperate, căutările eșuate și transferul la execuția integrală. Încercăm planuri lungi numai unde le permite executorul.

Rulăm separat toolVSS și wireVSS. În fiecare arhitectură păstrăm între variante aceleași ponderi de pornire, optimizator, exemple, meniu, limită de context și ordine a datelor. Folosim cel puțin trei inițializări aleatoare, aceleași la variantele comparate. Fixăm înainte semințele aleatoare, amprentele datelor, mărimile loturilor pentru curba de învățare în conversații de origine, bugetele de calcul și momentele la care salvăm modelele. Fiecare lot îl include pe cel mai mic. Păstrăm aceleași probe de dezvoltare, toate rulările și rezultatele negative. Folosim setul sigilat numai pentru comparațiile stabilite înainte, fără reglaje și fără alegerea modelului pe acest set.

**Raportăm rezultatele separat.** Pe aceleași exemple arătăm câștigurile, pierderile, egalitățile și intervalele diferențelor între variante, ținând cont de conversații și de inițializări. Arătăm și totalul cu tururile blocate, și replicile valide comune, potrivite după vizitator, axă și intrarea efectivă. Numărăm perechile rezolvate în ambele ramuri, lămuririle urmate de rezolvare, desenele integral corecte, scorurile nejustificate, informațiile omise și modulele rămase intacte. Verificăm timpul și reproducerea în browser. Păstrăm apelurile brute, ID-urile joburilor și amprentele. Fără scor compus. Un câștig doar la refacerea legăturilor, cu operația dată sau pe variante generate nu justifică o schimbare în demo.

**Ce ne-ar putea flata?** Repetarea conversațiilor, răspunsul deja scris în stare, alternativele prea ușoare, selecția schimbată, un scop prea permisiv sau interviurile care pierd din numărătoare eșecurile. Verificăm fiecare risc. Dacă metoda ajută doar în aceste condiții, păstrăm diagnosticul și oprim creșterea volumului.

### 8. Întrebări pentru review

* E potrivită ordinea propusă, cu profilul primul și inventarul referințelor în paralel?
* Care dintre scopurile existente sunt independente de apelurile folosite la construirea datelor de antrenare?
* Ce familii de referințe poate reproduce reviewerul fără să schimbe starea curentă? Care ar cere completarea contractului unui tool?
* La profil raportăm separat un scor nejustificat și omiterea unui scor susținut. Ce prioritate vrea proprietarul să dea fiecărei erori la alegerea unui model?

**Primul livrabil după acord** cuprinde inventarul, un exemplu reproductibil cu dovada lui, unul respins cu motivul și planul fixat pentru comparații. Propunerea nu autorizează surse noi, schimbări la teste existente, publicarea unui model sau generare contra cost.

[editor]: tests/lineage/editor-flows.json
[depth]: tests/lineage/simulation/exchanges/depth.json
[objects]: tests/lineage/simulation/object-inventory.json
[binding]: tests/lineage/simulation/binding.md
[draw]: https://github.com/ml-circuits-research/nlu-demo/blob/e25aba8/benchmarks/webmeet/results/context/exchanges/drawing-arguments.md
[stops]: https://github.com/ml-circuits-research/nlu-demo/blob/e25aba8/benchmarks/webmeet/results/context/exchanges/stops.md
[five]: https://github.com/ml-circuits-research/nlu-demo/tree/e25aba8/benchmarks/webmeet/results/context/exchanges
[network]: models/common/network.mjs
[interview]: wireVMTools/profiling/interview.mjs
[review]: https://github.com/ml-circuits-research/wireVM-webmeet/blob/0d6bf78/review.md#L237-L259
[split]: models/splits.json
[sources]: SOURCES.md
[simulation]: https://github.com/ml-circuits-research/sop-llm-dataset/tree/a6efb455/datasets/common/simulation
[method]: tests/lineage/simulation/exchanges/README.md
[abstain]: tests/lineage/simulation/abstention.md
[review29]: https://github.com/ml-circuits-research/wireVM-webmeet/blob/0d6bf78/review.md#L40-L87
