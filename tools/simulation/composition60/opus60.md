# Opus training writer for independent edits
Run a lane of the composition training set via the installed Claude Code subscription.
## parameters
```json
{"project":{"type":"path"},"lane":{"type":"int"},"lanes":{"type":"int"}}
```
## command
```bash
node wireVM-webmeet/tools/simulation/author38/lane.mjs composeauthor60 ${lane} ${lanes}
```
## resources
```json
{"mode":"cpu","memGiB":2,"stallTimeoutMs":1800000,"priority":"normal","cwd":"${project}","launcher":false}
```
## inputs
```json
{"runner":"wireVM-webmeet/tools/simulation/backward31/claude.mjs","packets":"wireVM-webmeet/tools/simulation/composition60/packets.mjs","lane":"wireVM-webmeet/tools/simulation/author38/lane.mjs"}
```
