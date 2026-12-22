// Count training argument availability on the saved SOP reading, without parsing user text.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {gzipSync} from 'node:zlib'
import {sentences} from '../../../models/common/training/translate.mjs'
import {perception,get} from '../../../wireVMTools/common/wires.mjs'
import {parseProgram} from '../../../wireVMTools/common/vm.mjs'
import {openModel} from '../../../models/common/release.mjs'
const root=new URL('../../../runs/',import.meta.url)
const out=new URL('../../../tests/lineage/simulation/mass38/',import.meta.url)
const read=p=>readFileSync(new URL(p,root))
const lines=p=>read(p).toString().trim().split('\n').map(JSON.parse)
const hash=b=>createHash('sha256').update(b).digest('hex')
const {runtime}=await openModel('wireVSS',{weights:false,observer:'typed'})
const ledger=JSON.parse(read('mass38/wireVSS-mass38-joint-731.json'))
const rows=[],stats={}
const slug='tool.draw-rename'
const families=lines('lexical-v1/rehearsal.jsonl')
try{
  for(const [name,meta] of Object.entries(ledger.coverage)){
    const count=meta.operations[slug]??0
    if(!count)continue
    const src=name==='exchanges-v1'?'lexical-v1/rehearsal.jsonl':name.split('/')[name==='stories35/scene'?0:1]+'/scene.jsonl'
    const stat=stats[name]={source:src,digest:hash(read(src)),scheduled:count,observed:0,multiple:0,offered:0,offeredMultiple:0}
    const cases=name==='exchanges-v1'?families.flat().filter(r=>r.example!=='context'&&r.calls.includes(slug)):lines(src)
    for(const [i,r] of cases.entries()){
      const calls=typeof r.calls==='string'?parseProgram(r.calls):r.calls
      for(const c of calls)if(c.type===slug){
        const wires=perception(runtime.host,sentences(r.syntax),0)
        const candidate=wires.find(t=>t.id===c.args.name)
        const text=candidate?get(candidate,'text'):null
        const multi=text===null?c.args.name.includes('_20'):text.trim().split(/\s+/u).length>1
        const times=name==='exchanges-v1'?2:1
        stat.observed+=times
        stat.offered+=times*Number(!!candidate)
        stat.multiple+=times*Number(multi)
        stat.offeredMultiple+=times*Number(multi&&!!candidate)
        rows.push({name,id:r.id??[r.session,r.turn,i],syntax:hash(r.syntax),argument:c.args.name,multi,offered:!!candidate,times})
      }
    }
    assert.equal(stat.scheduled,stat.observed,name)
  }
  const total=Object.values(stats).reduce((s,v)=>s+v.scheduled,0)
  assert.equal(total,ledger.ops[slug])
  writeFileSync(new URL('renames.jsonl.gz',out),gzipSync(rows.map(t=>JSON.stringify(t)).join('\n')+'\n'),{flag:'wx'})
  writeFileSync(new URL('renames.json',out),JSON.stringify({total,stats},null,2)+'\n',{flag:'wx'})
  console.log(JSON.stringify({total,stats}))
}finally{await runtime.lib.close()}
