// A frozen second.mjs accepts only the original CLI names joint and query.
// Give it a private working tree with the candidate mounted in its query slot.
// Publish the actual candidate name and checksum, including the original CLI
// argument in the provenance. No changes to the scorer or to any predictions.
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {existsSync,mkdirSync,readFileSync,writeFileSync,realpathSync,symlinkSync} from 'node:fs'
import {dirname,join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {gunzipSync} from 'node:zlib'

const [mode,stage]=process.argv.slice(2)
assert(['toolVSS','wireVSS'].includes(mode))
assert(stage&&stage.split('').every(c=>'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-'.includes(c)))
assert(!['joint','query'].includes(stage))
const repo=fileURLToPath(new URL('../../../',import.meta.url))
const src='tools/simulation/find39',results='tests/lineage/simulation/find39'
const sha=data=>createHash('sha256').update(data).digest('hex')
const hash=path=>sha(readFileSync(path))
const read=path=>JSON.parse(readFileSync(path,'utf8'))
const scripts={
  'second.mjs':'04e21a7660bdb5982eb028dd1b5e2532d1443706c612b70932f92d45a3edaf82',
  'follow.mjs':'1555042c4092df9554a6775100e8ed88e9fdce2e164a896282c9c547e7ca07dc',
  'split.mjs':'af508f06e2288993037137a05e41988e5092027537e28ebfea00959de40e1cfc'
}
const archive='runs/mass38/'+mode+'-mass38-'+stage+'-731'
const info=read(join(repo,archive+'.json'))
assert.equal(info.mode,mode)
assert.equal(info.name,mode+'-mass38-'+stage+'-731')
assert.equal(info.params.seed,731)
assert.equal(hash(join(repo,archive+'.zip')),info.sha256)
const work=join(repo,'runs/find39/candidates',info.name,info.sha256)
function put(path,bytes){
  mkdirSync(dirname(path),{recursive:true})
  if(!existsSync(path))writeFileSync(path,bytes,{flag:'wx'})
  assert.equal(hash(path),sha(bytes))
}
function share(from,to=from){
  const a=join(repo,from),b=join(work,to)
  mkdirSync(dirname(b),{recursive:true})
  if(!existsSync(b))symlinkSync(a,b)
  assert.equal(realpathSync(a),realpathSync(b))
}
for(const [file,digest] of Object.entries(scripts)){
  const path=join(repo,src,file)
  assert.equal(hash(path),digest)
  put(join(work,src,file),readFileSync(path))
}
for(const dir of ['models','wireVMTools','tools/simulation/load.mjs','tools/simulation/backward31',
  'tools/simulation/drawPlans38','tools/simulation/exchanges','runs/find39/development.jsonl'])share(dir)
for(const entry of ['fresh-plans.jsonl','split.json','swaps-development.json','swaps-development.jsonl.gz'])
  share(join(results,entry))
share(archive+'.zip','runs/mass38/'+mode+'-mass38-query-731.zip')
const baseline=read(join(repo,results,'second-development-'+mode+'-joint.json'))
assert.equal(baseline.subset,194)
assert.equal(info.params.menu,baseline.menu)
assert.equal(hash(join(work,'runs/find39/development.jsonl')),baseline.corpus)
for(const section of ['second','follow']){
  const file=join(work,src,section+'.mjs')
  if(!process.argv.includes('--publish-only')){
    const job=spawnSync(process.execPath,[file,mode,'query','development'],{cwd:repo,stdio:'inherit'})
    assert.equal(job.status,0)
  }
  const name=section+'-development-'+mode+'-'
  const original=join(work,results,name+'query')
  const dest=join(repo,results,name+stage)
  const summary=read(original+'.json')
  const bytes=readFileSync(original+'.jsonl.gz')
  assert.equal(sha(gunzipSync(bytes)),summary.raw)
  assert.equal(summary.weights,info.sha256)
  assert.equal(summary.mode,mode)
  assert.equal(summary.corpus,baseline.corpus)
  if(section==='second'){
    assert.equal(summary.menu,baseline.menu)
    assert.equal(summary.cases,baseline.cases)
    assert.equal(summary.subset,194)
  }else{
    assert.equal(summary.original,read(join(repo,results,'second-development-'+mode+'-'+stage+'.json')).raw)
    assert.equal(summary.pairs,read(join(repo,results,'swaps-development.json')).raw)
    assert.equal(summary.groups.all.pairs,194)
  }
  const launch={archive:archive+'.zip',scripts,cli:summary.stage,summary:hash(original+'.json')}
  put(dest+'.jsonl.gz',bytes)
  put(dest+'.json',JSON.stringify({...summary,stage,launch},null,2)+'\n')
  console.log(info.name,info.sha256,section,summary.groups.all)
}
