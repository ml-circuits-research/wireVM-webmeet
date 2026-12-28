// menu.mjs ARCHIVE.zip      how many tools the external model is given with the menu of an archive, and the hash of what it
// is told: the instructions and the declarations. The page shows both.
import {createHash} from 'node:crypto'
import {loadCandidate} from '../load.mjs'
import {CHUNK_WIRES,POLICY,toolsFor} from '../../../models/apiLLM/instructions.mjs'
const {runtime}=await loadCandidate('wireVSS',process.argv[2],undefined,undefined,{menuOnly:true}),tools=toolsFor(runtime.lib.config)
console.log(JSON.stringify({count:tools.length-1,profile:createHash('sha256').update(JSON.stringify([POLICY,CHUNK_WIRES,tools])).digest('hex')}))
await runtime.lib.close();process.exit(0)
