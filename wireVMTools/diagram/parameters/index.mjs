// Tool-local parameter resolution. The operation and its typed subject have
// already passed the current menu and object checks in the virtual machine.
import {arrowParameters,anotherArrow} from './arrow.mjs'
import {statedArrow,statedPairs} from './pairs.mjs'
import {completeLabel} from './label.mjs'
import {wholeName} from './whole-name.mjs'
import {nameParameters} from './name.mjs'
import {propertyParameters} from './property.mjs'
import {sizeParameters,stretchParameters} from './size.mjs'
import {statedDeletion} from './delete.mjs'
import {layoutParameters} from './layout.mjs'
import {seriesParameters} from './series.mjs'
import book from './book.mjs'
import lookupBook from '../lookup-book.mjs'
import described from '../described-book.mjs'
import registerBook from '../register-book.mjs'
import {outOfReach,nameOutOfReach,pointsBack,leftAlone} from './negation.mjs'
import {field,folded,formOf,occurrences,requestScope,targetScope} from './scope.mjs'
import {asksFor} from './request.mjs'
import {formAmong} from '../../common/words/index.mjs'
export {requestScope}

// A node that the message puts under a negation is not changed: see negation.mjs.
// One change, whatever node it is made on.
const changeOf=(op,a)=>[op,a.property??a.direction??'',folded(a.value??'')].join(' ')
const changing=['delete','remove','rename','set','scale','shift','at','move','stretch','dimensions','copy','place','swap']
function guard(c,scene,op,a,context){
  // A new name, or a label, which is a name too: only what is said to stay is kept from it. Under "not" and
  // "instead of" the thing named is the wrong name: "label it Shutters instead of Morning Special".
  const naming=op==='rename'||op==='set'&&a.property==='label'
  const ids=op==='arrow'?[a.from,a.to]:changing.includes(op)?[a.target,...(op==='swap'?[a.other]:[])]:[]
  if(ids.length){
    const barred=outOfReach(context,scene)
    for(const id of ids){
      const entry=barred.get(id)
      if(!entry||naming&&entry.how!=='kept'||entry.how==='end'&&op!=='arrow')continue
      const removal=op==='delete'||op==='remove'
      if(entry.how==='negated'&&!removal&&pointsBack(context,(c.lookupBook??lookupBook).focus))continue
      // "Make all of them gold, except Kiln, which is blue", "Keep Mill but make it a document": what is left out is
      // left out of what the others get. Another change that the message then asks for it, by a word that points
      // back or after the others got theirs, is no part of the exception. 311 written messages were refused so.
      if((entry.how==='excepted'||entry.how==='kept')&&!removal&&op!=='arrow'&&(pointsBack(context,(c.lookupBook??lookupBook).focus)||
        context.changes?.length&&!context.changes.includes(changeOf(op,a))))continue
      // An arrow is refused for an end that the message leaves out, "but not to Queue". A negated verb beside
      // an arrow is mostly a correction of its direction: "Not Knife -> Weave, the other way round".
      if(op==='arrow'&&entry.how!=='excepted'&&entry.how!=='end')continue
      throw leftAlone(scene.objects.find(o=>o.id===id)?.label??id,entry,a)
    }
  }
  if(op==='node'&&typeof a.name==='string'&&!a.series){
    const entry=nameOutOfReach(context,a.name)
    if(entry)throw leftAlone(a.name.trim(),entry,a)
  }
}

