// Training-only rollouts. No held boards, target plans or responses enter the policy.
// Keep the whole free trace, including failed calls and decoder errors.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import {gzipSync} from 'node:zlib'
import assert from 'node:assert/strict'
import {loadCandidate} from '../load.mjs'
import {trainingSession,verifyWorld} from '../live55/world.mjs'
import {request} from '../../../wireVMTools/common/inference.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
import {digest} from '../backward31/core.mjs'
import {closeReader} from '../exchanges/reader.mjs'
const [writer,dest]=process.argv.slice(2)
const root=new URL('../../../',import.meta.url)
const base=new URL('tests/lineage/simulation/compose71/',root)
const schedule=JSON.parse(readFileSync(new URL('schedule.json',base)))
const pack=schedule.sources['mass38/composition60-'+writer]
assert.equal(pack.writer,writer)
const source=readFileSync(new URL('runs/composition60-'+writer+'/scene.jsonl',root))
const sha=bytes=>createHash('sha256').update(bytes).digest('hex')
assert.equal(sha(source),pack.accepted)
const rows=source.toString().trimEnd().split('\n').map(JSON.parse)
assert.equal(rows.length,pack.rows)
const archive=new URL('models/wireVSS/weights/candidates/mass38/wireVSS-mass38-plain72-731.zip',root)
const modelId=sha(readFileSync(archive))
assert.equal(modelId,JSON.parse(readFileSync(new URL('../plain72/audit.json',base))).archives.wireVSS.archive)
const {runtime,model}=await loadCandidate('wireVSS',archive,undefined,undefined,
  {reusePrefix:true,acknowledgement:true,partialResults:false})
const log=[]
try{
  for(const {split,accepted,id,history,scene,focus,syntax} of rows){
    assert(split==='train'&&accepted&&history.length===0)
    const session=trainingSession(scene,focus)
    const tx=request(runtime,session,sentences(syntax))
    verifyWorld(session,tx)
    const input=digest([tx.enc.features,tx.enc.handles])
    const result=await tx.predict(model)
    const {error,decisions,calls,observations,interrupted}=result
    log.push({id,input,decisions,calls,error,interrupted,observations:digest(observations),
      after:digest(result.session.scene),pending:!!result.session.pending})
    if(log.length%100===0)console.log(writer,log.length)
  }
}finally{await runtime.lib.close();await closeReader()}
const body=log.map(r=>JSON.stringify(r)+'\n').join('')
const summary={writer,model:modelId,source:pack.accepted,raw:digest(body),rows:log.length,
  errors:log.filter(r=>r.error).length,interrupted:log.filter(r=>r.interrupted).length}
mkdirSync(dest,{recursive:true})
writeFileSync(join(dest,writer+'.jsonl.gz'),gzipSync(body),{flag:'wx'})
writeFileSync(join(dest,writer+'.json'),JSON.stringify(summary,null,2)+'\n',{flag:'wx'})
console.log(summary)
