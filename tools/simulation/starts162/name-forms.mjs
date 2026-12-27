// name-forms.mjs ROWS.jsonl [ROWS.jsonl ...]
// A count, no model: does one written request look the same to the policy whatever names fill it? The rows are
// those built from batch starts162, where each written request comes in several versions of names. For each way of
// placing placeholders: the mean number of different forms a request takes over its name versions (1 is the aim),
// and the share of requests with one form only.
//   list     a word outside the list of structure words of version 2 is a placeholder
//   role     version 5: a word of a nominal that the tools do not know
//   role+list  version 6: as role, with the words of the list left visible too
//   written  a word of a nominal that is written as a name: a capital inside the sentence, a digit, quotes, or a
//            word of a label on the drawing; every other word is shown
import {createReadStream,readFileSync} from 'node:fs'
import {createInterface} from 'node:readline'
import {sentences} from '../../../models/common/training/translate.mjs'
import {requestScope} from '../../../wireVMTools/diagram/parameters/index.mjs'
import {openModel} from '../../../models/common/release.mjs'
import {editorWords} from '../../../wireVMTools/diagram/editor-words.mjs'
const {runtime}=await openModel('wireVSS',{weights:false})
const list=new Set(JSON.parse(readFileSync(new URL('../../../tests/lineage/simulation/starts162/structure-words.json',import.meta.url))).words)
const known=editorWords(runtime.host)
await runtime.lib.close()
const nominal=p=>p.types.every(t=>t==='syntax.nominal')
const word=/[\p{L}\p{N}]+/gu
const ways={
  list:(p)=>!list.has(p.key)&&!p.symbol,
  role:(p)=>nominal(p)&&!known.has(p.key),
  'role+list':(p)=>nominal(p)&&!known.has(p.key)&&!list.has(p.key),
  written:(p,all,labels)=>nominal(p)&&!p.symbol&&(!!p.literal||/\p{N}/u.test(p.value)||labels.has(p.key)||
    p.value!==p.key&&!!all[p.index-1]&&all[p.index-1].sentence===p.sentence&&!all[p.index-1].symbol)
}
const groups=Object.fromEntries(Object.keys(ways).map(k=>[k,new Map()]))
// A name is whole when its words are one placeholder and nothing else: no word of it shown, no second placeholder.
const whole=Object.fromEntries(Object.keys(ways).map(k=>[k,{names:0,whole:0,shown:0,split:0}]))
const literal=v=>typeof v==='string'&&v.startsWith('literal.')?v.slice(8).replace(/_([0-9a-f]{2})/g,(_,h)=>String.fromCharCode(parseInt(h,16))):null
let rows=0
for(const file of process.argv.slice(2)){
  for await(const line of createInterface({input:createReadStream(file)})){
    const r=JSON.parse(line)
    if(!r.parent?.startsWith('starts162-')||!r.sourceOrder?.length)continue
    // The id is the written request, the version of names, then the turn and the part.
    const rest=r.id.slice(r.parent.length+1).split('-'),key=r.parent+' '+rest.slice(1).join('-')
    let parts
    try{parts=requestScope(sentences(r.syntax,r.sourceOrder)).parts}catch{continue}
    rows++
    const labels=new Set(r.scene.objects.flatMap(o=>String(o.label??'').toLowerCase().match(word)??[]))
    for(const [way,hidden] of Object.entries(ways)){
      const number=new Map(),out=[]
      let run=null
      for(const p of parts){
        if(!hidden(p,parts,labels)){run=null;out.push(p.key);continue}
        if(run&&way!=='list'&&!p.wires.some(w=>run.wires.includes(w)))run=null
        if(!run){run={words:[],wires:p.wires,at:[]};out.push(run)}
        run.words.push(p.key)
        run.at.push(p.index)
      }
      // The names of the row: what its taught calls create or look up.
      for(const call of r.calls){
        if(!/draw-(node|find|rename)$/.test(call.type))continue
        const name=literal(call.args.name??call.args.query)
        if(!name)continue
        const words=name.toLowerCase().match(word)??[]
        let at=-1
        for(let i=0;i+words.length<=parts.length;i++)if(words.every((w,k)=>parts[i+k].key===w)){at=i;break}
        if(at<0)continue
        const span=parts.slice(at,at+words.length),runs=new Set(out.filter(x=>typeof x!=='string'&&x.at.some(k=>k>=at&&k<at+words.length)))
        const count=whole[way]
        count.names++
        if(span.some(q=>!hidden(q,parts,labels)))count.shown++
        else if(runs.size!==1||[...runs][0].words.length!==words.length)count.split++
        else count.whole++
      }
      const form=out.map(x=>typeof x==='string'?x:'P'+(number.get(x.words.join(' '))??(number.set(x.words.join(' '),number.size+1),number.size))).join(' ')
      const m=groups[way]
      if(!m.has(key))m.set(key,new Set())
      m.get(key).add(form)
    }
  }
}
console.log('rows',rows,'| written requests, by turn and part',groups.list.size)
for(const [way,m] of Object.entries(groups)){
  const sizes=[...m.values()].map(s=>s.size)
  const c=whole[way]
  console.log(way.padEnd(10),'names whole',(100*c.whole/c.names).toFixed(1)+'%','| a word of the name shown',(100*c.shown/c.names).toFixed(1)+'%','| split or joined with a neighbour',(100*c.split/c.names).toFixed(1)+'%','| of',c.names)
  console.log(way.padEnd(10),'forms a request, mean',(sizes.reduce((a,b)=>a+b,0)/sizes.length).toFixed(2),'| requests with one form',(100*sizes.filter(n=>n===1).length/sizes.length).toFixed(1)+'%')
}
