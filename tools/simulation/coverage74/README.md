# Training exposure before the next drawing corpus

The unit is one positively supervised turn containing a diagram call. The schedule includes every source in align66 (131,488 total turns) and the six composition60 additions (8,808). Nothing here measures a model's success. The source hashes refer to the actual final labels, corrected input and plans in training order. The raw ledger is in tests/lineage/simulation/coverage74. Run rows.py with the relabel57 scratch root, then count.mjs with its coverage74 folder and the ledger directory. Run report.py and openings.py with the latter receiving the scratch coverage74 folder.

Use **openings.json** for the empty-board count. The first pass in counts.json counts only explicitly empty seeds and misses every null seed. The real trainingSession expands null to an empty scene. The addendum verifies the absence of history and joins the original rows by source, index and ID.

- **A** is counted both as an unanswered profile question in state and as a score action plus an edit. An open question alone often means an interrupted interview.
- **B** counts draw-find arguments belonging to the existing focus vocabulary. The immediately preceding labelled turn determines the type of predecessor. Unknown histories are separate. This does not label every possible indirect reference.
- **C** compares the first syntax nominal with the first lookup phrase or directly named target. Inclusion of one whole phrase inside the other counts as a match. This is a surface proxy. It cannot tell a greeting from a reason or establish that a model understands it. Wording order uses only unique, nonoverlapping occurrences of the actual selected values and targets in archived text. Missing text and repeated values remain unresolved.
- **D** counts changes in a program, excluding lookups and inspections. Several changes can serve one natural request. The by-place counts include all operations in the declared edit set. They do not imply independent goals.
- **E** tests whether the offered vm.value set contains the entire supervised name. Only accepted training labels are included. A perfect rate here is subject to selection bias. Failed replay attempts and independently requested names must also be analysed.
- **F** is the null-seed correction described above. All drawing counts are from training, never sealed material.
