# A call predicted as one vector and cleaned by likeness

The first idea of the project, asked for again by the owner on 26 December 2026, 21:03: the syntax as a VSA vector, the policy predicts the
VSA vector of a tool call, not clean, and the vector is cleaned by likeness while the schema of the tool says which fields it may hold.
The policies of today take VSA vectors in, one for each wire, and choose a tool and point at wires.

| Policy | In | Between | Out |
| --- | --- | --- | --- |
| A, wireVSS of today | one vector a wire | five layers of attention | a tool chosen, wires pointed at |
| B | the same | the same | one vector for the whole call, cleaned under the schema |
| C | one vector for the request, each wire bound to its place | keys predicted by a small network, applied by binding | as B |

B against A tests the way out alone; C against B tests the way in. C stands where toolVSS stands, which adds the wires up with nothing that tells
one from another. Same rows, same held-out requests, same tools for all.

A name never enters the network: it is a numbered place, P1 or P2, in every policy and in every arm. In C the network predicts a key and the
binding takes the code of a wire out of the request, so it need not write that code itself. Of the wires that the held-out requests of the
trial point at, 95.3% were met with the same content in training.

`capacity.py` asks, with no learning, what one vector can hold. 600 requests of round 23, 2,291 values, half of the requests above 30 fields:

| Numbers in the vector | Requests read back whole | Calls read back whole |
| --- | --- | --- |
| 1,024 | 57.5% | 100% |
| 2,048 | 90.8% | 100% |
| 4,096 | 99.8% | 100% |
| 8,192 | 100% | 100% |

`ceiling.py` asks what comes back when the exact vector of a taught call is cleaned under the schema, with nothing learned. A wire says that
it refers to something and not to what, so two results of a lookup, or two clauses with the same words, have one code:

| The code of a wire holds | Calls that point at a wire with an equal one |
| --- | --- |
| what it says | 21 to 24 in 100; 81 to 83 calls in 100 come back whole |
| and the wires it is linked with | 5.9 |
| links two away | 5.4 |
| links three away | 1.1, mostly the same word said twice |
| what it says and its place | 0; all calls come back whole |

`arms.py` fits, from nothing and on the same 65,172 rows, two ways out for a policy without attention and one with it: the choice and the
pointers of today, and one vector with codes made by links or by place. No arm has a table of words. Four passes; held-out requests with every step right, of 3,000:

| Reading | The choice and pointers of today | One vector, a likeness asked | One vector, the right choice asked too |
| --- | --- | --- | --- |
| the plain sum, toolVSS | 62.5 | | |
| the sum, half of it bound to places | | 38.5 by links, 25.6 by place | 57.5 |
| eight questions | | | 49.6 |
| five layers of attention, wireVSS | 71.3 | | 59.8 |

The codes made by links are 0.73 to 0.89 alike for the wires to be told apart (`rivals.py`), and no training moves a fixed code. The pointers of
today are a clean-up too: a vector for each argument, compared with every wire that the schema allows, whose code goes through a learned
matrix. Two things differ, learned codes and one vector an argument, and the trial does not separate them.

Cheaper readings, all with the choice and pointers of today, four passes, held-out requests whole; the time is that of the reading alone for
one decision over 85 wires, one thread (`speed.py`):

| Reading | Whole requests | Tool | Arguments | Time |
| --- | --- | --- | --- | --- |
| five layers of attention | 71.3 | 93.3 | 86.3 | 4.96 ms |
| two layers | 69.1 | 92.3 | 85.0 | 1.85 ms |
| one layer | 67.5 | 91.9 | 83.7 | 0.94 ms |
| the plain sum | 62.5 | 91.6 | 79.6 | 0.72 ms |
| eight questions | 58.0 | 87.5 | 79.2 | 1.54 ms |
| links only, then eight questions | 53.8 | 82.7 | 80.2 | 4.56 ms |

