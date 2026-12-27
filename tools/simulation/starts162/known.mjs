// known.mjs ARCHIVE.zip CASES.jsonl TERMS.json OUT.json [LANE LANES]: an archive on questions of fact it was not taught.
// The question goes the way of the page: the reader, the splitter, the policy, the real tools. A case is
//   right     the thing was looked up and the field asked for was read; for `about` at least one field of the thing;
//             for `unknown` the reply says that nothing is on record
//   empty     the right thing and field were asked for and no record came back: until 27 December this counted as right
//             (review of 20:13; 2 of 184 for wireVSS, 1 of 185 for textVSA, 2 of 185 for toolVSS, 4 of 199 for toolLLM)
//   refused   nothing was looked up and the reply says that it cannot be done or asks what is meant
//   wrong     anything else: another field, another thing, small talk, a change of the drawing (told apart as `changed`)
import {readFileSync,writeFileSync} from 'node:fs'
import {loadCandidate} from '../load.mjs'
import {configure} from '../shared93/variants.mjs'
import {projector} from './cutter.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
import {initial,start} from '../../../wireVMTools/diagram/scene.mjs'
import {installCircuits} from '../../../models/common/circuit-policy.mjs'
import {aligned,close} from '../contrasts74/reader.mjs'
import {digest} from '../backward31/core.mjs'
const [archive,cases,termsFile,out,lane=0,lanes=1]=process.argv.slice(2),terms=JSON.parse(readFileSync(termsFile))
const {model,runtime}=await loadCandidate('wireVSS',archive,undefined,undefined,{reusePrefix:false,circuits:false})
await configure('place111',model,runtime);installCircuits(model,projector(runtime.execution))
const things={capital:'country',population:'country','capital-of':'capital',country:'city'},low=s=>String(s??'').toLowerCase(),rows=[]
const seen=scene=>JSON.stringify(scene.objects.map(o=>[o.kind,o.label,o.colour,o.background,o.shape,o.size,o.start,o.end]))
for(const c of readFileSync(cases,'utf8').trim().split('\n').map(JSON.parse).filter((_,i)=>i%lanes===+lane)){
  const pool=terms[c.thing??things[c.kind]??'animal'],term=c.term??pool[parseInt(digest(c.id+c.text).slice(0,8),16)%pool.length]
  const say=c.text.replaceAll('{XS}',term+'s').replaceAll('{X}',term)
  // Three nodes that have nothing to do with the question.
  const board=start(initial([['Harbour','grey'],['Ledger','grey'],['Night shift','grey']])),before=seen(board.scene)
  let r;try{const x=await aligned(say);r=await model.run(runtime,board,sentences(x.syntax,x.sourceOrder))}catch(e){rows.push({say,kind:c.kind,result:'unread',reply:e.message.slice(0,80)});continue}
  const calls=r.calls??[],find=calls.filter(k=>k.type==='tool.knowledge-find'),read=calls.filter(k=>k.type==='tool.knowledge-get').map(k=>k.args.field.slice(3)+'.'+k.args.direction.slice(10))
  const words=find.map(k=>low(decodeURIComponent(String(k.args.query).slice(8).replaceAll('_','%')))),thing=words.some(w=>w===low(term)||w===low(term)+'s'||low(term)===w+'s')
  const reply=r.presentation?.text??r.response??r.error??'',changed=seen((r.session??board).scene)!==before
  const wanted={'capital-of':'capital.in',capital:'capital.out',country:'country.out',population:'population.value',eats:'eats.out',next:'next.out'}[c.kind]??c.kind+'.value'
  const asked=!changed&&(c.kind==='unknown'?/nothing on record/.test(reply):thing&&(c.kind==='about'?read.length>0&&!(r.receipts??[]).some(t=>t.issue):read.includes(wanted)))
  const empty=asked&&c.kind!=='unknown'&&/no evidence/i.test(reply),right=asked&&!empty
  const refused=!changed&&!find.length&&(calls.some(k=>k.type==='tool.draw-cancel'||k.type==='tool.draw-help')||/could not|can.t/i.test(reply))
  rows.push({say,kind:c.kind,result:right?'right':empty?'empty':changed?'changed':refused?'refused':'wrong',calls:calls.map(k=>k.type.slice(5)+' '+Object.values(k.args).join(' ')).join(' ; '),reply})
}
writeFileSync(out,JSON.stringify({archive,rows},null,1)+'\n')
await model.close?.();await runtime.lib.close();await close();process.exit(0)
