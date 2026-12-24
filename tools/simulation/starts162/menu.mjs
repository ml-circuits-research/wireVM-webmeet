// menu.mjs ARCHIVE VERSION: the menu that a version of execution compiles for the settings of an archive, as JSON:
// its hash, its operations and the slots of each. For widen.py, which gives an archive of an earlier version the
// rows of the operations a later version appends.
import {loadCandidate} from '../load.mjs'
const [path,version]=process.argv.slice(2)
const {runtime}=await loadCandidate('wireVSS',path,undefined,undefined,{execution:Number(version),menuOnly:true})
const {dataset,ops,slots}=runtime.lib.config
console.log(JSON.stringify({execution:Number(version),dataset,ops,slots}))
await runtime.lib.close?.()
