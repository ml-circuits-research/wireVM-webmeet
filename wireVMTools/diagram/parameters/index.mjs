// Tool-local parameter resolution. The operation and its typed subject have
// already passed the current menu and object checks in the virtual machine.
import {arrowParameters,anotherArrow} from './arrow.mjs'
import {statedArrow,statedPairs} from './pairs.mjs'
import {wholeName} from './whole-name.mjs'
import {propertyParameters} from './property.mjs'
import {sizeParameters,stretchParameters} from './size.mjs'
import {statedDeletion} from './delete.mjs'
import {layoutParameters} from './layout.mjs'
import {seriesParameters} from './series.mjs'
import book from './book.mjs'
import lookup from '../lookup-book.mjs'
import {outOfReach,nameOutOfReach,pointsBack,leftAlone} from './negation.mjs'
import {field,folded,objectMentions,occurrences,requestScope,targetScope} from './scope.mjs'
import {explainRemoval,hasRepeatCue} from './removal.mjs'
import {asksFor} from './request.mjs'
import {shortId} from './references.mjs'
import {formAmong} from '../../common/words/index.mjs'
import {WH_WORDS} from '../../common/knowledge-base/grammar.mjs'
export {requestScope}

// A node that the message puts under a negation is not changed: see negation.mjs.
// One change, whatever node it is made on.
const changeOf=(op,a)=>[op,a.property??a.direction??'',folded(a.value??'')].join(' ')
const changing=['delete','remove','rename','set','scale','shift','at','move','stretch','dimensions','copy','place','swap']
const edgeEdit=['redirect','reconnect','reverse']
function guard(c,scene,op,a,context){
  // A new name, or a label, which is a name too: only what is said to stay is kept from it. Under "not" and
  // "instead of" the thing named is the wrong name: "label it Shutters instead of Morning Special".
  const naming=op==='rename'||op==='set'&&a.property==='label'
  const edge=edgeEdit.includes(op)?scene.objects.find(o=>o.id===a.edge&&o.kind==='edge'):undefined
  const ids=op==='arrow'?[a.from,a.to]:
    op==='redirect'?[a.to,...(edge?[edge.end]:[])]:
    op==='reconnect'?[a.start,...(edge?[edge.start]:[])]:
    op==='reverse'?[...(edge?[edge.start,edge.end]:[])]:
    changing.includes(op)?[a.target,...(op==='swap'?[a.other]:[])]:[]
  if(ids.length){
    const barred=outOfReach(context,scene,op==='delete'||op==='remove'||edgeEdit.includes(op))
    for(const id of ids){
      const entry=barred.get(id)
      if(!entry||naming&&entry.how!=='kept'||entry.how==='end'&&op!=='arrow'&&op!=='redirect'&&op!=='reconnect')continue
      const removal=op==='delete'||op==='remove'
      if(entry.how==='negated'&&!removal&&pointsBack(context,lookup.focus))continue
      // "Make all of them gold, except Kiln, which is blue", "Keep Mill but make it a document": what is left out is
      // left out of what the others get. Another change that the message then asks for it, by a word that points
      // back or after the others got theirs, is no part of the exception. 311 written messages were refused so.
      if((entry.how==='excepted'||entry.how==='kept')&&!removal&&op!=='arrow'&&!edgeEdit.includes(op)&&(pointsBack(context,lookup.focus)||
        context.changes?.length&&!context.changes.includes(changeOf(op,a))))continue
      // An arrow is refused for an end that the message leaves out, "but not to Queue". A negated verb beside
      // an arrow is mostly a correction of its direction: "Not Knife -> Weave, the other way round".
      if(op==='arrow'&&entry.how!=='excepted'&&entry.how!=='end'||entry.how==='spared'&&!(removal&&entry.removes))continue
      // For redirect/reconnect/reverse, an excepted/kept node cannot be touched unless it was specifically named as the old edge endpoint in the same clause.
      if(edgeEdit.includes(op)&&entry.how==='spared')continue
      if(edgeEdit.includes(op)&&entry.how==='end'&&id!==a.to&&id!==a.start)continue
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
  for(const v of context.chunks.flat()){
    const helper=v.under.find(c=>c.kind==='auxiliary')
    if(v.kind!=='verb'||[v,helper].some(c=>book.copula.includes(c?.key)))continue
    // "Reversal should replace Fall from power" and "Reversal becomes the new name for it" give the name, whoever is the
    // subject: 826 taught rows that this rule refused until 26 December, 19:00.
    if(formAmong(v.key,book.replaceVerb)||context.parts.some(p=>!p.literal&&p.sentence===fresh[0]?.sentence&&book.nameNoun.includes(p.key)))continue
    // Only where the clause acts on the node itself. The name as the subject of another clause may be a naming all
    // the same, "In the end Parser won by a small margin": 54 taught rows that a wider form refused.
    // What the clause acts on: its complements, and what hangs from it or from one of them by a marker: "Mr Abel
    // drove his tractor to the post office" renamed Post office to Mr Abel on the staged page of 25 December.
    const acted=c=>c.verb===v&&c.role!=='subject'||c.verb?.verb===v&&c.verb.role==='complement'&&!c.role
    if(fresh.some(p=>p.chunk.verb===v&&p.chunk.role==='subject')&&old.some(p=>p.kind==='nominal'&&acted(p.chunk)))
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
  const inferred=context.inferred??null
  void inferred
  const cleared=context.refusals?.find(n=>n.clearedRefused)
  if(cleared){
    const partWords=(context.parts??[]).filter(p=>!p.literal&&!p.symbol)
    if(cleared.asked){
      throw Object.assign(Error(cleared.issue),{resolution:{
        rule:'delete',
        decision:'ask',
        confidence:'strong',
        overrode:false,
        hint:{...a},
        reason:'refused destructive fallback after a refused clear',
        segment:null,consumed:[],used:[],skipped:[]
      }})
    }
    if(op==='clear-chart'&&!partWords.some(p=>p.key==='bar'||p.key==='bars'||p.key==='chart')){
      throw Object.assign(Error(cleared.issue??'The message does not ask to clear the drawing, so nothing was removed.'),{resolution:{
        rule:'delete',
        decision:'refuse',
        confidence:'strong',
        overrode:false,
        hint:{...a},
        reason:'refused destructive fallback after a refused clear',
        segment:null,consumed:[],used:[],skipped:[]
      }})
    }
    if(op==='delete'||op==='remove'||op==='ungroup'){
      const hasNonClearDeleteVerb=partWords.some(p=>!(p.kind==='verb'&&p.chunk?.negated)&&(
        (op==='ungroup'&&formAmong(p.key,['ungroup']))||
        (formAmong(p.key,book.removeWord)&&!formAmong(p.key,['clear'])&&!formAmong(p.key,['wipe'])&&
          !formAmong(p.key,['empty'])&&!formAmong(p.key,['blank'])&&!formAmong(p.key,['reset'])&&
          !formAmong(p.key,['restart'])&&!formAmong(p.key,['clean']))
      ))
      const item=scene.objects.find(o=>o.id===a.target)
      const explicitlyNamed=Boolean(item?.label&&occurrences(context.parts??[],item.label).length>0)
      if(!(hasNonClearDeleteVerb&&explicitlyNamed)){
        const msg=cleared.issue??('Nothing in the message asks to delete “'+(item?.label||'that')+'”, so it stays.')
        throw Object.assign(Error(msg),{resolution:{
          rule:'delete',
          decision:'refuse',
          confidence:'strong',
          overrode:false,
          hint:{...a},
          reason:'refused destructive fallback after a refused clear',
          segment:null,consumed:[],used:[],skipped:[]
        }})
      }
    }else if(changing.includes(op)){
      const hasMention=objectMentions(context.parts??[],scene).length>0
      const hasPropCue=partWords.some(p=>
        Object.hasOwn(c.ink??{},p.key)||Object.hasOwn(lookup.colour,p.key)||
        Object.hasOwn(c.book?.shape??{},p.key)||Object.hasOwn(lookup.shape,p.key)||
        Object.hasOwn(c.book?.scale??{},p.key)||Object.hasOwn(lookup.size,p.key)||
        ((op==='move'||op==='shift'||op==='place')&&Object.hasOwn(c.book?.direction??{},p.key))||
        p.key==='colour'||p.key==='colours'||p.key==='color'||p.key==='colors'||
        p.key==='auto')
      if(!hasMention&&!hasPropCue){
        throw Object.assign(Error(cleared.issue??'The message does not ask to clear the drawing, so nothing was removed.'),{resolution:{
          rule:'delete',
          decision:'refuse',
          confidence:'strong',
          overrode:false,
          hint:{...a},
          reason:'refused destructive fallback after a refused clear',
          segment:null,consumed:[],used:[],skipped:[]
        }})
      }
    }
  }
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
    // If an opposite arrow already exists and the request asks to reverse/change direction without adding a new arrow, refuse adding a duplicate opposite arrow.
    const opp=scene.objects.find(o=>o.kind==='edge'&&o.start===settled.to&&o.end===settled.from)
    if(opp){
      const all=(context.completeReading?requestScope(context.completeReading).parts:context.parts).filter(p=>!p.literal&&!p.symbol)
      const hasDir=all.some(p=>book.directionNoun.includes(p.key))
      const hasRev=all.some(p=>formAmong(p.key,book.reverseVerb)&&(p.key!=='turn'&&p.key!=='turned'&&p.key!=='turning'||hasDir))||
        (hasDir&&all.some(p=>formAmong(p.key,book.touchWord)))
      const hasAdd=all.some(p=>formAmong(p.key,book.createArrowVerb))
      if(hasRev&&!hasAdd)
        throw Object.assign(Error('That asks to reverse the arrow from “'+label(opp.start)+'” to “'+label(opp.end)+'”, not add a second arrow.'+
          (shortId(opp)?' Say “reverse '+shortId(opp)+'” to change its direction.':'')),
          {resolution:{rule:'arrow',decision:'refuse',confidence:'strong',overrode:false,hint:{...a},reason:'the request reverses an existing arrow',
            segment:null,consumed:[],used:[],skipped:[]}})
    }
  }
  return settled
}
function resolved(c,scene,op,a,context,ofRow){
  const rules=c.parameterRules??{}
  // The ends of an arrow of a row are the row and the node that the policy chose. The rules below read the two names
  // beside an arrow in the text, and the names that stand beside a row are not its ends: "all but Mill to Kiln".
  if(ofRow&&op==='arrow')return a
  if(rules.arrow&&op==='arrow'){
    if(context.refusals?.some(n=>n.clearedRefused)){
      const said=context.completeReading?requestScope(context.completeReading).parts:context.parts
      const hasBoardMention=objectMentions(said,scene).length>0
      const hasArrowCue=said.some(p=>!p.literal&&(Object.hasOwn(book.arrowSymbol,p.value)||
        (!p.symbol&&(formAmong(p.key,book.createArrowVerb)||lookup.kind[p.key]==='edge'))))
      if(!hasBoardMention&&!hasArrowCue){
        throw Object.assign(Error('The message does not ask for an arrow, so nothing was drawn.'),
          {resolution:{rule:'arrow',decision:'refuse',confidence:'strong',overrode:false,hint:{...a},
            reason:'the request does not ask for an arrow',segment:null,consumed:[],used:[],skipped:[]}})
      }
    }
    const stated=rules.pairs&&statedArrow(scene,a,context)
    if(stated){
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
  if(rules.name&&(op==='node'||op==='rename'||op==='group'||op==='set'&&a.property==='label')){
    const result=wholeName(c,scene,a,context,op==='group')
    if(result){
      context.notes.push(result)
      return {...a,[op==='set'?'value':'name']:result.resolved.name}
    }
  }
  // The whole drawing is cleared only where the request says so. The model of 12:34 ended three hidden requests,
  // two of them for a layout, in a call that clears everything (review of 24 December, 16:25). The 584 taught
  // messages that clear the drawing all hold one of these words: "clear", "wipe", "empty", "blank". "Off" and "over"
  // are none: they stand in requests to remove one node (review of 26 December, 03:45). Any form of the word counts: "Could the page be wiped?", "Clearing everything would be lovely."
  if(rules.clear&&(op==='clear'||op==='reset')){
    const said=context.completeReading?requestScope(context.completeReading).parts:context.parts
    const words=said.filter(p=>!p.literal&&!p.symbol)
    const hasNodes=scene.objects.some(o=>o.kind==='node')
    const hasBars=(scene.bars?.length??0)>0
    const isWholeClearNoun=(k,prevKey)=>
      k==='board'||k==='page'||k==='canvas'||k==='diagram'||k==='diagrams'||
      k==='drawing'||k==='drawings'||k==='picture'||k==='pictures'||
      k==='slate'||k==='lot'||k==='screen'||k==='sheet'||k==='workspace'||
      k==='graph'||k==='everything'||k==='scratch'||
      (k==='chart'&&!(hasNodes&&(prevKey==='bar'||prevKey==='bars')))||
      (!hasNodes&&(k==='bar'||k==='bars'))
    const isPluralGenericItem=k=>
      k==='nodes'||k==='boxes'||k==='items'||k==='objects'||k==='elements'||
      k==='vertices'||k==='blocks'||k==='tiles'||k==='cards'||k==='steps'
    const isPartialClearNoun=k=>
      lookup.kind[k]==='edge'||lookup.kind[k]==='group'||
      (book.nodeWord.includes(k)&&!book.nodeNoun.includes(k))||
      k==='colour'||k==='colours'||k==='color'||k==='colors'||
      k==='layout'||k==='layouts'||k==='labels'||k==='names'||
      k==='position'||k==='positions'||k==='copy'||k==='copies'||
      k==='shape'||k==='shapes'||k==='size'||k==='sizes'||
      k==='style'||k==='styles'||k==='font'||k==='route'||k==='bend'||k==='bends'||
      Object.hasOwn(book.inkRole,k)||book.nameNoun.includes(k)||book.measure.includes(k)||
      (hasNodes&&(k==='bar'||k==='bars'))||
      (hasBars&&isPluralGenericItem(k))||
      ((book.nodeNoun.includes(k)||lookup.kind[k]==='node'||k==='item'||k==='object'||k==='element')&&!isPluralGenericItem(k))
    const hasRestrictingAttr=k=>
      Object.hasOwn(c.ink??{},k)||Object.hasOwn(lookup.colour,k)||
      Object.hasOwn(c.book?.shape??{},k)||Object.hasOwn(lookup.shape,k)||
      Object.hasOwn(lookup.side,k)||Object.hasOwn(lookup.rank,k)||Object.hasOwn(lookup.extremum,k)
    const prevKeyOf=(list,q)=>{const i=list.indexOf(q);return i>0?list[i-1].key:''}
    const listHasWhole=list=>{
      if(list.some(q=>isWholeClearNoun(q.key,prevKeyOf(list,q))))return true
      if(!hasBars&&list.some(q=>isPluralGenericItem(q.key))&&list.some(q=>q.key==='all'||q.key==='every'||q.key==='each')&&!list.some(q=>hasRestrictingAttr(q.key)))return true
      if(!hasBars&&list.some(q=>q.key==='every'||q.key==='each')&&list.some(q=>book.nodeNoun.includes(q.key)||lookup.kind[q.key]==='node')&&!list.some(q=>hasRestrictingAttr(q.key)))return true
      return false
    }
    const listHasUniversalAll=list=>
      list.some(q=>q.key==='all')&&!list.some(q=>isPartialClearNoun(q.key)||hasRestrictingAttr(q.key))
    const listHasPartial=list=>{
      if(list.some(q=>isPartialClearNoun(q.key)))
        return !(!hasBars&&list.some(q=>q.key==='every'||q.key==='each')&&list.some(q=>book.nodeNoun.includes(q.key)||lookup.kind[q.key]==='node')&&!list.some(q=>hasRestrictingAttr(q.key)&&lookup.kind[q.key]!=='edge'&&lookup.kind[q.key]!=='group'))
      if(hasNodes&&list.some((q,i)=>q.key==='chart'&&i>0&&(list[i-1].key==='bar'||list[i-1].key==='bars')))return true
      if(list.some(q=>isPluralGenericItem(q.key))&&(hasBars||list.some(q=>hasRestrictingAttr(q.key))||!list.some(q=>q.key==='all'||q.key==='every'||q.key==='each')))return true
      return false
    }
    const governedTargetWords=(p,sent,sIdx,seg)=>{
      if(p.key==='scratch')return []
      const direct=sent.filter(q=>q!==p&&q.chunk.verb===p.chunk&&q.chunk.role==='complement'&&!q.chunk.marker)
      const out=[...direct]
      if(direct.length){
        const maxDirectIdx=Math.max(...direct.map(q=>q.index))
        const afterVerb=sent.slice(sIdx+1)
        let allowCoord=false
        for(const q of afterVerb){
          if(q.index<=maxDirectIdx)continue
          if(q.kind==='conjunction'||q.boundary){allowCoord=true;continue}
          if(q.kind==='marker'||q.chunk.marker){allowCoord=false;continue}
          if(q.kind==='verb'&&q.chunk!==p.chunk){allowCoord=false;break}
          if(allowCoord&&q.kind==='nominal'&&(!q.chunk.verb||q.chunk.verb===p.chunk)&&!out.includes(q))out.push(q)
        }
        return out
      }
      if(sent.slice(0,sIdx).some(q=>book.copula.includes(q.key))){
        const passSubj=sent.filter(q=>q!==p&&q.chunk.verb===p.chunk&&q.chunk.role==='subject'&&!q.chunk.marker)
        if(passSubj.length)return passSubj
      }
      const unattached=[]
      for(const q of seg.slice(seg.indexOf(p)+1)){
        if(q.kind==='marker'||q.chunk.marker||q.kind==='verb')break
        if(q.kind==='nominal')unattached.push(q)
      }
      return unattached
    }
    if(op==='reset'){
      const restrictedReset=words.some(p=>{
        if(!formAmong(p.key,['reset'])&&!formAmong(p.key,['restart']))return false
        const sent=words.filter(q=>q.sentence===p.sentence)
        const sIdx=sent.indexOf(p)
        const seg=p.segment!==undefined?sent.filter(q=>q.segment===p.segment):sent
        const gov=governedTargetWords(p,sent,sIdx,seg)
        const sentMentions=objectMentions(said.filter(q=>q.sentence===p.sentence),scene)
        const mentionsGov=sentMentions.some(m=>m.span.some(t=>gov.includes(t)))
        return (listHasPartial(gov)||mentionsGov)&&!listHasWhole(gov)
      })
      if(restrictedReset){
        const msg='The message does not ask to reset the whole drawing, so nothing was removed.'
        context.refusals?.push({clearedRefused:true,issue:msg,removes:[]})
        throw Object.assign(Error(msg),
          {resolution:{rule:'clear',decision:'refuse',confidence:'strong',overrode:false,hint:{...a},
            reason:'no word of clearing in the request',segment:null,consumed:[],used:[],skipped:[]}})
      }
      return a
    }
    const isEpistemicComp=k=>WH_WORDS.has(k)||k==='whether'||k==='if'
    let matchedExplicit=false
    let matchedPronounOnly=false
    for(const p of words){
      const isCleanForm=formAmong(p.key,['clean'])
      if(!isCleanForm&&!formAmong(p.key,book.clearWord))continue
      const sent=words.filter(q=>q.sentence===p.sentence)
      const sIdx=sent.indexOf(p)
      const prev=sIdx>0?sent[sIdx-1]:null
      const next=sIdx+1<sent.length?sent[sIdx+1]:null
      const next2=sIdx+2<sent.length?sent[sIdx+2]:null
      const after=sent.slice(sIdx+1)
      const seg=p.segment!==undefined?sent.filter(q=>q.segment===p.segment):sent
      const sentRaw=said.filter(q=>q.sentence===p.sentence)
      const sentMentions=objectMentions(sentRaw,scene)
      const isClearForm=formAmong(p.key,['clear'])
      const isClearUp=isClearForm&&(next?.key==='up'||next2?.key==='up')
      const gov=governedTargetWords(p,sent,sIdx,seg)
      const mentionsGov=sentMentions.some(m=>m.span.some(t=>gov.includes(t)))
      if((listHasPartial(gov)||mentionsGov)&&!listHasWhole(gov))continue
      if(p.key==='scratch'){
        if(listHasPartial(sent)&&!listHasWhole(sent.filter(q=>q!==p)))continue
        matchedExplicit=true
        break
      }
      if(isCleanForm){
        // "Clean" clears ONLY when an explicit whole-drawing target noun ("Clean the board.", "Clean the canvas.", "Clean slate.") is named.
        if((listHasWhole(gov)||(!gov.length&&listHasWhole(seg)))&&!listHasPartial(seg)&&!after.some(q=>isEpistemicComp(q.key))){
          matchedExplicit=true
          break
        }
        continue
      }
      if(isClearUp){
        // Phrasal "clear up" / "clear ... up" governing a question/wh-clause ("Clear up which one is a bird.")
        // or abstract pronoun/topic ("Clear this up for me please.") never clears the drawing.
        if(after.some(q=>isEpistemicComp(q.key)))continue
        if((listHasWhole(gov)||(!gov.length&&listHasWhole(seg)))&&!listHasPartial(seg)){
          matchedExplicit=true
          break
        }
        continue
      }
      if(isClearForm){
        // Adjectival/copular/cognitive "clear" ("Let me be clear", "Is that clear?", "Make it clear which...")
        if(after.some(q=>isEpistemicComp(q.key)))continue
        if(prev&&book.copula.includes(prev.key)&&p.key!=='cleared')continue
        if(p.key==='clear'&&seg.slice(0,seg.indexOf(p)).some(q=>q.kind==='verb'&&book.copula.includes(q.key)))continue
        if(prev&&(prev.key==='it'||prev.key==='this'||prev.key==='that')&&sIdx>=2&&formAmong(sent[sIdx-2].key,['make']))continue
      }
      if(p.key==='blank'&&prev&&(prev.key==='a'||prev.key==='completely')&&sent.slice(0,sIdx).some(q=>formAmong(q.key,['draw']))&&!listHasWhole(sent.filter(q=>q!==p))){
        continue
      }
      // Explicit whole-board target in the verb's governed arguments or un-marked clause ("Clear the board.", "Wipe everything.", "Clear all.", "Could the page be wiped?").
      if(listHasWhole(gov)||listHasUniversalAll(gov)){
        matchedExplicit=true
        break
      }
      const unMarkedSeg=seg.filter(q=>q!==p&&!q.chunk.marker)
      if(!gov.length&&(listHasWhole(unMarkedSeg)||listHasUniversalAll(unMarkedSeg))&&!listHasPartial(seg)){
        matchedExplicit=true
        break
      }
      // Prepositional whole-board phrase with no competing partial object ("Start with a blank slate.", "Wipe from the board everything").
      if(!gov.length&&listHasWhole(seg)&&!listHasPartial(seg)&&!after.some(q=>isEpistemicComp(q.key))){
        matchedExplicit=true
        break
      }
      if(!gov.length&&listHasWhole(sent.filter(q=>q!==p&&!q.chunk.marker))&&!listHasPartial(sent)&&!after.some(q=>isEpistemicComp(q.key))){
        matchedExplicit=true
        break
      }
      // Opus §2.1: immediate pronoun ("it", "this", "that") right after the clearing verb when the sentence names no other non-drawing thing.
      if(p.kind==='verb'&&next&&(next.key==='it'||next.key==='this'||next.key==='that')&&!after.some(q=>isEpistemicComp(q.key))){
        const selfSubjectDecl=sent.some(q=>(q.key==='i'||q.key==='we')&&q.chunk.verb===p.chunk&&q.chunk.role==='subject'&&p.chunk.form!=='interrogative')
        if(!selfSubjectDecl){
          const otherNoms=sent.filter(q=>{
            if(q===p||q===next||q.kind!=='nominal')return false
            if(q.key==='please'||q.key==='thanks'||q.key==='now'||q.key==='all')return false
            if(isWholeClearNoun(q.key,prevKeyOf(sent,q)))return false
            if(q.key==='you'&&q.chunk.role==='subject')return false
            if((q.key==='i'||q.key==='we')&&p.chunk.form==='nonfinite')return false
            if((q.key==='me'||q.key==='us')&&q.chunk.marker==='for')return false
            return true
          })
          if(otherNoms.length===0&&sentMentions.length===0&&!listHasPartial(sent)){
            if(sent.some(q=>q.key==='all'||isWholeClearNoun(q.key,prevKeyOf(sent,q))))matchedExplicit=true
            else matchedPronounOnly=true
            if(matchedExplicit)break
            continue
          }
        }
      }
      // Standalone imperative ("Clear.", "Please clear.", "Wipe.", "Reset.", "Restart.") with no non-drawing nominal complement.
      const nonTargetNoms=sent.filter(q=>q!==p&&q.kind==='nominal'&&!book.speaker.includes(q.key)&&q.key!=='please'&&q.key!=='thanks'&&q.key!=='now')
      if(nonTargetNoms.length===0&&!listHasPartial(sent)&&sentMentions.length===0&&(p.kind==='verb'||sent.length<=3)){
        matchedExplicit=true
        break
      }
    }
    if(!matchedExplicit&&matchedPronounOnly&&context.singleFocusNode){
      const focused=context.singleFocusNode
      const askMsg='Did you want to clear the whole drawing, or delete “'+focused.label+'”? Say “clear the board” or “delete '+focused.label+'”.'
      context.refusals?.push({clearedRefused:true,asked:true,issue:askMsg,removes:[]})
      throw Object.assign(Error(askMsg),
        {resolution:{rule:'clear',decision:'ask',confidence:'strong',overrode:false,hint:{...a},
          candidates:[{id:focused.id,label:focused.label}],
          reason:'pronoun after a single-node turn could mean that node or the whole drawing',
          segment:null,consumed:[],used:[],skipped:[]}})
    }
    const validClear=matchedExplicit||matchedPronounOnly
    if(!validClear){
      const msg='The message does not ask to clear the drawing, so nothing was removed.'
      context.refusals?.push({clearedRefused:true,issue:msg,removes:[]})
      throw Object.assign(Error(msg),
        {resolution:{rule:'clear',decision:'refuse',confidence:'strong',overrode:false,hint:{...a},reason:'no word of clearing in the request',
          segment:null,consumed:[],used:[],skipped:[]}})
    }
    // "Apart from Kiln, wipe the lot": a clearing takes every node, also the one that the message leaves out.
    const whole=context.completeReading?{...context,...requestScope(context.completeReading)}:context
    for(const [id,entry] of outOfReach(whole,scene))if(entry.how==='excepted'||entry.how==='kept'||entry.how==='spared'&&entry.removes){
      const label=scene.objects.find(o=>o.id===id)?.label??id
      throw Object.assign(leftAlone(label,entry,a),{message:'The message leaves “'+label+'” out, so I did not clear the drawing. Say “delete all nodes except '+label+'”.'})
    }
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
    const result=statedDeletion(c,scene,a,context)
    // What the sentence of the node says against it was looked at above; now, does the message ask for a deletion at all: removal.mjs.
    const item=scene.objects.find(o=>o.id===a.target)
    // A deletion asked as a non-request question (e.g. "Is Oven better off without that colour?") asks first.
    const whole=context.completeReading?requestScope(context.completeReading):context
    const isQuestion=whole.chunks.some(gs=>gs.some(g=>g.kind==='verb'&&g.form==='interrogative'))||whole.parts.some(p=>p.ask)
    if(item&&context.parts.length&&isQuestion&&!asksFor(c,whole))
      throw Object.assign(Error('Did you want me to delete “'+(item.label||'that')+'”? That reads as a question, so I left the drawing unchanged. Say “delete '+(item.label||'it')+'” to remove it.'),
        {resolution:{rule:'delete',decision:'ask',confidence:'strong',overrode:false,hint:{...a},
          reason:'sentence is a question that does not request a change',segment:null,consumed:[],used:[],skipped:[]}})
    if(item?.kind==='node'&&context.parts.length){
      const removal=explainRemoval(context,scene,item)
      if(!removal.allowed){
        if(c.conversationRegister&&context.lastEdit?.op==='delete'&&hasRepeatCue(whole.parts)&&objectMentions(whole.parts,scene).length===0)
          throw Object.assign(Error('Which node should I delete?'),
            {resolution:{rule:'delete',decision:'ask',confidence:'strong',overrode:false,hint:{...a},
              cue:removal.cue,link:removal.link,
              reason:'repeat cue after delete without a named node in the message',segment:null,consumed:[],used:[],skipped:[]}})
        throw Object.assign(Error('Nothing in the message asks to delete “'+item.label+'”, so it stays. Say “delete '+item.label+'” to remove it.'),
          {resolution:{rule:'delete',decision:'refuse',confidence:'strong',overrode:false,hint:{...a},
            cue:removal.cue,link:removal.link,
            reason:removal.reason,segment:null,consumed:[],used:[],skipped:[]}})
      }
      // Refuse deletion when the target came from an unresolved ambiguous lookup (multiple matches / low-confidence
      // ambiguous fallback without uniquely identifying the node in the deletion clause).
      const targetMentions=objectMentions(whole.parts,scene).filter(m=>m.id===a.target)
      const foldLabel=s=>String(s??'').trim().toLowerCase()
      const uniquelyNamed=targetMentions.length>0&&
        scene.objects.filter(o=>o.kind==='node'&&foldLabel(o.label).includes(foldLabel(item.label))).length===1
      const lookups=(context.notes??[]).filter(n=>n.rule==='lookup')
      const targetAmbiguous=lookups.findLast(n=>n.resolved?.status==='ambiguous'&&
        ((n.resolved?.objects??[]).includes(a.target)||(n.hint?.objects??[]).includes(a.target))&&
        (!uniquelyNamed||foldLabel(n.resolved?.query??n.hint?.query)===foldLabel(item.label)))
      const latestLookup=lookups.at(-1)
      const latestAmbiguous=latestLookup?.resolved?.status==='ambiguous'&&!targetMentions.length&&
        !lookups.some(n=>n.resolved?.status==='found'&&(n.resolved?.objects??[]).length===1&&n.resolved.objects[0]===a.target&&!n.guessed)
      if(targetAmbiguous||latestAmbiguous){
        const why=targetAmbiguous?targetAmbiguous.reason:latestLookup.reason
        throw Object.assign(Error('I left “'+item.label+'” on the drawing because more than one node matched that reference. Say “delete '+item.label+'” to be specific.'),
          {resolution:{rule:'delete',decision:'refuse',confidence:'strong',overrode:false,hint:{...a},
            cue:removal.cue,link:removal.link,
            reason:'target came from an unresolved ambiguous lookup'+(why?' ('+why+')':''),segment:null,consumed:[],used:[],skipped:[]}})
      }
      if(result)context.notes.push({...result,cue:removal.cue,link:removal.link,reason:removal.reason})
      else context.notes.push({rule:'delete',decision:'both',confidence:'strong',overrode:false,hint:{...a},
        resolved:{target:a.target},cue:removal.cue,link:removal.link,reason:removal.reason,segment:null,consumed:[],used:[],skipped:[]})
      return a
    }
    if(result)context.notes.push(result)
    return a
  }
  // A step word in a set value is relative to this node. Preserve explicit
  // labels, even when their spelling is also a size or a colour.
  const step=rules.property&&op==='set'&&a.property!=='label'&&field(book.steps,folded(a.value))&&
    scene.objects.some(o=>o.id===a.target&&o.kind==='node')&&
    (a.property==='size'||!book.vertical.includes(folded(a.value)))
  if(rules.property&&!step&&op==='set'&&(!rules.size||a.property!=='size')){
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
  if(step||rules.size&&(op==='scale'||op==='dimensions'||op==='set'&&a.property==='size')){
    const record=sizeParameters(c,scene,op,a,context)
    if(record){
      context.notes.push(record)
      return {...a,measurement:record.resolved}
    }
  }
  return a
}
