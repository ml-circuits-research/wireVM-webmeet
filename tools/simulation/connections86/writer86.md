# Subscription author for distinct, pre-executed diagram situations
Claude Code writes one part of the assigned synthetic data with no repository access.
## parameters
```json
{"project":{"type":"path"},"campaign":{"type":"enum:sonnetcontrast86|haikucontrast86|opusrename86|sonnetrename86|haikurename86|opuscontrast86"},"lane":{"type":"int"},"lanes":{"type":"int"}}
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
{"runner":"wireVM-webmeet/tools/simulation/backward31/claude.mjs","packets":"wireVM-webmeet/tools/simulation/connections86/assign.mjs","dispatch":"wireVM-webmeet/tools/simulation/contrasts74/dispatch.mjs","lane":"wireVM-webmeet/tools/simulation/author38/lane.mjs"}
```
