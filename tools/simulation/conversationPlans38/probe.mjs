// Contract inspection only. No learned policy or visitor messages.
import {openModel} from '../../../models/common/release.mjs'
import {policyConfig} from '../../../models/profiling/interview/policy-config.mjs'
import {policy} from '../arms.mjs'
import {request} from '../../../wireVMTools/common/inference.mjs'
import {start} from '../../../wireVMTools/diagram/scene.mjs'
import {serialize} from '../../../wireVMTools/common/wires.mjs'
import {empty} from '../backward31/core.mjs'
import {readReply,closeReader} from '../exchanges/reader.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
const {runtime}=await openModel('wireVSS',{weights:false,observer:'typed'})
try{
 runtime.inputCondition='input4'
 const bank=[...policyConfig.bank]
 const active=await policy(runtime,'frozen',bank)
 const cfg=active.lib.config
 console.log('axes',bank.map(b=>typeof b==='string'?b:b.id))
 console.log('issues',active.host.book.issue)
 console.log('fields',cfg.public.filter(w=>['knowledge.field','frames.act'].includes(w.type)).map(serialize))
 console.log('actions',cfg.public.filter(w=>['profile.status','profile.action'].includes(w.type)).map(serialize))
 console.log('catalog',Object.keys(active.lib))
 const tx=request(active,start(empty()),sentences(await readReply('France')))
 console.log('user',tx.inputWires.map(serialize))
 console.log('markers',tx.markers.map(serialize).slice(0,7))
 console.log('knowledge',JSON.stringify(cfg.ops.slice(64)))
 await tx.step({type:'tool.knowledge-find',args:{query:'literal.France',source:'knowledge.places'}})
 console.log('batch',tx.observations.slice(0,4).map(serialize))
 await tx.step({type:'tool.knowledge-get',args:{batch:'batch.t1',field:'kb.capital',direction:'direction.out'}})
 console.log('response',tx.finish().response)
}finally{await closeReader();await runtime.lib.close()}