The algebra of the wires, tried in the same way. "Sorted" reads a wire after every wire it names. "The owner's form" writes a wire as
TYPE + KEY ⊙ value for each key, one code for a repeated key and KEY ⊙ NUMBER of its appearances, with no ADDRESS pair. Two figures are two fits:

| Reading | Wires | Out | Whole requests |
| --- | --- | --- | --- |
| two layers | as today | as today | 69.1, 69.0 |
| two layers | sorted | as today | 72.0, 69.3 |
| two layers | sorted, links one, two and three away added apart | as today | 70.2 |
| two layers | sorted, the owner's form | as today | 73.3 |
| two layers | sorted | each argument said in pieces, each piece cleaned in its own list | 67.7 |
| one layer | as today; sorted | as today | 67.5, 69.0; 68.7, 67.6 |
| five layers | as today | as today | 71.3 |
| five layers | sorted, the owner's form | as today | 74.4 |
| five layers | as today | one vector, codes joined by BUNDLE | 59.8 |
| five layers | as today | one vector, codes joined by BIND | 54.7 |

With BIND the nearest wrong wire is 0.06 to 0.15 alike and not 0.73 to 0.89, and the fit is worse: a code of which one part is wrong is like
nothing at all, so a half-learned answer finds no neighbour. Pieces, each cleaned by itself, are the best form of the idea so far.

The links were tried only with the eight questions after them, which are weak by themselves, so this says little of links alone.

`where.mjs`: once the syntax is read (136 ms), a message takes 429 ms with wireVSS, 384 of them in the five layers, and 104 ms with toolVSS, 55
of them in its sum. `speed.py` times the readings alone.

## The form agreed with the owner, 27 December

Until then the value of an argument was the whole wire that carries it, with its type and links, and a `$` on the way in said only "reference". `holes.py`
has the agreed form, with an example: the call is the vector of its own wire, TYPE*tool + KEY*value, a value is its text or a numbered hole, and the same
hole stands in the wires that are read. `arms.py 0` with `blocks_sorted_once_holes wire` prints a request and decodes the exact vector of 13,489 taught calls: tool
and values right in all, the nearest wrong value 0.10 alike (the median; before, 0.80).

Five layers, four passes, one fit: **42.5** of the unseen requests whole, against 74.4 for the pointers of wireVSS, in the same time (387 and 351 s). It is
57.4 and 93.0 on the rows they were taught, so more rows are not what is missing. The tool is right in 91.9 (94.2), the arguments in 60.4 (87.6). By what the argument holds
(`_read`), unseen, right: a value known to every message 82, a hole 71 though some 4 are allowed, a name 74, several words of the message 39. What has to be
copied from the message is what fails.

Two corrections, each fitted once in the same way. `_kinds`: the holes were counted together with the syntax, so that a node was HOLE80 in a long message;
right by number in the first fit, 98 for holes 1 to 3 and some 35 above 30. Now each kind a call may name is counted from 1. `_unbind`: the value is not
written anew, attention says which wire holds it, UNBIND takes it out of that wire's vector (right in 93.0 of the wires, nothing learned) and BIND puts it
under a key.

| unseen, percent | wireVSS | first | `_kinds` | `_kinds_unbind` |
| --- | ---: | ---: | ---: | ---: |
| whole requests | 74.4 | 42.5 | 57.6 | 61.8 |
| the tool | 94.2 | 91.9 | 91.2 | 92.1 |
| the arguments | 87.6 | 60.4 | 71.3 | 76.6 |
| known to every message | 92.5 | 82.0 | 82.4 | 81.7 |
| a hole: a node, a result | 96.1 | 71.0 | 91.7 | 92.1 |
| a name of the message | 88.9 | 74.2 | 73.9 | 79.1 |
| one word of the message | 86.8 | 66.4 | 68.1 | 73.6 |
| several words of the message | 76.8 | 39.4 | 37.8 | 54.5 |

