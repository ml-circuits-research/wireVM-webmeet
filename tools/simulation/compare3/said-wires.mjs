// said-wires.mjs ARCHIVE.zip MESSAGES.jsonl OUT.json: single messages of one's own, each on a drawing of the nodes it gives,
// {say, nodes, ...} a line, read by the reader of the page. Writes what stands on the drawing afterwards and the reply.
import {readFileSync,writeFileSync} from 'node:fs'
import {loadCandidate} from '../load.mjs'
import {configure} from '../shared93/variants.mjs'
import {projector} from '../starts162/cutter.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
import {initial,start} from '../../../wireVMTools/diagram/scene.mjs'
import {installCircuits} from '../../../models/common/circuit-policy.mjs'
import {aligned,close} from '../contrasts74/reader.mjs'
const [archive,messages,out]=process.argv.slice(2)
const {model,runtime}=await loadCandidate('wireVSS',archive,undefined,undefined,{reusePrefix:false,circuits:false})
await configure('place111',model,runtime);installCircuits(model,projector(runtime.execution))
const text=readFileSync(messages,'utf8').trim(),rows=[]
for(const given of text?text.split('\n').map(l=>JSON.parse(l)):[]){
  const board=start(initial((given.nodes??[]).map(n=>[n,'grey'])))
  let r;try{const x=await aligned(given.say);r=await model.run(runtime,board,sentences(x.syntax,x.sourceOrder))}catch(e){r={error:e.message.slice(0,160)}}
  const objects=(r.error?board:r.session??board).scene.objects,label=id=>objects.find(o=>o.id===id)?.label
  if(process.env.WIRES)console.log('\n## '+given.say+'\n'+(r.receipts??[]).map(x=>JSON.stringify(x)).join('\n').slice(0,2600))
  rows.push({...given,calls:(r.calls??[]).map(c=>[c.type.replace('tool.draw-','').replace('tool.',''),...Object.values(c.args??{})].join(' ').slice(0,90)),
    after:objects.filter(o=>o.kind==='node').map(o=>o.label),look:[...new Set(objects.filter(o=>o.kind==='node'&&!board.scene.objects.some(q=>q.id===o.id)).map(o=>[o.colour,o.shape,o.size].join(' ')))].join(', '),arrows:objects.filter(o=>o.kind==='edge').map(o=>label(o.start)+'>'+label(o.end)),
    reply:String(r.presentation?.text??r.response??r.error??'').slice(0,240)})
}
writeFileSync(out,JSON.stringify(rows)+'\n');await model.close?.();await runtime.lib.close();await close()
