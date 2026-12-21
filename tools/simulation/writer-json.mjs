// Transport only. Preserve the raw author output in the original job log.
// Accept one object, either as JSON or inside one complete json code fence.
export function decode(raw){
  if(typeof raw!=='string')throw new TypeError('Expected a text response')
  const marker='```json'
  let payload=raw
  for(const newline of ['\n','\r\n']){
    const start=marker+newline,end=newline+'```'
    if(raw.startsWith(start)&&raw.endsWith(end)){
      payload=raw.slice(start.length,-end.length)
      break
    }
  }
  const value=JSON.parse(payload)
  if(value===null||typeof value!=='object'||Array.isArray(value)){
    throw new TypeError('Expected a single JSON object')
  }
  return value
}

if(import.meta.main){
  const {default:assert}=await import('node:assert/strict')
  const sample={say:'Keep the literal ```json, a brace } and a line break.\n“OK?”',edits:[],retract:null}
  const bare=JSON.stringify(sample)
  const fenced='```json\n'+JSON.stringify(sample,null,2)+'\n```'
  for(const input of [bare,'\n '+bare+'\t',fenced,fenced.replaceAll('\n','\r\n')]){
    assert.deepEqual(decode(input),sample)
  }
  for(const input of [null,42,'','null','[]','""','true',bare+bare,
    'Here it is:\n'+fenced,fenced+'\nDone.',fenced+'\n'+fenced,fenced.slice(0,-1),
    '```\n{}\n```','```javascript\n{}\n```','```json\n[{}]\n```',
    '```json\n{}\n{}\n```','```json\n{"broken":}\n```']){
    assert.throws(()=>decode(input))
  }
  console.log('Writer JSON transport checks passed')
}