On trained rows 93.0, 57.4, 77.9 and 81.7 whole. The calls before the one to be chosen are always the right ones, exact, in the fit and in this measure. The
arguments of wireVSS are scored with the right arguments before them, those of wireVSA all at once.

`_steps`: the tool is cleaned first and put back, then each key of its schema is asked for with the exact vector of the call as written so far, as wireVSS and
toolVSS have always done. In the fit two wires with the same text are the same value. Whole unseen requests, counted so for all: wireVSS 74.5, `_unbind` 62.1,
`_steps` **68.7** (trained 93.1, 82.7, 83.9). By kind of value 87.9, 96.1, 85.4, 88.4 and 71.9, in the order of the table: the pointers to nodes are as good
as those of wireVSS, one word a little better, the rest 3 to 5 behind. The tool is right in 92.0.

**The owner's question: are the random vectors far enough apart, and would a search do better?** (`_search`) No limit of likeness is used, the most alike is
taken. The 75 tools are as far apart as chance leaves them: the most alike two 0.113, the typical pair 0.021; so are the keys and the holes, and no two holes share a
code. Then eight tools were tried for each call, each filled in by its schema, nothing given but the calls before. Whole unseen requests with `_steps`: the most alike
tool 68.8, the call that leaves the least of the vector unexplained 68.4, the call most likely as a whole, of three tools, 69.3; with `_unbind` 62.1, 61.0
and 62.6. The right call is among the eight in 89.6% of the calls and first in 84.1%. How much of the vector a call explains does tell doubt: 0.79 at the
median, 0.50 where the call is wrong.

`_first`: in the fit the tool was cleaned from the whole vector, its arguments already in it, and in use from the first part alone. Cleaned alone in both it is
**65.2**, not better (tool 90.9, trained 78.1): the correction is right in principle and the cause was not there. What remains dirty is the value itself: unbound
from a wire of many pairs it is 0.20 to 0.34 alike to the right one, also where it is chosen right, and in 7 wires of 100 another value of the message is
nearer. `_exact` cleans it before it is bound again.

`_exact`: 67.9 with the tool cleaned from the whole vector, **68.5** with the tool cleaned alone (trained 85.5 and 86.7). The predicted values are clean now,
0.72 to 0.96 alike to the right one, but the requests are no more often right than with `_steps`, 68.7. By kind of value, tool cleaned alone: 87.3, 96.3, 87.0, 88.4,
74.1; the tool 92.1. So the dirt was not the cause either. The arguments are 2.6 under wireVSS, the tool 2.1, and the trained rows 86.7 against 93.1: the policy
learns less of the same rows. What still differs from wireVSS is the way in, where every wire carries the random codes of its holes. Two arms tell the way in
from the way out: `_plain` reads as wireVSS and writes the call as here, `_holes_kinds-pick` reads the holes and points at wires.

| unseen requests whole (trained) | points at wires | writes the call |
| --- | ---: | ---: |
| a `$` read as a reference | 74.5 (93.1) | 70.5 (87.1) |
| a `$` read as its hole | 72.8 (94.1) | 68.5 (86.7) |

One fit each; 72.8 asks for the very wire, the others for its text, which gives some 0.1 to 0.7 more. The way out costs 4 points, the holes read some 2, which may be chance. The way out chooses as wireVSS does by now, so what is left is how it is
taught: the likeness is taken after the choice, and a wrong choice that is sure is hardly corrected, as what the right wire could gain is weighed by how
little it was chosen. `_told` gives the fit the choice itself, and the likeness of the tool as it is, not scaled to one. What is cleaned, and how, is unchanged.
With the holes read 70.0 (trained 90.1), without them 73.4 (91.4).

**A defect in all the arms with `_unbind` until 27 December, 09:24, found by going through every difference from wireVSS:** attention compares its question with
the wires as `keys` projects them, and `keys` was on the list of parts that an arm of this kind does not use, from the time when the call was written without
looking at the wires. So it was read and never fitted; it stayed as it was born. Every figure of `_unbind`, `_steps`, `_first`, `_exact` and `_told` above is with that
defect. The fit now stops when a part has a gradient and is not fitted. Fitted again, one fit each, it was not what kept
wireVSA behind: the figures stayed where they were, within what one fit differs from another.

