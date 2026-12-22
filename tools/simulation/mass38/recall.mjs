// Autonomous JS inference on the added balanced34 training examples, using the preserved SOP readings.
import {readFileSync,mkdirSync,createWriteStream} from 'node:fs'
import {createHash} from 'node:crypto'
import {createGzip} from 'node:zlib'
import {pipeline} from 'node:stream/promises'
import {isDeepStrictEqual as same} from 'node:util'
import assert from 'node:assert/strict'
import {loadCandidate} from '../load.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
import {start} from '../../../wireVMTools/diagram/scene.mjs'
import {closeReader} from '../exchanges/reader.mjs'
const [mode,candidate]=process.argv.slice(2)
const root=new URL('../../../',import.meta.url)
const base=new URL('runs/balanced34/',root)
const out=new URL('tests/lineage/simulation/mass38/',root)
mkdirSync(out,{recursive:true})
const archive=new URL(mode+'-balanced34-'+candidate+'-731.zip',base)
const sha=b=>createHash('sha256').update(b).digest('hex')
const weights=sha(readFileSync(archive))
const src=readFileSync(new URL('scene.jsonl',base))
assert.equal(sha(src),'6b2ec0b952fcd40224226ccbfc375eb9feb27a3c613594563a84cd2494e1a8fe')
const {model,runtime}=await loadCandidate(mode,archive,undefined,undefined,{reusePrefix:false})
const groups={}
async function* run(){
  for(const s of src.toString().trim().split('\n').slice(1804)){
    const r=JSON.parse(s)
    assert(!r.history.length&&r.split==='train')
    const result=await model.run(runtime,{...start(r.scene),focus:r.focus},sentences(r.syntax))
    const first=result.calls?.[0]
    const op=first?.type===r.calls[0].type
    const target=r.calls[0].args.target
    const hit=!!target&&first?.args?.target===target
    const effect=!result.error&&!result.session.pending&&same(result.session.scene,r.after)
    const item=groups[r.how]??={rows:0,op:0,targets:0,hit:0,both:0,effect:0}
    item.rows++;item.op+=+op;item.targets+=+!!target;item.hit+=+hit;item.both+=+(op&&hit);item.effect+=+effect
    yield JSON.stringify({mode,candidate,weights,id:r.id,how:r.how,expected:r.calls,calls:result.calls,error:result.error,op,hit,effect})+'\n'
  }
}
try{await pipeline(run(),createGzip(),createWriteStream(new URL(mode+'-'+candidate+'.jsonl.gz',out),{flags:'wx'}));console.log(JSON.stringify({mode,candidate,weights,groups}))}
finally{await runtime.lib.close();await closeReader()}
