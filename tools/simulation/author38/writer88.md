# Subscription author for pre-executed opening and mixed requests
Claude Code writes one part of the assigned synthetic data with no repository access.
## parameters
```json
{"project":{"type":"path"},"campaign":{"type":"enum:opustwins88|sonnettwins88|haikutwins88|opusinterleave88|sonnetinterleave88|haikuinterleave88"},"lane":{"type":"int"},"lanes":{"type":"int"}}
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
{"runner":"wireVM-webmeet/tools/simulation/backward31/claude.mjs","packets":"wireVM-webmeet/tools/simulation/twins88/assign.mjs","joint":"wireVM-webmeet/tools/simulation/interleave88/assign.mjs","campaigns":"wireVM-webmeet/tools/simulation/author38/campaigns.mjs","dispatch":"wireVM-webmeet/tools/simulation/contrasts74/dispatch.mjs","lane":"wireVM-webmeet/tools/simulation/author38/lane.mjs"}
```
