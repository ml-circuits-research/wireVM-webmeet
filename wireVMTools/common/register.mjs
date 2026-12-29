// The register of the conversation. The virtual machine keeps it in the world state and resolves from it the
// expressions of a request that point at something said before. No tool has rules of its own for them and the
// policy resolves nothing: both receive the nodes.
//   mentions   the nodes the message before named or worked on, in the order of naming
//   made       the nodes that the request in hand has made so far
//   focus      the node last talked about
//   groups     in a later part of a message: the nodes named together, those of the message before first, then those
//              of each earlier part that named any
// The words come from the register book of the editor: group (both, them, all three), rest (the other one, the
// rest) and order (the first, the last). No word is written here.
import {numberOf,looksPlural} from './words/index.mjs'
const fold=s=>String(s??'').normalize('NFKC').toLowerCase().trim().replace(/\s+/gu,' ')
const clean=s=>s.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu,'')

// At the end of a message: the nodes it named, in the order of the text, then the nodes its calls found, made or
// changed. words are the words of the message in order; touched are node ids in the order of the calls.
export function mentioned(nodes,words,touched=[]){
  const text=words.map(fold),at=new Map()
  for(const o of nodes){
    const label=fold(o.label).split(' ')
    if(!label[0])continue
    for(let i=0;i+label.length<=text.length;i++){
      if(label.every((w,k)=>clean(text[i+k])===w)){at.set(o.id,i);break}
    }
  }
  const ids=[...at].sort((a,b)=>a[1]-b[1]).map(x=>x[0])
  for(const id of touched)if(!ids.includes(id)&&nodes.some(o=>o.id===id))ids.push(id)
  return ids
}

// When a message mentions exactly two distinct nodes and singles one out by repeating it as the last
// mention (e.g. "Pantry and Patio — Patio is fine as it is."), return that node id as the focus.
export function repeatedFocus(nodes,words){
  const text=words.map(fold),counts=new Map(),lastAt=new Map()
  for(const o of nodes){
    const label=fold(o.label).split(' ')
    if(!label[0])continue
    let count=0,last=-1
    for(let i=0;i+label.length<=text.length;i++){
      if(label.every((w,k)=>clean(text[i+k])===w)){
        count++;last=i;i+=label.length-1
      }
    }
    if(count){counts.set(o.id,count);lastAt.set(o.id,last)}
  }
  if(counts.size!==2)return
  const [[a,ca],[b,cb]]=[...counts.entries()]
  if(ca===cb)return
  const [most,cm,cl]=ca>cb?[a,ca,lastAt.get(a)]:[b,cb,lastAt.get(b)]
  const otherLast=ca>cb?lastAt.get(b):lastAt.get(a)
  if(cm>=2&&cl>otherLast)return most
}

// "The other one" is one node, "the other two" are two, "the others" more than one; "the rest" is any number.
function agrees(words,count){
  const last=words.split(' ').at(-1),n=numberOf(last)
  return n?.kind==='cardinal'?n.value===count:!looksPlural(last)||count>1
}

// One expression of the current request against the register. named: the nodes the current request names itself.
// Returns the nodes and why, or nothing when the expression is not of this kind or the register cannot settle it.
export function bound(book,register,expression,named=[]){
  const text=fold(expression),{mentions=[],recent=[],focus='',groups=[],made=[]}=register
  if(Object.hasOwn(book.group??{},text)){
    const count=book.group[text]
    // "Add Oven, Fridge and Sink, then link them": the nodes just made, and not every node of the drawing.
    if(made.length>=2&&(!count||count===made.length))return {objects:made.slice(),basis:'made by this request'}
    if(mentions.length>=2&&(!count||count===mentions.length))return {objects:mentions.slice(),basis:'mentioned before'}
    if(count===2&&mentions.length<2&&recent.length>=2)return {objects:recent.slice(0,2),basis:'recently mentioned'}
    return
  }
  if((book.rest??[]).includes(text)){
    // "Colour Audit pink, and the other one teal." runs in two parts, and the first left only Audit in the register.
    // The latest nodes named together of which the message has spoken of some, and not of all, are the ones meant.
    // Otherwise it is said against a node the request names, or the one last talked about.
    const later=groups.length>1,spoken=new Set(later||named.length?named:[focus])
    for(const group of later?groups.toReversed():[mentions]){
      const rest=group.filter(id=>!spoken.has(id))
      if(rest.length&&rest.length<group.length&&agrees(text,rest.length))return {objects:rest,basis:'the rest of what was mentioned'}
      for(const id of group)spoken.add(id)
    }
    return
  }
  if(Object.hasOwn(book.order??{},text)&&mentions.length>=2){
    const n=book.order[text],i=n<0?mentions.length+n:n-1
    if(i>=0&&i<mentions.length)return {objects:[mentions[i]],basis:'order of mention'}
  }
}
