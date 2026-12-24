// names-in-reading.mjs RESULT_FOLDER [--list]
// What the syntactic reading says of the words of every node a model drew, asked for or not. RESULT_FOLDER is a
// folder written by sets.sh; the two sets of drawing requests are read from it. The reading is the one the page
// makes. A name is counted as exactly one nominal when it holds every word of that nominal but its article.
// --list also prints each node that was not asked for with the roles of its words.
import {readFileSync} from 'node:fs'
import {aligned,close} from '../contrasts74/reader.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
import {requestScope} from '../../../wireVMTools/diagram/parameters/index.mjs'
const [folder,list]=process.argv.slice(2)
const cases=name=>new URL('../../../../nlu-demo/benchmarks/webmeet/cases/context/starts162/'+name+'.jsonl',import.meta.url)
const norm=s=>(s??'?').toLowerCase().trim().replace(/^(the|a|an) /,'')
const count={},lines=[]
for(const set of ['heldout-wordings','graph-requests']){
  const asked=new Map(readFileSync(cases(set),'utf8').trim().split('\n').map(l=>JSON.parse(l)).map(q=>[q.id,q]))
  for(const r of JSON.parse(readFileSync(folder+'/'+set+'.json')).rows){
    const q=asked.get(r.id),wanted=new Set(q.nodes.map(norm)),old=new Set(q.board.nodes.map(norm))
    const parts=[]
    let unread=false
    for(const text of q.turns??[q.text]){
      let x
      try{x=await aligned(text)}catch{unread=true;break}
      const offset=parts.length
      // Wire ids are per message.
      parts.push(...requestScope(sentences(x.syntax,x.sourceOrder)).parts.map(p=>({...p,wires:p.wires.map(w=>offset+'.'+w)})))
    }
    if(unread){count['cases the reader rejects']=(count['cases the reader rejects']??0)+1;continue}
    for(const node of r.got){
      if(old.has(node))continue
      const words=node.split(' ')
      let at=-1
      for(let i=0;i+words.length<=parts.length;i++)if(words.every((w,k)=>parts[i+k].value.toLowerCase()===w)){at=i;break}
      let reading='not found in the text',span=[]
      if(at>=0){
        span=parts.slice(at,at+words.length)
        if(!span.every(p=>p.types.every(t=>t==='syntax.nominal')))
          reading=span.some(p=>p.types.includes('syntax.relation'))?'two nominals with a relation between':'holds a word of a clause: verb, modifier, discourse'
        else{
          const wire=span[0].wires.find(w=>span.every(p=>p.wires.includes(w)))
          const whole=wire&&parts.filter(p=>p.wires.includes(wire)&&!['a','an','the'].includes(p.value.toLowerCase()))
          reading=!wire?'several nominals':whole.length===span.length?'exactly one nominal':'a part of one nominal'
        }
      }
      const key=(wanted.has(node)?'asked':'not asked')+' | '+reading
      count[key]=(count[key]??0)+1
      if(list&&!wanted.has(node))lines.push(reading.padEnd(52)+' '+node+' | '+span.map(p=>p.value+':'+p.types.map(t=>t.slice(7)).join('+')+'/'+p.roles.join('+')).join(' '))
    }
  }
}
await close()
for(const key of Object.keys(count).sort())console.log(String(count[key]).padStart(5),key)
for(const line of lines)console.log(line)
