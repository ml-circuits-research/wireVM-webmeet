// reading-share.mjs RESULT_FOLDER [SET ...]
// How much of the mistakes of a model stands in requests where the reader did not give a name as one nominal.
// A count on results already measured, no model. For each case of a set: every asked node whose name is written in
// the request is looked up in the reading of the turn that first holds it. The name is read well when its words
// are exactly one nominal: all of them in one syntax.nominal wire, and that wire holds no other word but an
// article or another determiner before the name. The cases are then split in two: every written name read well,
// or one name or more not. For each half: whole drawings, and the steps asked for (nodes and arrows) that came
// out right, that are missing, and the nodes and arrows nobody asked for.
import {readFileSync} from 'node:fs'
import {aligned,close} from '../contrasts74/reader.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
import {requestScope} from '../../../wireVMTools/diagram/parameters/index.mjs'
const [folder,...chosen]=process.argv.slice(2)
const sets=chosen.length?chosen:['taught-phrasings','graph-requests','references','turns','heldout-wordings']
const cases=new URL('../../../../nlu-demo/benchmarks/webmeet/cases/context/starts162/',import.meta.url)
const fold=s=>String(s).toLowerCase()
const total={}
for(const set of sets){
  const rows=new Map(JSON.parse(readFileSync(folder+'/'+set+'.json')).rows.map(r=>[r.id,r]))
  const count={}
  for(const line of readFileSync(new URL(set+'.jsonl',cases),'utf8').trim().split('\n')){
    const q=JSON.parse(line),r=rows.get(q.id)
    if(!r)continue
    const board=new Set((q.board?.nodes??[]).map(n=>fold(n.label??n)))
    const turns=[]
    for(const text of q.turns??[q.text]){
      try{const x=await aligned(text);turns.push({text:fold(text),parts:requestScope(sentences(x.syntax,x.sourceOrder)).parts.filter(p=>!p.symbol)})}
      catch{turns.push({text:fold(text),parts:null})}
    }
    let written=0,misread=0
    for(const name of q.nodes.map(fold)){
      if(board.has(name))continue
      const words=name.split(/\s+/),turn=turns.find(t=>t.text.includes(name))
      if(!turn)continue
      written++
      const parts=turn.parts
      let at=-1
      if(parts)for(let i=0;i+words.length<=parts.length;i++)if(words.every((w,k)=>parts[i+k].key===w)){at=i;break}
      if(at<0){misread++;continue}
      const span=parts.slice(at,at+words.length),wire=span[0].wires[0]
      const nominal=span.every(p=>p.types.every(t=>t==='syntax.nominal')&&p.wires[0]===wire)
      // Words of the same wire outside the name: only a determiner before it may stand there.
      const others=parts.filter(p=>p.wires[0]===wire&&!span.includes(p))
      const clean=nominal&&others.every(p=>p.index<span[0].index&&p.roles?.includes('dependent')&&p.value===p.key&&p.key.length<=5)
      if(!clean)misread++
    }
    const half=!written?'no new name written':misread?'one name or more not read as one nominal':'every name read as one nominal'
    const c=count[half]??={cases:0,whole:0,nodes:0,nodesRight:0,unaskedNodes:0,arrows:0,arrowsRight:0,unaskedArrows:0}
    const asked=q.nodes.map(fold),drawn=r.got.map(fold),want=new Set(q.edges.map(([a,b])=>fold(a)+'>'+fold(b))),links=new Set(r.links.map(fold))
    c.cases++;c.whole+=+r.exact
    c.nodes+=asked.length;c.nodesRight+=asked.filter(a=>drawn.includes(a)).length
    c.unaskedNodes+=drawn.filter(d=>!asked.includes(d)&&!board.has(d)).length
    c.arrows+=want.size;c.arrowsRight+=[...want].filter(e=>links.has(e)).length
    c.unaskedArrows+=[...links].filter(e=>!want.has(e)).length
  }
  console.log('\n'+set)
  for(const [half,c] of Object.entries(count)){
    console.log(' ',half.padEnd(42),'cases',String(c.cases).padStart(4),'| whole',String(c.whole).padStart(4),(100*c.whole/c.cases).toFixed(0).padStart(3)+'%',
      '| nodes right',c.nodesRight+'/'+c.nodes,(100*c.nodesRight/Math.max(1,c.nodes)).toFixed(0)+'%','unasked',c.unaskedNodes,
      '| arrows right',c.arrowsRight+'/'+c.arrows,(100*c.arrowsRight/Math.max(1,c.arrows)).toFixed(0)+'%','unasked',c.unaskedArrows)
    const t=total[half]??={cases:0,whole:0,nodes:0,nodesRight:0,unaskedNodes:0,arrows:0,arrowsRight:0,unaskedArrows:0}
    for(const k of Object.keys(c))t[k]+=c[k]
  }
}
console.log('\nall sets')
for(const [half,c] of Object.entries(total))
  console.log(' ',half.padEnd(42),'cases',String(c.cases).padStart(4),'| whole',String(c.whole).padStart(4),(100*c.whole/c.cases).toFixed(0).padStart(3)+'%',
    '| nodes right',c.nodesRight+'/'+c.nodes,(100*c.nodesRight/Math.max(1,c.nodes)).toFixed(0)+'%','unasked',c.unaskedNodes,
    '| arrows right',c.arrowsRight+'/'+c.arrows,(100*c.arrowsRight/Math.max(1,c.arrows)).toFixed(0)+'%','unasked',c.unaskedArrows)
await close()
