import book from './parameters/book.mjs'
import {wire,str,atom,ref,get,all} from '../common/wires.mjs'
import {handle,view,bar,question} from '../common/state.mjs'
import {edit,lookup,fresh,requireThat as check} from './scene.mjs'
import {links} from './figures.mjs'
import {told,fitting} from './sketch.mjs'
import {layoutParameters} from './parameters/layout.mjs'
import {parameters} from './parameters/index.mjs'
import {asksFor} from './parameters/request.mjs'
import {saidEdit,saidSeries,saidLinks,saidSketch,saidRow,saidThing,saidDrawing,saidCount} from './said.mjs'
import {speakerAliasResult} from './lookup.mjs'
import {resolveReference} from './parameters/target.mjs'
import {shortId} from './parameters/references.mjs'
import {outOfReach} from './parameters/negation.mjs'
import {groundedNode,appendProvenance} from './grounded-step1.mjs'
import {materializeDiscussion,enrichSketch,groundedBars,formatBarReply,groundedArrows,isNumericAmount} from './grounded-step2.mjs'
import {surfaceWorkingMemoryCover} from '../common/working-memory/replies.mjs'
import {stripSubjectKey} from '../common/working-memory/schema.mjs'
import {WH_WORDS,REPORT_VERBS} from '../common/knowledge-base/grammar.mjs'
import {formAmong} from '../common/words/index.mjs'
import {render} from './svg.mjs'
import {sha256} from './drawing-hashes.mjs'
import {bound} from '../common/register.mjs'
import registerBook from './register-book.mjs'
const encoder=new TextEncoder()
export const digest=svg=>Array.from(sha256(encoder.encode(svg)),b=>b.toString(16).padStart(2,'0')).join('')
function describe(o){
  return o.kind==='node'?o.label+' ('+o.shape+', '+o.colour+', '+o.size+', x='+o.x+', y='+o.y+')':o.kind+' '+(o.label||o.id)
}
// A read can establish the subject of the next turn, without selecting a
// target for any operation in the current one. Only completed calls count.
export function discussedNode(scene,requested,events){
  const reads=requested.filter(c=>c.type==='tool.draw-find'||c.type==='tool.draw-inspect')
  if(!reads.length||requested.some(c=>c.type==='tool.draw-select'))return
  const results=new Map(events.filter(w=>w.type==='draw.outcome'||w.type==='draw.result')
    .map(w=>[get(w,'by'),w]))
  let subject
  for(const call of reads){
    const result=results.get(call.id)
    if(!result||get(result,'status')!==(call.type==='tool.draw-find'?'found':'answer'))return
    const ids=all(result,'object')
    if(ids.length!==1||subject&&subject.id!==ids[0])return
    subject={id:ids[0],call,result}
  }
  if(scene.objects.some(o=>o.id===subject.id&&o.kind==='node'))return subject
}

export function direction(s,op){
  const stack=op==='undo'?s.back:s.forward
  check(op==='reset'||stack.length,'Empty history')
  const [target,focus]=op==='reset'?[s.initial,'']:stack.at(-1)
  return [{...target,serial:Math.max(s.scene.serial,target.serial),revision:s.scene.revision+1},focus]
}

// Said where the policy found nothing to do for a request, in turn: no reason is given, since it covers what no tool does.
function speakerAliases(s,story){
  const aliases=new Set()
  if(typeof story?.userName==='string'&&story.userName.trim())aliases.add(story.userName.trim().toLowerCase())
  if(Array.isArray(story?.speakerAliases))
    for(const n of story.speakerAliases)if(typeof n==='string'&&n.trim())aliases.add(n.trim().toLowerCase())
  const journal=Array.isArray(s?.world?.journal)?s.world.journal:[]
  const latestUserNames=journal.filter(e=>e&&(e.subject==='user'||e.subject==='party.user')&&e.field==='name')
  if(latestUserNames.length){
    const last=latestUserNames.at(-1)
    if(last?.positive&&typeof last.value==='string'&&last.value.trim()){
      aliases.add(last.value.trim().toLowerCase())
    }
  }else if(Array.isArray(s?.names)){
    for(const entry of s.names)
      if(Array.isArray(entry)&&entry[0]==='user'&&typeof entry[1]==='string'&&entry[1].trim())
        aliases.add(entry[1].trim().toLowerCase())
  }
  return [...aliases]
}
const cannot=['Sorry, I can’t do that one, so I left the drawing as it was.','That’s not something I can do, I’m afraid. The drawing is unchanged.',
  'I can’t help with that here, sorry. Nothing on the drawing changed.','Sorry, that’s beyond what I can do. The drawing stays as it is.']
