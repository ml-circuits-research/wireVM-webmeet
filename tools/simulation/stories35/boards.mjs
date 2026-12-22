import assert from 'node:assert/strict'
import {openModel} from '../../../models/common/release.mjs'
import {load,put,mk,digest,rng,shuffled,render,call,nodes,empty,execute,target} from '../backward31/core.mjs'
const origin='subscription/concepts/',folder='subscription/stories/'
const check=process.argv.includes('--check'),smoke=process.argv.includes('--pilot')
const shades=['blue','teal','orange','green','red','purple','yellow','pink','gold','brown','cyan','navy']
const forms=['circle','diamond','triangle','square','star','cloud','hexagon','document','ellipse']
const {runtime}=await openModel('wireVSS',{weights:false})
function goals(id,scenario,index){
  const {stages,branch,renamed,context}=scenario
  assert.equal(stages.length,5)
  const labels=[...stages,branch,renamed]
  assert.equal(new Set(labels.map(s=>s.toLowerCase())).size,7)
  const random=rng(id)
  const colours=shuffled(shades,random),shapes=shuffled(forms,random)
  const length=3+index%3
  const consecutive=Array.from({length:length-1},(_,i)=>[i,'arrow',i+1])
  const opening=stages.slice(0,length).map(s=>[-1,'add',s]).concat(consecutive)
  const focus=1+random(length-2)
  const update=[ [focus,'shape',shapes[0]],[focus,'colour',colours[0]] ]
  const rest=stages.slice(length).flatMap((s,i)=>[[-1,'add',s],[length+i-1,'arrow',length+i]])
  const detour=[[-1,'add',branch],[focus,'arrow',5],[5,'arrow',index%2?focus:focus+1]]
  const revision=[[0,'rename',renamed],[4,'shape',shapes[1]]]
  const highlight=[[5,'colour',colours[1]],[5,'size',index%2?'large':'small']]
  const contrast=[[4,'colour',colours[2]],[0,'shape',shapes[2]],[0,'colour',colours[3]]]
  const follow=[[focus,'size',index%2?'small':'large']]
  const steps=[opening]
  if(index%2===0)steps.push(update)
  if(rest.length)steps.push(rest)
  if(index%2!==0)steps.push(update)
  if(index%3===0)steps.push(follow)
  if(index%4===0)steps.push(revision,detour,highlight,contrast)
  else if(index%4===1)steps.push(detour,revision,contrast,highlight)
  else if(index%4===2)steps.push(detour,highlight,revision,contrast)
  else steps.push(revision,contrast,detour,highlight)
  if(index%5===1)steps.push([[0,'size','large'],[4,'size','small']])
  if(index%5===2||index%5===3)steps.push([[5,'shape',shapes[3]]])
  const turns=[]
  let scene=empty()
  for(const edits of steps){
    let expected=scene
    const calls=[],values=[]
    for(const [j,property,value] of edits){
      const objects=nodes(expected)
      calls.push(call(objects[j],property,property==='arrow'?objects[value]:value))
      if(!['arrow','size'].includes(property))values.push(value)
      expected=target(expected,[[j,property,value]])
    }
    const result=execute(runtime,scene,calls,values)
    assert.deepEqual(result.session.scene,expected)
    assert(!result.session.pending)
    turns.push({id:id+'-'+turns.length,scene,calls,goal:expected})
    scene=result.session.scene
  }
  assert(turns.length>=6&&turns.length<=10)
  return {id,split:'train',context,turns}
}
const records=[],failures=[],packets=[]
const brief='Act as the person in the context, writing to a whiteboard assistant in English. Each storyboard starts with an empty board. Write ONE user request to get from each picture to the next, continuing the same conversation, following the exact frame order. Frames show every node as name/colour/shape/size in display order, plus all directed arrows as [source,destination]. A new node is grey rounded medium by default. Ask only for the changes, and mention every change in the frame, including all arrow directions. For creations give the exact labels in their new order. A changed label at the same position is a rename. Keep exact spelling of labels, colours and shapes. Do not give lists of primitive instructions, coordinates, or labels like Step 1. Make a coherent story about why the workflow needs these changes. The first message should explain the situation and describe the whole initial flow naturally in several sentences. Alternate detailed multi-sentence requests with terse follow-ups, sometimes using pronouns when uniquely clear from earlier turns. Sound like real colleagues refining the drawing, with idiomatic language and occasional corrections. Do not invent the assistant replies. Return {"messages":[{"key":0,"requests":["first message","second message","..."]}]} with exactly as many user messages as frames. No markdown.'
try{
  mk(folder)
  for(const part of load(origin+'inputs.jsonl').slice(0,smoke?1:undefined)){
    const writer=load(origin+'part-'+part.i+'.jsonl')[0]
    assert.equal(writer.request,digest(part.body))
    for(const [j,id] of part.ids.entries()){
      try{
        const record=goals(id,writer.output[j],part.i*part.ids.length+j)
        records.push(record)
        const content=JSON.stringify({context:record.context,frames:record.turns.map(t=>render(t.goal))})
        packets.push({i:packets.length,ids:[id],body:{system:brief,messages:[{role:'user',content}]}})
      }catch(e){failures.push({id,error:String(e.message).slice(0,440)})}
    }
  }
  console.log(records.length,records.reduce((n,r)=>n+r.turns.length,0),failures.length,failures[0])
  if(!smoke){
    assert(records.length)
    for(const [p,r] of [['boards.jsonl',records],['inputs.jsonl',packets],['plan.json',[{count:records.length,failures}]]]){
      if(check)assert.deepEqual(load(folder+p),r)
      else put(folder+p,r)
    }
  }
}finally{await runtime.lib.close()}
