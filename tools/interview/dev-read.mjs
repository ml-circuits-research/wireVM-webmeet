// Read held-out visitor answers with the published rVSS reader. Run generation in pworker.
// --check audits existing readings without opening a model.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {mkdir,open,readFile,readdir} from 'node:fs/promises'
import {join} from 'node:path'
import {dataset} from '../../models/common/release.mjs'
import manifest from '../../../nlu-demo/docs/build/manifest.mjs'

const hash = data => createHash('sha256').update(data).digest('hex')
const docs = new URL('../../../nlu-demo/docs/',import.meta.url)
const home = join(dataset,'datasets/profiling/interview-v6/development')
const folder = join(home,'readings')
const filename = 'rvss.jsonl'
const dest = join(folder,filename)
const check = process.argv.includes('--check')
const pins = {
  'balanced.jsonl':'0bcce6eedd0b2c9804588daf4067870c4d0429fc52ee657b8102051ce3a38fe2',
  'dev-a.jsonl':'f3067b4718aaf94453074ea13748c1e2a1e6656be5216eed19ec9e2754b64ca2',
  'dev-b.jsonl':'3ee5cc2f55e76ece56aecdac944e354cd1dc8f89674b4cd045b2d2e6b86419b5',
  'dev-c.jsonl':'fe28dca273d1eba1629f2725c45d1811cae40fdac6ec75fb5ef66533edeb9dfb'
}
const model = await readFile(new URL('build/nlu/rvss.zip',docs))
const reader = hash(model)
assert.equal(reader,manifest.files['nlu/rvss.zip'].sha256)
assert.equal(reader,'23342f01014c631b3e9fc6275711ea44344f70e47f6b5e6bf7aa76facdc66f1c')

async function load(file,n){
  const text = await readFile(join(home,file),'utf8')
  assert.equal(hash(text),pins[file],file+' changed')
  const rows = text.trimEnd().split('\n').map(JSON.parse)
  assert.equal(rows.length,n,file)
  return rows
}

async function inputs(){
  const schedule = await load('balanced.jsonl',108)
  const visits = []
  for(const part of ['a','b','c'])visits.push(...await load('dev-'+part+'.jsonl',36))
  const entries = []
  for(const [i,v] of visits.entries()){
    const task = schedule[i]
    assert.equal(task.id,'dev-'+String(i+1).padStart(3,'0'))
    assert.equal(task.split,'dev')
    assert.equal(task.id,v.id)
    assert.equal(task.turns.length,5)
    assert.equal(new Set(task.turns.map(t=>t.axis)).size,5)
    assert.equal(v.answers.length,task.turns.length)
    for(const [j,answer] of v.answers.entries()){
      assert(typeof answer==='string' && answer.trim())
      entries.push({id:v.id,turn:j+1,input:hash(answer),answer})
    }
  }
  for(let j=0;j<5;j++){
    const pairs = schedule.map(s=>s.turns[j].axis+'/'+s.turns[j].direction)
    assert.equal(new Set(pairs).size,108)
  }
  assert.equal(entries.length,540)
  assert.equal(new Set(entries.map(r=>r.input)).size,entries.length,'Duplicate answer')
  return entries
}

const entries = await inputs()
async function audit(partial){
  const files = (await readdir(folder)).filter(x=>x.endsWith('.jsonl'))
  assert(files.every(file=>file===filename),'Unexpected development reading shard')
  const text = files.length ? await readFile(dest,'utf8') : ''
  assert(!text || text.endsWith('\n'),'Incomplete reading line')
  const rows = text ? text.slice(0,-1).split('\n').map(JSON.parse) : []
  assert(partial ? rows.length<=entries.length : rows.length===entries.length)
  const seen = new Set()
  let failed=0
  for(const [i,row] of rows.entries()){
    const expected = entries[i]
    assert.equal(row.id,expected.id)
    assert.equal(row.turn,expected.turn)
    assert.equal(row.reader,reader)
    assert.equal(row.input,hash(expected.answer))
    assert(!seen.has(row.input),'Duplicate reading')
    seen.add(row.input)
    if(row.syntax===null){
      assert(row.error,'Missing error detail')
      failed++
    }else assert(typeof row.syntax==='string' && row.syntax.trim())
  }
  return {total:rows.length,unique:seen.size,read:rows.length-failed,failed,sha256:hash(text)}
}

if(!check)await mkdir(folder,{recursive:true})
const prior = await audit(!check)
console.log(JSON.stringify({purpose:'development visitor reply syntax',model:'rVSS',reader,pins,prior}))
if(!check && prior.total<entries.length){
  globalThis.fetch = async url=>{
    assert(new URL(url).href.startsWith(docs.href))
    return new Response(await readFile(new URL(url)))
  }
  const {createReader,rvss} = await import('../../../nlu-demo/docs/build/nlu/soplang-nlu.mjs')
  const engine = await createReader({strategy:rvss,readings:1,modelUrl:Uint8Array.from(model).buffer})
  try{
    const output = await open(dest,prior.total?'a':'wx')
    try{
      for(const {id,turn,input,answer} of entries.slice(prior.total)){
        const row = {id,turn,input,reader,syntax:null}
        try{
          const result = await engine.propose(answer)
          const sop = result.candidates?.[0]?.sop
          if(typeof sop==='string' && sop.trim())row.syntax=sop
          if(result.error)row.error=result.error instanceof Error?result.error.message:result.error
          if(!row.syntax && !row.error)row.error='No SOP reading returned'
        }catch(error){
          row.error=String(error?.message??error)
        }
        await output.writeFile(JSON.stringify(row)+'\n')
        if(turn===5)console.log(id,'complete')
      }
    }finally{await output.close()}
  }finally{await engine.close()}
}
console.log(JSON.stringify({visitors:108,reader,...await audit(false)}))
