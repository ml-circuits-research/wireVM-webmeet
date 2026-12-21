# Offline editor inventory

Run from wireVM-webmeet, with the three other repositories alongside. The checks stream verified SOP readings through the existing parser. They do not run either policy or access sealed cases. Both output paths must be new.

```sh
set -o pipefail
python3 -B tools/interview/editor-inputs.py fresh-counts.json | node tools/interview/lexical-coverage.mjs fresh-coverage.json
python3 -B tools/linked-dialogues/board-inventory.py
```

The first check reconciles the entire original train partition, including context and exclusions, with the actual verified replay stream. Supplements are separate. The second compares the literal strings in the syntax for the early visitor cohorts with the editor training inputs. A role match includes type, key, slot kind and occurrence within the wire, before hashing. The content proxy counts head, verb, dependent, modifier and predicate slots. These can include function words, names or phrases. Each slot and the all-string totals are available separately. There is no vocabulary list used in inference. Coverage does not imply understanding. These are the editor inputs for the new fits, not a reconstruction of the exact lexical table in the old checkpoints.