export function draw({c,s,op,args,a,by,id,add,put,mem,evidence,same,scope,register,row},draft){
  let {scene,focus,pending,revision,matches,history,response,svg,story}=draft
  const item=k=>lookup(scene,k)
  function answer(text,status='answer',ids=[],removed=[]){
    check(text,'Empty response')
    response=text
    return add('result',ref('by',by),ref('revision',revision),atom('status',status),str('text',text),
               ...ids.map(k=>ref('object',k)),...removed.map(k=>str('removed',k)))
  }
  if(op==='complete-link'){
    check(pending,'No open link')
    const [field,anchor,ids]=pending
    check((field==='from'||field==='to')&&anchor,'Missing direction or anchor')
    check(ids.length<2||ids.includes(a.choice),'Not one of the proposed nodes')
    a[field]=a.choice
    a[field==='from'?'to':'from']=anchor
    delete a.choice
    op='arrow'
  }
  if(op==='help'||op==='examples'){
    const entries=op==='help'?c.book.help:c.book.example
    // Sentences, one a line, not a row of fields.
    answer(op==='help'?'Here is what I can do.\n'+Object.entries(entries).map(([k,v])=>k+': '+v).join('\n'):
      'Some things you could try:\n'+Object.entries(entries).map(([k,v])=>k+': “'+v.split('|').join('”, then “')+'”').join('\n'))
  }else if(op==='cancel'){
    // With a question open it is taken back. With none open the policy found nothing to do for a request.
    const open=pending
    pending=null
    if(!open&&c.groundedContext===true&&scope?.inferred){
      const cover=surfaceWorkingMemoryCover(scope.inferred)
      if(cover?.body){
        const parts=(scope.parts??[]).filter(p=>!p.literal&&!p.symbol)
        const isAsk=(scope.chunks??[]).some(gs=>gs.some(g=>g.kind==='verb'&&g.form==='interrogative'))||
          (scope.parts??[]).some(p=>p.ask)||parts.some(p=>WH_WORDS.has(p.key))
        const firstVerb=parts.find(p=>p.kind==='verb')
        const fv=firstVerb?.key??''
        const lead=parts[0]?.key??''
        const isReportWord=w=>Boolean(w&&(REPORT_VERBS.has(w)||w==='name'||w==='list'||w==='give'||w==='remind'||w==='show'||w==='find'||w==='point'))
        const isVerbalImp=isReportWord(fv)||(!fv&&isReportWord(lead))
        const refuseLine=c.saidAnswers?cannot[Math.floor(s.index/2)%cannot.length]:'I left the drawing unchanged.'
        if(isAsk||isVerbalImp){
          answer(cover.body,'unchanged')
        }else if(cover.kind==='nothing'){
          answer(cover.body+' I left the drawing unchanged.','unchanged')
        }else{
          answer(cover.body+' '+refuseLine,'unchanged')
        }
        return {scene,focus,pending,revision,matches,history,response,svg,story}
      }
    }
    answer(c.saidAnswers&&!open?cannot[Math.floor(s.index/2)%cannot.length]:'I left the drawing unchanged.','unchanged')
  }else if(op==='export'){
    svg=render(c,scene)
    add('svg',ref('by',by),ref('revision',revision),str('digest',digest(svg)))
  }else if(op==='all'){
    const list=scene.objects.filter(o=>o.kind==='node')
    check(list.length>=2,'Not enough nodes')
    add('selection',ref('source',by),...list.map(n=>ref('member',n.id)))
  }else if(op==='pair'||op==='include'){
    const list=op==='pair'?[a.first,a.second]:[...a.selection,a.member]
    check(new Set(list).size===list.length,'Select distinct nodes.')
    add('selection',ref('source',by),...list.map(k=>ref('member',k)))
  }else if(op==='find'){
    // An expression that points at what the conversation named before is resolved by the virtual machine from
    // its register. Everything else is looked up on the drawing.
    const meant=c.conversationRegister&&register?
      bound(registerBook,{mentions:register.mentions.filter(k=>scene.objects.some(o=>o.id===k)),
        recent:register.recent?.filter(k=>scene.objects.some(o=>o.id===k)),
        focus,groups:register.groups,
        made:scene.objects.filter(o=>o.kind==='node'&&!s.scene.objects.some(q=>q.id===o.id)).map(o=>o.id)},a.query,register.named):undefined
    // Without those that the message leaves out: "Pink for all of them but Kiln".
    const left=meant?.objects.length>1&&c.parameterRules?.negation&&scope?outOfReach(scope,scene,true):undefined
    if(left?.size)meant.objects=meant.objects.filter(k=>!left.has(k))
    const said=meant?.objects.length&&meant.objects.every(k=>scene.objects.some(o=>o.id===k))?meant:undefined
    const speakerInfo=story?.speaker?{speakerId:story.speaker,aliases:speakerAliases(s,story)}:undefined
    const aliasMatch=!said&&speakerInfo?speakerAliasResult(scene,a.query,speakerInfo):null
    const result=said?{status:'found',objects:said.objects,basis:said.objects.map(()=>said.basis)}:
      aliasMatch??resolveReference(c,scene,a.query,focus,scope,{type:'tool.draw-find',args,mem,evidence})
    if(aliasMatch&&scope){
      if(aliasMatch.status==='found'&&aliasMatch.objects.length===1)
        scope.references.push({id:aliasMatch.objects[0],query:a.query})
      if(Array.isArray(scope.notes))
        scope.notes.push({rule:'lookup',decision:'rule',confidence:'strong',overrode:false,hint:{query:a.query},
          resolved:{query:a.query,status:aliasMatch.status,objects:aliasMatch.objects},
          reason:aliasMatch.status==='ambiguous'?'speaker alias matches both speaker node and distinct board node':'confirmed visitor name aliases speaker node',
          segment:null,consumed:[],used:[],skipped:[]})
    }
    // The name that was looked for in vain stays with the empty result.
    matches=c.statesMisses&&result.status==='missing'?Object.assign([],{missed:a.query}):result.objects
    // What this part of the message has looked up, for the rule on a deletion beside a layout (parameters/index.mjs).
    if(scope)scope.lookups=[...(scope.lookups??[]),...matches]
    response=[...matches].map(k=>item(k).label||item(k).kind+' '+k).join(', ')||'No match.'
    add('outcome',ref('by',by),ref('revision',revision),atom('status',result.status),
        ...matches.map(k=>ref('object',k)),...result.basis.map(reason=>str('basis',reason)),
        ...result.guessed?[atom('guessed',result.guessed)]:[],
        ...(result.skipped??[]).map(token=>str('skipped',token)))
    // Whatever a lookup gives more than one of is also given as a row, the nodes of the lookup as one thing that an
    // edit can take as its target: "all the red ones", "both", "them". What the message leaves out is not in it.
    if(c.setTargets&&matches.length>1&&result.status==='found')
      add('selection',ref('source',by),...matches.map(k=>ref('member',k)))
  }else if(op==='ask'||op==='ask-link'){
    // An open question holds nodes. Where the lookup met arrows ("Remove the arrow." with three of them), the
    // question is asked all the same and its row leaves them out: with them the row was refused as malformed.
    const nodes=matches.filter(k=>item(k).kind==='node')
    pending=[a.problem,a.anchor||'',nodes]
    put(question(id(),pending))
    // Nothing to choose from: say what was not done and leave no question open.
    const edges=matches.filter(k=>item(k).kind==='edge')
    if(a.problem==='target'&&matches.missed){
      pending=null
      const kept=(scope?.keptUnknown??[]).filter(u=>scene.objects.some(o=>o.id===u.id))
      if(kept.length){
        const list=kept.map(u=>'“'+u.label+'”').join(', ')
        answer('I left '+list+' untouched because I could not verify that condition ('+kept[0].reason+').','unchanged')
      }else{
        const parts=(scope?.parts??[]).filter(p=>!p.literal&&!p.symbol)
        const isAsk=(scope?.chunks??[]).some(gs=>gs.some(g=>g.kind==='verb'&&g.form==='interrogative'))||
          (scope?.parts??[]).some(p=>p.ask)||(parts.length>0&&WH_WORDS.has(parts[0]?.key))
        const cover=isAsk&&c.groundedContext===true&&scope?.inferred?surfaceWorkingMemoryCover(scope.inferred):null
        const missedKey=stripSubjectKey(matches.missed)
        if(cover?.kind==='conclusion'&&cover.body&&missedKey&&stripSubjectKey(cover.item?.subject)===missedKey){
          answer(cover.body,'unchanged')
        }else{
          answer('I can’t find “'+matches.missed+'” on the drawing, so I left that unchanged.','unchanged')
        }
      }
    }else if(c.fullReplies&&a.problem==='which'&&!nodes.length&&edges.length>1){
      const choices=edges.map(k=>(shortId(item(k))?shortId(item(k))+' (':'')+item(item(k).start).label+' → '+item(item(k).end).label+(shortId(item(k))?')':''))
      answer('Which arrow, '+choices.join(' or ')+'?','question')
    }else{
      const custom=(a.problem==='which'&&nodes.length>1)||(a.anchor&&nodes.length>1)
      answer(custom?'Which one, '+nodes.map(k=>item(k).label).join(' or ')+'?':c.book.issue[a.problem],'question')
    }
  }else if(op==='select'){
    const multi=matches.length>1&&matches.includes(a.target)?matches.filter(k=>item(k).kind==='node'):null
    focus=a.target
    add('focus',ref('object',focus))
    answer(multi&&multi.length>1
      ?'Matched '+multi.map(k=>'“'+item(k).label+'”').join(', ')+'; only one object can be selected at a time, so I selected '+describe(item(focus))+'.'
      :'Selected '+describe(item(focus))+'.')
  }else if(op==='count'){
    check(Object.hasOwn(c.book.category,a.kind),'Unknown kind')
    const list=scene.objects.filter(o=>a.kind==='object'||o.kind===a.kind||a.kind==='box'&&o.kind==='node'&&c.book.primitives[o.shape]==='box')
    answer(c.saidAnswers?saidCount(list.length):list.length+'.','answer',list.map(o=>o.id))
  }else if(op==='explain'){
    answer(s.last||'No change yet.')
  }else if(op==='discussion'){
    // The switch of drawing from the discussion, in the register of the conversation. The policy selected the
    // tool; which of the two is asked stands in the wording: a word of stopping or a negation switches it off.
    check(c.extensions,'Discussion switch unavailable')
    const off=(scope?.parts??[]).some(p=>!p.literal&&(book.discussionOff.includes(p.key)||book.negative.includes(p.key)||p.kind==='negation'))
    story={...story,off}
    if(!off&&scope?.inferred?.graph?.entities?.length){
      const mat=materializeDiscussion(c,scene,scope.inferred,story,focus)
      if(mat){
        const old=scene
        ;({scene,focus,story}=mat)
        const removed=old.objects.filter(o=>!scene.objects.some(n=>o.id===n.id)).map(o=>o.id)
        matches=[];pending=null
        revision=add('revision',atom('number',scene.revision),ref('by',by)).id
        for(const o of scene.objects){
          if(!mem.has(o.id))put(handle(o))
          if(!old.objects.some(q=>same(q,o)))put(view(c,id(),o,revision))
        }
        if(focus)add('focus',ref('object',focus))
        answer(mat.said,'changed',focus?[focus]:[],removed)
        return {scene,focus,pending,revision,matches,history,response,svg,story}
      }
    }
    answer(off?'I will not draw from what you tell me. Say “draw what I say” to switch it back on.':'I will draw what you tell me.')
  }else if(op==='inspect'||op==='inventory'){
    // Consult verified board & board-history workingMemory conclusions first when this answering tool runs
    // (Opus #9 §2a & §4a: e.g. "Which node did I delete?", "What was Lyon called before?", "Which thing on the board is no tool?").
    if(c.groundedContext===true&&scope?.inferred){
      const wm=scope.inferred
      const concs=Array.isArray(wm.conclusions)?wm.conclusions:[]
      const hasBoardSet=Array.isArray(wm.sets)&&wm.sets.some(st=>st?.kind==='board.node')
      const targetObj=op==='inspect'?item(a.target):null
      const boardConc=concs.find(cc=>cc&&cc.verdict!=='unknown'&&(cc.explanation||cc.answer)&&(
        cc.rel==='deleted'||
        (cc.rel==='previous_label'&&(!targetObj||String(cc.subject??'').toLowerCase()===String(targetObj.label??'').toLowerCase()))||
        hasBoardSet
      ))
      if(boardConc){
        const body=String(boardConc.explanation||boardConc.answer).trim()
        if(body){
          answer(body,'answer',targetObj?[targetObj.id]:[])
          return {scene,focus,pending,revision,matches,history,response,svg,story}
        }
      }
    }
    const list=op==='inspect'?(matches.length>1&&matches.includes(a.target)?matches.map(item):[item(a.target)]):scene.objects
    const lines=list.map(o=>{
      let line=describe(o)
      if(o.kind==='edge')line+=' '+item(o.start).label+' → '+item(o.end).label
      else if(o.kind==='group')line+=' ('+o.members.map(k=>item(k).label).join(', ')+')'
      else{
        for(const e of scene.objects)if(e.start===o.id)line+=' → '+item(e.end).label
        for(const e of scene.objects)if(e.end===o.id)line+=' ← '+item(e.start).label
      }
      return line
    })
    if(op==='inventory')for(const [k,v] of scene.bars)lines.push(k+' = '+v)
    // From version 14 a question about the drawing is answered in sentences.
    answer(c.saidAnswers?op==='inspect'?list.map(o=>saidThing(scene,o)).join(' '):saidDrawing(scene):lines.join(' / ')||'The board is empty.','answer',list.map(o=>o.id))
  }else{
    check(!history,'Use history commands separately.')
    const old=scene
    let series
    let groundedNote=''
    let barPlan=null
    const rawNodeName=op==='node'?a.name:undefined
    // What the drawing says already, where the call asks for nothing new.
    let already
    if(['undo','redo','reset'].includes(op)){
      if(scope?.refusals?.some(n=>n.clearedRefused)){
        const cleared=scope.refusals.find(n=>n.clearedRefused)
        const explicitControl=(scope.parts??[]).some(p=>!p.literal&&!p.symbol&&formAmong(p.key,[op]))
        if(!explicitControl){
          const msg=cleared?.issue??'The message does not ask to clear the drawing, so nothing was removed.'
          throw Object.assign(Error(msg),{resolution:{
            rule:'clear',
            decision:cleared?.asked?'ask':'refuse',
            confidence:'strong',
            overrode:false,
            hint:{...a},
            reason:'no word of clearing in the request',
            segment:null,consumed:[],used:[],skipped:[]
          }})
        }
      }
      if(op==='reset'&&scope)parameters(c,scene,'reset',a,scope)
      check(revision==='rev','History must be first')
      history=op
      ;[scene,focus]=direction(s,op)
    }else{
      if(op==='bar'){
        const presentArgs=Object.values(args).filter(v=>v!==undefined&&v!==null&&v!=='')
        const hasExplicitAmount=args.amount!==undefined&&args.amount!==null&&args.amount!==''
        const explicitNumeric=hasExplicitAmount&&presentArgs.every(k=>evidence.has(k))&&isNumericAmount(a.amount)
        const gBar=!explicitNumeric&&c.groundedContext===true&&scope?.inferred?groundedBars(scope.inferred,a):null
        if(gBar)barPlan=gBar
        else check(hasExplicitAmount&&presentArgs.every(k=>evidence.has(k))&&isNumericAmount(a.amount),'Bar chart needs explicit values.')
      }
      // Switched off, nothing is drawn from what the visitor tells, by any tool: a node or an arrow is added only
      // where the message asks for one. Owner, 25 December: with the Auto-draw box unticked the page still drew
      // from talk; 10 of 20 plain statements did, "Orders go to Shipping.", through the node and arrow tools.
      if(story?.off&&c.extensions&&scope&&['node','arrow','links'].includes(op)&&!asksFor(c,scope))
        throw Object.assign(Error('Auto-draw is off, so I drew nothing from that. Ask for it, “add a node …”, or switch Auto-draw on.'),
          {resolution:{rule:'discussion',decision:'refuse',confidence:'strong',overrode:false,hint:{...a},
            reason:'drawing from the discussion is switched off and the message does not ask for a drawing',segment:null,consumed:[],used:[],skipped:[]}})
      if(op==='links'){
        // The arrows that the layout suggests between the selected nodes, each with the next automatic label.
        // The layout is the one the request names, else the one of the drawing.
        check(c.extensions,'Links unavailable')
        const chosen=new Set(a.members)
        const order=(scene.layout?.order??scene.objects.map(o=>o.id)).filter(k=>chosen.has(k)&&item(k).kind==='node')
        check(order.length>=2&&order.length===chosen.size,'Two nodes at least')
        const said=scope?layoutParameters(c,{axis:''},scope):undefined
        const axis=said?.resolved.axis??scene.layout?.axis??'row'
        const joined=(from,to)=>scene.objects.some(o=>o.kind==='edge'&&(o.start===from&&o.end===to||o.start===to&&o.end===from))
        const pairs=links(axis,order.length).map(([i,j])=>[order[i],order[j]]).filter(([from,to])=>!joined(from,to))
        // Nothing left to connect: said in the tool's own words, as a refusal with its reason.
        if(!pairs.length)throw Object.assign(Error('These nodes are already connected.'),{resolution:{rule:'links',decision:'refuse',
          confidence:'strong',overrode:false,hint:{},reason:'every pair that the layout suggests is connected',segment:null,consumed:[],used:[],skipped:[]}})
        const taken=new Set(scene.objects.map(o=>o.label.toLowerCase()))
        let number=0
        for(const [from,to] of pairs){
          do number++;while(taken.has((book.arrowStem+number).toLowerCase()))
          ;[scene]=edit(c,scene,'arrow',{from,to,label:book.arrowStem+number})
        }
        series={said:c.fullReplies?saidLinks(pairs.length,axis):pairs.length+(pairs.length===1?' arrow':' arrows')+', as a '+axis+'.'}
        focus=''
      }else if(op==='sketch'){
        // What the message tells about the subject the policy pointed at, as nodes and labelled arrows.
        check(c.extensions,'Sketch unavailable')
        // Switched off: the message is heard and nothing is drawn. No refusal: the policy did what it does.
        if(story?.off){
          // From version 10 the words of having heard change with every reply; the first one says why nothing
          // is drawn.
          let heard='Noted. I am not drawing from what you tell me.'
          if(c.variedReplies&&c.acknowledge){
            const made=c.acknowledge(story,scope?.sentences??[])
            heard=story.offSaid?made.wording:made.wording+' I am not drawing from what you tell me.'
            story={...made.story,offSaid:true}
          }
          answer(heard,'unchanged')
          return {scene,focus,pending,revision,matches,history,response,svg,story}
        }
        const {named,relations}=told(scope?.chunks??[],a.subject)
        const node=k=>scene.objects.find(o=>o.id===k&&o.kind==='node')
        // A thing is the node of that name, or the one node whose name ends with it or with which it ends:
        // "the ferry" after "the small ferry". Two nodes that fit leave it a thing of its own.
        const byLabel=name=>{
          const nodes=scene.objects.filter(o=>o.kind==='node'),words=v=>v.toLowerCase().split(' ')
          const exact=nodes.find(o=>o.label.toLowerCase()===name.toLowerCase())
          if(exact)return exact
          const ends=(long,short)=>long.length>short.length&&short.every((v,i)=>v===long[long.length-short.length+i])
          const near=nodes.filter(o=>ends(words(o.label),words(name))||ends(words(name),words(o.label)))
          return near.length===1?near[0]:undefined
        }
        // A name that an arrow already carries as its label gets the next free one.
        const make=name=>{
          let created
          ;[scene,created]=edit(c,scene,'node',{name:fresh(scene,name)})
          focus=created
          story={...story,sketchIds:[...(story?.sketchIds??[]),created]}
          return created
        }
        // The speaker is one node through the conversation: named as he names himself, "Me" until he does.
        // Never adopt or rename an explicit board node created by the user outside draw-sketch.
        function speaker(){
          const owned=o=>!!o&&(story?.sketchIds??[]).includes(o.id)
          const prev=node(story?.speaker)
          let known=owned(prev)?prev:undefined
          if(named&&known&&known.label!==named&&!byLabel(named))[scene]=edit(c,scene,'rename',{target:known.id,name:named})
          const found=byLabel(named??book.speakerName)
          const reusable=owned(found)?found:undefined
          const id=known?.id??reusable?.id??make(named??book.speakerName)
          story={...story,speaker:id}
          return id
        }
        const end=e=>e.speaker?speaker():e.back?node(story?.last)?.id??node(focus)?.id:byLabel(e.label)?.id??make(e.label)
        const lines=[]
        if(named&&!relations.length)speaker()
        for(const r of relations){
          const from=end(r.from),to=from&&end(r.to)
          if(!to||from===to||scene.objects.some(o=>o.kind==='edge'&&o.start===from&&o.end===to))continue
          // The verb as it is, also where another arrow carries it; a name of a node is not taken.
          const taken=scene.objects.some(o=>o.kind!=='edge'&&o.label.toLowerCase()===r.label.toLowerCase())
          ;[scene]=edit(c,scene,'arrow',{from,to,label:taken?fresh(scene,r.label):r.label})
          lines.push('an arrow “'+r.label+'” from “'+item(from).label+'” to “'+item(to).label+'”')
          if(!r.from.speaker)story={...story,last:from}
          focus=from
        }
        // Nothing new to draw about this subject: heard, and the drawing stays as it is.
        if(scene===old&&scope?.inferred){
          const enriched=enrichSketch(c,scene,scope.inferred,a.subject,story,focus)
          if(enriched){
            ;({scene,focus,story}=enriched)
            lines.push(...enriched.lines)
            if(enriched.provenance)groundedNote=enriched.provenance
          }
        }
        if(scene===old){
          let heard='Noted.'
          if(c.variedReplies&&c.acknowledge){
            const made=c.acknowledge(story,scope?.sentences??[])
            heard=made.wording
            story=made.story
          }
          answer(heard,'unchanged')
          return {scene,focus,pending,revision,matches,history,response,svg,story}
        }
        // The layout that fits what is drawn, unless the visitor placed the nodes or chose a figure.
        const fit=scene.layout&&!scene.layout.manual&&['row','flow','hub','ring'].includes(scene.layout.axis)?
          fitting(scene.objects.filter(o=>o.kind==='node'),scene.objects.filter(o=>o.kind==='edge')):undefined
        if(fit){
          const members=scene.layout.order.filter(k=>k!==fit.first)
          ;[scene]=edit(c,scene,'layout',{members:fit.first?[fit.first,...members]:members,axis:fit.axis})
        }
        // The first sketch of a conversation says how to switch it off: on a phone no button explains itself.
        series={said:(c.fullReplies?saidSketch(lines.length?lines:[item(story.speaker).label]):(lines.join('; ')||item(story.speaker).label)+'.')+(groundedNote?' ('+groundedNote+')':'')+(story.told?'':' I draw what you tell me. Say “stop drawing what I say” to switch that off.')}
        story={...story,told:true}
      }else if(row){
        // A set of nodes where one node is asked for: the machine gives its members one at a time (common/sets.mjs)
        // and each is edited under the rules that hold for one. A node that a rule keeps is left and said.
        check(row.members.length>1,'A row of nodes is no target here')
        // An arrow from or to every node of a row: the node at its other end may be one of them, and an arrow that is
        // there already is not drawn a second time.
        if(op==='arrow'){
          const other=a[row.slot==='from'?'to':'from'],open=row.members.filter(k=>k!==other)
          check(!Array.isArray(other)&&open.length&&open.every(k=>item(k).kind==='node'),'An arrow of a row needs one node at its other end')
          row.members.splice(0,row.members.length,...open)
        }
        // Nodes that are moved together keep their places among themselves: how each would move is read first.
        const together=op==='move'||op==='shift',moves=[]
        const {done,said}=row.each(member=>{
          const given=parameters(c,scene,op,{...a,[row.slot]:member},scope,true)
          if(together)moves.push(given)
          else [scene]=edit(c,scene,op,given,false)
        })
        if(together)[scene]=edit(c,scene,'together',{op,moves})
        series={said:[saidRow(c,op,old,scene,done,row.slot,a),...said].join(' ')}
        focus=''
      }else if(barPlan){
        for(const entry of barPlan.entries)[scene]=edit(c,scene,'bar',{label:entry.label,amount:String(entry.amount)})
        series={said:formatBarReply(barPlan)}
      }else if(op==='arrow'&&scope?.inferred){
        const arrowPlan=groundedArrows(c,scene,scope.inferred,a)
        if(arrowPlan){
          ;({scene,focus}=arrowPlan)
          series={said:arrowPlan.said}
        }else a=parameters(c,scene,op,a,scope)
      }else a=parameters(c,scene,op,a,scope)
      if(op==='node'&&scope?.inferred&&!a.series){
        const gNode=groundedNode(scope.inferred,a,rawNodeName,scene)
        if(gNode?.kind==='nothing')
          throw Object.assign(Error(gNode.detail),{resolution:{rule:'grounded',decision:'refuse',confidence:'strong',overrode:false,
            hint:{name:rawNodeName??a.name},reason:gNode.reason,segment:null,consumed:[],used:[],skipped:[]}})
        if(gNode?.kind==='too-many')
          throw Object.assign(Error(gNode.detail),{resolution:{rule:'grounded',decision:'ask',confidence:'strong',overrode:false,
            hint:{name:rawNodeName??a.name,count:gNode.count,limit:gNode.limit},reason:'too-many-nodes',segment:null,consumed:[],used:[],skipped:[]}})
        if(gNode?.kind==='existing'){
          matches=gNode.existingIds
          response=gNode.items.map(n=>'“'+n+'”').join(', ')+' already on the drawing'+(gNode.provenance?' ('+gNode.provenance+').':'.')
          add('outcome',ref('by',by),ref('revision',revision),atom('status','found'),
              ...gNode.existingIds.map(k=>ref('object',k)),...gNode.existingIds.map(()=>str('basis','inferred')))
          return {scene,focus,pending,revision,matches,history,response,svg,story}
        }
        if(gNode?.kind==='series'){
          a={...a,series:gNode.items}
          groundedNote=gNode.provenance
        }
      }
      const newInTurn=op==='set'&&a.property==='shape'&&!row&&!s.scene.objects.some(o=>o.id===a.target)
      if(op==='node'&&c.reuseNodes){
        check(!Object.hasOwn(book.arrowSymbol,a.name.trim()),'An arrow sign is not a name.')
        // A node asked for by the name of one that was on the drawing before this message is that node.
        // Only once: the same request again is a repetition and is refused as such.
        const wanted=a.name.trim().toLowerCase()
        // The short id that the page shows beside a node names that node too: "Connect n3 to n1". A node that
        // carries the same spelling as its label comes first, and a series is made of new names.
        const byId=!a.series&&c.parameterRules?.lookup&&!scene.objects.some(o=>o.kind==='node'&&o.label.toLowerCase()===wanted)?
          scene.objects.find(o=>o.kind==='node'&&shortId(o)===wanted):undefined
        const known=byId??s.scene.objects.find(o=>o.kind==='node'&&o.label.toLowerCase()===wanted)
        if(known&&(byId||scene.objects.some(o=>o.id===known.id&&o.label===known.label)&&!evidence.reused?.has(known.id))){
          (evidence.reused??=new Set()).add(known.id)
          matches=[known.id]
          response='“'+known.label+'” is already on the drawing.'
          add('outcome',ref('by',by),ref('revision',revision),atom('status','found'),ref('object',known.id),str('basis',byId?'id':'existing node'))
          // Where the id stands in the message tells an arrow which end it is: "Connect n3 to n1".
          if(byId)scope?.references.push({id:known.id,query:a.name})
          return {scene,focus,pending,revision,matches,history,response,svg,story}
        }
      }
      // A series of nodes from one call: the tool read their names from the message.
      if(series){
        // links, sketch and an edit of a set have made their edits above.
      }else if(op==='node'&&a.series){
        for(const name of a.series){
          [scene,focus]=edit(c,scene,op,{...a,name,series:undefined,look:undefined},newInTurn)
          // How they look stands in the words that say how many: "3 red squares".
          for(const [property,value] of Object.entries(a.look??{}))if(item(focus)[property]!==value)[scene,focus]=edit(c,scene,'set',{target:focus,property,value})
        }
        series=a.series
      }else try{
        [scene,focus]=edit(c,scene,op,a,newInTurn)
      }catch(error){
        // "Colour Kiln red and everything else blue", where Kiln is red: what is asked for is so, which is no failure,
        // and the rest of the message goes on. The policy is shown the node as it stands, the visitor reads that it
        // was so already.
        if(!error.already)throw error
        focus=a.target
        already='“'+item(focus).label+'”'+error.message.slice(error.message.indexOf(' already has that '))
      }
    }
    const removed=old.objects.filter(o=>!scene.objects.some(n=>o.id===n.id)).map(o=>o.id)
    matches=[]
    pending=null
    revision=add('revision',atom('number',scene.revision),ref('by',by)).id
    for(const o of scene.objects){
      if(!mem.has(o.id))put(handle(o))
      if(!old.objects.some(q=>same(q,o))||already&&o.id===focus)put(view(c,id(),o,revision))
    }
    if(focus)add('focus',ref('object',focus))
    if(op==='bar'){
      const barsMap=new Map(scene.bars)
      if(barPlan)for(const entry of barPlan.entries)put(bar(id(),[entry.label,barsMap.get(entry.label)]))
      else put(bar(id(),[a.label,barsMap.get(a.label)]))
    }
    const name=focus?item(focus).label:''
    // From version 11 the reply is a sentence about what changed; before it, the name of the operation.
    const rawReply=already??series?.said??(series?c.fullReplies?saidSeries(series,a.look):series.length+' nodes, '+series[0]+' to '+series.at(-1)+'.':
      c.fullReplies?saidEdit(c,history||op,a,old,scene):op+(name?' '+name:'')+'.')
    const keptAfter=op==='remove'?(scope?.keptUnknown??[]).filter(u=>scene.objects.some(o=>o.id===u.id)):[]
    const keptNote=keptAfter.length?' Left '+keptAfter.map(u=>'“'+u.label+'”').join(', ')+' untouched ('+keptAfter[0].reason+').':''
    answer((groundedNote&&series&&Array.isArray(series)?appendProvenance(rawReply,groundedNote):rawReply)+keptNote,'changed',focus?[focus]:[],removed)
  }
  return {scene,focus,pending,revision,matches,history,response,svg,story}
}
