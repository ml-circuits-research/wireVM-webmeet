// cuts.mjs FRAMES LABELS OUT [copies] [lane] [lanes]
// Labels for the learned boundary model: at every candidate cut, may the two
// neighbours be handled apart? No, when a request for an arrow would be torn,
// or when one side asks for nothing by itself.
import {readFileSync,writeFileSync} from 'node:fs'
import {aligned,close} from '../contrasts74/reader.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
import {syntaxCircuits} from '../../../models/common/circuits.mjs'
import {structure} from '../boundary92/features.mjs'
import {rng,shuffled} from '../backward31/core.mjs'
import {positions,Skip} from './place.mjs'
const [files,labelsFile,out,copies='6',lane='0',lanes='1']=process.argv.slice(2)
const load=p=>readFileSync(p,'utf8').trim().split('\n').map(JSON.parse)
const families=load(labelsFile),rows=[],counts={}
const tally=k=>{counts[k]=(counts[k]??0)+1}
// One message of either format, with the operations of every segment.
export const messages=f=>f.turns
  ?f.turns.map((turn,i)=>({id:f.id+'.'+i,segments:turn.map(s=>({text:s.text,tasks:s.do.length,names:s.do.filter(o=>o[0]==='node').map(o=>o[1])}))}))
  :[{id:f.id,nodes:f.nodes,segments:f.segments.map(s=>({text:s.text,tasks:s.edges.length,names:[]}))}]
for(const [n,m] of files.split(',').flatMap(load).filter(f=>f.kind!=='none').flatMap(messages).entries()){
  if(n%+lanes!==+lane)continue
  for(let k=0;k<+copies;k++){
    const r=rng('cuts162/'+m.id+'/'+k),pool=[]
    for(const x of shuffled(families[r(families.length)].labels,r))if(!pool.some(y=>y.toLowerCase().includes(x.toLowerCase())||x.toLowerCase().includes(y.toLowerCase())))pool.push(x)
    const raw=m.segments.map(s=>s.text).join(''),letters=[...new Set([...raw.matchAll(/\{([A-H])\}/g)].map(x=>x[1]))]
    if(pool.length<letters.length)continue
    const names=Object.fromEntries(letters.map((l,i)=>[l,pool[i]]))
    const fill=s=>s.replace(/\{([A-H])\}/g,(_,l)=>names[l])
    const text=fill(raw),say=text[0].toUpperCase()+text.slice(1)
    let read
    try{read=await aligned(say)}catch{tally('unread');continue}
    const {units,joins}=syntaxCircuits([sentences(read.syntax,read.sourceOrder)[0]]).original[0]
    if(units.length<2){tally('one unit');continue}
    try{
      const at=positions(say,units.map(u=>u.sourceOrder)).map(p=>p[0])
      const unit=i=>{let u=0;while(u+1<at.length&&i>=at[u+1])u++;return u}
      const busy=units.map(()=>0),keep=new Set()
      let from=0
      for(const s of m.segments){
        const words=fill(s.text),a=from,b=from+words.length
        from=b
        if(!s.tasks||!words.trim())continue
        const lead=words.length-words.trimStart().length
        const first=unit(a+lead),last=unit(b-1-(words.length-words.trimEnd().length))
        for(let u=first;u<last;u++)keep.add(u)
        for(let u=first;u<=last;u++)busy[u]++
      }
      for(const l of m.nodes??[]){const i=say.toLowerCase().indexOf(names[l].toLowerCase());if(i>=0)busy[unit(i)]++}
      // A side without any request joins the neighbour it introduces.
      const labels=units.slice(1).map((_,i)=>!keep.has(i))
      const pairs=labels.map((_,i)=>structure(units,joins,i))
      const known=labels.map((x,i)=>!x||busy[i]>0&&busy[i+1]>0)
      rows.push({parent:'starts162-'+m.id.split('.')[0],episode:m.id+'-'+k,labels:labels.map(Number),known,pairs,say})
      labels.forEach((x,i)=>tally(!known[i]?'boundary: idle side, left out':x?'boundary: apart':'boundary: together'))
    }catch(e){if(!(e instanceof Skip))throw e;tally(e.message)}
  }
}
writeFileSync(out,rows.map(r=>JSON.stringify(r)+'\n').join(''),{flag:'wx'})
console.log(JSON.stringify(counts));await close()
