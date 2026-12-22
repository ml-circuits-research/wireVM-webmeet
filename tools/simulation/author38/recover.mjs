import assert from 'node:assert/strict'
import {answer} from './result.mjs'
// A writer attached a literal numeric correction to a quoted JSON field.
// Keep its receipt verbatim. No writer output is ever evaluated as code.
export function recoverAnswer(receipt,ids){
  const direct=answer(receipt,ids)
  if(direct.items.length||!receipt.raw||receipt.subtype!=='success')return direct
  // Repair a JSON delimiter only when the parser identifies this exact
  // location outside the quoted value. Keep the original receipt immutable.
  let draft=receipt.raw
  // A single pair of escaped opening and closing JSON delimiters can
  // appear outside a string. Remove just the two outside backslashes.
  // Every byte inside the quoted value must remain identical.
  const opening='"say":\\"',closing='\\"}'
  const at=draft.indexOf(opening),end=draft.indexOf(closing)
  if(at>=0&&at===draft.lastIndexOf(opening)&&end>at+opening.length&&end===draft.lastIndexOf(closing)){
    const start=at+opening.length-2
    const clean=draft.slice(0,start)+draft.slice(start+1,end)+draft.slice(end+1)
    const parsed=answer({...receipt,raw:clean},ids)
    if(parsed.items.length===ids.length){
      const saved=JSON.parse(draft.slice(start+1,end)+'"')
      assert(parsed.items.some(v=>v.say===saved))
      return {...parsed,edits:[start,end].map(offset=>({offset,from:'\\',to:''}))}
    }
  }
  const delimiters=[]
  if(draft.startsWith('{"messages":[')&&draft.trimEnd().endsWith(']')){
    // The outer object sometimes ends one delimiter short. Require every
    // key and a complete list of messages before accepting this repair.
    const completed=answer({...receipt,raw:draft+'}'},ids)
    if(completed.items.length===ids.length)return {...completed,edits:[{offset:draft.length,from:'',to:'}'}]}
  }
  while(delimiters.length<ids.length){
    try{JSON.parse(draft);break}catch(e){
      const offset=Number(e.message.match(/position (\d+)/)?.[1])
      if(draft.slice(offset-5,offset+1)!=='"say">')break
      const to=draft[offset+1]==='"'?':':':"'
      draft=draft.slice(0,offset)+to+draft.slice(offset+1)
      delimiters.push({offset,from:'>',to})
    }
  }
  if(delimiters.length){
    const fixed=answer({...receipt,raw:draft},ids)
    if(fixed.items.length)return {...fixed,edits:delimiters}
  }
  const edits=[]
  const raw=receipt.raw.replace(/"say":("(?:[^"\\]|\\.)*")\.replace\("(\d+)","(\d+)"\)/g,
    (source,quoted,from,to)=>{
      const value=JSON.parse(quoted)
      if(value.split(from).length!==2)return source
      edits.push({from,to})
      return '"say":'+JSON.stringify(value.replace(from,to))
    })
  if(!edits.length)return direct
  const fixed=answer({...receipt,raw},ids)
  return fixed.items.length?{...fixed,edits}:direct
}
