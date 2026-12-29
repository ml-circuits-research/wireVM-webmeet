// Training rows for ordinary drawing requests. The frame fixes the nodes and
// links before a label is filled in. Each request is replayed in the real
// editor twice: whole, and in the parts the released chat would execute.
// Names must be reachable as exact values in the current reading, otherwise
// the row is dropped and counted.
import {isDeepStrictEqual} from 'node:util'
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,appendFileSync,rmSync,existsSync} from 'node:fs'
import {openModel} from '../../../models/common/release.mjs'
import {withCourtesy} from '../../../wireVMTools/misc/acknowledgement.mjs'
import {profile} from '../../../wireVMTools/profiling/index.mjs'
import {policy} from '../arms.mjs'
import {aligned,readReply,close} from '../contrasts74/reader.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
import {chunkProjector} from '../../../wireVMTools/common/chunker-input.mjs'
import {request} from '../../../wireVMTools/common/inference.mjs'
import {get,all,serialize} from '../../../wireVMTools/common/wires.mjs'
import {wireTarget,allowedPointer} from '../../../wireVMTools/common/policy-contract.mjs'
import {initial,start,add} from '../../../wireVMTools/diagram/scene.mjs'
import {execution,encoder as encoderOf} from '../execution.mjs'
import {bound} from '../../../wireVMTools/common/register.mjs'
import registerBook from '../../../wireVMTools/diagram/register-book.mjs'
import lookupBook from '../../../wireVMTools/diagram/lookup-book.mjs'
import referenceBook from '../../../wireVMTools/diagram/reference-book.mjs'
import parameterBook from '../../../wireVMTools/diagram/parameters/book.mjs'
import describedBook from '../../../wireVMTools/diagram/described-book.mjs'
import {requestScope} from '../../../wireVMTools/diagram/parameters/scope.mjs'
import {asksRemoval} from '../../../wireVMTools/diagram/parameters/removal.mjs'
import {quantityOf,countOf} from '../../../wireVMTools/diagram/parameters/quantity.mjs'
import {classify} from '../../../wireVMTools/diagram/parameters/property.mjs'
import {findParameters} from '../../../wireVMTools/diagram/parameters/references.mjs'
import {outOfReach} from '../../../wireVMTools/diagram/parameters/negation.mjs'
import {positions,need,Skip} from './place.mjs'
import {policyConfig} from '../../../models/profiling/interview/policy-config.mjs'
import {withInitialQuestion,withInterviewLog} from '../connections86/context.mjs'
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
const frames=framesFile.split(',').flatMap(load),families=load(labelsFile)
// SKETCH_OVERLAY: segments of earlier conversations that were written as asking for nothing and that tell a story.
// A version that draws what a story tells teaches them as sketches; an earlier version leaves them as written.
// Each line names a conversation, a message and a segment, and the subjects to sketch (see the batch README).
const judged=process.env.SKETCH_OVERLAY?load(process.env.SKETCH_OVERLAY):[]
// TELLER_OVERLAY: segments of the story conversations in which the teller speaks of himself, with the dimensions of
// the profile that its words support and a score for each (see the batch README). They become ["answer",labels]
// on the segment.
const answered=process.env.TELLER_OVERLAY?load(process.env.TELLER_OVERLAY):[]
// COURTESY_OVERLAY: segments of earlier conversations written as asking for nothing that are only a courtesy, with
// the courtesy (see the batch README, courtesy.py). They become ["reply",KIND].
const polite=process.env.COURTESY_OVERLAY?load(process.env.COURTESY_OVERLAY):[]
// The acknowledgement is worded as with the acknowledgement alone; the courtesies are enabled for ["reply",KIND].
const {runtime}=await openModel('wireVSS',{weights:false,tools:withCourtesy,observer:'typed'})
// Rows are built for one version of execution: what is taught is what the tools and the encoder of that version do.
const useChunker=Boolean(process.env.WEBMEET_CHUNKER)
const run=execution(Number(process.env.WEBMEET_EXECUTION??20)),project=useChunker?chunkProjector:run.project
Object.assign(runtime.host,{sourceOrder:true,nominalSpans:true},run.host)
if(useChunker)runtime.host.syntacticChunker=true
if(run.extensions)runtime.host.extensions=true
if(run.setTargets)runtime.host.setTargets=run.setTargets
Object.assign(runtime,{inputCondition:'input4',readReply})
// The order of the questions of the interview is set for each row: the encoder does the same from the row.
const bank=[...policyConfig.bank]
const active=await policy(runtime,'frozen',bank)
encoderOf(run,active.lib.config)
if(run.extensions&&judged.length){
  const byId=new Map(frames.map(f=>[f.id,f]))
  for(const {id,turn,segment,sketch} of judged){
    const piece=byId.get(id)?.turns?.[turn]?.[segment]
    if(!piece||piece.do.length)throw Error('The sketch overlay names a segment that is not there or asks for something: '+id)
    piece.do=sketch.map(subject=>['sketch',subject])
  }
}
if(run.extensions&&answered.length){
  const byId=new Map(frames.map(f=>[f.id,f]))
  for(const {id,turn,segment,labels} of answered){
    const piece=byId.get(id)?.turns?.[turn]?.[segment]
    if(!piece)throw Error('The teller overlay names a segment that is not there: '+id)
    piece.do=[['answer',labels],...piece.do]
  }
}
if(polite.length){
  const byId=new Map(frames.map(f=>[f.id,f]))
  for(const {id,turn,segment,reply} of polite){
    const piece=byId.get(id)?.turns?.[turn]?.[segment]
    if(!piece||piece.do.length)throw Error('The courtesy overlay names a segment that is not there or asks for something: '+id)
    piece.do=[['reply',reply]]
  }
}
const counts={}
const tally=k=>{counts[k]=(counts[k]??0)+1}
const low=s=>s.toLowerCase()

