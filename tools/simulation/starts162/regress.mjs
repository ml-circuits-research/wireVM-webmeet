// Edits on a prepared board: 300 known development requests, original grader.
import {writeFileSync} from 'node:fs'
import {loadCandidate} from '../load.mjs'
import {configure} from '../shared93/variants.mjs'
import {projector} from './cutter.mjs'
import {installCircuits} from '../../../models/common/circuit-policy.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
import {aligned,close} from '../contrasts74/reader.mjs'
import {start} from '../../../wireVMTools/diagram/scene.mjs'
import {board,grade} from '../../../../nlu-demo/benchmarks/webmeet/scripts/context/clutter.mjs'
import {pickCases,pickConditions} from '../../../../nlu-demo/benchmarks/webmeet/scripts/context/clutter-meta.mjs'
const [stem,,out,mode,lane,lanes]=process.argv.slice(2)
const {model,runtime}=await loadCandidate('wireVSS',stem,undefined,undefined,{reusePrefix:false,circuits:false})
await configure('place111',model,runtime)
// The archive names its version of execution; the loader has set the tools, the encoder and nothing is set here.
// How a message is divided before the policy sees it. split: the learned splitter of the version of execution.
// released: the learned splitter of the page of 23 December. components and linked: the two symbolic divisions of
// the syntax graph. whole: no division, the policy gets the message at once.
if(mode==='split')installCircuits(model,projector(runtime.execution))
else if(mode==='released')installCircuits(model,projector(1))
else if(mode==='components')installCircuits(model)
else if(mode==='linked')installCircuits(model,undefined,{link:true})
else if(mode!=='whole')throw Error('Unknown division '+mode)
const [size]=pickConditions('short'),totals={},rows=[]
for(const c of pickCases(lane+'/'+lanes)){
  const scene=board({id:c.id,labels:c.labels},size)
  let pass=false,after=scene,error,calls
  try{
    const x=await aligned(c.say),r=await model.run(runtime,start(scene),sentences(x.syntax,x.sourceOrder))
    after=r.session.scene;error=r.error;calls=r.calls
    pass=!r.error&&!r.session.pending&&grade(runtime.host,scene,after,c.expected).matches
  }catch(e){error=e.message}
  // The same drawing judged by its steps: each requested change, and everything that changed without being asked.
  const was=new Map(scene.objects.map(o=>[o.id,o])),now=new Map(after.objects.map(o=>[o.id,o])),byName=new Map(scene.objects.map(o=>[o.label,o]))
  const sizes=Object.keys(runtime.host.book.scale),asked=new Set(),links=new Set()
  let done=0,ignored=0,wrong=0
  for(const {op,target,value} of c.expected){
    const item=byName.get(target),o=now.get(item.id)
    if(op==='connect'){
      const end=byName.get(value).id,edge=after.objects.find(e=>e.kind==='edge'&&!was.has(e.id)&&e.start===item.id&&e.end===end)
      if(edge){done++;links.add(edge.id)}else ignored++
      continue
    }
    const field=op==='rename'?'label':op==='grow'||op==='shrink'?'size':op
    const want=op==='shape'?runtime.host.book.shape[value]:field==='size'?sizes[sizes.indexOf(item.size)+(op==='grow'?1:-1)]:value
    asked.add(item.id+'/'+field)
    if(!o)continue
    if(o[field]===want)done++;else if(o[field]===item[field])ignored++;else wrong++
  }
  for(const [id,o] of was){
    const n=now.get(id)
    if(!n){wrong++;continue}
    for(const field of ['label','colour','shape','size','start','end'])if(n[field]!==o[field]&&!asked.has(id+'/'+field))wrong++
  }
  for(const [id] of now)if(!was.has(id)&&!links.has(id))wrong++
  const added=after.objects.length-scene.objects.length
  const m={requests:1,exact:+pass,extraObject:+(added>(c.group==='connect'?1:0)),lostObject:+(added<0),done,ignored,wrong}
  for(const g of [c.group,'ALL'])for(const k in m)(totals[g]??={})[k]=(totals[g][k]??0)+m[k]
  rows.push({id:c.id,...m,error,calls})
}
writeFileSync(out,JSON.stringify({stem,mode,totals,rows}),{flag:'wx'})
await model.close?.();await runtime.lib.close();await close()
