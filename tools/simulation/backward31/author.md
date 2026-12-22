# author

Use the installed Claude Code agent with the owner's Opus subscription for a partition of a registered training batch. Each case is a fictional diagram. No workspace or tool access is granted to the agent.

## parameters

```json
{"project":{"type":"path"},"batch":{"type":"enum:memory|multiple|timeline|control|balanced|concepts|stories|audit1|audit2|audit3|gaps|confirm|linked|proof"},"lane":{"type":"int"},"lanes":{"type":"int"}}
```

## command

```bash
node wireVM-webmeet/tools/simulation/backward31/partition.mjs ${batch} ${lane} ${lanes}
```

## resources

```json
{"mode":"shared","memGiB":2,"stallTimeoutMs":1800000,"priority":"normal","cwd":"${project}","launcher":false}
```

## inputs

```json
{"runner":"wireVM-webmeet/tools/simulation/backward31/claude.mjs"}
```