// The taught calls were right and a rule inside the tool changed the result. Keep the case for repair.
function harm(say,calls,r,why){
  if(process.env.HARM)appendFileSync(process.env.HARM,JSON.stringify({say,calls:calls.map(c=>c.type.slice(10)+' '+Object.values(c.args).join(' ')),
    rules:(r.receipts??[]).map(x=>x.resolution).filter(x=>x?.overrode||x?.decision==='ask').map(x=>[x.rule,x.reason,x.hint,x.resolved])})+'\n')
  need(false,why)
}
async function teach(state,input,goal,row,itFirst){
  const {syntax,sourceOrder,chunks}=input
  const tx=request(active,state,sentences(syntax,sourceOrder,chunks))
  // The first word of a sentence is capitalised. The name is still the same.
  const values=tx.inputWires.filter(w=>w.type==='vm.value')
  const value=label=>(values.find(w=>get(w,'text')===label)??values.find(w=>low(get(w,'text')??'')===low(label)))?.id
  const calls=[],found=[],ids=new Map(state.scene.objects.filter(o=>o.kind==='node').map(o=>[low(o.label),o.id]))
  const known=new Set()
  let serial=state.scene.serial
  for(const label of goal.nodes){
    const name=value(label)
    need(name,'name not reachable')
    calls.push({type:'tool.draw-node',args:{name}})
    ids.set(low(label),'obj'+(++serial))
    known.add(label)
  }
  for(const [a,b] of goal.edges){
    for(const label of [a,b]){
      if(known.has(label))continue
      need(ids.has(low(label)),'link before its node')
      const query=value(label)??(itFirst?value('it')??value('It'):undefined)
      if(query){calls.push({type:'tool.draw-find',args:{query}});found.push(ids.get(low(label)))}
      known.add(label)
    }
    calls.push({type:'tool.draw-arrow',args:{from:ids.get(low(a)),to:ids.get(low(b))}})
    serial++
  }
  need(calls.length,'nothing to teach')
  const expectedStart=digest([tx.enc.features,tx.enc.handles]),expectedInput=digest([tx.enc.features]),targets=[]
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
  const name=new Map(r.session.scene.objects.map(o=>[o.id,low(o.label)]))
  const drawn=r.session.scene.objects.filter(o=>o.kind==='edge').slice(-goal.edges.length||Infinity).map(o=>[name.get(o.start),name.get(o.end)])
  const labels=r.session.scene.objects.filter(o=>o.kind==='node').map(o=>low(o.label))
  if(JSON.stringify(drawn)!==JSON.stringify(goal.edges.map(e=>e.map(low)))||goal.nodes.some(n=>!labels.includes(low(n))))
    harm(row.say,calls,r,'tool changed a right call')
  const done=await active.remember(r),after=done.session
  return {state:after,row:{...row,syntax,sourceOrder,...(chunks?{chunks}:{}),scene:state.scene,focus:state.focus,mentions:state.mentions??[],expectedStart,expectedInput,calls,
    reply:done.presentation.text,replySyntax:done.replySyntax,after:after.scene,afterDigest:digest(after.scene),
    afterFocus:after.focus,targets}}
}
async function lesson(...args){
  try{return await teach(...args,true)}
  catch(e){if(!(e instanceof Skip)||!e.message.startsWith('lookup'))throw e}
  return teach(...args,false)
}
async function example(frame,labels,key,others=[]){
  const fill=s=>s.replace(/\{([A-F])\}/g,(_,k)=>labels[k])
  const text=fill(frame.text),goal={nodes:frame.nodes.map(k=>labels[k]),edges:frame.edges.map(e=>e.map(k=>labels[k]))}
  const say=text[0].toUpperCase()===text[0]||key%4===0?text:text[0].toUpperCase()+text.slice(1)
  const read=await aligned(say)
  const base={say,parent:'starts162-'+frame.id,writer:'opus',split:'train',kind:frame.kind}
  const before=start(initial([...frame.board.map(k=>labels[k]),...others].map(x=>[x,'grey'])))
  const id='starts162-'+frame.id+'-'+key,rows=[]
  const idle=g=>!g.nodes.length&&!g.edges.length
  try{rows.push((await (idle(goal)?perform(before,read,[],{...base,id:id+'-w',history:[]}):lesson(before,read,goal,{...base,id:id+'-w',history:[]}))).row);tally('whole')}
  catch(e){if(!(e instanceof Skip))throw e;tally('whole: '+e.message);return rows}
  const parts=project(useChunker?sentences(read.syntax,read.sourceOrder,read.chunks):[sentences(read.syntax,read.sourceOrder)[0]]).parts
  if(parts.length<2)return rows
  try{
    const placed=positions(say,parts.map(p=>p.flatMap(u=>u.sourceOrder))),where=placed.flat()
    const ranges=placed.map((p,i)=>[p[0],placed[i+1]?.[0]??Infinity])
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
      // A part left without a task by the cut is not a remark: "Make me a box" before "and label it Foundry".
      if(idle(goals[i])){need(i,'opening part without a task');tally('part without a task');break}
      const input={syntax:p.map(u=>u.map(serialize).join('\n')).join(' || '),sourceOrder:p.length>1?p.map(u=>u.sourceOrder):p[0].sourceOrder,...(useChunker?{chunks:p.length>1?p.map(u=>u.chunks):p[0].chunks}:{})}
      const same=x=>digest([request(active,state,x).enc.features])
      assert.equal(same(sentences(input.syntax,input.sourceOrder,input.chunks)),same(p),'part encoding differs from the chat')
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

// Conversations: several messages, drawing and editing together.
const remark={type:'tool.dialog-reply',args:{choice:'speech.ack',source:'user'}}
// ["reply",KIND]: a courtesy, answered by the choice of the catalogue whose replies answer it (wireVMTools/misc/courtesy.mjs).
// The catalogue is frozen in the menu of the release, so its choices are what a policy can point at.
const courtesies={greeting:'speech.greet',thanks:'speech.thanks',praise:'speech.enjoy',apology:'speech.patience',complaint:'speech.repair',farewell:'speech.bye'}
// ["fact",FIELD,VALUE] and ["recall",FIELD]: the fields of the profiling tools that a visitor tells of themselves.
const facts=['name','age','city','work','hobby','likes','feeling','goal']
// Said to the assistant beside the drawing: a courtesy, a fact about the visitor, a question about one.
const toAssistant=new Set(['reply','fact','recall','assistant-fact','assistant-recall','confirm'])
const pointing=['it','that','that one','this','this one','both','them','that box','the last one']
// The expressions by which a piece can mean a node without its name: the words of the register, of the lookup
// (what points at the node in focus, order, rank, side, kind, colour, shape, size) and of the reference book.
const entries=section=>Array.isArray(section)?section:typeof section==='object'&&section?Object.keys(section):[]
const expressions=[...new Set([...Object.values(registerBook),...Object.values(referenceBook),
  ...['focus','ordinal','rank','extremum','side','relative','kind','colour','shape','size'].map(k=>lookupBook[k]),pointing]
  .flatMap(entries).map(e=>' '+String(e).toLowerCase()+' '))]
// The words a description of nodes is made of: articles, order, kind, look, side, what is left, what is new.
const opening=new Set([...parameterBook.determiner,...expressions.flatMap(e=>e.trim().split(' ')),...Object.keys(parameterBook.cardinal),
  ...[active.host.ink,active.host.book.shape,active.host.book.scale].flatMap(t=>Object.keys(t).flatMap(k=>k.split(' ')).flatMap(k=>[k,k+'s',k+'es'])),
  ...['head','rest','fresh','alone','itself','none','relative'].flatMap(k=>describedBook[k]),...'with has is its'.split(' ')]
  .filter(k=>!['to','from','at','in','by','a','an'].includes(k)))
const alone=new Set([...'what whatever who whoever where wherever'.split(' '),...Object.keys(registerBook.group),...Object.keys(registerBook.order),'others','cards','blocks','tiles','shapes','nodes','boxes','vertices',
  ...Object.keys(active.host.book.shape).flatMap(k=>[k+'s',k+'es'])])
async function act(state,input,ops,row,mode){
  const {syntax,sourceOrder,chunks}=input
  const told=ops.filter(o=>toAssistant.has(o[0]))
  ops=ops.filter(o=>!toAssistant.has(o[0]))
  const reading=()=>sentences(syntax,sourceOrder,chunks)
  const tx=request(active,state,reading())
  const values=tx.inputWires.filter(w=>w.type==='vm.value'),said=w=>low(get(w,'text')??'')
  const value=label=>(values.find(w=>get(w,'text')===label)??values.find(w=>said(w)===low(label)))?.id
  const before=state.scene.objects,ids=new Map(before.filter(o=>o.kind==='node').map(o=>[low(o.label),o.id]))
  const want=new Map(before.map(o=>[o.id,{...o}])),calls=[],found=[],known=new Set()
  const later=new Set(ops.filter(o=>o[0]==='rename'||o[0]==='delete').flatMap(o=>o.slice(1)))
  // What the virtual machine has in its register for this message, and the nodes the message names itself.
  const register={mentions:(state.mentions??[]).filter(k=>before.some(o=>o.id===k)),focus:state.focus??'',groups:state.namedGroups}
  const namedNow=before.filter(o=>o.kind==='node'&&value(o.label)).map(o=>o.id)
  const asked=new Set(ops.filter(o=>o[0]==='colour'||o[0]==='shape').map(o=>' '+low(o[2])+' '))
  const flatOrder=Array.isArray(sourceOrder?.[0])?sourceOrder.flat():(sourceOrder??[])
  const text=' '+flatOrder.map(p=>low(String(p.value??''))).join(' ')+' '
  const points=expressions.some(e=>!asked.has(e)&&text.includes(e))
  // A deletion is taught only where the message itself says it. "Mentor as well.", "ditto Load Balancer", "Then the
  // node itself." carry over the operation of the message before, which the policy is not shown. Of such messages
  // only the deletions passed this builder, since a colour or a shape has no word in them to point at, and the
  // fits learned to delete at "X as well": 10 to 14 of 160 development cases of two messages lost a node that way
  // (25 December). The sign that the message says it is the one that the tool of the page asks for (removal.mjs): until
  // 26 December, 19:10, a list of its own stood here, and "Lose the middle one" was refused as said without a word.
  if(ops.some(o=>o[0]==='delete'))need(asksRemoval(requestScope(reading())),'deletion said without a word of removing')
  // New nodes come first, as in the rest of the training set, unless a name changes hands here.
  if(!later.size)ops=[...ops.filter(o=>o[0]==='node'),...ops.filter(o=>o[0]!=='node')]
  let serial=state.scene.serial
  // The words of the message that speak of all the nodes: "all nodes", "every node", "everything".
  const everything=values.find(w=>{const t=said(w).split(' ');return t.some(k=>parameterBook.universal.includes(k))&&!t.some(k=>lookupBook.kind[k]==='edge')})
  // The nodes that the operations work on, and what the lookup finds for each value of the message as things stand.
  const worked=new Set(ops.flatMap(o=>o.slice(1)).map(x=>ids.get(low(String(x)))).filter(Boolean))
  // Only the description itself is taught as what to look up, "the second one", and no longer piece of the message
  // that the lookup also understands, "from the second step to the".
  const names=before.filter(o=>o.kind==='node').map(o=>low(o.label))
  const itself=text=>{
    const t=text.split(' '),name=names.find(n=>(' '+text+' ').includes(' '+n+' ')),plain=k=>opening.has(k)||/^\d+$/.test(k)
    // One word alone is a description only where it points: "it", "others", "last", and not "bigger" or "red".
    if(t.length===1&&!pointing.includes(text)&&!alone.has(text))return false
    // "Keep only Kiln": the others are told by what shuts them out. See keptAlone in negation.mjs.
    if(parameterBook.onlyWord.includes(t[0]))return t.length>1
    return plain(t[0])&&(name?true:t.every(k=>plain(k)||k==='of')&&!parameterBook.determiner.includes(t.at(-1))||pointing.includes(text))
  }
  // "Leave only Kiln, delete the rest": the words that say the others themselves go before those that shut them out.
  const shuts=d=>parameterBook.onlyWord.includes(said(values.find(w=>w.id===d.query)).split(' ')[0])
  const taken=[]
  const describing=(fits=itself)=>values.filter(w=>fits(said(w))).map(w=>{
    const context=requestScope(reading())
    context.references=[...known].map(k=>({id:k}))
    context.notes.push(...taken)
    if(state.namedGroups)context.spoken=state.namedGroups.slice(1).flat()
    // What the conversation named before is a row as well: "both", "them", "the other two".
    const mentioned=bound(registerBook,register,get(w,'text'),namedNow)
    if(mentioned){
      const left=outOfReach(context,state.scene,true)
      return {query:w.id,length:said(w).length,objects:mentioned.objects.length>1?mentioned.objects.filter(k=>!left.has(k)):mentioned.objects}
    }
    const r=findParameters(active.host,state.scene,get(w,'text'),state.focus??'',context)
    return {query:w.id,note:context.notes.at(-1),length:said(w).length,objects:r.status==='found'&&!r.guessed?r.objects:[]}
  }).filter(d=>d.objects.length&&d.objects.every(k=>before.some(o=>o.id===k&&o.kind==='node'))).sort((x,y)=>shuts(x)-shuts(y)||y.length-x.length)
  const point=label=>{
    const id=ids.get(low(label))
    need(id,'an object from another part')
    if(known.has(id))return id
    const named=value(label)
    // A node that the message does not name: an expression of the message that the virtual machine resolves from
    // its register to this node, alone or with others (both, them, the other one, the first). One lookup then
    // gives all of them.
    const pointer=!named&&mode?values.map(w=>[w.id,bound(registerBook,register,get(w,'text'),namedNow)]).find(([,b])=>b?.objects.includes(id)):undefined
    if(pointer){
      calls.push({type:'tool.draw-find',args:{query:pointer[0]}});found.push(pointer[1].objects)
      for(const k of pointer[1].objects)known.add(k)
      tally('lookup through the register')
      return id
    }
    // A node that the message does not name, in a message that speaks of all of them ("all nodes", "every node",
    // "everything"): one lookup of those words gives every node, without those the message leaves out. Which
    // nodes that is, is the tool's to say; the message must then work on each of them.
    const every=!named?everything:undefined
    if(every){
      calls.push({type:'tool.draw-find',args:{query:every.id}});found.push('all')
      for(const o of before)if(o.kind==='node')known.add(o.id)
      tally('lookup of all of a kind')
      return id
    }
    // From version 16 the lookup finds nodes by a description, "the last two", "the green one", "the others". The
    // longest words that find this node and no other are taught, or those that find nodes the message all works on.
    if(!named&&active.host.describedLookup){
      const fits=describing(),one=fits.find(d=>d.objects.length===1&&d.objects[0]===id)??
        fits.find(d=>d.objects.length>1&&d.objects.includes(id)&&d.objects.every(k=>worked.has(k)))
      // The policy is not shown the drawing. To point at a node that no lookup found is to guess, and this is what
      // the rows built for version 13 taught wherever a node was described.
      need(one,'no lookup finds the node meant')
      calls.push({type:'tool.draw-find',args:{query:one.query}});found.push(one.objects);taken.push(...one.note?[one.note]:[])
      for(const k of one.objects)known.add(k)
      tally('lookup of a description of '+(one.objects.length>1?'several':'one'))
      return id
    }
    const query=named??(mode?pointing.map(value).find(Boolean):undefined)
    if(query){calls.push({type:'tool.draw-find',args:{query}});found.push([id])}
    // Neither named, nor pointed at, nor described: "The boss should be violet", where "the boss" is a nickname
    // of an earlier message. The policy sees no earlier message, so such a piece would teach it to pick a target
    // by chance (review of 24 December, 10:46). The piece is left out. A piece is kept when it names another node
    // of the drawing, or holds an expression of the books other than the colour or shape it asks for.
    else need(namedNow.length||points,'node neither named nor pointed at')
    known.add(id)
    return id
  }
  // A name that the reading breaks up, "paint shed" with "paint" as a verb, is no value of its own. The node tool
  // completes a name from a part of it (whole-name.mjs), so the part is what the policy is taught to point at: the
  // nominal that holds most of the name and nothing else, the last one among equals. The row is kept only if the
  // editor then draws the declared name, as for every row. It saves few rows: 1 of the 7 dropped for a name in a
  // sample of 361 messages (25 December), since the tool needs a second mention of the name to complete it.
  const part=label=>{
    const all=low(label).split(' ')
    if(all.length<2)return
    const inside=values.map(w=>({id:w.id,words:said(w).split(' ')})).filter(({words})=>words.length<all.length&&all.some((_,i)=>words.every((k,j)=>all[i+j]===k)))
    const longest=Math.max(0,...inside.map(x=>x.words.length))
    const best=inside.filter(x=>x.words.length===longest).at(-1)
    if(best)tally('a name pointed at by a part of it')
    return best?.id
  }
  // A shape may stand in the message in the plural, "into circles": the tool reads it as the shape.
  const word=x=>{const v=value(x)??value(x+'s')??value(x+'es')??values.find(w=>said(w).startsWith(low(x)+'-')&&!said(w).includes(' '))?.id;need(v,'word not reachable');return v}
  // The handle that the editor gave last for a kind of result, at the moment a call is chosen.
  const last=(enc,type,key)=>{
    const cfg=active.lib.config,op=cfg.ops.indexOf(type),slot=cfg.slots[op].indexOf(key)
    for(let at=enc.handles.length-2;at>=0;at--)if(allowedPointer(cfg,op,slot,enc.types,at))return enc.handles[at]
    need(false,'no result to point at')
  }
  // Their calls come before those of the drawing: the reply says them, then the result of the drawing, which a reply
  // after it would push out (committed-replies.mjs). A courtesy first, then a fact told, then a question about one: the
  // lookup of the profile and the report of what it found.
  const existingFact=(subj,field)=>{
    let hit
    for(const f of state.world?.journal??[])if(f.subject===subj&&f.field===field&&f.positive)hit=f.value
    return hit
  }
  const first=[...told].sort((x,y)=>(y[0]==='reply')-(x[0]==='reply')).map(([op,a,b,c])=>{
    if(op==='reply'){need(courtesies[a],'unknown courtesy');return {type:'tool.dialog-reply',args:{choice:courtesies[a],source:'user'}}}
    if(op==='confirm'){
      need(['user','assistant','both'].includes(a)&&facts.includes(b),'unknown confirm target or field')
      const said=value(c)??part(c)
      need(said,'fact not reachable')
      if(a==='both'){
        const userVal=existingFact('user',b)
        const userYes=userVal!==undefined&&low(userVal)===low(c)
        return userYes
          ?[{type:'tool.frame-confirm',args:{subject:'party.user',field:'field.'+b,value:said}},
            {type:'tool.frame-confirm',args:{subject:'party.assistant',field:'field.'+b,value:said}},
            enc=>({type:'tool.dialog-report',args:{finding:last(enc,'tool.dialog-report','finding')}})]
          :[{type:'tool.frame-confirm',args:{subject:'party.user',field:'field.'+b,value:said}},
            enc=>({type:'tool.dialog-report',args:{finding:last(enc,'tool.dialog-report','finding')}})]
      }
      return [{type:'tool.frame-confirm',args:{subject:'party.'+a,field:'field.'+b,value:said}},
        enc=>({type:'tool.dialog-report',args:{finding:last(enc,'tool.dialog-report','finding')}})]
    }
    need(facts.includes(a),'unknown field')
    if(op==='recall')return [{type:'tool.frame-lookup',args:{subject:'party.user',field:'field.'+a}},enc=>({type:'tool.dialog-report',args:{finding:last(enc,'tool.dialog-report','finding')}})]
    if(op==='assistant-recall')return [{type:'tool.frame-lookup',args:{subject:'party.assistant',field:'field.'+a}},enc=>({type:'tool.dialog-report',args:{finding:last(enc,'tool.dialog-report','finding')}})]
    const subj=op==='assistant-fact'?'assistant':'user'
    const said=value(b)??part(b)
    need(said,'fact not reachable')
    const oldVal=existingFact(subj,a)
    const actName=oldVal!==undefined&&low(oldVal)!==low(b)?'act.correct':'act.write'
    return {type:'tool.frame-set',args:{subject:'party.'+subj,field:'field.'+a,act:actName,value:said}}
  }).flat()
  const kept=told.filter(o=>o[0]==='fact').map(([,a,b])=>[a,b]),keptAssistant=told.filter(o=>o[0]==='assistant-fact').map(([,a,b])=>[a,b]),queried=told.filter(o=>o[0]==='recall').map(o=>o[1])
  // A told segment: one that is sketched, or one marked ["answer",labels] because the teller speaks of himself.
  // It is drawn and scored in the same message: each label is a dimension of the profile with a score, a call of
  // profile-infer before the sketch. With a question of the interview open the told segment also closes it and
  // asks the next one; with none open no question is asked. A model fitted on rows where only a few told segments
  // touched the interview filled the profile and stopped drawing the story (status.md, 24 December, 23:30).
  const answer=ops.find(o=>o[0]==='answer')
  ops=ops.filter(o=>o[0]!=='answer')
  let layout,moved=new Map(),focus,byTool,switched
  // What else must hold on the drawing after the message, for the operations that the declared objects do not show.
  const holds=[]
  const bars=new Map(state.scene.bars.map(([k,v])=>[low(k),String(v)]))
  // An arrow has no name: the lookup is given the words for it and the tool finds it by the two ends named beside.
  // A message may hold several such words, "the edge", "connections", "the one": the one whose lookup finds this arrow,
  // after the lookups that the message has had so far.
  const arrowWord=id=>{
    const edgeWord=k=>lookupBook.kind[k]==='edge'||parameterBook.nodeWord.includes(k)&&!parameterBook.nodeNoun.includes(k)
    const words=values.filter(w=>said(w).split(' ').some(k=>edgeWord(k)||k==='one')).sort((x,y)=>said(y).split(' ').some(edgeWord)-said(x).split(' ').some(edgeWord))
    for(const w of words){
      const context=requestScope(reading())
      context.references=[...known].map(k=>({id:k}));context.notes.push(...taken)
      if(state.namedGroups)context.spoken=state.namedGroups.slice(1).flat()
      let r
      try{r=findParameters(active.host,state.scene,get(w,'text'),state.focus??'',context)}catch{continue}
      if(r.status==='found'&&r.objects.length===1&&r.objects[0]===id){taken.push(context.notes.at(-1));return w.id}
    }
    const query=words.find(w=>said(w).split(' ').some(edgeWord))?.id
    need(query,'no word for the arrow')
    return query
  }
  const arrowOf=(a,b)=>{
    const from=ids.get(low(a)),to=ids.get(low(b))
    const edge=[...want].find(([,e])=>e.kind==='edge'&&e.start===from&&e.end===to)
    need(edge,'no such arrow')
    calls.push({type:'tool.draw-find',args:{query:arrowWord(edge[0])}});found.push([edge[0]])
    return edge
  }
  const joined=(from,to)=>[...want.values()].some(e=>e.kind==='edge'&&e.start===from&&e.end===to)
  // The same change for two or more nodes that the message does not name, in a message
  // that speaks of all of them, is one call on the row that the lookup of those words gives. rows: the index of
  // the first operation of such a run -> the operations of the run. The nodes of a row count as worked on.
  const rows=new Map(),inRow=new Set(),rowUsed=new Set(),rowFind=new Map()
  if(everything){
    const whole=o=>['colour','shape','grow','shrink','delete'].includes(o[0])&&!value(o[1])&&ids.has(low(o[1]))&&!known.has(ids.get(low(o[1])))
    for(let i=0;i<ops.length;){
      let j=i
      if(whole(ops[i]))while(j+1<ops.length&&whole(ops[j+1])&&ops[j+1][0]===ops[i][0]&&ops[j+1][2]===ops[i][2])j++
      if(j>i){
        rows.set(i,ops.slice(i,j+1))
        for(let k=i+1;k<=j;k++)inRow.add(k)
      }
      i=j+1
    }
  }
  // The row may hold nodes that the message names as well, where the lookup gives just these: "Whole
  // board blue. Kiln gold." The run goes on over the row that holds them.
  // Also the same move, place beside one node, or copy.
  const runs=['colour','shape','grow','shrink','delete','move','nudge','place','copy']
  const alikeOps=(p,q)=>p[0]===q[0]&&isDeepStrictEqual(p.slice(2),q.slice(2))
  const same=o=>runs.includes(o[0])&&typeof o[1]==='string'&&ids.has(low(o[1]))&&!(o[0]==='copy'&&o.length>2)
  // The word for all of them is the hint that the other rows teach; a longer piece only where that one is not enough.
  const fitting=describing(t=>itself(t)||t.split(' ').some(k=>parameterBook.universal.includes(k)))
    .sort((x,y)=>(y.query===everything?.id)-(x.query===everything?.id))
  // The longest part of the run that one lookup gives; what stands before and after it is looked at again.
  const cover=(i,j)=>{
    for(let n=j-i+1;n>1;n--)for(let a=i;a+n-1<=j;a++){
      const run=ops.slice(a,a+n),members=new Set(run.map(o=>ids.get(low(o[1]))))
      if(rows.get(a)?.length===n)return
      if(members.size!==n||run.every(o=>value(o[1])))continue
      const d=fitting.find(d=>d.objects.length===n&&d.objects.every(k=>members.has(k)))
      if(!d)continue
      for(let k=a;k<a+n;k++){rows.delete(k);inRow.delete(k)}
      rows.set(a,run);rowFind.set(a,d)
      for(let k=a+1;k<a+n;k++)inRow.add(k)
      cover(i,a-1);cover(a+n,j)
      return
    }
  }
  for(let i=0;i<ops.length;){
    let j=i
    if(same(ops[i]))while(j+1<ops.length&&same(ops[j+1])&&alikeOps(ops[j+1],ops[i]))j++
    if(j>i)cover(i,j)
    i=j+1
  }
  // The arrows between one node and the nodes that a description finds are one call: "connect Harbour
  // to all the others", "every red box points to Mill". The description may find the one node too, and nodes that are
  // joined to it already: the tool leaves both out. Read when the first arrow of the run is reached: the one node may
  // be made by this message, and "the others" are others than it.
  const fan=at=>{
    const free=o=>o[0]==='arrow'&&o.length===3&&ids.has(low(o[1]))&&ids.has(low(o[2]))
    for(const [slot,one] of [['to',1],['from',2]]){
      const many=3-one,run=[]
      for(let k=at;k<ops.length&&free(ops[k])&&low(ops[k][one])===low(ops[at][one])&&!value(ops[k][many]);k++)run.push(ops[k])
      const ends=new Set(run.map(o=>ids.get(low(o[many]))))
      if(run.length<2||ends.size!==run.length)continue
      const fixed=point(run[0][one]),end=slot==='to'?['start','end']:['end','start']
      const there=m=>m===fixed||[...want.values()].some(e=>e.kind==='edge'&&e[end[0]]===fixed&&e[end[1]]===m)
      const d=describing(t=>itself(t)||parameterBook.universal.includes(t)).find(d=>{
        const open=d.objects.filter(m=>!there(m))
        return open.length===ends.size&&open.every(m=>ends.has(m))
      })
      if(!d)continue
      const type='tool.draw-arrow'
      // The lookup may find the one node too, where this message made it.
      calls.push({type:'tool.draw-find',args:{query:d.query}});found.push(Object.assign([...d.objects],{but:fixed}));taken.push(...d.note?[d.note]:[])
      calls.push(enc=>({type,args:slot==='to'?{from:fixed,to:last(enc,type,'to')}:{from:last(enc,type,'from'),to:fixed}}))
      // The tool draws them in the order of the row.
      for(const m of d.objects){
        known.add(m);rowUsed.add(m)
        if(ends.has(m))want.set('obj'+(++serial),{kind:'edge',start:slot==='to'?fixed:m,end:slot==='to'?m:fixed})
      }
      for(let k=at+1;k<at+run.length;k++)inRow.add(k)
      tally('one call for the arrows of a row')
      return true
    }
  }
  // From version 19 the same is done to all the arrows that an expression finds by one call: "remove all the arrows
  // except the one from Mill to Oven", "make every arrow run the other way".
  const swept=at=>{
    const op=ops[at][0],run=[]
    for(let k=at;k<ops.length&&ops[k][0]===op;k++)run.push(ops[k])
    if(run.length<2||run.every(o=>value(o[1])&&value(o[2])))return
    const meant=run.map(o=>[...want].find(([,e])=>e.kind==='edge'&&e.start===ids.get(low(o[1]))&&e.end===ids.get(low(o[2])))?.[0])
    if(meant.some(k=>!k))return
    const context=()=>Object.assign(requestScope(reading()),{references:[...known].map(id=>({id}))})
    const query=values.filter(w=>said(w).split(' ').some(k=>lookupBook.kind[k]==='edge'||parameterBook.nodeWord.includes(k)&&!parameterBook.nodeNoun.includes(k))).sort((x,y)=>said(x).length-said(y).length).find(w=>{
      const r=findParameters(active.host,state.scene,get(w,'text'),state.focus??'',context())
      return r.objects.length===meant.length&&r.objects.every(k=>meant.includes(k))
    })?.id
    if(!query)return
    const type=op==='unlink'?'tool.draw-delete':'tool.draw-reverse',key=op==='unlink'?'target':'edge'
    calls.push({type:'tool.draw-find',args:{query}});found.push(meant)
    calls.push(enc=>({type,args:{[key]:last(enc,type,key)}}))
    for(const k of meant){
      rowUsed.add(k)
      const e=want.get(k)
      if(op==='unlink')want.delete(k)
      else [e.start,e.end]=[e.end,e.start]
    }
    for(let k=at+1;k<at+run.length;k++)inRow.add(k)
    tally('one call for a row of arrows')
    return true
  }
  // What a move must have done to one node, alone or in a row.
  const shifted=(target,way,n)=>{
    const axis={left:['x',-1],right:['x',1],up:['y',-1],down:['y',1]}[way]
    need(axis,'unknown direction')
    const at=moved.get(target)??{x:0,y:0};at[axis[0]]+=axis[1]*n;moved.set(target,at)
  }
  const beside=(target,side,anchor)=>objects=>{const [o,q]=[target,anchor].map(k=>objects.find(x=>x.id===k));return side==='above'?o.y<q.y:side==='below'?o.y>q.y:side==='left'?o.x<q.x:o.x>q.x}
  const nudged=(target,way)=>{
    const was=before.find(o=>o.id===target)
    need(['left','right','up','down','top','bottom','farleft','farright'].includes(way)&&was,'unknown direction')
    return objects=>{const o=objects.find(x=>x.id===target);return way==='up'||way==='top'?o.y<was.y:way==='down'||way==='bottom'?o.y>was.y:way==='left'||way==='farleft'?o.x<was.x:o.x>was.x}
  }
  for(const [at,[op,a,b,c]] of ops.entries()){
    if(inRow.has(at))continue
    if((op==='unlink'||op==='reverse')&&swept(at))continue
    if(op==='arrow'&&fan(at))continue
    if(rows.has(at)){
      const run=rows.get(at),d=rowFind.get(at)
      // The node beside which they go is looked up before them: the row is then the last thing found.
      const anchor=op==='place'?point(c):undefined
      // The nodes of a description are looked up again where another call came between: the row is then the last.
      if(d&&!(found.at(-1)?.length===d.objects.length&&d.objects.every(k=>found.at(-1).includes(k)))){
        calls.push({type:'tool.draw-find',args:{query:d.query}});found.push(d.objects);taken.push(...d.note?[d.note]:[])
        for(const k of d.objects)known.add(k)
        tally('lookup of a description of several')
      }
      const members=run.map(o=>d?ids.get(low(o[1])):point(o[1]))
      const type='tool.draw-'+({delete:'delete',grow:'scale',shrink:'scale',move:'shift',nudge:'move',place:'place',copy:'copy'}[op]??'set')
      const more=op==='delete'||op==='copy'?{}:op==='grow'||op==='shrink'?{direction:'p.'+op}:op==='move'?{direction:'p.'+b,distance:word(String(c))}:
        op==='nudge'?{position:'p.'+b}:op==='place'?{relation:'p.'+b,anchor}:{property:'p.'+op,value:word(b)}
      calls.push(enc=>({type,args:{target:last(enc,type,'target'),...more}}))
      if(['move','nudge','place','copy'].includes(op)){
        for(const target of members)rowUsed.add(target)
        if(op==='move')for(const target of members)shifted(target,b,c)
        else if(op==='copy'){
          // The tool copies them in the order of the drawing.
          for(const target of [...want.keys()].filter(k=>members.includes(k))){
            const id='obj'+(++serial),label=want.get(target).label+' copy'
            want.set(id,{...want.get(target),label});ids.set(low(label),id);known.add(id)
          }
        }else for(const target of members)holds.push(op==='nudge'?nudged(target,b):beside(target,b,anchor))
        tally('one call moves or copies a row of '+(members.length>6?'7 or more':members.length))
        continue
      }
      for(const target of members){
        rowUsed.add(target)
        const o=want.get(target)
        if(op==='colour'||op==='shape')o[op]=b
        else if(op==='grow'||op==='shrink')o.size=op
        else{
          want.delete(target);ids.delete(low(run[members.indexOf(target)][1]))
          for(const [k,e] of want)if(e.kind==='edge'&&(e.start===target||e.end===target))want.delete(k)
        }
      }
      tally('one call on a row of '+(members.length>6?'7 or more':members.length))
      continue
    }
    if(op==='links'){
      // ["links"] or ["links","ring"]: every node is selected and the selection is connected as the layout
      // suggests. Which arrows, and their labels, is the tool's to decide: what is declared is the call.
      // Nodes made earlier in the same message count: by name, by a number, by a series.
      need(before.filter(o=>o.kind==='node').length+ops.reduce((n,o)=>n+(o[0]==='node'?1:o[0]==='count'?o[1]:o[0]==='series'?o[3]-o[2]+1:0),0)>=2,'two nodes at least')
      if(a)need(values.some(w=>said(w).split(' ').some(k=>parameterBook.layoutWord[k]===a)),'layout word not reachable')
      // "Add Oven, Fridge and Sink, then link them": the nodes that this message made, looked up by the word for them.
      // Until 27 December every node of the drawing was taken here too, which is right on an empty drawing alone, and
      // the policy joined the nodes that stood there before.
      const made=ops.slice(0,at).reduce((n,o)=>n+(o[0]==='node'?1:o[0]==='count'?o[1]:o[0]==='series'?o[3]-o[2]+1:0),0)
      // Where the message runs in parts the nodes were made in an earlier part, and the register holds them.
      const earlier=new Set(state.namedGroups?.slice(1).flat()??[])
      const them=values.find(w=>{
        const count=registerBook.group[low(said(w))]
        if(count===undefined)return false
        if(made>=2)return !count||count===made
        const meant=bound(registerBook,register,get(w,'text'),namedNow)?.objects??[]
        return meant.length>1&&meant.every(k=>earlier.has(k))
      })
      need(them||made<2&&earlier.size<2||!before.some(o=>o.kind==='node')||values.some(w=>said(w).split(' ').some(k=>parameterBook.universal.includes(k))),'which nodes are connected is not said')
      if(them){
        // Nodes made in this part have no number yet: the check asks for as many, none of which stood there before.
        const meant=made>=2?{made}:bound(registerBook,register,get(them,'text'),namedNow).objects
        found.push(meant)
        if(!meant.made)for(const k of meant)rowUsed.add(k)
        tally('the nodes just made are connected')
      }
      calls.push(them?{type:'tool.draw-find',args:{query:them.id}}:enc=>({type:'tool.draw-all',args:{revision:last(enc,'tool.draw-all','revision')}}),
        enc=>({type:'tool.draw-links',args:{members:last(enc,'tool.draw-links','members')}}))
      byTool='links'
    }else if(op==='sketch'){
      // ["sketch","my son"]: what the message tells about this subject is drawn. The subject is written in the
      // message as it is; what the tool draws for it is the tool's to decide.
      const subject=value(a)
      need(subject,'subject not reachable')
      calls.push({type:'tool.draw-sketch',args:{subject}})
      byTool='sketch'
    }else if(op==='discussion'){
      // ["discussion","off"]: drawing from the discussion is switched; the tool reads which way from the wording.
      need(a==='on'||a==='off','on or off')
      calls.push(enc=>({type:'tool.draw-discussion',args:{revision:last(enc,'tool.draw-discussion','revision')}}))
      switched=a
    }else if(op==='layout'){
      // The whole drawing is arranged: every node is selected, then the selection is laid out.
      // The layout is the word of the message for it, which the tool looks up in its book: "circle" is a ring.
      const named=values.filter(w=>{
        const t=said(w).split(' '),runs=[2,3].flatMap(n=>t.slice(0,Math.max(0,t.length-n+1)).map((_,i)=>t.slice(i,i+n).join(' ')))
        const hit=[...new Set([...t,...runs].map(k=>parameterBook.layoutWord[k]).filter(Boolean))];return hit.length===1&&hit[0]===a})
        .sort((x,y)=>said(x).length-said(y).length)[0]?.id
      need(named,'layout word not reachable')
      calls.push(enc=>({type:'tool.draw-all',args:{revision:last(enc,'tool.draw-all','revision')}}),
        enc=>({type:'tool.draw-layout',args:{members:last(enc,'tool.draw-layout','members'),axis:named}}))
      layout=a
    }else if(op==='move'){
      // "Move X 120 pixels to the right": the number is a word of the message.
      const target=point(a)
      shifted(target,b,c)
      calls.push({type:'tool.draw-shift',args:{target,direction:'p.'+b,distance:word(String(c))}})
    }else if(op==='label'){
      // "Label the arrow from A to B as hot": the arrow has no name, so the lookup is given the words for it
      // ("the arrow") and the tool finds it by the two ends named beside it.
      const from=ids.get(low(a)),to=ids.get(low(b))
      const edge=[...want].find(([,e])=>e.kind==='edge'&&e.start===from&&e.end===to)
      need(edge,'no such arrow')
      calls.push({type:'tool.draw-find',args:{query:arrowWord(edge[0])}},{type:'tool.draw-set',args:{target:edge[0],property:'p.label',value:word(c)}})
      found.push([edge[0]]);edge[1].label=c
    }else if(op==='unlink'){
      // "Remove the arrow from A to B": the arrow is looked up by the words for it and its two ends, then deleted.
      // Both nodes stay.
      const from=ids.get(low(a)),to=ids.get(low(b))
      const edge=[...want].find(([,e])=>e.kind==='edge'&&e.start===from&&e.end===to)
      need(edge,'no such arrow')
      calls.push({type:'tool.draw-find',args:{query:arrowWord(edge[0])}},{type:'tool.draw-delete',args:{target:edge[0]}})
      found.push([edge[0]]);want.delete(edge[0])
    }else if(op==='reverse'){
      // "Turn the arrow from A to B around."
      const [edge,e]=arrowOf(a,b)
      need(!joined(e.end,e.start),'an arrow runs that way already')
      calls.push({type:'tool.draw-reverse',args:{edge}});[e.start,e.end]=[e.end,e.start]
    }else if(op==='redirect'||op==='reconnect'){
      // ["redirect",A,B,C]: the arrow from A to B now ends at C. ["reconnect",A,B,C]: it now starts at C.
      const [edge,e]=arrowOf(a,b),end=point(c)
      need(op==='redirect'?!joined(e.start,end):!joined(end,e.end),'an arrow runs that way already')
      calls.push({type:'tool.draw-'+op,args:{edge,[op==='redirect'?'to':'start']:end}});e[op==='redirect'?'end':'start']=end
    }else if(op==='swap'){
      const target=point(a),other=point(b),at=id=>before.find(o=>o.id===id)
      need(at(target)&&at(other),'two nodes that were there before the message')
      calls.push({type:'tool.draw-swap',args:{target,other}})
      holds.push(objects=>[[target,other],[other,target]].every(([k,q])=>{const o=objects.find(x=>x.id===k);return !o||o.x===at(q).x&&o.y===at(q).y}))   // deleted later in the message
    }else if(op==='copy'){
      // ["copy",A] or ["copy",A,C]: "a copy of A", "a copy of A called C". The tool names the copy after its node.
      const target=point(a),id='obj'+(++serial),o=want.get(target)
      calls.push({type:'tool.draw-copy',args:{target}})
      want.set(id,{...o,label:o.label+' copy'})
      if(b){
        const name=value(b);need(name,'name not reachable')
        calls.push({type:'tool.draw-rename',args:{target:id,name}});want.get(id).label=b
      }
      ids.set(low(want.get(id).label),id);known.add(id)
    }else if(op==='place'){
      // ["place",A,"below",B]: beside another node.
      const target=point(a),anchor=point(c)
      need(['above','below','left','right'].includes(b),'unknown side')
      calls.push({type:'tool.draw-place',args:{target,relation:'p.'+b,anchor}})
      holds.push(beside(target,b,anchor))
    }else if(op==='nudge'){
      // ["nudge",A,"up"]: moved without a number, by a step of the board, or to an edge of the drawing.
      const target=point(a)
      holds.push(nudged(target,b))
      calls.push({type:'tool.draw-move',args:{target,position:'p.'+b}})
    }else if(op==='stretch'||op==='size'){
      // ["stretch",A,"wider",40] and ["size",A,200,80]: the numbers are words of the message.
      const target=point(a)
      if(op==='stretch'){
        need(['wider','narrower','taller','shorter'].includes(b),'unknown change')
        calls.push({type:'tool.draw-stretch',args:{target,change:'p.'+b+'.centre',distance:word(String(c))}})
      }else{
        calls.push({type:'tool.draw-dimensions',args:{target,width:word(String(b)),height:word(String(c))}})
        holds.push(objects=>{const o=objects.find(x=>x.id===target);return o.width===b&&o.height===c})
      }
    }else if(op==='group'){
      // ["group",A,B,NAME]: two nodes or more, the last one is the name of the group.
      const list=ops[at].slice(1,-1).map(point),label=ops[at].at(-1),name=value(label),id='obj'+(++serial)
      need(list.length>1&&name,'a name and two nodes at least')
      calls.push({type:'tool.draw-pair',args:{first:list[0],second:list[1]}})
      for(const member of list.slice(2))calls.push(enc=>({type:'tool.draw-include',args:{selection:last(enc,'tool.draw-include','selection'),member}}))
      calls.push(enc=>({type:'tool.draw-group',args:{members:last(enc,'tool.draw-group','members'),name}}))
      want.set(id,{kind:'group',label,members:[...list].sort()});ids.set(low(label),id);known.add(id)
    }else if(op==='ungroup'){
      const target=ids.get(low(a))??before.find(o=>o.kind==='group'&&low(o.label)===low(a))?.id,query=value(a)
      need(target&&query,'no such group')
      calls.push({type:'tool.draw-find',args:{query}},{type:'tool.draw-ungroup',args:{target}});found.push([target]);want.delete(target)
    }else if(op==='undo'||op==='redo'){
      // One step of the history, alone in its message. The drawing must become the one that the history holds.
      const stack=op==='undo'?state.back:state.forward
      need(ops.length===1,'a step of the history stands alone')
      need(stack?.length,'no step to go to')
      want.clear();for(const o of stack.at(-1)[0].objects)want.set(o.id,{...o})
      calls.push(enc=>({type:'tool.draw-'+op,args:{revision:last(enc,'tool.draw-'+op,'revision')}}))
    }else if(op==='clear'){
      need(before.length&&ops.length===1,'something to clear, and nothing else asked')
      want.clear()
      calls.push(enc=>({type:'tool.draw-clear',args:{revision:last(enc,'tool.draw-clear','revision')}}))
    }else if(op==='cannot'){
      // Something the assistant has no tool for: the drawing is left as it is and the reply says so.
      need(ops.length===1&&!state.pending,'it stands alone')
      calls.push({type:'tool.draw-cancel',args:{source:'user'}})
    }else if(op==='howmany'){
      // ["howmany","node"]: "how many nodes are there?" is answered with the number, not by reading the drawing out.
      need(['node','edge','group'].includes(a),'unknown kind')
      calls.push({type:'tool.draw-count',args:{kind:'p.'+a}})
    }else if(op==='explain'){
      // ["explain"]: "what did you just change?" The last change is told again. Nothing changes.
      calls.push(enc=>({type:'tool.draw-explain',args:{revision:last(enc,'tool.draw-explain','revision')}}))
    }else if(op==='at'){
      // ["at",A,300,120]: the middle of a node goes to a point of the board; both numbers are words of the message.
      const target=point(a)
      calls.push({type:'tool.draw-at',args:{target,x:word(String(b)),y:word(String(c))}})
      holds.push(objects=>{const o=objects.find(x=>x.id===target);return o.x===b&&o.y===c})
    }else if(op==='bend'){
      // ["bend",A,B,"up",40]: the arrow from A to B is bent by a number of pixels that the message states.
      const [edge]=arrowOf(a,b),n=ops[at][4]
      calls.push({type:'tool.draw-bend',args:{edge,direction:'p.'+c,distance:word(String(n))}})
      holds.push(objects=>!!objects.find(x=>x.id===edge).route)
    }else if(op==='bar'){
      // ["bar",A,40]: a bar of the chart, or its new height. The name of a bar is not a node.
      const label=value(a);need(label,'name not reachable')
      calls.push({type:'tool.draw-bar',args:{label,amount:word(String(b))}});bars.set(low(a),String(b))
    }else if(op==='clearchart'){
      need(state.scene.bars.length&&ops.length===1,'a chart to clear, and nothing else asked');bars.clear()
      calls.push(enc=>({type:'tool.draw-clear-chart',args:{revision:last(enc,'tool.draw-clear-chart','revision')}}))
    }else if(op==='reset'){
      // The drawing goes back to what it was at the start of the conversation. Alone in its message.
      need(ops.length===1&&!isDeepStrictEqual(state.scene.objects,state.initial.objects),'a change since the start, and nothing else asked')
      want.clear();for(const o of state.initial.objects)want.set(o.id,{...o})
      calls.push(enc=>({type:'tool.draw-reset',args:{revision:last(enc,'tool.draw-reset','revision')}}))
    }else if(op==='export'){
      // The drawing is given as an SVG file; nothing changes. The editor checks the picture after it, so it comes last.
      need(at===ops.length-1,'an export comes last')
      calls.push(enc=>({type:'tool.draw-export',args:{revision:last(enc,'tool.draw-export','revision')}}))
    }else if(op==='examples'){
      // Examples of what can be asked are read out; nothing changes.
      calls.push({type:'tool.draw-examples',args:{source:'user'}})
    }else if(op==='help'){
      // What the assistant can do: its own list is read out.
      calls.push({type:'tool.draw-help',args:{source:'user'}})
    }else if(op==='series'){
      // ["series","N",1,6]: "nodes N1 to N6". One call, pointed at an end of the series; the node tool reads the
      // rest from the message and makes every node.
      const names=Array.from({length:c-b+1},(_,k)=>a+(b+k))
      const name=value(names[0])??value(names.at(-1))
      need(name,'name not reachable')
      calls.push({type:'tool.draw-node',args:{name}})
      for(const label of names){
        const id='obj'+(++serial)
        ids.set(low(label),id);known.add(id);want.set(id,{kind:'node',label,colour:'grey',shape:'rounded',size:'medium'})
      }
    }else if(op==='count'){
      // ["count",10], or with what the words say of the nodes: ["count",3,{colour:"red",shape:"square",size:"small"}],
      // ["count",3,{name:"payment"}] for "3 payment nodes". The policy points at the group of words that holds the
      // number and the word for nodes, or at its nearest piece; the node tool reads it. The piece is one from which
      // the tool reads what is declared, so a message that the tool reads otherwise gives no row.
      const {name:own,...look}=b??{},context=requestScope(reading())
      const reads=w=>{
        const q=quantityOf(active.host,context,said(w))
        return q&&q.count===a&&low(q.stem.trim())===low(own??parameterBook.seriesStem)&&
          ['colour','shape','size'].every(k=>q.look[k]===(look[k]&&classify(active.host,{kind:'node'},look[k])?.value))&&q
      }
      const near=values.map(w=>({w,q:reads(w)})).filter(x=>x.q).map(({w,q})=>{
        const t=said(w).split(' '),stated=q.parts.find(p=>p!==q.head&&countOf(p.key)!==undefined)
        return {id:w.id,length:t.length,whole:t.includes(q.head.key)&&(!stated||t.includes(stated.key)),head:t.includes(q.head.key)}
      })
      const name=near.sort((x,y)=>y.whole-x.whole||y.head-x.head||x.length-y.length)[0]?.id
      need(name,'number of nodes not reachable')
      calls.push({type:'tool.draw-node',args:{name}})
      const stem=own?own+' ':parameterBook.seriesStem;let from=0
      for(const o of want.values()){
        const label=low(o.label??'')
        if(o.kind==='node'&&label.startsWith(low(stem))&&label.length>stem.length&&[...label.slice(stem.length)].every(ch=>'0123456789'.includes(ch)))from=Math.max(from,+label.slice(stem.length))
      }
      for(let k=1;k<=a;k++){
        const id='obj'+(++serial),label=stem+(from+k),node={kind:'node',label,colour:'grey',shape:'rounded',size:'medium'}
        for(const [k,v] of Object.entries(look))node[k]=classify(active.host,{kind:'node'},v).value
        ids.set(low(label),id);known.add(id);want.set(id,node)
      }
    }else if(op==='list'){
      // ["list"]: a question about the drawing as a whole. The drawing is read out and nothing changes.
      calls.push(enc=>({type:'tool.draw-inventory',args:{revision:last(enc,'tool.draw-inventory','revision')}}))
    }else if(op==='describe'){
      // ["describe",X]: a question about one node. The node is read out, with its look and its arrows.
      calls.push({type:'tool.draw-inspect',args:{target:point(a)}})
    }else if(op==='select'){
      focus=point(a)
      calls.push({type:'tool.draw-select',args:{target:focus}})
    }else if(op==='node'){
      const name=value(a)??part(a),id='obj'+(++serial)
      need(name,'name not reachable')
      calls.push({type:'tool.draw-node',args:{name}})
      ids.set(low(a),id);known.add(id);want.set(id,{kind:'node',label:a,colour:'grey',shape:'rounded',size:'medium'})
    }else if(op==='arrow'){
      const from=point(a),to=point(b)
      calls.push({type:'tool.draw-arrow',args:{from,to}})
      want.set('obj'+(++serial),{kind:'edge',start:from,end:to})
    }else if(op==='missing'){
      const query=value(a)
      need(query,'name not reachable')
      calls.push({type:'tool.draw-find',args:{query}},{type:'tool.draw-ask',args:{problem:'issue.target'}})
      found.push(null)
    }else{
      const target=point(a),o=want.get(target)
      if(op==='colour'||op==='shape'){calls.push({type:'tool.draw-set',args:{target,property:'p.'+op,value:word(b)}});o[op]=b}
      else if(op==='grow'||op==='shrink'){calls.push({type:'tool.draw-scale',args:{target,direction:'p.'+op}});o.size=op}
      else if(op==='rename'){
        const name=value(b);need(name,'name not reachable')
        calls.push({type:'tool.draw-rename',args:{target,name}});o.label=b;ids.delete(low(a));ids.set(low(b),target)
      }else{
        calls.push({type:'tool.draw-delete',args:{target}});want.delete(target);ids.delete(low(a))
        for(const [k,e] of want)if(e.kind==='edge'&&(e.start===target||e.end===target))want.delete(k)
      }
    }
  }
  // Nothing is asked: a remark is answered with an acknowledgement and the drawing stays as it is. The one node a
  // remark names becomes the node talked about in the virtual machine, without a call of the policy, so a later
  // "it" finds it. Teaching a lookup here was tried and dropped: status.md, fit 1 of 24 December.
  if(!ops.length&&!answer&&!told.length)calls.push(remark)
  if(answer||ops.some(o=>o[0]==='sketch')){
    const scores=(answer?.[1]??[]).map(([axis,score])=>({type:'tool.profile-infer',args:{axis:'axis.'+axis,score:'score.'+score}}))
    const open=state.interviewView?.questions.findLast(q=>q.status===null)
    if(open){
      calls.unshift({type:'tool.profile-close',args:{question:open.id,status:'status.answered'}},...scores)
      calls.push({type:'tool.profile-ask',args:{action:'action.continue'}})
    }else if(scores.length)calls.unshift(...scores)
    // Told, with nothing to draw or to score and no question to close: an acknowledgement.
    else if(!ops.length&&!told.length)calls.push(remark)
  }
  calls.unshift(...first)
  // A lookup through the register is taught only when the message works on every node it gives.
  const used=new Set([...calls.filter(c=>typeof c!=='function'&&c.type!=='tool.draw-find').flatMap(c=>Object.values(c.args)),...rowUsed])
  need(found.every(set=>set===null||set==='all'||set.made||set.length<2||set.every(k=>used.has(k))),'lookup found something else')
  const expectedStart=digest([tx.enc.features,tx.enc.handles]),expectedInput=digest([tx.enc.features]),targets=[]
  let i=0
  const r=await tx.predict({begin:()=>enc=>{
    // A call that takes a result of the call before it is written when that result is there.
    if(typeof calls[i]==='function')calls[i]=calls[i](enc)
    const call=calls[i++]??null;targets.push(wireTarget(active.lib.config,enc,call));return call
  }})
  // A call that the tool refused: the row is left out, and the tally says which rule refused and why.
  const refused=(r.receipts??[]).map(x=>x.resolution).filter(x=>x?.decision==='refuse').map(x=>x.rule+', '+x.reason)[0]
  if(r.partial&&process.env.PARTIAL)appendFileSync(process.env.PARTIAL,JSON.stringify({say:row.say,refused,lines:r.apiLines??r.response})+'\n')
  need(!r.error&&!r.partial&&!r.interrupted&&!r.consent,'editor: '+(r.error||r.interrupted||(r.consent?'consent':'partial'+(refused?': '+refused:''))).split('\n')[0].slice(0,90))
  const lookups=r.observations.filter(w=>w.type==='draw.outcome')
  // The same objects. The node at the other end of the arrows of a row may be among them or not (fan).
  const alike=(got,meant)=>{
    const rest=list=>list.filter(k=>k!==meant.but)
    return rest(got).length===rest(meant).length&&rest(got).every(k=>meant.includes(k))
  }
  // LOOKS=1 says what each lookup of a refused message gave, to find a tool that is wrong.
  if(process.env.LOOKS)console.error('LOOKS',row.say,JSON.stringify(r.receipts?.filter(x=>x.resolution?.rule==='lookup'||x.type==='tool.draw-find').map(x=>[x.resolution?.reason,x.status,x.objects])),JSON.stringify(lookups.map(w=>[get(w,'status'),...all(w,'object').map(k=>want.get(k)?.label??state.scene.objects.find(o=>o.id===k)?.label??k)])))
  need(lookups.length===found.length&&lookups.every((w,j)=>found[j]===null?get(w,'status')==='missing':
    // All of a kind: the message works on every node the lookup gave, and on no other through it.
    found[j]==='all'?get(w,'status')==='found'&&all(w,'object').length>0&&all(w,'object').every(k=>used.has(k)):
    found[j].made?get(w,'status')==='found'&&all(w,'object').length===found[j].made&&all(w,'object').every(k=>!before.some(o=>o.id===k)):
    get(w,'status')==='found'&&alike(all(w,'object'),found[j])),'lookup found something else')
  // The executed drawing must be the declared one, object by object.
  const sure=(ok,why)=>{if(!ok)harm(row.say,calls,r,why)}
  const sizes=['tiny','small','medium','large','larger','huge'],old=new Map(before.map(o=>[o.id,o]))
  const objects=r.session.scene.objects
  // What the visitor told is kept in the profile, and a question about it is answered with what the profile holds,
  // or with not knowing.
  const held=profile(r.session)
  for(const [field,v] of kept)need(held.some(x=>x.field===field&&low(x.value)===low(v)),'editor: the fact was not kept')
  for(const [field,v] of keptAssistant)need((r.session.world?.journal??[]).some(x=>x.subject==='assistant'&&x.positive&&x.field===field&&low(x.value)===low(v)),'editor: the assistant fact was not kept')
  for(const field of queried){
    const v=held.findLast(x=>x.field===field)?.value
    const replied=[r.response??'',...(r.observations??[]).filter(w=>w.type==='vm.result').map(w=>get(w,'text'))].join('\n')
    need(v===undefined||low(replied).includes(low(v)),'editor: the answer is not what was told')
  }
  if(!ops.some(o=>o[0]==='undo'||o[0]==='redo'||o[0]==='clear'||o[0]==='reset'))sure(isDeepStrictEqual(r.session.scene.bars.map(([k,v])=>[low(k),String(v)]).sort(),[...bars].sort()),'editor: other chart')
  // A tool that decides what it draws: the declared objects are checked, and what it added is its own. A sketch
  // must draw something, unless drawing from the discussion is off: then it must draw nothing.
  const silent=byTool==='sketch'&&state.story?.off
  sure(byTool&&!silent?objects.length>want.size:objects.length===want.size,byTool?'editor: the tool drew nothing':'editor: other objects')
  if(switched)sure(!!r.session.story?.off===(switched==='off'),'editor: other switch')
  for(const o of objects){
    const w=want.get(o.id)
    if(!w&&byTool)continue
    sure(w&&w.kind===o.kind,'editor: other objects')
    if(o.kind==='group'){sure(low(o.label)===low(w.label)&&String([...o.members].sort())===String(w.members),'editor: other group');continue}
    if(o.kind==='edge'){sure(o.start===w.start&&o.end===w.end&&(w.label===undefined||(o.label??'')===(w.label??'')),'editor: other arrow');continue}
    sure(low(o.label)===low(w.label)&&o.colour===w.colour&&o.shape===w.shape,'editor: other look')
    if(w.size==='grow'||w.size==='shrink')sure((sizes.indexOf(o.size)-sizes.indexOf(old.get(o.id)?.size??'medium'))*(w.size==='grow'?1:-1)>0,'editor: other size')
    else sure(o.size===w.size,'editor: other size')
  }
  if(layout)sure(r.session.scene.layout?.axis===layout,'editor: other layout')
  else for(const [id,d] of moved){
    const o=objects.find(x=>x.id===id),was=old.get(id)
    sure(o&&was&&o.x-was.x===d.x&&o.y-was.y===d.y,'editor: other place')
  }
  if(focus)sure(r.session.focus===focus,'editor: other selection')
  if(!layout)for(const ok of holds)sure(ok(objects),'editor: other place')
  const done=await active.remember(r),after=done.session
  // story: what the virtual machine keeps of the discussion beside the drawing: the switch, the speaker's node.
  return {state:after,row:{...row,syntax,sourceOrder,...(chunks?{chunks}:{}),scene:state.scene,focus:state.focus,mentions:state.mentions??[],...(state.namedGroups?{namedGroups:state.namedGroups}:{}),...(state.story?{story:state.story}:{}),
    // A step of the history needs the drawing it goes to: the encoder starts from the row alone.
    ...(ops.some(o=>o[0]==='undo'||o[0]==='redo')?{back:state.back.slice(-1),forward:state.forward.slice(-1)}:{}),
    // A reset needs the drawing of the start of the conversation.
    ...(ops.some(o=>o[0]==='reset')?{initial:state.initial}:{}),
    // Conversation edit register (same-again follow-ups).
    ...(state.lastSet?{lastSet:state.lastSet}:{}),
    ...(state.lastEdit?{lastEdit:state.lastEdit}:{}),
    // The memory of the session, where the conversation carries over what the visitor told of themselves.
    ...(state.world?{memory:{world:state.world,names:state.names,...(state.associations?{associations:state.associations}:{}),index:state.index}}:{}),expectedStart,expectedInput,calls,
    reply:done.presentation.text,replySyntax:done.replySyntax,after:after.scene,afterDigest:digest(after.scene),
    afterFocus:after.focus,targets}}
}
async function perform(...args){
  try{return await act(...args,true)}
  catch(e){if(!(e instanceof Skip)||!e.message.startsWith('lookup'))throw e}
  return act(...args,false)
}
// The declared calls are what the policy is taught. Where a rule of the tool that corrects a hint changes one of them,
// the wording is one that the rule misreads, and the policy never saw it: 270 messages of round seventeen, on
// 26 December. Such a message is carried out without those rules, and its row says so, for the packer.
const correcting=['name','arrow','pairs','property','size']
async function performed(state,input,ops,row){
  try{return await perform(state,input,ops,row)}
  catch(e){if(!(e instanceof Skip)||!e.message.startsWith('editor'))throw e}
  const rules=active.host.parameterRules
  active.host.parameterRules={...rules,...Object.fromEntries(correcting.map(k=>[k,false]))}
  try{
    const result=await perform(state,input,ops,{...row,rulesOff:correcting})
    tally('carried out without the rules that correct a hint')
    return result
  }finally{active.host.parameterRules=rules}
}
async function conversation(frame,labels,key,others){
  const fill=s=>s.replace(/\{([A-H])\}/g,(_,k)=>labels[k])
  // The writer may give the nodes of the board a colour or a shape: "colour":{"A":"red"}. Until 26 December, 13:42 that was not read
  // and every node was grey: 57 conversations of the eighteenth round.
  for(const key of ['colour','shape'])for(const k of Object.keys(frame.board[key]??{}))need(frame.board.nodes.includes(k),'the board gives a look to no node of its own')
  let scene=initial([...frame.board.nodes.map(k=>[labels[k],frame.board.colour?.[k]??'grey']),...others.map(x=>[x,'grey'])])
  for(const [k,shape] of Object.entries(frame.board.shape??{}))scene.objects.find(o=>o.label===labels[k]).shape=shape
  const node=k=>scene.objects.find(o=>o.label===labels[k]).id
  for(const [a,b] of frame.board.edges??[])[scene]=add(scene,'edge','',{start:node(a),end:node(b)})
  const rows=[],id='starts162-'+frame.id+'-'+key,base={parent:'starts162-'+frame.id,writer:frame.writer??'opus',split:'train'}
  let state=start(scene),history=[]
  // A reset goes back to the drawing of the start of the conversation: its message is run from a state that holds it.
  const firstScene=scene
  let resets=false
  // What the visitor told of themselves stays in the memory of the session for the messages after it, as on the page:
  // carried over in a conversation that tells or asks such a fact, and in no other.
  const remembers=frame.turns.some(t=>t.some(x=>x.do.some(o=>toAssistant.has(o[0])&&o[0]!=='reply')))
  // From version 8 every row starts from the state that the encoder rebuilds from it: the drawing, the focus, the
  // register of the conversation, and the interview as the earlier messages of this conversation left it. In one
  // name version of three the assistant has asked a question of the interview before the first message; in the
  // others no question is open until one is asked. The profile calls of every message are kept in a log and
  // carried out again for the rows that follow, so a row meets scores and answered questions as the page does.
  // On the page a question is open most of the time, and the fits before had no drawing request in that state:
  // "make 5 nodes" then drew a node named "5" (review of 24 December, 21:08).
  const interviewed=run.extensions&&key%3===1,log=[]
  const openingAxis=policyConfig.bank[parseInt(digest(frame.id+'/'+key).slice(0,8),16)%policyConfig.bank.length].id
  const at=(s,t)=>{
    if(!run.extensions)return [s,{}]
    let from={...start(s.scene),...(resets?{initial:firstScene}:{}),...(remembers&&s.world?{world:s.world,names:s.names,...(s.associations?{associations:s.associations}:{}),index:s.index}:{}),focus:s.focus??'',...(s.mentions?{mentions:s.mentions}:{}),...(s.namedGroups?{namedGroups:s.namedGroups}:{}),...(s.story?{story:s.story}:{}),...(s.lastSet?{lastSet:s.lastSet}:{}),...(s.lastEdit?{lastEdit:s.lastEdit}:{}),back:s.back??[],forward:s.forward??[],last:s.last??''}
    const context={}
    bank.splice(0,bank.length,...policyConfig.bank)
    if(interviewed){
      const {prompt,syntax}=policyConfig.questions.readings.find(v=>v.id===openingAxis)
      bank.splice(0,bank.length,...policyConfig.bank.filter(b=>b.id===openingAxis),...policyConfig.bank.filter(b=>b.id!==openingAxis))
      from=withInitialQuestion(active,from,{axis:openingAxis,prompt,syntax})
      Object.assign(context,{opening:'assistant',openingAxis,initialQuestion:{axis:openingAxis,prompt,syntax}})
    }
    if(log.length){
      from=withInterviewLog(active,from,log)
      context.interviewLog=structuredClone(log)
    }
    return [from,context]
  }
  // What a message did to the interview, for the rows after it: the question closed once, every score once, one
  // question asked, as the page takes a message that is run in parts.
  const logged=taught=>{
    const calls=taught.flatMap(r=>r.calls).filter(c=>c.type.startsWith('tool.profile-')).map(({type,args})=>({type,args}))
    const once=[],seen=new Set()
    for(const c of calls){
      const k=c.type==='tool.profile-infer'?c.type+c.args.axis:c.type
      if(!seen.has(k)){seen.add(k);once.push(c)}
    }
    // A question is asked after everything else of the message.
    once.sort((x,y)=>(x.type==='tool.profile-ask')-(y.type==='tool.profile-ask'))
    if(once.length)log.push([(log.at(-1)?.[0]??0)+1,once])
  }
  let inParts=false
  for(const [t,turn] of frame.turns.entries()){
    const raw=turn.map(s=>fill(s.text)).join(''),say=raw[0].toUpperCase()===raw[0]||key%4===0?raw:raw[0].toUpperCase()+raw.slice(1)
    // The stem of a series is written in the message as it is, "N1 to N6": it is no letter that stands for a name.
    const op=o=>o[0]==='series'?o:o.map((x,i)=>i&&/^[A-H]$/.test(x)?labels[x]:x)
    const ops=turn.flatMap(s=>s.do.map(op))
    resets=ops.some(o=>o[0]==='reset')
    if(!ops.length)tally('message without a task')
    // The page undoes a message as one step; here a message in parts left one step for each part.
    if(inParts&&ops.some(o=>o[0]==='undo'||o[0]==='redo')){tally('a step back over a message in parts');return rows}
    inParts=false
    let read
    try{read=await aligned(say)}catch{tally('unread');return rows}
    const own={...base,say,kind:'talk-'+frame.kind}
    let whole
    try{const [from,context]=at(state,t);whole=await performed(from,read,ops,{...own,...context,id:id+'-t'+t+'-w',history:structuredClone(history)});rows.push(whole.row);tally('message whole')}
    catch(e){if(!(e instanceof Skip))throw e;tally('message whole: '+e.message);if(process.env.SHOW)console.error('SKIP '+e.message.slice(0,60)+' | '+say.slice(0,150).replace(/\n/g,' / ')+' | '+JSON.stringify(ops).slice(0,160)+' | '+state.scene.objects.filter(o=>o.kind==='node').map(o=>o.label+(o.colour==='grey'?'':':'+o.colour)+(o.shape==='rounded'?'':':'+o.shape)).join(', ').slice(0,170))}
    const parts=project(useChunker?sentences(read.syntax,read.sourceOrder,read.chunks):[sentences(read.syntax,read.sourceOrder)[0]]).parts
    if(parts.length<2){
      if(!whole)return rows
      state=whole.state
      const {history:_,targets:__,...past}=whole.row;history.push(past)
      logged([whole.row])
      continue
    }
    try{
      const placed=positions(say,parts.map(p=>p.flatMap(u=>u.sourceOrder))),where=placed.flat()
      const part=i=>{let u=0;while(u+1<placed.length&&i>=placed[u+1][0])u++;return u}
      const goals=parts.map(()=>[]),asked=new Set()
      let from=0
      for(const s of turn){
        const a=from,b=a+fill(s.text).length
        from=b
        const touched=[...new Set(where.filter(i=>i>=a&&i<b).map(part))]
        if(s.do.length)for(const u of touched)asked.add(u)
        for(const o of s.do.map(op)){
          const i=o[0]==='node'?low(say.slice(a,b)).indexOf(low(o[1])):-1
          if(i<0)need(touched.length===1,'a clause is cut')
          goals[i<0?touched[0]:part(a+i)].push(o)
        }
      }
      // As in the chat: a later part knows the nodes its earlier parts spoke of.
      let now={...state,namedGroups:[state.mentions??[]]}
      const past=structuredClone(history),made=[]
      for(const [i,p] of parts.entries()){
        // Taught as a remark only where the writer marked the text as asking for nothing.
        need(goals[i].length||!asked.has(i),'part without a task')
        if(!goals[i].length)tally('remark part')
        const input={syntax:p.map(u=>u.map(serialize).join('\n')).join(' || '),sourceOrder:p.length>1?p.map(u=>u.sourceOrder):p[0].sourceOrder,...(useChunker?{chunks:p.length>1?p.map(u=>u.chunks):p[0].chunks}:{})}
        const [from,context]=at(now,t)
        const same=x=>digest([request(active,from,x).enc.features])
        assert.equal(same(sentences(input.syntax,input.sourceOrder,input.chunks)),same(p),'part encoding differs from the chat')
        const r=await performed(from,input,goals[i],{...own,...context,kind:own.kind+'-part',id:id+'-t'+t+'-p'+i,history:structuredClone(past)})
        made.push(r.row)
        const {history:_,targets:__,...one}=r.row
        past.push(one);now=r.state
      }
      tally('message split');rows.push(...made);inParts=made.length>1
      const {namedGroups,...left}=now
      state=left;history=past
      logged(whole?[whole.row]:made)
    }catch(e){
      if(!(e instanceof Skip))throw e
      tally('message split: '+e.message)
      if(!whole)return rows
      state=whole.state
      const {history:_,targets:__,...past}=whole.row;history.push(past)
      logged([whole.row])
    }
  }
  return rows
}
if(existsSync(out))throw Error('Output exists')
let n=0
for(const [f,frame] of frames.entries()){
  if(f%+lanes!==+lane)continue
  for(let k=0;k<+copies;k++){
    const r=rng('starts162/'+frame.id+'/'+k)
    const talk=!!frame.turns,shown=talk?frame:onBoard(frame,k,r),pool=[]
    const slots=talk?[...new Set([...frame.board.nodes,...frame.turns.flat().flatMap(s=>[...s.text.matchAll(/\{([A-H])\}/g)].map(x=>x[1]))])]:[...shown.board,...shown.nodes]
    // One label inside another has two readings in the same message.
    for(const label of shuffled(families[r(families.length)].labels,r)){
      const low=label.toLowerCase()
      if(!pool.some(x=>x.toLowerCase().includes(low)||low.includes(x.toLowerCase())))pool.push(label)
    }
    if(pool.length<slots.length){tally('family too small');continue}
    const lower=r(4)===0&&!process.env.LABELS
    const labels=Object.fromEntries(slots.map((s,i)=>[s,lower?pool[i].toLowerCase():pool[i]]))
    // Unrelated neighbours, on every other board that is not blank.
    // A conversation that speaks of all the nodes gets none: its writer declared a change for every node of the board.
    const speaksOfAll=talk&&frame.turns.flat().some(s=>s.text.toLowerCase().split(/[^a-z]+/).some(k=>parameterBook.universal.includes(k)))
    // From version 16 none either where the conversation works on a node that the message does not name: "the last
    // two", "the others", "the rest" were said of the writer's board, and with neighbours after it they are others.
    const unnamed=talk&&run.host.describedLookup&&frame.turns.some(t=>t.some(s=>s.do.some(o=>o[0]!=='node'&&o.slice(1).some(x=>/^[A-H]$/.test(x)&&!t.some(q=>q.text.includes('{'+x+'}'))))))
    const others=!speaksOfAll&&!unnamed&&(talk?shown.board.nodes:shown.board).length&&r(2)?pool.slice(slots.length,slots.length+1+r(4)):[]
    let rows
    try{rows=await (talk?conversation:example)(shown,labels,k,others)}
    catch(e){if(/Rejected reading/.test(e.message)){tally('unread');continue}throw Error(frame.id+': '+e.stack)}
    // A version that shows the policy no earlier message needs none in the row: the drawing before the request is there.
    // The check at packing is then on what the policy is shown, not on the names of the wires of a turn.
    if(run.host.inputView?.requests===false)rows=rows.map(({expectedStart,...x})=>({...x,history:[]}))
    if(rows.length)appendFileSync(out,rows.map(x=>JSON.stringify(x)).join('\n')+'\n')
    n+=rows.length
  }
}
console.log(JSON.stringify({rows:n,counts},null,1))
await runtime.lib.close();await close()
