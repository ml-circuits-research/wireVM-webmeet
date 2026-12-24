// names-by-reader.mjs rvss|brainvss|spacy-direct OUT.json [lane lanes]      names-by-reader.sh runs it on 16 processes
// How a reader of soplang-nlu reads the names of the elements a request asks for, with no model involved: for
// every name of the expected drawing that stands in the text, what the reading says of its words. The cases are
// the two sets of drawing requests of nlu-demo. rvss and brainvss are read from the portable bundle and the
// reader files of the site; spacy-direct from the library, with SOP_NLU_SYNTAX_PYTHON and the model en_core_web_lg.
import {readFileSync,writeFileSync} from 'node:fs'
import {sentences} from '../../../models/common/training/translate.mjs'
import {requestScope} from '../../../wireVMTools/diagram/parameters/index.mjs'
const [name,out,lane='0',lanes='1']=process.argv.slice(2)
const nlu=new URL('../../../../soplang-nlu/',import.meta.url),web=new URL('../../../../nlu-demo/docs/build/nlu/',import.meta.url)
let reader
if(name==='spacy-direct'){
  const lib=await import(new URL('lib/index.mjs',nlu)),module=await import(new URL('strategies/spacy-direct/index.mjs',nlu)),strategy=module.default??module.spacyDirect
  reader=await lib.createReader({strategy,readings:1,includeSourceOrder:true,python:process.env.SOP_NLU_SYNTAX_PYTHON,model:'en_core_web_lg'})
}else{
  const old=globalThis.fetch
  globalThis.fetch=async loc=>new Response(readFileSync(new URL(new URL(loc).pathname.split('/').at(-1),web)))
  try{
    const lib=await import(new URL('portableLib/dist/soplang-nlu.mjs',nlu))
    reader=await lib.createReader({strategy:lib[name],readings:1,includeSourceOrder:true,modelUrl:Uint8Array.from(readFileSync(new URL(name+'.zip',web))).buffer})
  }finally{globalThis.fetch=old}
}
const cases=set=>new URL('../../../../nlu-demo/benchmarks/webmeet/cases/context/starts162/'+set+'.jsonl',import.meta.url)
const norm=s=>(s??'?').toLowerCase().trim().replace(/^(the|a|an) /,'')
const count={},lines=[]
let requests=0,rejected=0
for(const set of ['heldout-wordings','graph-requests']){
  for(const [index,q] of readFileSync(cases(set),'utf8').trim().split('\n').map(l=>JSON.parse(l)).entries()){
    if(index%+lanes!==+lane)continue
    requests++
    const parts=[]
    let unread=false
    for(const text of q.turns??[q.text]){
      let item
      try{[item]=(await reader.propose(text)).candidates}catch{}
      if(!item?.sourceOrder?.length){unread=true;break}
      const offset=parts.length
      parts.push(...requestScope(sentences(item.sop,item.sourceOrder)).parts.map(p=>({...p,wires:p.wires.map(w=>offset+'.'+w)})))
    }
    if(unread){rejected++;continue}
    for(const node of new Set(q.nodes.map(norm))){
      const words=node.split(' ')
      let at=-1
      for(let i=0;i+words.length<=parts.length;i++)if(words.every((w,k)=>parts[i+k].value.toLowerCase()===w)){at=i;break}
      if(at<0){count['not in the text as written']=(count['not in the text as written']??0)+1;continue}
      const span=parts.slice(at,at+words.length)
      let reading
      if(!span.every(p=>p.types.every(t=>t==='syntax.nominal')))
        reading=span.some(p=>p.types.includes('syntax.relation'))?'two nominals with a relation between':'holds a word of a clause: verb, modifier, discourse'
      else{
        const wire=span[0].wires.find(w=>span.every(p=>p.wires.includes(w)))
        const whole=wire&&parts.filter(p=>p.wires.includes(wire)&&!['a','an','the'].includes(p.value.toLowerCase()))
        reading=!wire?'several nominals':whole.length===span.length?'exactly one nominal':'a part of one nominal'
      }
      count[reading]=(count[reading]??0)+1
      if(reading!=='exactly one nominal')lines.push(reading.padEnd(52)+' '+node+' | '+span.map(p=>p.value+':'+p.types.map(t=>t.slice(7)).join('+')+'/'+p.roles.join('+')).join(' '))
    }
  }
}
await reader.close?.()
writeFileSync(out,JSON.stringify({reader:name,requests,rejected,count,lines}),{flag:'wx'})
