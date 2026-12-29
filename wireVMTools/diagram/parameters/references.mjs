// A lookup may recover a fuller subject. Only an actual lookup creates a match.
// In particular a failed lookup here never turns into an edit.
import {outOfReach,barredWord,keptAlone} from './negation.mjs'
import defaults from '../lookup-book.mjs'
import references from '../reference-book.mjs'
import {lookupObjects,describedObjects,descriptionFields,nodesThatFit} from '../lookup.mjs'
import book from './book.mjs'
import register from '../register-book.mjs'
import {folded,objectMentions,occurrences,together,words,note} from './scope.mjs'
import {describedNodes,isEdge,isPossessiveNeighbor,looksIn,negates} from './described.mjs'
import {describedArrows} from './arrow-phrase.mjs'
import said from '../described-book.mjs'
import {numberOf} from '../../common/words/index.mjs'
import {groundedLookup} from '../grounded-step1.mjs'

// Whether a word begins a phrase that the lookup passes over, such as "all the way": there "all" is no word for the nodes.
const passedOver=(c,parts,p)=>{const i=parts.indexOf(p);return i>=0&&defaults.ignore.some(term=>term.includes(' ')&&term.split(' ').every((k,j)=>parts[i+j]?.key===k))}

// "the arrow from Kiln to Crating", "the arrow to Rejects": an arrow without a label of its own is meant by its
// ends. The hint holds the word for an arrow. The relations of its nominal, and of the verb that acts on it, lead
// to nodes of the drawing; exactly one arrow of the drawing fits them. A message that gives the arrow another end
// names three: "The arrow from Kiln to Crating should go to Rejects." The arrow is then the one between the two
// named first, or the only one that runs between any two of the three.
function arrowByEnds(c,scene,parts,hits,labels){
  const kinds=defaults.kind
  const head=hits.find(p=>!p.literal&&!p.symbol&&!labels.some(m=>m.span.includes(p))&&isEdge(kinds,p))
  if(!head)return
  // What hangs by a marker from its nominal, or from the verb that has it as an argument.
  const arrow=head.chunk,from=[arrow,arrow.role&&arrow.verb]
  const reached=labels.flatMap(m=>m.focus?[]:m.span.map(p=>p.chunk).filter(g=>g.marker&&!g.role&&from.includes(g.verb))
    .map(g=>({id:m.id,role:book.endRole[folded(g.marker)]})))
  const place=id=>Math.min(...labels.filter(m=>m.id===id&&!m.focus).map(m=>parts.indexOf(m.span[0])))
  const between=ids=>{
    const list=[...new Set(ids)].sort((a,b)=>place(a)-place(b))
    const among=some=>scene.objects.filter(o=>o.kind==='edge'&&some.includes(o.start)&&some.includes(o.end))
    const first=among(list.slice(0,2)),any=among(list)
    return first.length===1?first[0]:any.length===1?any[0]:undefined
  }
  // However the nodes are joined to the word for the arrow, "the Kiln to Crating arrow", "the arrow that goes Kiln
  // to Crating": the sentence names two nodes or more and one arrow of the drawing runs between them.
  const named=()=>between(labels.filter(m=>!m.focus&&m.span.some(p=>p.sentence===head.sentence)).map(m=>m.id))
  const nodes=[...new Set(reached.map(x=>x.id))]
  if(nodes.length>2)return between(nodes)
  if(!nodes.length)return named()
  const role=id=>reached.find(x=>x.id===id&&x.role)?.role
  const edges=scene.objects.filter(o=>o.kind==='edge'&&(nodes.length===2?nodes.includes(o.start)&&nodes.includes(o.end):
    role(nodes[0])==='from'?o.start===nodes[0]:role(nodes[0])==='to'?o.end===nodes[0]:o.start===nodes[0]||o.end===nodes[0]))
  // Two arrows between the same nodes: the one that runs the way the markers say.
  const stated=edges.filter(o=>nodes.every(id=>!role(id)||(role(id)==='from'?o.start===id:o.end===id)))
  const fit=edges.length===1?edges:stated
  return fit.length===1?fit[0]:named()
}

