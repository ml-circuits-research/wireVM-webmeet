// Training rows for ordinary drawing requests. The frame fixes the nodes and
// links before a label is filled in. Each request is replayed in the real
// editor twice: whole, and in the parts the released chat would execute.
// Names must be reachable as exact values in the current reading, otherwise
// the row is dropped and counted.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,appendFileSync,rmSync,existsSync} from 'node:fs'
import {openModel} from '../../../models/common/release.mjs'
import {withAcknowledgement} from '../../../wireVMTools/misc/acknowledgement.mjs'
import {policy} from '../arms.mjs'
import {aligned,readReply,close} from '../contrasts74/reader.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
import {request} from '../../../wireVMTools/common/inference.mjs'
import {get,all,serialize} from '../../../wireVMTools/common/wires.mjs'
import {wireTarget} from '../../../wireVMTools/common/policy-contract.mjs'
import {initial,start} from '../../../wireVMTools/diagram/scene.mjs'
import {project} from '../boundary92/project.mjs'
import {digest,rng,shuffled} from '../backward31/core.mjs'

// A request that names links can also be made on a board that already holds
// some or all of its nodes. Then an existing node is looked up, never drawn again.
const creates=/\b(add|create|creat\w*|draw|make|new|put|place|box(es)?|node(s)?|start|show|need|want|have|include|set up|write|give|begin|sketch|build|stick|drop|insert|open|lay)\b/i
const onBoard=(frame,k,r)=>{
  if(k%2===0||!frame.edges.length||frame.board.length||creates.test(frame.text))return frame
  const keep=r(2)?frame.nodes:frame.nodes.filter(()=>r(2))
  return {...frame,board:keep,nodes:frame.nodes.filter(x=>!keep.includes(x)),kind:frame.kind+'-board'}
}
const [framesFile,labelsFile,out,copies='12',lane='0',lanes='1']=process.argv.slice(2)
const load=p=>readFileSync(p,'utf8').trim().split('\n').map(JSON.parse)
const frames=load(framesFile),families=load(labelsFile)
const {runtime}=await openModel('wireVSS',{weights:false,tools:withAcknowledgement,observer:'typed'})
Object.assign(runtime.host,{sourceOrder:true,nominalSpans:true,discussionFocus:true,partialResults:true})
Object.assign(runtime,{inputCondition:'input4',readReply})
const active=await policy(runtime,'frozen')
const counts={}
const tally=k=>{counts[k]=(counts[k]??0)+1}
class Skip extends Error{}
const need=(ok,why)=>{if(!ok)throw new Skip(why)}

