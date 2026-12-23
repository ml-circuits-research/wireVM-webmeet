# Subscription author for new and existing graph connections
Claude Code writes one part of the assigned synthetic data with no repository access.
## parameters
```json
{"project":{"type":"path"},"campaign":{"type":"enum:opuspaths100|sonnetpaths100|haikupaths100"},"lane":{"type":"int"},"lanes":{"type":"int"}}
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
{"runner":"wireVM-webmeet/tools/simulation/backward31/claude.mjs","allocation":"sop-llm-dataset/datasets/common/simulation/batches/paths100/writers.json","packets":"wireVM-webmeet/tools/simulation/paths100/assign.mjs","joint":"wireVM-webmeet/tools/simulation/paths100/plans.mjs","campaigns":"wireVM-webmeet/tools/simulation/author38/campaigns.mjs","dispatch":"wireVM-webmeet/tools/simulation/contrasts74/dispatch.mjs","lane":"wireVM-webmeet/tools/simulation/author38/lane.mjs"}
```
