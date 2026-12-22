// Independent final replay including STOP. Compare object equality and
// separately record both serializations, including key order.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {openModel} from '../../../models/common/release.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
import {request} from '../../../wireVMTools/common/inference.mjs'
import {wireTarget} from '../../../wireVMTools/common/policy-contract.mjs'
import {start} from '../../../wireVMTools/diagram/scene.mjs'
import {digest} from '../backward31/core.mjs'
import {policy} from '../arms.mjs'
import {closeReader} from '../exchanges/reader.mjs'
import {lines,publish} from '../drawPlans38/pool.mjs'

const out=new URL('../../../runs/find39/',import.meta.url)
const audit=new URL('../../../tests/lineage/simulation/find39/',import.meta.url)
const [study]=process.argv.slice(2)
assert(['balanced','fresh'].includes(study))
const meta=JSON.parse(readFileSync(new URL('name-'+study+'.json',audit),'utf8'))
const raw=gunzipSync(readFileSync(new URL(meta.ledger,audit))).toString()
assert.equal(digest(raw),meta.raw)
const logs=lines(raw)
const records=readFileSync(new URL(meta.path,out),'utf8')
assert.equal(digest(records),meta.output)
const {runtime}=await openModel('wireVSS',{weights:false,observer:'typed'})
runtime.inputCondition='input4'
const active=await policy(runtime,'frozen')
const rows=[]
let different=0
try{
  for(const [i,r] of lines(records).entries()){
    const tx=request(active,start(r.scene),sentences(r.syntax))
    for(const op of r.calls)await tx.step(op)
    const stop=wireTarget(active.lib.config,tx.enc,null)
    assert.deepEqual(stop,logs[i].stop)
    const {session,response}=tx.finish()
    assert.deepEqual(session.scene,r.after)
    assert(!session.pending)
    assert.equal(response,r.reply)
    const current=digest(session.scene),expected=digest(r.after)
    if(current!==expected&&different++===0){
      console.log('First differing serialization', JSON.stringify(session.scene),JSON.stringify(r.after))
    }
    assert.equal(current,logs[i].after)
    rows.push([r.id,current,expected])
    if((i+1)%500===0)console.log(study,i+1)
  }
  assert.equal(rows.length,meta.total)
  const summary={hash:digest(rows),different,rows:rows.length,output:meta.output,ledger:meta.raw}
  publish('name-check-'+study+'.json',JSON.stringify(summary,null,2)+'\n',audit)
  console.log(summary)
}finally{await runtime.lib.close();await closeReader()}
