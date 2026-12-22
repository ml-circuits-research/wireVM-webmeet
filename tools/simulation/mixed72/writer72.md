# Subscription author for fictional visitors answering a question and editing the diagram
Claude Code writes one part of the assigned synthetic data with no repository access.
## parameters
```json
{"project":{"type":"path"},"campaign":{"type":"enum:opusmixfill72|opusmixcatch72|sonnetmixfill72|sonnetmixcatch72|haikumixfill72|haikumixcatch72|opusmixed72|opusmixdev72|sonnetmixed72|sonnetmixdev72|haikumixed72|haikumixdev72"},"lane":{"type":"int"},"lanes":{"type":"int"}}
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
{"runner":"wireVM-webmeet/tools/simulation/backward31/claude.mjs","packets":"wireVM-webmeet/tools/simulation/mixed72/packets.mjs","lane":"wireVM-webmeet/tools/simulation/author38/lane.mjs"}
```
