// exact.mjs ARCHIVE ROWS.jsonl THEIRS.json: the page's code, left alone, on the rows whose scores exact.py took from the trainer. The first step is the
// same question for both, and a later one as long as every step before it was the taught one. A row that opens with a question of the
// conversation is left out: the packer puts that question before the message, and this program does not.
import {readFileSync} from 'node:fs'
import {loadCandidate} from '../load.mjs'
import {configure} from '../shared93/variants.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
import {unpack} from '../../../models/common/archive.mjs'
import {start} from '../../../wireVMTools/diagram/scene.mjs'
const [file,rows,theirs]=process.argv.slice(2)
const {mode}=(await unpack(Uint8Array.from(readFileSync(file)).buffer)).get('manifest.json')
let seen=[]
const {model,runtime}=await loadCandidate(mode,file,undefined,t=>seen.push([[...t.logits],t.scores.map(s=>Object.values(s).sort((a,b)=>a-b))]),{circuits:false,reusePrefix:true})
await configure('place111',model,runtime)
const known=new Map(JSON.parse(readFileSync(theirs)).rows.map(r=>[r.id,r]))
const far=(a,b)=>a.length===b.length?a.reduce((m,x,i)=>Math.max(m,Math.abs(x-b[i])),0):Infinity
const peak=x=>x.indexOf(Math.max(...x)),steps=[]
// Of a step that the trainer gets right, also what every allowed wire scores for each argument: the same question in both.
const asked=(page,trainer)=>page.length===trainer.length?Math.max(0,...page.map((s,i)=>far(s,trainer[i]))):Infinity
let count=0,other=0,compared=0
for(const line of readFileSync(rows,'utf8').trim().split('\n')){
  const row=JSON.parse(line),t=known.get(row.id)
  if(!t||row.initialQuestion)continue
  seen=[]
  await model.run(runtime,{...start(structuredClone(row.scene)),focus:row.focus??'',mentions:row.mentions??[],back:row.back??[],forward:row.forward??[],
    ...(row.namedGroups?{namedGroups:row.namedGroups}:{}),...(row.story?{story:row.story}:{})},sentences(row.syntax,row.sourceOrder)).catch(()=>{})
  count++
  for(let k=0;k<Math.min(seen.length,t.logits.length)&&(!k||t.right[k-1]);k++){
    const [tools,wires]=seen[k],same=peak(tools)===peak(t.logits[k]);other+=+!same
    steps.push([Math.max(far(tools,t.logits[k]),t.right[k]&&same?(compared++,asked(wires,t.args[k])):0),row.id,k])
  }
}
steps.sort((a,b)=>a[0]-b[0])
const bad=steps.filter(s=>!(s[0]<.01))
console.log(`${mode}: ${count} rows, ${steps.length} steps, ${compared} with their arguments; largest difference of a score ${steps.at(-1)[0].toExponential(1)}, another tool chosen in ${other}; above 0.01: ${bad.length}`,...bad.slice(-3))
await runtime.lib.close?.()
process.exit(bad.length?1:0)
