# author

Run one partition of an approved Claude Code Opus subscription batch under pworker. Each fresh session reads fictional training examples without tool or repository access.

## parameters

```json
{"project":{"type":"path"},"batch":{"type":"enum:editswriter36|editsreader36|editswriter37|editsreader37"},"lane":{"type":"int"},"lanes":{"type":"int"}}
```

## command

```bash
node wireVM-webmeet/tools/simulation/editsWriter36/lane.mjs ${batch} ${lane} ${lanes}
```

## resources

```json
{"mode":"shared","memGiB":2,"stallTimeoutMs":1800000,"priority":"normal","cwd":"${project}","launcher":false}
```

## inputs

```json
{"runner":"wireVM-webmeet/tools/simulation/backward31/claude.mjs"}
```
