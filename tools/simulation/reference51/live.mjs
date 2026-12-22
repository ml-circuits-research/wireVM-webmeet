// Structural probes only. These declared calls are fixtures, never policy predictions.
import assert from 'node:assert/strict'
import {openModel} from '../../../models/common/release.mjs'
import {hasher} from '../../../models/common/encoder.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
import {request} from '../../../wireVMTools/common/inference.mjs'
import {initial,start} from '../../../wireVMTools/diagram/scene.mjs'
import {readReply,closeReader,readerHash} from '../exchanges/reader.mjs'
import {policy} from '../arms.mjs'
import {writeFileSync} from 'node:fs'
const dir='tests/lineage/simulation/reference51/'
const {runtime}=await openModel('wireVSS',{weights:false,observer:'typed'})
runtime.inputCondition='input4'
const a=await policy(runtime,'frozen')
const schemaNames=new Set([...a.lib.config.classes,...Object.keys(a.lib.profile.fields),
  'draw.layout','draw.focus','draw.pending','draw.history','draw.bar','draw.view'])
const types={},probes={}
const pair=hasher(a.lib.config.bins)
const remember=name=>{
  if(!name)return
  const [r,v]=pair('type',name)
  assert(!types[v]||types[v]===name)
  types[v]=name
  return r
}
for(const name of schemaNames)remember(name)
const op=(name,args)=>({type:'tool.'+name,args})
const question=op('profile-ask',{action:'action.continue'})
const inspect=async(name,state,source,calls=[])=>{
  let session=state, published=[]
  if(calls.length){
    const tx=request(a,state,sentences(await readReply(source)))
    for(const c of calls)await tx.step(c)
    published=tx.observations.map(w=>w.type)
    session=(await a.remember({...tx.finish(),calls,observations:tx.observations})).session
  }
  const tx=request(a,session,sentences(await readReply('What comes next?')))
  const world=tx.enc.features.slice(0,tx.enc.context.world).map(f=>types[f[0][1]])
  assert(world.every(Boolean))
  probes[name]={source,calls,published,world,context:tx.enc.context}
  return session
}
try{
  const empty=await inspect('empty',start(initial([])))
  const board=await inspect('nodes',start(initial([['Bridge','green'],['Mill','blue']])))
  await inspect('selection',board,'Select Bridge.',[op('draw-select',{target:'obj1'})])
  const edited=await inspect('edit',board,'Make Bridge red.',[op('draw-set',{target:'obj1',property:'p.colour',value:'literal.red'})])
  await inspect('undo',edited,'Undo.',[op('draw-undo',{revision:'rev'})])
  await inspect('lookup',board,'Find Bridge.',[op('draw-find',{query:'literal.Bridge'})])
  const opened=await inspect('question',empty,'Can we get to know each other?',[question])
  const q=opened.interview.select('profile.question')[0]
  const axis=q.slots.find(([key])=>key==='axis')[2]
  await inspect('answer',opened,'I make time for it every week.',[
    op('profile-close',{question:q.id,status:'status.answered'}),
    op('profile-infer',{axis,score:'score.2'}),question])
  writeFileSync(dir+'live.json',JSON.stringify({readerHash,role:remember('draw.revision'),types,probes},null,2)+'\n')
}finally{await a.lib.close();await closeReader()}