| the very wire, 27 December, 09:32 to 09:49 | unseen requests whole | trained | tool | arguments |
| --- | ---: | ---: | ---: | ---: |
| wireVSS | 74.4 | 93.0 | 94.2 | 87.6 |
| `_told`, holes read | 68.5 (69.1 with the defect) | 86.5 (88.9) | 93.4 | 84.6 |
| `_told_plain`, wires read as wireVSS does | 71.4 (72.8) | 89.8 (89.8) | 93.9 | 86.0 |
| `_told_named`, holes read, the named wire told | 70.3 | 90.1 | 93.5 | 85.4 |

`_named`: once a key is clean, HOLE2 for example, the question of the next key was told HOLE2 and no more, a number. wireVSS is told what stands in the wire that
it chose. So the wire that the clean hole names is looked up, and what stands in it goes to the question of every later key. Nothing that is not clean goes back.
It gives 3.6 points on trained rows; the 1.8 on unseen ones may be chance. The second fits that were promised, and wireVSS a second time, wait until the fit
on all the rows is done.

**The owner's question of 11:53: does it still predict a VSA point, or has it become wireVSS?** Only the tool is a point. From `_unbind` on each argument is
chosen by attention over the wires, as in wireVSS, and the vector holds the choice. The fit on all the rows, begun at 10:02, was stopped at 11:55, after
two of three passes (76.2 of the unseen requests whole; wireVSS ends at 79.4), as it could say nothing of the idea. `_kinds` is the last form that writes the whole
call as one vector: 57.6, and 38 for a text of several words, whose code is a random vector never met.

`_texts`: a text of the message is a numbered hole too, so all that a call may hold is in a known list. The exact vectors decode all 13,489 calls. One fit:
**44.6**, worse (trained 60.9; tool 91.2, arguments 56.9). By the number of the hole, unseen, right: 1 to 3 89.7, 4 to 10 78.7, 11 to 30 24.8, 31 to 60 5.3, over
60 0.5. There are more holes now, so greater numbers, and a number hardly met is not written: the codes were learned by heart, one by one, and
not copied from the wire. `_shuffled` numbers the holes of a message by lot in the fit, as a number means nothing by itself; in use they are counted from 1.
**23.1** (trained 29.1; tool 92.0): not the cure. The hole that is written is 0.01 alike to the right one, so copying was not learned at all; without lots at least the
frequent numbers were known by heart. A random code has to pass from 1,024 numbers to 192, through five layers and out again, and nothing in the rows
tells the matrices on the two sides to agree. Words known to every message, which have a code that never changes, are right in 84.3.

`_learned`: the call is still one vector written at once and cleaned by likeness, tool first and then each key of its schema, but the code of a wire is what the
policy made of it while it read the message, not a random one. The codes of the tools and of the keys stay random and fixed.
**71.5 and 71.2**, two fits (trained 87.9 and 89.0; tool 93.5 and 93.8, arguments 86.7 and 85.7), against 74.4 for wireVSS, whose second fit is under way, and 72.8
for wireVSS with the holes read. So the whole call can be predicted as one point, if the point stands among codes that the policy has made. It is the best form of wireVSA
so far, and the only one since `_kinds` that does not choose its arguments one by one.

## textVSA (owner, 27 December, 12:29)

The words of the message in place of its syntax, as VSA points: WORD*what the word means + POSITION*its place, the meaning from DistilBERT or ModernBERT, frozen; all else is
wireVSS. `text.py` has the form with an example and the arms, `words.mjs` and `words.sh` write which wire is which word. Checked on all 70,380 rows: the wires are the same as in the
packs in all but 9, every text is found among the words, and of 163,590 arguments that are taught one names a wire of syntax. 1.8 of 6.7 million wires are taken out. Arms: `_words`, the whole model
read for each part; `_words_table`, only its table of words; each with `_modern`; `_words_bare`, position alone.

