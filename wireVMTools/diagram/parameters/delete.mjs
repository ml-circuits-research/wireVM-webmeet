// A deletion cannot be put right by drawing again. The policy selects the tool and the node; before the node goes,
// the tool looks in the sentence that names it for a clear contradiction, and then leaves the node and says why:
//   the request removes an arrow, not a node: "delete the arrow from Login to Admin Panel", "unlink Garage and Kitchen";
//   the request says that the node stays: "Manager stays as is for now", "keep Cache", "They wanted Parser gone,
//   but it stays." A verb of staying says it of its subject, a verb of keeping of what it acts on: "it keeps
//   crashing" says nothing of the kind.
// The words for an arrow are those the lookup book and the parameter book already hold. No list of deletion words
// is kept: a deletion that the request words in its own way goes through.
import book from './book.mjs'
import lookup from '../lookup-book.mjs'
import reference from '../reference-book.mjs'
import {shortId} from './references.mjs'
import {note,requestScope,targetScope} from './scope.mjs'

export function statedDeletion(c,scene,a,context){
  const item=scene.objects.find(o=>o.id===a.target)
  if(item?.kind!=='node')return
  const all=context.completeReading?requestScope(context.completeReading).parts:context.parts
  const scope=targetScope({...context,parts:all},scene,a.target,[])
  if(!scope.subject.length)return
  const kinds=(c.lookupBook??lookup).kind
  const arrow=p=>!p.literal&&(kinds[p.key]==='edge'||book.nodeWord.includes(p.key)&&!book.nodeNoun.includes(p.key))
  const nominal=p=>!p.symbol&&p.types.every(t=>t==='syntax.nominal')
  const verb=p=>!p.symbol&&p.roles.includes('verb')
  // removes: the nodes at the ends of an arrow that the request removes. Kept for the calls that follow in this
  // part of the message: an arrow drawn between them would contradict the request as well.
  const refuse=(chosen,reason,stated,removes)=>{
    const resolution={...note('delete',a,scope,'refuse',undefined,chosen,reason),overrode:false}
    if(removes)context.refusals?.push({removes})
    throw Object.assign(Error(stated),{resolution})
  }
  const nodesAt=wires=>[...new Set(scope.mentions.filter(m=>m.span.some(p=>p.wires.some(w=>wires.has(w)))).map(m=>m.id))]
  // What a verb says to stay: the subject of "stay" and "remain", what "keep" acts on.
  const staying=p=>verb(p)&&(book.stayWord.includes(p.key)||book.keepWord.includes(p.key))&&
    !all.some(q=>q.sentence===p.sentence&&q.roles.includes('negation')&&q.wires.some(w=>p.wires.includes(w)))
  const held=p=>p.links.filter(l=>book.stayWord.includes(p.key)?l.role==='subject':l.role!=='subject')
  // The wires that verb reaches: those arguments, and the members of a coordination among them.
  const reached=p=>{
    const ids=new Set(held(p).map(l=>l.to))
    for(const q of all)if(q.wires.some(w=>ids.has(w))&&q.types.includes('syntax.coordination'))for(const l of q.links)ids.add(l.to)
    return ids
  }
  // The wires named as the ends of something: what its relations lead to, one after the other, and the members
  // of a coordination on the way.
  const ends=from=>{
    const ids=new Set(from),found=new Set()
    for(let grown=true;grown;){
      grown=false
      for(const q of all){
        const to=q.links.filter(l=>l.role!=='from').map(l=>l.to)
        const start=q.types.includes('syntax.relation')?q.links.some(l=>l.role==='from'&&ids.has(l.to)):
          q.types.includes('syntax.coordination')&&q.wires.some(w=>ids.has(w))
        if(start)for(const id of to)if(!ids.has(id)){ids.add(id);found.add(id);grown=true}
      }
    }
    return found
  }
  // One mention at a time: the first word of each run of the subject.
  const mentions=scope.subject.filter((p,i)=>!i||scope.subject[i-1].index+1!==p.index)
  for(const first of mentions){
    const line=all.filter(p=>p.sentence===first.sentence)
    // The verb that governs the mention: the nearest one before it in its sentence.
    const before=line.filter(p=>verb(p)&&p.index<first.index).at(-1)
    if(before&&book.unlinkWord.includes(before.key))
      refuse([before],'the verb removes a connection','That asks to remove a connection, which I cannot do yet. “'+item.label+'” stays.',
        [...new Set(scope.mentions.filter(m=>m.span[0].sentence===first.sentence).map(m=>m.id))])
    // What that verb acts on: the first nominal after it, or the first of the sentence when no verb comes before.
    // It is an arrow, and the node is one of its ends: named after it through "from", "to" or "between".
    const object=line.find(p=>nominal(p)&&(!before||p.index>before.index))
    const head=object&&line.filter(p=>p.wires[0]===object.wires[0]&&p.index<first.index).find(arrow)
    const tips=head&&ends([...head.wires,...(before?.wires??[])])
    if(head&&first.wires.some(w=>tips.has(w))){
      // The arrow itself can go: the reply names it by the short id that the page shows.
      const at=nodesAt(tips),between=scene.objects.filter(o=>o.kind==='edge'&&at.includes(o.start)&&at.includes(o.end))
      const how=between.length===1&&shortId(between[0])?' Say “delete '+shortId(between[0])+'” to remove the arrow.':''
      refuse([head],'the request removes an arrow','That asks to remove an arrow, not “'+item.label+'”, which stays.'+how,at)
    }
    // A clause that says the node stays, and is not denied.
    for(const p of line){
      if(!staying(p))continue
      const ids=reached(p)
      if(first.wires.some(w=>ids.has(w)))refuse([p],'the request says the node stays','The request says that “'+item.label+'” stays, so it was not deleted.')
    }
  }
  // "They wanted Parser gone, but it stays. Make Cache green.": what stays is a word or a phrase of the books that
  // points back ("it", "this one"), or is left out. It is the node named last before that word; the only node of the message where none comes before.
  const back=new Set((c.lookupBook??lookup).focus)
  const named=new Set(scope.mentions.map(m=>m.id))
  for(const p of all){
    if(!staying(p))continue
    const ids=held(p).map(l=>l.to)
    const words=all.filter(q=>!q.symbol&&q.wires.some(w=>ids.includes(w)))
    const left=book.stayWord.includes(p.key)&&!ids.length
    if(!left&&!(words.length&&(words.every(q=>back.has(q.key))||(c.referenceBook??reference).focus.includes(words.map(q=>q.key).join(' ')))))continue
    const at=all.indexOf(left?p:words[0])
    const last=scope.mentions.filter(m=>all.indexOf(m.span.at(-1))<at).sort((x,y)=>all.indexOf(x.span[0])-all.indexOf(y.span[0])).at(-1)
    if((last?last.id:named.size===1?[...named][0]:undefined)===a.target)
      refuse([p],'the request says that it stays','The request says that “'+item.label+'” stays, so it was not deleted.')
  }
  return note('delete',a,scope,'both',{target:a.target},[],'no contradiction in the message')
}
