# Offline editor inventory

Run from wireVM-webmeet, with the three other repositories alongside. The checks stream verified SOP readings through the existing parser. They do not run either policy or access sealed cases. Both output paths must be new.

```sh
set -o pipefail
python3 -B tools/interview/editor-inputs.py fresh-counts.json | node tools/interview/lexical-coverage.mjs fresh-coverage.json
python3 -B tools/linked-dialogues/board-inventory.py
```

The first check reconciles the entire original train partition, including context and exclusions, with the actual verified replay stream. Supplements are separate. The second compares the literal strings in the syntax for the early visitor cohorts with the editor training inputs. A role match includes type, key, slot kind and occurrence within the wire, before hashing. The content proxy counts head, verb, dependent, modifier and predicate slots. These can include function words, names or phrases. Each slot and the all-string totals are available separately. There is no vocabulary list used in inference. Coverage does not imply understanding. These are the editor inputs for the new fits, not a reconstruction of the exact lexical table in the old checkpoints.

## Direction labels and adaptive training histories

1. Run `node tools/interview/check-prompts.mjs`. It verifies every prompt against the 216 saved SOL calibration records. The two LLMs operate through registered pworker jobs only.
2. In a pworker job, `node tools/interview/relabel.mjs` replays the original 45 training interviews using the new scores. It requires all 225 independent ratings, checks the signed agreement against the writer's profile and enforces the actual syntax wire for direct evidence. Output is write-once. The original development labels are never read.
3. Run `node tools/interview/check-adaptive.mjs --plan` after both brief files are complete. Each block of 108 people has all 54 possible starting prompts in both directions. A stable permutation of the real question bank breaks ties inside the actual tool, varying the initial interview subject. The public demo uses the ordinary bank order.
4. The pworker payload `node tools/interview/adaptive.mjs OFFSET COUNT` generates and replays each assigned training interview. The author gets a private background, the real previous questions and answers, and a small number of intended tendencies. The independent rater gets only the anonymous current utterance and public definitions. Its extra findings are preserved without training labels. Question choice uses the current tool state after the previous accepted observations. No target response goes to either VSS policy. These are executor-verified teaching histories. They do not yet cover recovery from the VSS policy's own wrong actions.
5. `node tools/interview/check-adaptive.mjs N` independently reconstructs all typed calls and state hashes for the first N proposed visitors, checking that the recorded question was really asked and that every accepted direct quote aligns to its wire. It reports whole-dialogue exclusions, counts per direction and observations per reply. Interrupted runs retain logs and only complete cases or explicitly excluded histories are skipped on a retry.

Do not train on calibration probes, visitor briefs, unverified ratings, development, the sealed set or partial histories. Unlabelled dimensions can include true but unverified implications. The intended poles supply a balanced experimental design and are not a validated population model.