| one fit each, percent | unseen requests whole | trained | tool | arguments |
| --- | ---: | ---: | ---: | ---: |
| wireVSS, reads the syntax | 74.4 | 93.0 | 94.2 | 87.6 |
| `_words`, the whole of DistilBERT | **78.4** | 93.3 | 95.8 | 89.0 |
| `_words_table`, only its table of words | **78.8** | 93.9 | 95.5 | 89.3 |
| `_words_modern_table`, the table of ModernBERT | 77.8 | 93.3 | 95.7 | 88.9 |
| the table of DistilBERT straight in, one VSA vector of the call out (`…_learned_plain_words_table_direct wire`) | **81.3** | 93.5 | 95.9 | 90.7 |
| only what the whole of DistilBERT gives for the sentence, no TYPE, TEXT or POSITION, one VSA vector out (`…_words_direct_only wire`) | 80.8 | 95.5 | 95.7 | 90.5 |
| the same with the whole of ModernBERT (`…_words_modern_direct_only wire`) | 78.2 | 94.9 | 95.9 | 88.9 |
| the table of DistilBERT straight in, and the choice of wireVSS out (`_words_table_direct pick`) | 80.8 | 96.8 | 96.0 | 91.1 |

So the gain is on the way in: the meaning read by a matrix of its own, 80.8, and not added into the vector of the wire, 78.8. The way out makes no difference that one fit can
show: one VSA vector 81.3, the choice of wireVSS 80.8. With the syntax in, the one vector was 3 points behind.

The second fits, another order of the rows and other first numbers: textVSA 80.9 after 81.3, wireVSS 73.8 after 74.4. The gain, 7 points, is ten times the spread. textVSA goes to
the big trainer (starts162/textvsa.py) and to the page (models/textVSA).

The big trainer on the same small data, four passes: 82.1 of the unseen requests (64.8, 72.0, 78.8 after the first three), so it learns as the trial did. On 168 taught rows the page gives the
scores of the trainer within 6e-6 at 365 of 366 decisions; at the last one the tool itself answers otherwise than when the row was packed, and wireVSS differs there too.

All the data (884,559 rows, from nothing): after one pass 73.4 of the unseen requests and 52.2 of the 1,049 whole drawings, where the published wireVSS has 72.8. Of the 257 drawings that wireVSS alone
does right, 115 go wrong at the name of a node: "Mould, Casting, Finishing" became one node. The words carry no punctuation, so nothing told the model where a name must end. From `d758188` a text
says PAUSE*before and PAUSE*after where the reader noted a mark or the end of a line. This is not the whole gap: in messages with no mark inside, textVSA is behind as well, 68.1 against 84.0.

After two passes, still without pauses: 78.5 of the unseen requests, 56.8 of the whole drawings. By set, textVSA against the published wireVSS: wordings never taught 61.3 and 59.0; wordings that
the data also teach 59.3 and 88.8; graphs 48.5 and 76.0; references 48.1 and 61.9; turns 64.4 and 75.6. The gap is where wireVSS, which began from an earlier model, had met the wordings in many
fits; of its trained rows it knew 91.3 at that point, textVSA 82.5. A wireVSS fitted from nothing on the same rows is owed before the two forms are called better or worse.
The pauses on the small data: 82.1, as without them. That data has few lists of nodes, where they should matter.

After three passes, the third with pauses: 80.7 of the unseen requests, more than wireVSS, 79.4, and still 56.2 of the whole drawings. **The reason above, that wireVSS had met the wordings in many
fits, was wrong. It is the names.** The unseen requests have names that other rows have too; the sets have names of their own. The same requests with nothing changed but the names of the nodes:

