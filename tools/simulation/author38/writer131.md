# Subscription author for two consecutive edits to an existing graph
Claude Code writes one part of the assigned synthetic data with no repository access.
## parameters
```json
{"project":{"type":"path"},"campaign":{"type":"enum:opusrounds131|sonnetrounds131|haikurounds131"},"lane":{"type":"int"},"lanes":{"type":"int"}}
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
{"runner":"wireVM-webmeet/tools/simulation/backward31/claude.mjs","allocation":"sop-llm-dataset/datasets/common/simulation/batches/rounds131/writers.json","packets":"wireVM-webmeet/tools/simulation/rounds131/assign.mjs","joint":"wireVM-webmeet/tools/simulation/rounds131/plans.mjs","campaigns":"wireVM-webmeet/tools/simulation/author38/campaigns.mjs","dispatch":"wireVM-webmeet/tools/simulation/contrasts74/dispatch.mjs","verified":"wireVM-webmeet/tools/simulation/author38/dispatch.mjs","receipt":"wireVM-webmeet/tools/simulation/rounds131/submitted.mjs","registry":"wireVM-webmeet/tools/simulation/author38/verified-packets.mjs","lane":"wireVM-webmeet/tools/simulation/author38/lane.mjs"}
```
