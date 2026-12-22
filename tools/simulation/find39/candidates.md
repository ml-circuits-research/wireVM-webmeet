# Evaluate another archive on the frozen lookup cases

The original [diagnostic](../../../tests/lineage/simulation/find39/README.md) accepts only the two original stage names. The standalone launcher copies the exact three scripts after checking their hashes and creates an isolated directory for each candidate checksum. The old CLI slot `query` points to the declared candidate archive inside that directory only. The archive name and SHA-256 are checked against its training receipt. This avoids changes to any existing scorer, weights or original result.

Run one command per architecture under pworker. For example, the next comparison measures the `pairs` candidates.

```sh
node tools/simulation/find39/candidate.mjs toolVSS pairs
node tools/simulation/find39/candidate.mjs wireVSS pairs
```

Only the 194 reachable cases from the 25 previously reserved development families are scored. The development corpus, ordered case list, menu and changed worlds must match the original hashes. Each `second-development-*` and `follow-development-*` JSON summary records the actual candidate stage and weight checksum. Its `launch` entry preserves the source archive path, the frozen CLI slot, scorer hashes and original summary checksum. The published gzip ledgers contain the unmodified predictions. The supplied lookup and colour exchange arms remain conditional diagnostics.
