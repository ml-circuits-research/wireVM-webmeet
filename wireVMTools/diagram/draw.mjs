import book from './parameters/book.mjs'
import {wire,str,atom,ref,get,all} from '../common/wires.mjs'
import {handle,view,bar,question} from '../common/state.mjs'
import {edit,lookup,requireThat as check} from './scene.mjs'
import {selectedScope} from './parameters/scope.mjs'
import {parameters} from './parameters/index.mjs'
import {anotherArrow} from './parameters/arrow.mjs'
import {resolveReference,targetParameters} from './parameters/target.mjs'
import {connectParameters} from './parameters/connect.mjs'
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

export function draw({c,s,op,args,a,by,id,add,put,mem,evidence,same,scope,register},draft){
  let {scene,focus,pending,revision,matches,history,response,svg}=draft
  scope=selectedScope(scope,args)
  const traceOffset=scope?.notes.length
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
    answer(Object.entries(entries).map(([k,v])=>k+' — '+v.replaceAll('|',' → ')).join(' / '))
  }else if(op==='cancel'){
    pending=null
    answer('I left the drawing unchanged.','unchanged')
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
    const said=c.conversationRegister&&register?
      bound(registerBook,{mentions:register.mentions.filter(k=>scene.objects.some(o=>o.id===k)),focus},a.query,register.named):undefined
    const result=said?{status:'found',objects:said.objects,basis:said.objects.map(()=>said.basis)}:
      resolveReference(c,scene,a.query,focus,scope,{type:'tool.draw-find',args,mem,evidence})
    // The name that was looked for in vain stays with the empty result.
    matches=c.statesMisses&&result.status==='missing'?Object.assign([],{missed:a.query}):result.objects
    response=[...matches].map(k=>item(k).label||item(k).kind+' '+k).join(', ')||'No match.'
    add('outcome',ref('by',by),ref('revision',revision),atom('status',result.status),
        ...matches.map(k=>ref('object',k)),...result.basis.map(reason=>str('basis',reason)),
        ...result.guessed?[atom('guessed',result.guessed)]:[],
        ...(result.skipped??[]).map(token=>str('skipped',token)))
  }else if(op==='ask'||op==='ask-link'){
    pending=[a.problem,a.anchor||'',matches]
    put(question(id(),pending))
    // Nothing to choose from: say what was not done and leave no question open.
    if(a.problem==='target'&&matches.missed){
      pending=null
      answer('I can’t find “'+matches.missed+'” on the drawing, so I left that unchanged.','unchanged')
    }else{
      const custom=(a.problem==='which'&&matches.length>1)||(a.anchor&&matches.length>1)
      answer(custom?'Which one, '+matches.map(k=>item(k).label).join(' or ')+'?':c.book.issue[a.problem],'question')
    }
  }else if(op==='select'){
    focus=a.target
    add('focus',ref('object',focus))
    answer('Selected '+describe(item(focus))+'.')
  }else if(op==='count'){
    check(Object.hasOwn(c.book.category,a.kind),'Unknown kind')
    const list=scene.objects.filter(o=>a.kind==='object'||o.kind===a.kind||a.kind==='box'&&o.kind==='node'&&c.book.primitives[o.shape]==='box')
    answer(list.length+'.','answer',list.map(o=>o.id))
  }else if(op==='explain'){
    answer(s.last||'No change yet.')
  }else if(op==='inspect'||op==='inventory'){
    const list=op==='inspect'?[item(a.target)]:scene.objects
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
    answer(lines.join(' / ')||'The board is empty.','answer',list.map(o=>o.id))
  }else{
    check(!history,'Use history commands separately.')
    const old=scene
    if(['undo','redo','reset'].includes(op)){
      check(revision==='rev','History must be first')
      history=op
      ;[scene,focus]=direction(s,op)
    }else{
      if(op==='bar')check(Object.values(args).every(k=>evidence.has(k)),'Bar chart needs explicit values.')
      if(op==='connect'){
        check(c.connectHints,'Connection signature unavailable')
        a=connectParameters(c,scene,focus,a,args,scope,evidence)
        op='arrow'
      }else if(op==='arrow'&&c.endpointHints&&
        (mem.get(args.from)?.type==='vm.value'||mem.get(args.to)?.type==='vm.value')){
        a=connectParameters(c,scene,focus,a,args,scope,evidence,mem)
      }else if(c.targetHints&&mem.get(args.target)?.type==='vm.value'){
        a=targetParameters(c,scene,focus,op,a,args,scope,evidence,mem)
      }else{
        const updated=c.linkParameters?.(c,scene,a,scope,{type:'tool.draw-'+op,args,mem,evidence})
        if(updated?.resolution){
          scope.notes.push(updated.resolution)
          a=updated.resolved
        }else a=parameters(c,scene,op,a,scope)
      }
      const newInTurn=op==='set'&&a.property==='shape'&&!s.scene.objects.some(o=>o.id===a.target)
      if(op==='node'&&c.reuseNodes){
        check(!Object.hasOwn(book.arrowSymbol,a.name.trim()),'An arrow sign is not a name.')
        // A node asked for by the name of one that was on the drawing before this message is that node.
        // Only once: the same request again is a repetition and is refused as such.
        const known=s.scene.objects.find(o=>o.kind==='node'&&o.label.toLowerCase()===a.name.trim().toLowerCase())
        if(known&&scene.objects.some(o=>o.id===known.id&&o.label===known.label)&&!evidence.reused?.has(known.id)){
          (evidence.reused??=new Set()).add(known.id)
          matches=[known.id]
          response='“'+known.label+'” is already on the drawing.'
          add('outcome',ref('by',by),ref('revision',revision),atom('status','found'),ref('object',known.id),str('basis','existing node'))
          if(scope?.selected&&scope.notes[traceOffset])scope.notes[traceOffset].selected=scope.selected
          return {scene,focus,pending,revision,matches,history,response,svg}
        }
      }
      if(op==='arrow'&&c.reuseArrows){
        // An arrow asked for where one already runs between the same two nodes in the same direction is that
        // arrow: it is not drawn a second time on top of the first, and the reply says so. Unless the request
        // asks for one more: the 10 taught rows that draw such an arrow, of 86,646 with an arrow, all say
        // "a second arrow", "another arrow" or "one more arrow".
        const known=scene.objects.find(o=>o.kind==='edge'&&o.start===a.from&&o.end===a.to)
        if(known&&!(scope&&anotherArrow(c,scope))){
          // The result is that of a lookup, as for a node that is already there. Measured on 1,049 cases with
          // the model of the page, which was never taught this result: 609 whole drawings against 608 without
          // the rule; as a bare statement of no change, 605.
          matches=[known.id]
          response='An arrow from “'+item(a.from).label+'” to “'+item(a.to).label+'” is already on the drawing.'
          add('outcome',ref('by',by),ref('revision',revision),atom('status','found'),ref('object',known.id),str('basis','existing arrow'))
          if(scope?.selected&&scope.notes[traceOffset])scope.notes[traceOffset].selected=scope.selected
          return {scene,focus,pending,revision,matches,history,response,svg}
        }
      }
      ;[scene,focus]=edit(c,scene,op,a,newInTurn)
    }
    const removed=old.objects.filter(o=>!scene.objects.some(n=>o.id===n.id)).map(o=>o.id)
    matches=[]
    pending=null
    revision=add('revision',atom('number',scene.revision),ref('by',by)).id
    for(const o of scene.objects){
      if(!mem.has(o.id))put(handle(o))
      if(!old.objects.some(q=>same(q,o)))put(view(c,id(),o,revision))
    }
    if(focus)add('focus',ref('object',focus))
    if(op==='bar')put(bar(id(),[a.label,new Map(scene.bars).get(a.label)]))
    const name=focus?item(focus).label:''
    answer(op+(name?' '+name:'')+'.','changed',focus?[focus]:[],removed)
  }
  if(scope?.selected&&scope.notes[traceOffset])scope.notes[traceOffset].selected=scope.selected
  return {scene,focus,pending,revision,matches,history,response,svg}
}