| right, percent | textVSA, own names | names of the rows | wireVSS, own names | names of the rows |
| --- | ---: | ---: | ---: | ---: |
| 265 wordings that the data teach | 58.1 | 80.8 | 89.1 | 85.3 |
| 200 graphs, never taught | 49.0 | 82.5 | 76.0 | 83.0 |

To wireVSS an unknown name is a place, P1; textVSA is also told what its words mean, and learned the names of the rows by heart. `NAMES=0.5` (`textvsa.py`, `others`): in half of the rows of a step each
name means another word, drawn by lot. A name is a word that the taught calls take as one in 40% of the rows that say it, and that is no word of the books of the tools: 2,684 in the small data.
The trainer also counts the unseen requests with other names in all of them (`unseenOtherNames`): the small textVSA has 82.0 with the names of the rows and 76.5 with others; fitted with names that
change, 81.4 and 81.0. On the page path the small policies are too weak to tell: 200 graphs, own names and names of the rows, 37.0 and 43.5 without the change, 32.5 and 38.5 with it. Names there are
common nouns, `Report`, `Order`, which the share of 40% leaves out (owner, 18:00: a list of words cannot say what a name is). So from 18:07 the calls of the row itself say which of its words are names. A word
of the books of the tools stays what it is in a name too: in "Make Red Team red" one word is both. The small fit with it: 81.3 of the unseen requests, 80.7 with other names; whole drawings 25.5 (25.7 without any change of names, 24.5
with the share alone), the 200 graphs 35.5 with their own names and 40.0 with names of the rows. These differences are within what one fit differs from another: only a fit on all the data can tell.

The table alone is as good as the whole model, so nothing has to run beside the policy: 30,522 words of 192 numbers, once the matrix that reads them is known, some 6 MB. The owner's
form, 13:07: the embeddings of the words go straight in, by a matrix of their own (`_direct`), no wire of syntax is read, and what comes out is one VSA vector for the call:
`blocks_sorted_once_holes_kinds_learned_plain_words_table_direct wire`. The same input with the choice of wireVSS, `blocks_sorted_once_words_table_direct pick`, tells the way in from the way out.
The second idea of the owner, 13:08, the input made as simple as it can be: a wire of words holds only what the whole of DistilBERT gives for the sentence, no TYPE, no TEXT, no
POSITION (`_only`): `blocks_sorted_once_holes_kinds_learned_plain_words_direct_only wire`. ModernBERT after it only if it does well.
`_words_bare` tells whether the meaning matters or only that the words stand in place of the syntax.

**The full fit** had the form before this: holes read, `_named`. `tools/simulation/starts162/calls.py` holds the way out and the holes for `whole.py`, `models/wireVSA/calls.mjs`
and `models/common/holes.mjs` for the page; `exact.sh` finds the same scores in both, tools and arguments, to 0.0003. Two differences from the trials: a wire known to every
message says its own code as every other wire does, and the fit begins from what the published wireVSS learned of reading the wires.

## The table of words, tried and taken out

A table of 16,384 rows stood beside the VSA vector of a wire, looked up by a hash. Four passes over the same 65,172 rows, all from `v38`,
which had learned with the table. Of 3,000 requests never trained, right with the steps before given; then drawings right of 480 messages
with a word absent from the trial, with one met once or twice, and with common words only:

| | requests right | absent | rare | common |
| --- | --- | --- | --- | --- |
| no table | 80.5 | 34.0 | 40.6 | 66.0 |
| the old table, held fixed | 81.7 | 35.0 | 43.1 | 67.5 |
| the old table, learned | 82.9 | 36.2 | 43.5 | 67.7 |
| a row a word, from nothing | 80.9 | 34.4 | 41.9 | 64.6 |
| a row a word, begun from the word table of ModernBERT | 80.0 | 33.8 | 41.0 | 65.0 |

The old table leads by one to three points, in part because `v38` had learned with it, and it puts 63 unrelated things on a row. Rows made
properly, one a word, bring nothing, real meanings included. No policy fitted from now on has a table.
