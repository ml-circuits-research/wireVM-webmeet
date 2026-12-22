# Subscription author for distinct, pre-executed diagram situations
Claude Code writes one part of the assigned synthetic data with no repository access.
## parameters
```json
{"project":{"type":"path"},"campaign":{"type":"enum:sonnetcontrast77|haikucontrast77|opuscontrast77"},"lane":{"type":"int"},"lanes":{"type":"int"}}
```
## command
```bash
node wireVM-webmeet/tools/simulation/author38/lane.mjs ${campaign} ${lane} ${lanes}
```
## resources
```json
{"mode":"cpu","memGiB":2,"stallTimeoutMs":7200000,"priority":"normal","cwd":"${project}","launcher":false}
```
## inputs
```json
{"runner":"wireVM-webmeet/tools/simulation/backward31/claude.mjs","packets":"wireVM-webmeet/tools/simulation/contrasts74/distribute77.mjs","dispatch":"wireVM-webmeet/tools/simulation/contrasts74/dispatch.mjs","lane":"wireVM-webmeet/tools/simulation/author38/lane.mjs"}
```
