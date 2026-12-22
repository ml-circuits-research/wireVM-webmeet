# Connecting two selected references

The optional native operation `tool.draw-connect` takes two current `vm.value` wires. The network chooses the operation, then a start reference, then an end reference conditioned on the first, then another action or STOP. The executor resolves the two references in one snapshot. It makes a single revision when both are distinct, existing nodes. A repeated or unresolved endpoint leaves the board unchanged. It cannot substitute a node found by a previous action. An ambiguity produces a receipt for the failed operation. The existing explicit question and answer operations remain available.

The signature and output declaration are in the dataset under `schemas/diagram/tools/extensions/connect` and `worlds/diagram/editor/connect`. The optional signature is last in the joint menu. Existing archives have no such choice. The host refuses it unless the contract is enabled.

[Reader and transaction checks](../../../tests/lineage/simulation/connect87/contract.json) use the portable rVSS reader and supplied argument pointers. These are development checks, separate from free prediction. The first attempt used an [invalid synthetic fixture](../../../tests/lineage/simulation/connect87/invalid-fixture.mjs.txt) with no offsets. All five cases failed before execution. The original fixture and its TAP log are preserved. The new check reads actual prompts and verifies all nine transactions, including rejected calls and retention of a preceding correct arrow. The staged and installed outputs match byte for byte.

[Worker jobs](../../../tests/lineage/simulation/connect87/jobs.json) also record two initial audit failures. The literal inventory required recording the typed contract and receipt fields, then the ownership check required the extension's purpose and owner. The unchanged checks and the full 193-test suite passed after these declarations were supplied.

To check the static contract, run `node tools/simulation/connect87/declarations.mjs`. Run `node tools/simulation/connect87/check.mjs OUTPUT.json` through pworker for the real reader. There is no performance claim in these checks.
