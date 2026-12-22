# R33.5 · Read-only recount of shape training actions

[Report](../../../tests/lineage/simulation/shape35/README.md) · [Typed address table](../../../tests/lineage/simulation/shape35/literals.md)

Run in wireVM-webmeet with Python 3. The default commands compare reports without replacing files. There are no model calls, SOP inference, visitor text analysis or training changes.

```sh
python3 -B tools/simulation/shape35/check.py
python3 -B tools/simulation/shape35/audit.py
python3 -B tools/simulation/shape35/audit.py --runs
```

- The first command verifies the action records and regenerates the tables in memory from the committed reports. It uses the standard library alone.
- The second reopens the adjacent sop-llm-dataset editor and accepted backward31 training batches. It verifies the editor edition and all training shards. It never reads development or test rows.
- The third adds the original local rehearsal, interleaved, exchange, policy input and projection traces in `runs/` and their published ledgers. Use the training Python environment with NumPy. The original audit used NumPy 2.5.3. The paths and hashes of the source inputs appear in `training.json`. A clean checkout without these ignored local files can still verify the committed action ledger using the first command.
- The optional `--write` creates missing reports once. Run it on audit.py before check.py when creating an archive for the first time. Existing files are always checked or protected by exclusive creation.

`audit.py` reads the official shape vocabulary from the diagram catalogue and matches the complete decoded value of each typed argument. The shape target is checked against the original object IDs and the pre-turn serial. Newly allocated addresses follow the ordered creator operations declared in the editor effect contract. Unverified references keep a separate class. A multi-step program is never classified from proximity alone.

`tranches.py` checks the archived action hash and operation sequence for each drawing row in the optimizer stream. Both input 1 and input 4 are checked. The first 1,372 interview rows have no drawing operations. The stored exchange mask and weights are checked on all drawing decisions. Packed inputs following a prior turn can serialize fields in a different order. The two typed scenes must be equal and one stored order must match the recorded hash. The three continuation schedules per study are rebuilt from the recorded seed and confirmed by the policy schedule hashes.

`boards.py` joins the 672,557 editor training targets to the board experiment by index, source, session, turn and syntax hash. The mixed boards use different object IDs. The script verifies the exact resulting program hashes from the recorded target slots for every retained shape-related row. Its evidence shows source program addresses.

`check.py` recomputes action, literal, reference and step counts from the compressed rows. The compressed streams intentionally omit visitor messages and unrelated programs. The evidence hash covers the decompressed bytes.