// A new name for a node that the message does not give it. Two forms, both found on 25 December in stories of
// several sentences that end with one person acting on another: "… Leo hugged Biscuit." renamed Biscuit to Leo,
// "… Vera hugged Sam." renamed Sam to Vera.
//   The name is that of another node of the drawing: two nodes of one name cannot be told apart by a lookup.
//   The name is the subject of a clause that acts on the node: the sentence tells what one did to the other.
//   A form of "be" names, "Parser is now Lexer", and is left to the policy.
function renamed(c,scene,op,a,context){
  const node=scene.objects.find(o=>o.id===a.target&&o.kind==='node')
  const name=op==='rename'?a.name:op==='set'&&a.property==='label'?a.value:undefined
  if(!node||typeof name!=='string'||!name.trim())return
  const refuse=(said,reason)=>{throw Object.assign(Error(said),{resolution:{rule:'name',decision:'refuse',confidence:'strong',overrode:false,
    hint:{...a},reason,segment:null,consumed:[],used:[],skipped:[]}})}
  if(scene.objects.some(o=>o.kind==='node'&&o.id!==node.id&&folded(o.label)===folded(name)))
    refuse('“'+name.trim()+'” is already the name of another node, so “'+node.label+'” keeps its name.','another node carries the name')
  const fresh=occurrences(context.parts,name).flat(),old=occurrences(context.parts,node.label).flat()
  const slots=(w,key)=>w.slots.filter(([k])=>k===key).map(([,,v])=>v)
  for(const rows of context.sentences??[])for(const w of rows){
    if(w.type!=='syntax.clause'||book.copula.includes(folded(slots(w,'auxiliary')[0]??slots(w,'verb')[0])))continue
    const subjects=slots(w,'subject'),complements=slots(w,'complement')
    // Only where the clause acts on the node itself. The name as the subject of another clause may be a naming all
    // the same, "In the end Parser won by a small margin": 54 taught rows that a wider form refused.
    // What the clause acts on: its complements, and what a relation leads to from it or from one of them: "Mr Abel
    // drove his tractor to the post office" renamed Post office to Mr Abel on the staged page of 25 December.
    const reached=[...complements,...rows.filter(r=>r.type==='syntax.relation'&&slots(r,'from').some(id=>id===w.id||complements.includes(id))).flatMap(r=>slots(r,'to'))]
    if(fresh.some(p=>p.wires.some(id=>subjects.includes(id)))&&old.some(p=>p.wires.some(id=>reached.includes(id))))
      refuse('That tells what “'+name.trim()+'” did to “'+node.label+'”, so I renamed nothing.','the new name is the subject of a clause that acts on the node')
  }
}

// The name of the box Auto-draw is no name for a node. Where the reading gives no verb, "Untick auto-draw.",
// "Auto draw: off", "I want auto-draw off.", a fit that is shown the words of the box still drew a node named
// after it. Every word of the name is one the editor has for the box or for switching it, and one of them names it.
function boxName(c,a){
  if(!c.extensions||a.series||typeof a.name!=='string')return
  const said=folded(a.name).split(' ').map(w=>w.replace(/[:;,.!?]+$/u,'')).filter(Boolean)
  if(said.length&&said.some(w=>book.discussionName.includes(w))&&said.every(w=>book.discussionWord.includes(w)||book.discussionOff.includes(w)))
    throw Object.assign(Error('“'+a.name.trim()+'” is the Auto-draw box, not a node. Say “turn auto-draw off” or “turn auto-draw on” to switch it.'),
      {resolution:{rule:'discussion',decision:'refuse',confidence:'strong',overrode:false,hint:{...a},reason:'the name is made of the words of the box Auto-draw',
        segment:null,consumed:[],used:[],skipped:[]}})
}

