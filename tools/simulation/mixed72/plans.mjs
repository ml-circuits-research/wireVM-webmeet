// Prepare the live question and drawing task before exposing either to a writer.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {gunzipSync,gzipSync} from 'node:zlib'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {file,digest,literal,rng,shuffled} from '../backward31/core.mjs'
import {openModel} from '../../../models/common/release.mjs'
import {initial,start,dimensions} from '../../../wireVMTools/diagram/scene.mjs'
import {begin} from '../../../wireVMTools/common/vm.mjs'
import {get,all} from '../../../wireVMTools/common/wires.mjs'
import {tool,withValue,labelPool} from '../drawPlans38/world.mjs'
import {suite,opening,close,score,ask,contract} from '../conversationPlans38/run.mjs'

const out=process.argv[2]
mkdirSync(out,{recursive:true})
const {runtime}=await openModel('wireVSS',{weights:false,observer:'typed'})
const actual=await suite()
const groups=new Map()
try{
  for(const question of contract.bank){
    const axis=question.id
    const id='mixed72-question-'+axis
    const doc=await actual.run({id,parent:id,axis,kind:'opening',question:question.question,steps:[opening(id)]})
    assert(doc.accepted,doc.failure?.error)
    const t=doc.turns[0]
    assert.equal(t.reply,question.question)
    assert(t.replySyntax&&t.exchange.reply.length&&t.calls.length===1)
    groups.set(axis,{...question,opening:{say:t.say,syntax:t.syntax,calls:t.calls,reply:t.reply,replySyntax:t.replySyntax}})
  }
}finally{await actual.close()}
const labelsRaw=gunzipSync(readFileSync(file('../lookup41/plans45.jsonl.gz'))).toString()
const labels=new Set(labelPool)
for(const row of labelsRaw.trimEnd().split('\n').map(JSON.parse)){
  assert.equal(row.split,'train')
  for(const o of row.scene.objects)if(o.label)labels.add(o.label)
}
const pool=shuffled([...labels],rng('mixed72-labels'))
const board=new URL('../../../../sop-llm-dataset/worlds/diagram/editor/',import.meta.url)
const read=name=>readFileSync(new URL(name,board),'utf8')
const categories=k=>read('catalog.sop').split('\n').filter(s=>s.includes('category="'+k+'"')).map(s=>s.split('name="')[1].split('"')[0])
const vocab={shape:categories('primitives'),size:categories('scale'),colour:read('palette.csv').trimEnd().split('\n').slice(1).map(s=>s.split(',')[0].split('.').at(-1))}
const actions=['colour','size','shape','rename','node','arrow']
const order=['reply first','drawing first','split the personal answer around the drawing','weave the two together']
const errors=[],records=[]
const occurrences={}
const build=(id,split,sequence,attempt)=>{
  const rand=rng(id+'-'+attempt),pick=arr=>arr[rand(arr.length)],used=new Set()
  const name=()=>{
    for(;;){
      const label=pick(pool)
      if(!used.has(label.toLowerCase())){used.add(label.toLowerCase());return label}
    }
  }
  const scene=initial(Array.from({length:pick([4,5,6,7,9,12])},()=>[name(),pick(vocab.colour)]))
  for(const o of scene.objects){o.shape=pick(vocab.shape);o.size=pick(vocab.size)}
  const pitch=Math.max(...scene.objects.map(o=>dimensions(runtime.host,o)[0]))+240
  const cols=pick([2,3,4,6])
  scene.layout.manual=true
  for(const [i,o] of shuffled(scene.objects,rand).entries()){
    o.x=(i%cols)*pitch
    o.y=Math.floor(i/cols)*700
  }
  const remaining=shuffled(scene.objects,rand)
  const intents=sequence.map(action=>{
    const objects=remaining.splice(0,action==='arrow'?2:action==='node'?0:1)
    const hints=objects.map(o=>({status:'found',objects:[o.id],phrase:o.label}))
    const calls=hints.map(h=>tool('find',{query:literal(h.phrase)}))
    const intent={action}
    if(action==='arrow')calls.push(tool('arrow',{from:objects[0].id,to:objects[1].id}))
    else if(action==='node'||action==='rename'){
      intent.value=name()
      calls.push(tool(action,{...(objects.length?{target:objects[0].id}:{}),name:literal(intent.value)}))
    }else{
      intent.value=pick(vocab[action].filter(v=>v!==objects[0][action]))
      calls.push(tool('set',{target:objects[0].id,property:'p.'+action,value:literal(intent.value)}))
    }
    return {intent,hints,calls}
  })
  const run=(items,find)=>{
    const values=new Set(items.flatMap(t=>[...t.hints.map(h=>h.phrase),t.intent.value].filter(Boolean)))
    const tx=begin(runtime.host,runtime.parse,start(scene),[],[...values].map(withValue))
    for(const t of items){
      let i=0
      for(const c of t.calls){
        const lookup=c.type==='tool.draw-find'
        if(!find&&lookup)continue
        const ws=tx.step(c)
        if(lookup){
          const w=ws.find(w=>w.type==='draw.outcome')
          assert.equal(get(w,'status'),'found')
          assert(!get(w,'guessed'))
          assert.deepEqual(all(w,'object'),t.hints[i++].objects)
        }
      }
    }
    const {session}=tx.finish()
    assert(!session.pending)
    assert.notDeepEqual(session.scene.objects,scene.objects)
    return session.scene
  }
  for(const g of intents)assert.deepEqual(run([g],true),run([g],false))
  const after=run(intents,true)
  assert.deepEqual(after,run(intents,false))
  return {scene,intents,effect:digest(after)}
}
try{
  for(const [idx,profile] of contract.profiles.entries()){
    const {axis,method,score:n}=profile
    for(const [j,action] of actions.entries()){
      const next=actions[(j+idx+Math.floor(idx/6))%actions.length]
      for(const sequence of [[action],...method==='infer'?[[action,next]]:[]]){
        for(const split of ['train','writer-transfer']){
          if(split==='writer-transfer'&&n!==1+(Math.floor(idx/10)+j+sequence.length)%5)continue
          const id='mixed72-'+digest([split,profile.id,sequence]).slice(0,18)
          const layout=order[(Math.floor(idx/2)+j+sequence.length+(method==='infer'?0:1))%order.length]
          let task
          for(let attempt=0;!task;attempt++){
            try{task=build(id,split,sequence,attempt)}
            catch(e){errors.push({id,attempt,error:e.message});if(attempt>=9)throw e}
          }
          const edits=task.intents.flatMap(g=>g.calls)
          const answer=[close(),score(method,axis,n)]
          const calls=layout==='drawing first'?[...edits,...answer,ask()]:[...answer,...edits,ask()]
          const key=[split,method,sequence.length].join('/')
          occurrences[key]=(occurrences[key]??0)+1
          records.push({id,parent:id,split,profile,layout,...task,calls})
        }
      }
    }
  }
}finally{await runtime.lib.close()}
assert.equal(new Set(records.map(p=>p.id)).size,records.length)
assert.equal(new Set(records.map(p=>digest(p.scene))).size,records.length)
const rows=records.map(r=>JSON.stringify(r)+'\n').join('')
const evidence={contract:digest(contract),labels:digest(labelsRaw),actions,profiles:contract.profiles.length,
  occurrences,sha256:digest(rows),rejectedConstructions:errors,questions:[...groups.values()]}
writeFileSync(join(out,'plans.jsonl.gz'),gzipSync(rows),{flag:'wx'})
writeFileSync(join(out,'allocation.json'),JSON.stringify(evidence,null,2)+'\n',{flag:'wx'})
console.log(records.length,occurrences,errors.length)