// The short id that the page writes beside every element: "n" and the number of a node, "a" and the number of an
// arrow. The number is the one the editor gave the element when it was made, so an id never changes hands.
// Owner, 24 December: automatic ids, to refer to an element quickly; an arrow without a label has no other name.
export function shortId(o){
  const letter={node:'n',edge:'a'}[o.kind]
  return letter&&String(o.id).startsWith('obj')?letter+String(o.id).slice(3):undefined
}
function byShortId(scene,query){
  const word=folded(query)
  if(word.length<2||word.includes(' '))return
  return scene.objects.find(o=>shortId(o)===word)
}
// The policy points at a piece of a phrase, and the phrase goes on after it: "make the" of "make the all nodes like
// a database", "them" of "connect them all". Read on through the words for all, for what is left, for a number or a
// kind, in the same sentence. A colour or a shape there is as often the change that is asked for: "make them all
// circles". The phrase begins at its own word for all or for what is left.
function wholePhrase(c,scene,parts,query){
  const kinds=defaults.kind,names=new Set(objectMentions(parts,scene).flatMap(m=>m.span))
  const leads=p=>book.universal.includes(p.key)||said.rest.includes(p.key)
  const goesOn=p=>!!p&&!p.literal&&!p.symbol&&!names.has(p)&&
    (leads(p)||!!kinds[p.key]||isEdge(kinds,p)||said.head.includes(p.key)||numberOf(p.key)?.kind==='cardinal')
  for(const span of occurrences(parts,query)){
    const line=parts.filter(p=>p.sentence===span[0].sentence),from=line.indexOf(span[0])
    let end=line.indexOf(span.at(-1))+1
    const first=end
    // After the word for all, small words and the look may stand before the word that says what is meant: "all the
    // others", "all of the rest", "all the red lines". Without such a word they are no part: "make them all circles".
    const between=p=>!!p&&!p.literal&&!p.symbol&&!names.has(p)&&
      (book.determiner.includes(p.key)||p.key==='of'||!!descriptionFields(c,[p.key]))
    for(;;){
      while(goesOn(line[end]))end++
      let next=end
      while(between(line[next])&&!goesOn(line[next]))next++
      // "All my boxes a red line": the phrase has said what it means and ends there.
      const phrase=line.slice(from,end)
      if(next===end||!goesOn(line[next])||!phrase.some(p=>book.universal.includes(p.key))||phrase.some(p=>kinds[p.key]||book.nodeWord.includes(p.key)))break
      end=next
    }
    const lead=line.findIndex((p,i)=>i>=from&&i<end&&leads(p))
    if(end>first&&lead>=0)return words(line.slice(lead,end))
  }
}
export function findParameters(c,scene,query,focus,context){
  if(!c.parameterRules?.lookup)return lookedUp(c,scene,query,focus,context)
  const whole=wholePhrase(c,scene,context.parts,query),kinds=defaults.kind
  if(!whole)return lookedUp(c,scene,query,focus,context)
  // A hint that stops at the word for all can say another thing than its phrase: "everything" of "everything else",
  // "delete all" of "delete all the lines", which took the nodes for the lines (26 December). Where the phrase says
  // what is left, or speaks of arrows, it goes first, and the hint alone may not find nodes in place of arrows.
  const hint=folded(query).split(' '),phrase=folded(whole).split(' ').filter(w=>!hint.includes(w))
  const arrows=phrase.some(w=>isEdge(kinds,{key:w})),first=arrows||phrase.some(w=>said.rest.includes(w))
  const result=lookedUp(c,scene,first?whole:query,focus,context)
  keepHint(context,query)
  if(result.status!=='missing'||arrows)return result
  const again=lookedUp(c,scene,first?query:whole,focus,context)
  keepHint(context,query)
  if(again.status==='found')return again
  context.notes.pop()
  return result
}
// The receipt keeps the hint of the policy, whatever was read for it.
function keepHint(context,query){
  const trace=context.notes.at(-1)
  if(trace?.rule==='lookup')trace.hint={...trace.hint,query}
}
function lookedUp(c,scene,query,focus,context){
  const direct=lookupObjects(c,scene,query,focus)
  const {parts,notes}=context
  const hits=occurrences(parts,query).flat()
  const sections=new Set(hits.map(p=>p.segment))
  const segment=sections.size===1?hits[0].segment:undefined
  const local=segment?parts.filter(p=>p.segment===segment):parts
  const used=new Set(notes.flatMap(r=>r.consumed))
  const labels=objectMentions(parts,scene)
  // The same words said twice are two arrows: "on the arrow from A to B write yes, on the arrow from B to C write no".
  // Each lookup goes on to the next place that says them and that the message does not put out of reach. Without this
  // the second arrow could not be told at all: about 500 written messages, 26 December.
  const looked=new Set(notes.filter(r=>r.rule==='lookup').flatMap(r=>r.consumed)),barred=barredWord(context)
  const places=occurrences(parts,query),fresh=places.filter(s=>!s.every(p=>looked.has(p.index)))
  const place=fresh.find(s=>!s.some(barred))??fresh[0]??places[0]??[]
  const targets=[...labels]
  if(focus&&scene.objects.some(o=>o.kind==='node'&&o.id===focus)){
    const catalog=defaults
    for(const term of new Set([...catalog.focus,...c.discussionFocus?references.focus:[]]))
      for(const span of occurrences(parts,term)){
        if(span.some(p=>p.literal||labels.some(m=>m.span.includes(p))))continue
        targets.push({id:focus,span,focus:true})
      }
  }
  const receipt=(result,chosen,decision,reason,guessed)=>{
    const value=chosen?words(chosen.span):query
    const scope={parts:guessed?parts:local,subject:[],segment:guessed?undefined:segment,guessed}
    const trace=note('lookup',{query,status:direct.status,objects:direct.objects},scope,
      decision,{query:value,status:result.status,objects:result.objects},chosen?.span??hits,reason)
    notes.push(trace)
    if(result.status==='found'&&result.objects.length===1)
      context.references.push({id:result.objects[0],query:value})
    // Looked up again in another way, a node is no longer one of all of a kind: see below.
    for(const id of result.objects)context.allOfKind?.delete(id)
    return result
  }
  const exactLabel=direct.status==='found'&&!direct.guessed&&direct.basis.some(b=>b.split(' ').includes('label'))
  const grounded=context?.inferred&&!exactLabel?groundedLookup(context.inferred,query,scene,parts):null
  if(grounded){
    if(grounded.keptUnknown?.length)context.keptUnknown=[...(context.keptUnknown??[]),...grounded.keptUnknown]
    const result=receipt({status:grounded.status,objects:grounded.objects,basis:grounded.basis},
      hits.length?{span:hits}:null,'rule',grounded.reason,!segment)
    if(grounded.objects.length>1)context.allOfKind=new Set([...(context.allOfKind??[]),...grounded.objects])
    return result
  }
  const others=c.parameterRules?.lookup&&c.describedLookup?keptAlone(context,scene,hits):undefined
  if(others)return receipt({status:'found',objects:others,basis:others.map(()=>'the others')},{span:hits},'rule','all but the nodes that alone are kept',!segment)
  // Arrows told in words: see arrow-phrase.mjs.
  const kinds=defaults.kind
  const arrows=direct.status!=='found'||place.some(p=>isEdge(kinds,p)&&!p.literal&&!labels.some(m=>m.span.includes(p)))
  if(c.parameterRules?.lookup&&arrows){
    const meant=describedArrows(kinds,scene,parts,place,labels,focus)
    if(meant&&(direct.status!=='found'||meant.sure)){
      const status=!meant.objects.length?'missing':meant.several?'ambiguous':'found'
      const result=receipt({status,objects:meant.objects,basis:meant.objects.map(()=>meant.objects.length>1?'all of a kind':'ends')},{span:place},'rule',meant.reason,!segment)
      if(meant.objects.length>1)context.allOfKind=new Set([...(context.allOfKind??[]),...meant.objects])
      return result
    }
  }
  // A description without a name, from version 16 of execution: see described.mjs. A name of the drawing goes first.
  // "On second thought, delete it altogether." — "second" modifies "thought", not ordinal #2.
  // If the same sentence names the focus pronoun ("it"), resolve to the focused node instead.
  if(c.parameterRules?.lookup&&folded(query)==='second'){
    const occs=occurrences(parts,query)
    const thoughtOnly=occs.length>0&&occs.every(sp=>{
      const idx=parts.indexOf(sp.at(-1)),nxt=parts[idx+1]
      return nxt&&nxt.sentence===sp[0].sentence&&!nxt.literal&&(nxt.key==='thought'||nxt.key==='thoughts')
    })
    if(thoughtOnly){
      if(focus&&scene.objects.some(o=>o.kind==='node'&&o.id===focus)){
        const sent=occs[0][0].sentence
        const itSpan=parts.find(p=>p.sentence===sent&&!p.literal&&p.key==='it'&&!labels.some(m=>m.span.includes(p)))
        if(itSpan)return receipt({status:'found',objects:[focus],basis:['focus']},{span:[itSpan]},'rule','focused reference (idiomatic "on second thought")',!segment)
      }
      return receipt({status:'missing',objects:[],basis:[]},null,'rule','"on second thought" is not an ordinal',!segment)
    }
  }
  // Anchor-label redirect: when the policy passes a node's literal name (e.g. "maple farm") whose ONLY
  // mention in the sentence sits inside a graph-relative description ("the thing sitting after maple farm",
  // "what bass line sends on", "the one Return Date 67 points to"), resolve to the described neighbor node.
  if(c.parameterRules?.lookup&&c.describedLookup&&direct.status==='found'&&direct.objects.length===1&&
     !direct.guessed&&direct.basis.some(b=>b.split(' ').includes('label'))){
    const anchorId=direct.objects[0]
    const anchorMentions=labels.filter(m=>m.id===anchorId)
    if(anchorMentions.length===1){
      const m=anchorMentions[0],sent=m.span[0].sentence
      const line=parts.filter(p=>p.sentence===sent),pos=line.indexOf(m.span[0])
      const heads=line.slice(Math.max(0,pos-8),pos).filter((p,idx,arr)=>!p.literal&&!p.symbol&&
        (said.head.includes(p.key)||defaults.kind[p.key]==='node')&&
        !arr.slice(idx+1).some(q=>q.symbol||book.listJoin.includes(q.key)||book.subordinator.includes(q.key)&&!said.relative.includes(q.key)))
      // Also require no prior lookup already resolved any token in this span and no other node appears in it.
      for(const h of heads){
        const hi=line.indexOf(h),span=line.slice(hi,line.indexOf(m.span.at(-1))+1)
        if(span.some(p=>used.has(p.index)))continue
        if(labels.some(o=>o.id!==anchorId&&o.span.some(p=>span.includes(p))))continue
        if(span.some(p=>book.nameOpen.includes(p.key)))continue
        if(book.elided.includes(line[hi+1]?.key))continue
        if(line[pos-1]?.key==='in')continue
        if(h.key==='who'){
          const relational=span.some(p=>['link','receive','outgoing','incoming','either','after','before','toward','away'].some(list=>said[list]?.includes(p.key)))
          if(!relational)continue
        }
        if(h.key==='place'&&line[hi+1]?.key==='for')continue
        if(h.key==='where'&&book.copula.includes(line[line.indexOf(m.span.at(-1))+1]?.key))continue
        const meant=describedNodes(c,scene,span,context,focus)
        if(meant?.reason?.startsWith('beside a named node')&&meant.objects.length&&!meant.objects.includes(anchorId)){
          const status=meant.several?'ambiguous':'found'
          return receipt({status,objects:meant.objects,basis:meant.objects.map(()=>'described')},{span},'rule','a description: '+meant.reason,!segment)
        }
      }
    }
  }
  const landingHint=c.describedLookup&&(isPossessiveNeighbor(place)||place.some(p=>isEdge(kinds,p)&&!p.literal&&!labels.some(m=>m.span.includes(p)))&&
    (()=>{const s=place[0]?.sentence,line=parts.filter(p=>p.sentence===s),i=line.indexOf(place[0]);return i>=0&&line.slice(Math.max(0,i-4),i).some(p=>!p.literal&&!p.symbol&&(p.key==='where'||p.key==='wherever'||p.key==='place'))})())
  const told=!c.describedLookup?[]:hits.length?occurrences(parts,query):occurrences(parts,query,true)
  if(told.length&&(landingHint||!(direct.status==='found'&&!direct.guessed&&direct.basis.some(b=>b.split(' ').includes('label'))))){
    const span=told.find(s=>s.every(p=>!used.has(p.index)))??told[0]
    const meant=describedNodes(c,scene,span,context,focus)
    if(meant&&(meant.several||!meant.objects.length))return receipt({status:meant.several?'ambiguous':'missing',objects:meant.objects,basis:meant.objects.map(()=>'described')},
      {span},'rule','a description: '+meant.reason,!segment)
    if(meant){
      const result=receipt({status:'found',objects:meant.objects,basis:meant.objects.map(()=>'described')},{span},'rule','a description: '+meant.reason,!segment)
      // A deletion of several asks for a word of removing, as with all of a kind: see index.mjs.
      if(meant.objects.length>1)context.allOfKind=new Set([...(context.allOfKind??[]),...meant.objects])
      return result
    }
  }
  // All of a kind: "all nodes", "every node", "everything", "all the arrows". The lookup gives every one of them,
  // without those the message leaves out: "all nodes except Parser" (review of 24 December, 21:08: an exception
  // over all nodes worked in none of 12 hidden messages; "Make all nodes blue." asked which one).
  if(c.parameterRules?.lookup&&direct.status!=='found'){
    const all=folded(query).split(' '),kinds=defaults.kind,
      // "The one all the way to the right": the words of a way are no word for all the nodes.
      universal=all.findIndex((w,i)=>book.universal.includes(w)&&!(c.describedLookup&&passedOver(c,parts,hits.find(p=>p.key===w))))
    if(universal>=0){
      // The kind is told after the word for all: "link every one of these" is no "every link".
      const kind=all.slice(universal).some(w=>isEdge(kinds,{key:w}))?'edge':'node'
      const barred=c.parameterRules.negation?outOfReach(context,scene,true):new Map()
      // All of those that the description fits: "every red node" is the red nodes and no other. "Remove every red
      // node." deleted the first four nodes of a drawing, three of them grey (25 December). The hint may hold a
      // part of the description, "all the grey": the rest of its nominal is read with it.
      const groups=new Set(hits.filter(p=>p.kind==='nominal').map(p=>p.chunk)),nominal=parts.filter(p=>!p.symbol&&groups.has(p.chunk))
      // The word for the kind is no description: "arrow" is also the name of a shape. What follows it is not said of it: "Make all red nodes circles" may be read as one nominal.
      // Nor does what stands before the word for all, "Diamonds for the whole set", or after a word of exception.
      const line=folded(nominal.length?words(nominal):query).split(' ').filter((w,i,all)=>!all.slice(1,i+1).some(k=>book.exceptWord.includes(k))),named=line.slice(Math.max(0,line.findIndex(w=>book.universal.includes(w)))),end=named.findIndex(w=>kinds[w]||book.nodeWord.includes(w))
      // "Make them all circles": the pronoun with the word for all says it whole, and what follows is the change.
      const whole=hits.find(p=>book.universal.includes(p.key)),before=whole&&parts[parts.indexOf(whole)-1]
      let fits=before&&!before.literal&&whole.sentence===before.sentence&&Object.hasOwn(register.group,before.key+' '+whole.key)||end<0&&said.unit.includes(named[0])?undefined:describedObjects(c,scene,(end<0?named:named.slice(0,end)).join(' '))
      // "All the arrows except the one from Kiln to Glaze", "except those of Kiln": an arrow is left out by its ends.
      const but=parts.findIndex(p=>!p.literal&&p.key!=='but'&&book.exceptWord.includes(p.key))
      const ends=new Set(but<0?[]:labels.filter(m=>parts.indexOf(m.span[0])>but&&m.span[0].sentence===parts[but].sentence).map(m=>m.id))
      const out=o=>o.kind!=='edge'?barred.has(o.id):ends.size>0&&[o.start,o.end][ends.size===1?'some':'every'](id=>ends.has(id))
      // "Each of the stars", "every one of the red nodes": the description stands behind "of".
      const of=whole?parts.findIndex((p,i)=>i>parts.indexOf(whole)&&i<parts.indexOf(whole)+3&&p.key==='of'&&p.sentence===whole.sentence):-1
      const told=[]
      for(let i=of+1;of>0&&i<parts.length&&told.length<3;i++){
        if(book.determiner.includes(parts[i].key)&&!told.length)continue
        const field=parts[i].literal||parts[i].symbol?undefined:descriptionFields(c,[parts[i].key])
        if(!(field?.colour||field?.shape||field?.size))break
        told.push(parts[i].key)
      }
      const behind=told.length?describedObjects(c,scene,told.join(' ')):undefined
      if(behind)fits=behind
      // "All red and blue nodes": the reading may give two nominals, and the word for all is said of both.
      const run=whole&&kind==='node'?parts.slice(parts.indexOf(whole)+1).filter(p=>p.sentence===whole.sentence):[],both=looksIn(c,run)
      if(both.looks.length>1&&(kinds[run[both.taken]?.key]==='node'||said.head.includes(run[both.taken]?.key)))fits=[...new Set(both.looks.flatMap(l=>nodesThatFit(c,scene.objects.filter(o=>o.kind==='node'),l)))].map(o=>o.id)
      // "Every node that isn't linked with Kiln": a condition that nothing here reads. It is not all of them.
      const condition=!barred.size&&whole&&whole.chunk.under.some(c=>c.kind==='verb'&&said.relative.includes(folded(c.marker)))
      const denied=whole&&nominal.some(p=>nominal.indexOf(p)>nominal.indexOf(whole)&&negates(p))
      if(condition||denied)return receipt({status:'missing',objects:[],basis:[]},hits.length?{span:hits}:null,'rule','all that meet a condition which is not read',!segment)
      // "All but the last three", "everything except the red ones": what is left out is told by a description.
      const spared=new Set(),apart=kind==='node'&&whole&&!barred.size&&c.describedLookup?parts.findIndex((p,i)=>i>parts.indexOf(whole)&&p.sentence===whole.sentence&&!p.literal&&book.exceptWord.includes(p.key)):-1
      for(let n=apart<0?0:6;n&&!spared.size;n--){
        const span=parts.slice(apart+1,apart+1+n)
        // "The red or blue ones" is not "the red".
        if(span.length<n||span.some(p=>p.symbol||p.sentence!==whole.sentence)||parts[apart+1+n]?.key==='or')continue
        const left=describedNodes(c,scene,span,context,focus)
        if(left&&!left.several)for(const id of left.objects)spared.add(id)
      }
      const objects=scene.objects.filter(o=>o.kind===kind&&!spared.has(o.id)&&!out(o)&&(!fits||fits.includes(o.id))).map(o=>o.id)
      if(objects.length>1||fits&&objects.length){
        const result=receipt({status:'found',objects,basis:objects.map(()=>'all of a kind')},hits.length?{span:hits}:null,
          'rule',fits?'all of a kind that fit the description, without what the message leaves out':'all of a kind, without what the message leaves out',!segment)
        // For the deletion of all of a kind: see index.mjs.
        context.allOfKind=new Set([...(context.allOfKind??[]),...objects])
        return result
      }
      // The description fits nothing on the drawing: nothing is found, and not all of the kind.
      if(fits)return receipt({status:'missing',objects:[],basis:[]},hits.length?{span:hits}:null,'rule','nothing on the drawing fits the description',!segment)
    }
  }
  // Coordinated multi-node reference ("both Mill and Well", "Mill and Well", "Reed, Heron and Bridge", or bare "both" before "Mill and Well").
  if(c.parameterRules?.lookup&&c.setTargets&&direct.status!=='found'){
    const barred=c.parameterRules.negation?outOfReach(context,scene,true):new Map()
    const qClean=folded(query)
    if(qClean==='both'){
      const bothPart=place[0]??hits[0]
      if(bothPart){
        const sentMentions=labels.filter(m=>m.span[0].sentence===bothPart.sentence&&parts.indexOf(m.span[0])>parts.indexOf(bothPart)&&!barred.has(m.id))
        const distinctIds=[...new Set(sentMentions.map(m=>m.id))]
        if(distinctIds.length===2){
          const joinedSpan=[bothPart,...sentMentions.flatMap(m=>m.span)]
          const result=receipt({status:'found',objects:distinctIds,basis:distinctIds.map(()=>'label')},{span:joinedSpan},'rule','coordinated pair introduced by both',!segment)
          context.allOfKind=new Set([...(context.allOfKind??[]),...distinctIds])
          return result
        }
      }
    }else{
      const stripped=qClean.startsWith('both ')?qClean.slice(5).trim():qClean
      const rawItems=stripped.replaceAll(',',' and ').split(' and ').map(s=>s.trim()).filter(Boolean)
      if(rawItems.length>=2){
        const matchedIds=[]
        let allUnique=true
        for(const itemText of rawItems){
          const nodes=scene.objects.filter(o=>o.kind==='node'&&!barred.has(o.id)&&folded(o.label)===itemText)
          if(nodes.length!==1){allUnique=false;break}
          if(!matchedIds.includes(nodes[0].id))matchedIds.push(nodes[0].id)
        }
        if(allUnique&&matchedIds.length>=2){
          const result=receipt({status:'found',objects:matchedIds,basis:matchedIds.map(()=>'label')},hits.length?{span:hits}:null,'rule','coordinated node labels',!segment)
          context.allOfKind=new Set([...(context.allOfKind??[]),...matchedIds])
          return result
        }
      }
    }
  }
  // A name comes first: a node that is labelled "n3" is found by its label.
  if(c.parameterRules?.lookup&&direct.status!=='found'){
    const meant=byShortId(scene,query)
    if(meant)return receipt({status:'found',objects:[meant.id],basis:['id']},hits.length?{span:hits}:null,'rule','the short id of an element',!segment)
  }
  const kindOf=id=>scene.objects.find(o=>o.id===id)?.kind
  if(c.parameterRules?.lookup&&!(direct.status==='found'&&direct.objects.length===1&&kindOf(direct.objects[0])==='edge')){
    const meant=arrowByEnds(c,scene,parts,place,labels)
    if(meant)return receipt({status:'found',objects:[meant.id],basis:['ends']},{span:place},'rule','an arrow is meant by its ends',!segment)
  }
  if(direct.status==='found'){
    const same=targets.find(t=>t.id===direct.objects[0]&&t.span.some(p=>hits.includes(p)))
    // The request never names the found node on its own: wherever the hint stands, its words are inside the
    // longer label of one other node of the drawing ("Enlarge Lab Work", with nodes "Lab" and "Lab Work").
    // The request names that node.
    if(!same&&direct.objects.length===1){
      const found=scene.objects.find(o=>o.id===direct.objects[0])
      const own=new Set(folded(found?.label).split(' '))
      const named=hits.filter(p=>own.has(p.key))
      const holders=named.map(p=>targets.find(t=>!t.focus&&t.id!==found.id&&t.span.includes(p)))
      if(found?.kind==='node'&&named.length&&holders.every(Boolean)&&new Set(holders.map(t=>t.id)).size===1){
        const chosen=holders[0],result=lookupObjects(c,scene,words(chosen.span),focus)
        if(result.status==='found'&&result.objects.length===1&&result.objects[0]===chosen.id)
          return receipt(result,chosen,'rule','the hint stands inside a longer label of the drawing',!segment)
      }
    }
    return receipt(direct,same,same?'both':'hint','existing lookup',false)
  }
  if(!parts.length||direct.status==='conflict')return receipt(direct,null,'hint','no usable reading',false)
  const available=targets.filter(t=>t.span.every(p=>!used.has(p.index))&&
    (direct.status==='missing'||direct.objects.includes(t.id)))
  // A partial label may share an attachment with the proposed query. A
  // different nominal elsewhere in the sentence is not evidence of identity.
  const shared=available.filter(t=>t.span.some(p=>hits.includes(p)))
  const linked=available.filter(t=>t.span.every(p=>local.includes(p))&&
    t.span.some(p=>hits.some(h=>p.segment===h.segment&&together(p,h))))
  const choices=shared.length?shared:linked
  if(new Set(choices.map(t=>t.id)).size!==1)
    return receipt(direct,null,'hint','no unique reference',false)
  const chosen=choices[0]
  const result=lookupObjects(c,scene,words(chosen.span),focus)
  if(result.status!=='found'||result.objects[0]!==chosen.id)
    return receipt(direct,null,'hint','alternative is ambiguous',false)
  return receipt(result,chosen,'rule',chosen.focus?'focused reference':'complete label',!segment)
}