async function teach(state,input,goal,row,itFirst){
  const {syntax,sourceOrder}=input
  const tx=request(active,state,sentences(syntax,sourceOrder))
  const value=label=>tx.inputWires.find(w=>w.type==='vm.value'&&get(w,'text')===label)?.id
  const calls=[],found=[],ids=new Map(state.scene.objects.filter(o=>o.kind==='node').map(o=>[o.label,o.id]))
  const known=new Set()
  let serial=state.scene.serial
  for(const label of goal.nodes){
    const name=value(label)
    need(name,'name not reachable')
    calls.push({type:'tool.draw-node',args:{name}})
    ids.set(label,'obj'+(++serial))
    known.add(label)
  }
  for(const [a,b] of goal.edges){
    for(const label of [a,b]){
      if(known.has(label))continue
      need(ids.has(label),'link before its node')
      const query=value(label)??(itFirst?value('it')??value('It'):undefined)
      if(query){calls.push({type:'tool.draw-find',args:{query}});found.push(ids.get(label))}
      known.add(label)
    }
    calls.push({type:'tool.draw-arrow',args:{from:ids.get(a),to:ids.get(b)}})
    serial++
  }
  need(calls.length,'nothing to teach')
  const expectedStart=digest([tx.enc.features,tx.enc.handles]),targets=[]
  let i=0
  const r=await tx.predict({begin:()=>enc=>{
    const call=calls[i++]??null
    targets.push(wireTarget(active.lib.config,enc,call))
    return call
  }})
  need(!r.error&&!r.partial&&!r.interrupted&&!r.session.pending,'editor: '+(r.error||r.interrupted||'partial').split('\n')[0].slice(0,60))
  const lookups=r.observations.filter(w=>w.type==='draw.outcome')
  need(lookups.length===found.length&&lookups.every((w,j)=>get(w,'status')==='found'&&
    all(w,'object').length===1&&all(w,'object')[0]===found[j]),'lookup found something else')
  const name=new Map(r.session.scene.objects.map(o=>[o.id,o.label]))
  const drawn=r.session.scene.objects.filter(o=>o.kind==='edge').slice(-goal.edges.length||Infinity).map(o=>[name.get(o.start),name.get(o.end)])
  assert.deepEqual(drawn,goal.edges)
  const done=await active.remember(r),after=done.session
  return {state:after,row:{...row,syntax,sourceOrder,scene:state.scene,focus:state.focus,expectedStart,calls,
    reply:done.presentation.text,replySyntax:done.replySyntax,after:after.scene,afterDigest:digest(after.scene),
    afterFocus:after.focus,targets}}
}
async function lesson(...args){
  try{return await teach(...args,true)}
  catch(e){if(!(e instanceof Skip)||!e.message.startsWith('lookup'))throw e}
  return teach(...args,false)
}
// Character position of every token, following the reader's source order.
function positions(text,tokens){
  let at=0
  return tokens.map(t=>{
    const i=text.indexOf(t.value,at)
    need(i>=0,'token not aligned')
    at=i+t.value.length
    return i
  })
}
async function example(frame,labels,key,others=[]){
  const fill=s=>s.replace(/\{([A-F])\}/g,(_,k)=>labels[k])
  const text=fill(frame.text),goal={nodes:frame.nodes.map(k=>labels[k]),edges:frame.edges.map(e=>e.map(k=>labels[k]))}
  const say=text[0].toUpperCase()===text[0]||key%4===0?text:text[0].toUpperCase()+text.slice(1)
  const read=await aligned(say)
  const base={say,parent:'starts162-'+frame.id,writer:'opus',split:'train',kind:frame.kind}
  const before=start(initial([...frame.board.map(k=>labels[k]),...others].map(x=>[x,'grey'])))
  const id='starts162-'+frame.id+'-'+key,rows=[]
  try{rows.push((await lesson(before,read,goal,{...base,id:id+'-w',history:[]})).row);tally('whole')}
  catch(e){if(!(e instanceof Skip))throw e;tally('whole: '+e.message);return rows}
  const parts=project([sentences(read.syntax,read.sourceOrder)[0]]).parts
  if(parts.length<2)return rows
  try{
    const flat=parts.map(p=>p.flatMap(u=>u.sourceOrder))
    const where=positions(say,flat.flat())
    const ranges=flat.map((p,i)=>{const n=flat.slice(0,i).flat().length;return [where[n],n+p.length<where.length?where[n+p.length]:Infinity]})
    const part=i=>ranges.findIndex(([a,b])=>i>=a&&i<b)
    const goals=parts.map(()=>({nodes:[],edges:[]}))
    for(const label of goal.nodes){
      const i=say.toLowerCase().indexOf(label.toLowerCase())
      need(i>=0&&part(i)>=0,'node not placed')
      goals[part(i)].nodes.push(label)
    }
    let at=0
    for(const s of frame.segments){
      const words=fill(s.text),a=at,b=at+words.length
      at=b
      const touched=new Set(where.filter(i=>i>=a&&i<b).map(part))
      if(!s.edges.length)continue
      need(touched.size===1,'a linking clause is cut')
      goals[[...touched][0]].edges.push(...s.edges.map(e=>e.map(k=>labels[k])))
    }
    let state=before
    const history=[],made=[]
    for(const [i,p] of parts.entries()){
      if(!goals[i].nodes.length&&!goals[i].edges.length){need(i,'opening part without a task');tally('part without a task');break}
      const input={syntax:p.map(u=>u.map(serialize).join('\n')).join(' || '),sourceOrder:p.length>1?p.map(u=>u.sourceOrder):p[0].sourceOrder}
      const same=x=>digest([request(active,state,x).enc.features])
      assert.equal(same(sentences(input.syntax,input.sourceOrder)),same(p),'part encoding differs from the chat')
      const r=await lesson(state,input,goals[i],{...base,kind:base.kind+'-part',id:id+'-p'+i,history:structuredClone(history)})
      made.push(r.row)
      const {history:_,targets:__,...past}=r.row
      history.push(past)
      state=r.state
    }
    tally('split')
    rows.push(...made)
  }catch(e){if(!(e instanceof Skip))throw e;tally('split: '+e.message)}
  return rows
}
if(existsSync(out))throw Error('Output exists')
let n=0
for(const [f,frame] of frames.entries()){
  if(f%+lanes!==+lane||frame.kind==='none')continue
  for(let k=0;k<+copies;k++){
    const r=rng('starts162/'+frame.id+'/'+k)
    const shown=onBoard(frame,k,r),slots=[...shown.board,...shown.nodes],pool=[]
    // One label inside another has two readings in the same message.
    for(const label of shuffled(families[r(families.length)].labels,r)){
      const low=label.toLowerCase()
      if(!pool.some(x=>x.toLowerCase().includes(low)||low.includes(x.toLowerCase())))pool.push(label)
    }
    if(pool.length<slots.length){tally('family too small');continue}
    const lower=r(4)===0
    const labels=Object.fromEntries(slots.map((s,i)=>[s,lower?pool[i].toLowerCase():pool[i]]))
    // Unrelated neighbours, on every other board that is not blank.
    const others=shown.board.length&&r(2)?pool.slice(slots.length,slots.length+1+r(4)):[]
    let rows
    try{rows=await example(shown,labels,k,others)}
    catch(e){if(/Rejected reading/.test(e.message)){tally('unread');continue}throw Error(frame.id+': '+e.stack)}
    if(rows.length)appendFileSync(out,rows.map(x=>JSON.stringify(x)).join('\n')+'\n')
    n+=rows.length
  }
}
console.log(JSON.stringify({rows:n,counts},null,1))
await runtime.lib.close();await close()
