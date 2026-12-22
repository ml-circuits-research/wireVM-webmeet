// Verify the world class boundary independently of any training labels.
import {assert,root,read,join,hash,audit} from '../profile31/common.mjs'
import {opened} from '../profile31/feature.mjs'
import {openModel} from '../../../models/common/release.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
import {policyConfig} from '../../../models/profiling/interview/policy-config.mjs'
import {policy} from '../arms.mjs'
import {request} from '../../../wireVMTools/common/inference.mjs'
import {initial,start} from '../../../wireVMTools/diagram/scene.mjs'
import {hasher} from '../../../models/common/encoder.mjs'
import {presentClasses} from '../../../models/common/world-operations.mjs'

const {runtime}=await openModel(process.argv[2],{weights:false,observer:'typed'})
runtime.inputCondition='input1'
const available=[...policyConfig.bank]
const active=await policy(runtime,'frozen',available)
const cfg=active.lib.config
const pair=hasher(cfg.bins)
const origins=['state','input','execution','public'].map(k=>pair('source',k)[2])
assert.equal(new Set(origins).size,origins.length)
const {result}=await read(join(root('train'),'replies.json'))
const {records}=await read(join(root('train'),'syntax.json'))
const {decisions}=await read(join(audit,'toolVSS-packed.json'))
const rows=[]
function classes(s,syntax){
  const {enc}=request(active,s,sentences(syntax))
  return presentClasses(enc.types,cfg.public.length,enc.worldCount,cfg.classes.length)
}
try{
  for(const [i,d] of decisions.entries()){
    const r=result[i],t=records[i]
    assert(r.key===d.key&&r.key===t.key&&r.hash===t.input)
    if(!d.accepted)continue
    const state=opened(active.interview,available,r)
    const live=classes(state,t.syntax)
    const empty=classes(start(initial([])),t.syntax)
    if(!r.axis)assert.deepEqual(live,empty)
    rows.push({key:r.key,live,empty})
  }
  assert.equal(rows.length,345)
  console.log(JSON.stringify({rows,origins,height:cfg.classes.length,width:cfg.ops.length,
    contract:hash([cfg.classes,cfg.ops]),menu:cfg.dataset}))
}finally{await runtime.lib.close()}