export function parameters(c,scene,op,a,context,ofRow){
  if(!context)return a
  if(c.parameterRules?.negation&&op!=='arrow')guard(c,scene,op,a,context)
  const settled=resolved(c,scene,op,a,context,ofRow)
  if(changing.includes(op))context.changes=[...new Set([...(context.changes??[]),changeOf(op,a)])]
  if(c.parameterRules?.name)renamed(c,scene,op,settled,context)
  if(op==='node')boxName(c,settled)
  if(c.parameterRules?.negation&&op==='arrow')guard(c,scene,op,settled,context)
  // An arrow asked for where one already runs between the same two nodes in the same direction is refused, and the
  // reply says that it is there. Unless the request asks for one more: "a second arrow", "another arrow".
  // The 10 taught rows that draw such an arrow, of 86,646 with an arrow, all say so.
  // A refusal and not a lookup result: handed the arrow as found, the model of the page went on to rename it.
  if(op==='arrow'&&c.reuseArrows&&!anotherArrow(c,context)){
    const label=id=>scene.objects.find(o=>o.id===id)?.label
    if(scene.objects.some(o=>o.kind==='edge'&&o.start===settled.from&&o.end===settled.to))
      throw Object.assign(Error('An arrow from “'+label(settled.from)+'” to “'+label(settled.to)+'” is already on the drawing.'),
        {resolution:{rule:'arrow',decision:'refuse',confidence:'strong',overrode:false,hint:{...a},reason:'the drawing already has this arrow',
          segment:null,consumed:[],used:[],skipped:[]}})
  }
  return settled
}
function resolved(c,scene,op,a,context,ofRow){
  const rules=c.parameterRules??{}
  // The ends of an arrow of a row are the row and the node that the policy chose. The rules below read the two names
  // beside an arrow in the text, and the names that stand beside a row are not its ends: "all but Mill to Kiln".
  if(ofRow&&op==='arrow')return a
  if(rules.arrow&&op==='arrow'){
    const stated=rules.pairs&&statedArrow(scene,a,context)
    if(stated&&(rules.pairs!=='strong'||stated.confidence==='strong')){
      // Not consumed here: the orientation below reads the same marker again.
      context.notes.push({...stated,consumed:[]})
      a={...a,...stated.resolved}
    }
    const result=arrowParameters(scene,a,context,rules.pairs&&statedPairs(context.parts,scene))
    context.notes.push(result)
    a={...a,...result.resolved}
    // The request removes an arrow between these two nodes: a deletion in this part of the message was refused
    // for that. Drawing one between them, either way, contradicts the request as much as deleting a node did.
    const removed=rules.delete&&context.refusals?.find(n=>n.removes.includes(a.from)&&n.removes.includes(a.to))
    if(removed){
      const label=id=>scene.objects.find(o=>o.id===id)?.label
      throw Object.assign(Error('That asks to remove an arrow between “'+label(a.from)+'” and “'+label(a.to)+'”. No arrow was drawn.'),
        {resolution:{...result,decision:'refuse',overrode:false,confidence:'strong',reason:'the request removes an arrow between these nodes'}})
    }
    return a
  }
  // A series of nodes: read from the message before the name is, since "10 nodes" is no name.
  if(rules.series&&op==='node'){
    const result=seriesParameters(c,scene,a,context)
    if(result){
      context.notes.push(result)
      return {...a,...result.resolved}
    }
  }
  if((rules.name||context.selected)&&(op==='node'||op==='rename'||op==='set'&&a.property==='label')){
    const result=rules.name==='whole'?wholeName(c,scene,a,context):rules.name?completeLabel(c,scene,a,context):nameParameters(scene,a,context)
    if(result){
      context.notes.push(result)
      return {...a,[op==='set'?'value':'name']:result.resolved.name}
    }
  }
  // The whole drawing is cleared only where the request says so. The model of 12:34 ended three hidden requests,
  // two of them for a layout, in a call that clears everything (review of 24 December, 16:25). The 584 taught
  // messages that clear the drawing all hold one of these words: "clear", "wipe", "empty", "blank". "Off" and "over"
  // are none: they stand in requests to remove one node (review of 26 December, 03:45). Any form of the word counts: "Could the page be wiped?", "Clearing everything would be lovely."
  if(rules.clear&&op==='clear'){
    const said=context.completeReading?requestScope(context.completeReading).parts:context.parts
    if(!said.some(p=>!p.literal&&!p.symbol&&formAmong(p.key,book.clearWord)))
      throw Object.assign(Error('The message does not ask to clear the drawing, so nothing was removed.'),
        {resolution:{rule:'clear',decision:'refuse',confidence:'strong',overrode:false,hint:{...a},reason:'no word of clearing in the request',
          segment:null,consumed:[],used:[],skipped:[]}})
    return a
  }
  if(rules.layout&&op==='layout'){
    const result=layoutParameters(c,a,context)
    if(result){
      context.notes.push(result)
      return {...a,...result.resolved}
    }
    return a
  }
  // A deletion is refused, with a statement, where the sentence of the node contradicts it. "remove", the operation
  // for an object that nothing refers to, is one too: a replay story called it at a told sentence (26 December).
  if(rules.delete&&(op==='delete'||op==='remove')){
    // A deletion from nowhere beside a layout: the message names a layout, and the node is not looked up by this
    // part, its name does not stand in the message, and no word points back at what the conversation named
    // ("it", "both", "the other one"). "Arrange everything as a hexagon." deleted a node of a large drawing.
    // Taught rows that delete with a layout word in the message all name the node or look it up.
    if(scene.objects.some(o=>o.id===a.target&&o.kind==='node')&&!context.lookups?.includes(a.target)){
      const said=context.completeReading?requestScope(context.completeReading).parts:context.parts
      const keys=said.filter(p=>!p.symbol).map(p=>p.key),runs=new Set(keys)
      for(const n of [2,3,4,5,6])for(let i=0;i+n<=keys.length;i++)runs.add(keys.slice(i,i+n).join(' '))
      const label=scene.objects.find(o=>o.id===a.target).label
      const back=[...(c.lookupBook??lookupBook).focus,...Object.keys(registerBook.group),...registerBook.rest,...Object.keys(registerBook.order)]
      if([...runs].some(w=>Object.hasOwn(book.layoutWord,w))&&!runs.has(folded(label))&&!back.some(w=>runs.has(w)))
        throw Object.assign(Error('The message asks for a layout and names nothing to delete, so “'+label+'” stays.'),
          {resolution:{rule:'delete',decision:'refuse',confidence:'strong',overrode:false,hint:{...a},
            reason:'a layout is asked for; the node is not looked up, not named and not pointed back at',segment:null,consumed:[],used:[],skipped:[]}})
    }
    // A node that a told sentence only mentions is not deleted by it: "I called the number on the tag. Mr Bryce
    // answered the phone." deleted the node Tag and its two arrows in a fit of 25 December. The part of the message
    // asks for nothing, holds no word of removing and does not say that the node is unwanted; the node is named in
    // it, in a clause with a verb, and is the subject of none. "Kiln goes.", "Kiln can go.", "Out with Kiln." and
    // "We do not need Kiln." delete as before: read from the 775 taught rows that a wider form refused.
    if(c.parameterRules?.negation&&context.sentences?.length&&!asksFor(c,context)&&
       !context.parts.some(p=>!p.literal&&!p.symbol&&formOf(book.removeWord,p.key))){
      const part=(w,key)=>w.slots.filter(([k])=>k===key).map(([,,v])=>v)
      const clauses=context.sentences.flatMap(rows=>rows.filter(w=>w.type==='syntax.clause'))
      const unwanted=clauses.some(w=>part(w,'negation').length&&book.wantVerb.includes(folded(part(w,'verb')[0])))
      const told=clauses.some(w=>part(w,'verb').length&&part(w,'form')[0]!=='fragment'),loose=clauses.some(w=>part(w,'form')[0]==='fragment')
      // The subjects, with the members of a coordination among them.
      const wires=new Map(context.sentences.flatMap(rows=>rows.map(w=>[w.id,w])))
      const open=id=>wires.get(id)?.type==='syntax.coordination'?part(wires.get(id),'conjunct').flatMap(open):[id]
      const subjects=new Set(clauses.flatMap(w=>part(w,'subject').flatMap(open)))
      const named=occurrences(context.parts,scene.objects.find(o=>o.id===a.target)?.label??'').flat()
      // What the speaker acts on himself is meant: "Sorry, I meant Kiln." The tag of the story hangs from "the
      // number" by "on".
      const said=id=>(wires.get(id)?.slots??[]).filter(t=>t[1]==='str').flatMap(t=>folded(t[2]).split(' '))
      const meant=new Set(clauses.filter(w=>part(w,'subject').some(id=>said(id).some(k=>book.speaker.includes(k)))).flatMap(w=>part(w,'complement').flatMap(open)))
      if(named.length&&told&&!loose&&!unwanted&&!named.some(p=>p.wires.some(id=>subjects.has(id)||meant.has(id)))){
        const label=scene.objects.find(o=>o.id===a.target).label
        throw Object.assign(Error('That tells something about “'+label+'” and does not ask to delete it, so it stays.'),
          {resolution:{rule:'delete',decision:'refuse',confidence:'strong',overrode:false,hint:{...a},
            reason:'the node is only mentioned in a statement: no request, no word of removing, not the subject of a clause',segment:null,consumed:[],used:[],skipped:[]}})
      }
    }
    // All of a kind goes only where the message says so in a word of removing. Review of 25 December, 03:45: two
    // runs of deletions over every node of a drawing, nine nodes, answered a request for a layout and a question
    // about the drawing. The 11 taught requests that delete three nodes or more all hold such a word.
    // Arrows are looked up as arrows, and what is done with all of them is said in many ways: "take the lines off",
    // "strip the board of its links", "off with the arrows".
    if(context.allOfKind?.has(a.target)&&scene.objects.find(o=>o.id===a.target)?.kind!=='edge'){
      const said=context.completeReading?requestScope(context.completeReading).parts:context.parts
      // "Take away all but Kiln", "take every node off": a verb of taking with a word of going away behind it.
      const taken=said.some((p,i)=>!p.literal&&formAmong(p.key,described.receive)&&said.slice(i+1,i+8).some(q=>q.sentence===p.sentence&&!q.literal&&described.away.includes(q.key)))
      if(!taken&&!said.some(p=>!p.literal&&!p.symbol&&formOf(book.removeWord,p.key))){
        const label=scene.objects.find(o=>o.id===a.target)?.label??a.target
        throw Object.assign(Error('The message does not ask to delete these, so “'+label+'” stays.'),
          {resolution:{rule:'delete',decision:'refuse',confidence:'strong',overrode:false,hint:{...a},
            reason:'all of a kind was looked up and the message holds no word of removing',segment:null,consumed:[],used:[],skipped:[]}})
      }
    }
    const result=statedDeletion(c,scene,a,context)
    if(result)context.notes.push(result)
    return a
  }
  // A step word in a set value is relative to this node. Preserve explicit
  // labels, even when their spelling is also a size or a colour.
  const step=rules.property&&op==='set'&&a.property!=='label'&&field(book.steps,folded(a.value))&&
    scene.objects.some(o=>o.id===a.target&&o.kind==='node')&&
    (a.property==='size'||!book.vertical.includes(folded(a.value)))
  if((rules.property||context.selected)&&!step&&op==='set'&&(!(rules.size||context.selected)||a.property!=='size')){
    const result=propertyParameters(c,scene,a,context)
    if(result){
      context.notes.push(result)
      return {...a,...result.resolved}
    }
  }
  if(rules.size&&op==='stretch'){
    const record=stretchParameters(c,scene,a,context)
    if(!record)return a
    context.notes.push(record)
    return {...a,...record.resolved}
  }
  if(step||(rules.size||context.selected)&&(op==='scale'||op==='dimensions'||op==='set'&&a.property==='size')){
    const record=sizeParameters(c,scene,op,a,context)
    if(record){
      context.notes.push(record)
      return {...a,measurement:record.resolved}
    }
  }
  return a
}
