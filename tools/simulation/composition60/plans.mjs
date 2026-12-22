// Training and writer-transfer parents are allocated before any prose is supplied.
// Every slot is enumerated. Each operation must work alone and in the full transaction.
import assert from 'node:assert/strict'
import {gzipSync} from 'node:zlib'
import {writeFileSync,readFileSync,mkdirSync} from 'node:fs'
import {join} from 'node:path'
import {openModel} from '../../../models/common/release.mjs'
import {initial,start,dimensions} from '../../../wireVMTools/diagram/scene.mjs'
import {begin} from '../../../wireVMTools/common/vm.mjs'
import {get,all} from '../../../wireVMTools/common/wires.mjs'
import {labelPool,tool,withValue} from '../drawPlans38/world.mjs'
import {rng,shuffled,literal,digest} from '../backward31/core.mjs'

const dir=process.argv[2]
mkdirSync(dir,{recursive:true})
const actions=['colour','size','shape','rename','node','arrow']
const board=new URL('../../../../sop-llm-dataset/worlds/diagram/editor/',import.meta.url)
const text=name=>readFileSync(new URL(name,board),'utf8')
const values=k=>text('catalog.sop').split('\n').filter(x=>x.includes('category="'+k+'"')).map(x=>x.split('name="')[1].split('"')[0])
const vocab={shape:values('primitives'),size:values('scale'),colour:text('palette.csv').trim().split('\n').slice(1).map(s=>s.split(',')[0].split('.').at(-1))}
const {runtime}=await openModel('wireVSS',{weights:false,observer:'typed'})
const rows=[],errors=[]
const choose=(r,a)=>a[r(a.length)]
function instance(split,sequence,attempt){
  const parent='compose60-'+digest([split,sequence]).slice(0,18)
  const random=rng(parent+'-'+attempt),used=new Set()
  function name(){
    for(;;){
      const v=choose(random,labelPool)
      const parts=v.split(/(?=[A-Z])/u)
      const options=[v,v.replace(/([a-z])([A-Z])/u,'$1 $2'),v.toLowerCase(),v.slice(0,3).toUpperCase()+(10+random(90)),parts.join('-'),parts.join(' ')]
      const s=choose(random,options)
      if(!used.has(s.toLowerCase())){used.add(s.toLowerCase());return s}
    }
  }
  const needed=sequence.reduce((n,x)=>n+(x==='arrow'?2:x==='node'?0:1),0)
  const count=choose(random,[4,5,6,8,10,12,16,20].filter(x=>x>=needed))
  const scene=initial(Array.from({length:count},()=>[name(),choose(random,vocab.colour)]))
  for(const o of scene.objects){
    o.shape=choose(random,vocab.shape)
    o.size=choose(random,vocab.size)
  }
  const pitch=Math.max(...scene.objects.map(o=>dimensions(runtime.host,o)[0]))+160
  scene.layout.manual=true
  for(const [i,o] of scene.objects.entries())o.x=i*pitch
  const pool=shuffled(scene.objects,random)
  const intents=sequence.map(action=>{
    const objects=pool.splice(0,action==='arrow'?2:action==='node'?0:1)
    const hints=objects.map(o=>({status:'found',objects:[o.id],phrase:o.label}))
    const calls=hints.map(h=>tool('find',{query:literal(h.phrase)}))
    const intent={action}
    if(action==='arrow')calls.push(tool('arrow',{from:objects[0].id,to:objects[1].id}))
    else if(action==='node'||action==='rename'){
      intent.value=name()
      calls.push(tool(action,{...(objects.length?{target:objects[0].id}:{}),name:literal(intent.value)}))
    }else{
      intent.value=choose(random,vocab[action].filter(x=>x!==objects[0][action]))
      calls.push(tool('set',{target:objects[0].id,property:'p.'+action,value:literal(intent.value)}))
    }
    return {intent,hints,calls}
  })
  const run=(items,lookup)=>{
    const values=new Set(items.flatMap(t=>[...t.hints.map(h=>h.phrase),t.intent.value].filter(Boolean)))
    const tx=begin(runtime.host,runtime.parse,start(scene),[],[...values].map(withValue))
    for(const item of items){
      let pos=0
      for(const call of item.calls){
        const find=call.type==='tool.draw-find'
        if(find&&!lookup)continue
        const ws=tx.step(call)
        if(find){
          const answer=ws.find(w=>w.type==='draw.outcome')
          assert.equal(get(answer,'status'),'found')
          assert(!get(answer,'guessed'))
          assert.deepEqual(all(answer,'object'),item.hints[pos++].objects)
        }
      }
    }
    const {session}=tx.finish()
    assert(!session.pending)
    assert.notDeepEqual(session.scene.objects,scene.objects)
    return session.scene
  }
  for(const t of intents)assert.deepEqual(run([t],true),run([t],false))
  const result=run(intents,true)
  assert.deepEqual(result,run(intents,false))
  return {id:parent,parent,split,scene,focus:'',intents,calls:intents.flatMap(t=>t.calls),effect:digest(result)}
}
function enumerate(prefix){
  for(const op of actions){
    const seq=[...prefix,op]
    for(const split of ['train','writer-transfer']){
      for(let i=0;;i++){
        try{rows.push(instance(split,seq,i));break}
        catch(e){
          errors.push({split,seq,attempt:i,error:e.message.slice(0,160)})
          if(i>=4)throw e
        }
      }
    }
    if(seq.length<4)enumerate(seq)
  }
}
try{enumerate([])}finally{
  await runtime.lib.close()
  writeFileSync(join(dir,'failures.json'),JSON.stringify(errors,null,2)+'\n',{flag:'wx'})
}
const n=actions.length
assert.equal(new Set(rows.map(r=>r.id)).size,2*(n+n**2+n**3+n**4))
const raw=rows.map(r=>JSON.stringify(r)+'\n').join('')
writeFileSync(join(dir,'plans.jsonl.gz'),gzipSync(raw),{flag:'wx'})
const coverage={parents:rows.length,actions,eachSplit:[n,n**2,n**3,n**4],failures:errors.length,sha256:digest(raw)}
writeFileSync(join(dir,'coverage.json'),JSON.stringify(coverage,null,2)+'\n',{flag:'wx'})
console.log(coverage)
