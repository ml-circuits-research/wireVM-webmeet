// A name hint points into the selected SOP reading. Quoted atoms already
// preserve spelling and punctuation. Compounds can belong to longer names.
import book from './book.mjs'
import {folded,note,occurrences,targetScope,together as attached,words} from './scope.mjs'
export const ordinalDiscourse=['finally','lastly','firstly','secondly','thirdly','afterward','afterwards','initially','eventually','meanwhile']
const quoted=p=>p.literal&&p.literal!=='compound'
const opener=p=>p&&!quoted(p)&&(p.symbol?book.labelSign:book.nameOpen).includes(p.key)
const joins=p=>book.nameJoin.includes(p.key)
const lead=p=>book.nameLead.includes(p.key)||book.nameBoundary.includes(p.key)||book.nameOrder.includes(p.key)||
  ordinalDiscourse.includes(p.key)||opener(p)||joins(p)
const title=p=>{
  const first=p.value[0]
  return first&&(first!==first.toLowerCase()||first>='0'&&first<='9')
}
const neighbor=(p,q)=>p.segment===q.segment&&p.index+1===q.index&&!q.boundary

export function completeLabel(c,scene,a,context){
  const hint=a.name??a.value
  if(!hint)return
  const key=folded(hint)
  const scope=targetScope(context,scene,a.target,[hint])
  const {parts,used,labels,subject}=scope
  const taken=new Set(scene.objects.map(o=>folded(o.label)))
  const free=p=>p&&!used.has(p.index)&&!labels.has(p)&&!subject.includes(p)
  const keep=reason=>note('name',a,scope,'hint',{name:hint},[],reason,'weak')
  const accept=(span,reason)=>{
    const name=words(span)
    if(!name||taken.has(folded(name)))return keep('existing label')
    return note('name',a,scope,name===hint?'both':'rule',{name},span,reason)
  }
  const candidates=parts.filter(p=>free(p)&&quoted(p)&&
    (' '+p.key+' ').includes(' '+key+' '))
  if(candidates.length){
    if(new Set(candidates.map(p=>p.value)).size>1)return keep('ambiguous quoted label')
    return accept([candidates[0]],'quoted label containing the hint')
  }
  // When adding a node and the hint is a generic node noun (e.g. "node" in "Draw a node \"me\""),
  // resolve to the unique free quoted label immediately following the node noun in the same sentence.
  if(!a.target&&book.nodeNoun.includes(key)){
    const after=parts.filter((p,i)=>free(p)&&quoted(p)&&i>0&&parts[i-1].sentence===p.sentence&&(book.nodeNoun.includes(parts[i-1].key)||opener(parts[i-1])))
    if(new Set(after.map(p=>p.value)).size===1)return accept([after[0]],'quoted label after node noun')
  }
  const seeds=occurrences(parts,hint).filter(s=>s.every(free))
  // The old name can only lead to the value on the right of its own marker.
  // The caller must already have selected a naming operation on this node.
  if(!seeds.length&&a.target&&occurrences(subject,hint).length){
    for(const {id,span} of scope.mentions){
      if(id!==a.target)continue
      const i=parts.indexOf(span.at(-1))
      if(i<0||!opener(parts[i+1]))continue
      const p=parts[i+2]
      if(free(p)&&(quoted(p)||title(p))&&p.sentence===span[0].sentence)seeds.push([p])
    }
  }
  const starts=i=>!i||parts[i].boundary||parts[i].segment!==parts[i-1].segment
  const vocabulary=p=>Object.hasOwn(c.ink,p.key)||Object.hasOwn(c.book.shape,p.key)||
    Object.hasOwn(c.book.scale,p.key)||Object.hasOwn(book.steps,p.key)
  const namePart=i=>{
    const p=parts[i]
    if(!free(p)||p.symbol||quoted(p)||!title(p))return false
    if(['verb','auxiliary','discourse','marker'].includes(p.kind))return false
    return !(starts(i)&&(lead(p)||vocabulary(p)))
  }
  const plain=i=>{
    const p=parts[i]
    return free(p)&&!p.symbol&&!quoted(p)&&!lead(p)&&!vocabulary(p)&&
      !book.negative.includes(p.key)&&p.kind==='nominal'
  }
  const runs=[]
  for(const span of seeds){
    let left=parts.indexOf(span[0]),right=left+span.length-1
    const canJoin=i=>free(parts[i])&&joins(parts[i])&&!title(parts[i])&&!quoted(parts[i])
    if(span.length===1&&quoted(span[0]))return accept(span,'quoted replacement of current label')
    // A hint that is itself a word of joining stands between two names in their own right. Nothing else crosses
    // such a word: the policy that chose "Quarry" in "Point Quarry at Orchard" did not mean "Quarry at Orchard".
    if(span.length===1&&canJoin(left)&&namePart(left-1)&&namePart(right+1)&&
      neighbor(parts[left-1],parts[left])&&neighbor(parts[right],parts[right+1])){
      left--
      right++
    }
    if(parts.slice(left,right+1).some(title)){
      for(const direction of [-1,1]){
        let j=direction===1?right:left
        const adjacent=i=>direction===1?neighbor(parts[i],parts[i+1]):neighbor(parts[i-1],parts[i])
        while(parts[j+direction]&&adjacent(j)){
          const k=j+direction
          if(namePart(k)){
            const hasGroup=parts.slice(left,right+1).some(p=>attached(p,parts[j])&&p!==parts[j])
            if(hasGroup&&!attached(parts[k],parts[j])&&!opener(parts[left-1])&&
              !Number.isFinite(Number(parts[k].value)))break
            j=k
          }else break
        }
        if(direction===1)right=j
        else left=j
      }
    }
    let first=left
    while(plain(first-1)&&neighbor(parts[first-1],parts[first]))first--
    const opened=opener(parts[first-1])
    if(opened&&!vocabulary(parts[left])){
      // A relation may introduce a whole group. Its initial lower-case
      // modifier is weak evidence for expanding a capitalized name.
      if(!title(parts[left])||parts[first-1].kind!=='marker')left=first
      while(plain(right+1)&&!title(parts[right+1])&&neighbor(parts[right],parts[right+1]))right++
    }
    const selected=parts.slice(left,right+1)
    if(taken.has(folded(words(selected))))continue
    runs.push({selected,opened:!!opened})
  }
  const matches=runs.some(r=>r.opened)?runs.filter(r=>r.opened):runs
  if(!matches.length)return keep('no free label containing the hint')
  if(new Set(matches.map(m=>words(m.selected))).size!==1)return keep('ambiguous name extension')
  return accept(matches[0].selected,matches[0].opened?'label after its opener':'adjacent name atoms')
}
