// where.mjs MODE ARCHIVE REUSE: where the time of a message goes once its syntax is read; 50 kept-out messages with common words, one thread.
import {readFileSync} from 'node:fs'
const R=new URL('../../../',import.meta.url).pathname
const {loadCandidate}=await import(R+'tools/simulation/load.mjs'),{configure}=await import(R+'tools/simulation/shared93/variants.mjs'),cut=await import(R+'tools/simulation/starts162/cutter.mjs')
const {installCircuits}=await import(R+'models/common/circuit-policy.mjs'),{sentences}=await import(R+'models/common/training/translate.mjs'),{start}=await import(R+'wireVMTools/diagram/scene.mjs'),reader=await import(R+'tools/simulation/contrasts74/reader.mjs')
const [mode,file,reuse]=process.argv.slice(2);let P={wires:0,links:0,reading:0,choice:0,decisions:0}
const {model,runtime}=await loadCandidate(mode,R+file,undefined,undefined,{circuits:false,reusePrefix:reuse==='1',profileCost:t=>{P.wires+=t.encoded-t.started;P.links+=t.propagated-t.encoded;P.reading+=t.layers-t.propagated;P.choice+=t.end-t.layers;P.decisions++}})
await configure('place111',model,runtime);installCircuits(model,cut.projector(runtime.execution))
const rows=readFileSync(R+'runs/v40/meaning/common-0.jsonl','utf8').trim().split('\n').map(l=>JSON.parse(l)).slice(0,60)
let total=0,n=0
for(const [i,row] of rows.entries()){if(i===10){for(const k in P)P[k]=0;total=0;n=0}
 const s=performance.now();await model.run(runtime,{...start(structuredClone(row.scene)),focus:row.focus??'',mentions:row.mentions??[],back:row.back??[],forward:row.forward??[]},sentences(row.syntax,row.sourceOrder)).catch(()=>{});total+=performance.now()-s;n++}
const policy=P.wires+P.links+P.reading+P.choice,ms=x=>(x/n).toFixed(1)
console.log(mode,'reuse',reuse,'| ms a message: all but the syntax',ms(total),'| tools and machine',ms(total-policy),'| wires to vectors',ms(P.wires),'| links',ms(P.links),'| the reading of all wires',ms(P.reading),'| choice of tool and arguments',ms(P.choice),'| decisions',ms(P.decisions));process.exit(0)
