// Assemble reproducible provenance from the raw, immutable attempt ledgers.
// Includes only pworker accounting fields. Never store client credentials.
import {readFile,writeFile,readdir} from 'node:fs/promises'
import {join} from 'node:path'
import {home as data,digest} from '../interview/sol.mjs'
import {home} from './record.mjs'
import {groups as tableGroups} from './tables/groups.mjs'
const source=join(data,'adaptive')
const json=async p=>JSON.parse(await readFile(p))
const jobs={}
async function account(id,model,role){
  const r=await fetch('http://127.0.0.1:18080/v1/control/jobs/'+id,{headers:{'x-client-name':'webmeet-simulation-ledger',
    ...process.env.PWORKER_TOKEN?{authorization:'Bearer '+process.env.PWORKER_TOKEN}:{}}})
  if(!r.ok)throw Error('Unavailable pworker accounting '+id)
  const x=await r.json()
  const {requests,ok,errors,inTokens,outTokens,usd}=x.stats
  jobs[id]={model,role,state:x.state,requests,ok,errors,inTokens,outTokens,usd}
}
for(const name of (await readdir(source)).sort().filter(k=>k.endsWith('.json'))){
  const item=await json(join(source,name))
  await account(item.id??item.job,item.model??item.options.model,item.rater?'visitor':'training rater')
}
const batches={}
for(const key of (await readdir(join(home,'batches'))).sort()){
  const dir=join(home,'batches',key)
  const names=await readdir(dir)
  if(!names.includes('manifest.json'))continue
  const m=await json(join(dir,'manifest.json'))
  const report=m.reports
  const files={}
  for(const name of names.sort())files[name]=digest(await readFile(join(dir,name)))
  const entry=batches[key]={purpose:m.source==='tables-v1'?'verified independent visitor branches':m.source==='live'?'joint visitor pilot':m.kind==='mixed'?'assembled replay only':'profile training',
    split:m.split,modelDecisions:m.policyDecisions,sessions:report.length,accepted:report.filter(r=>r.completed??r.accepted).length,files}
  if(names.includes('jobs.json')){
    const {author,model,rater,corrections}=await json(join(dir,'jobs.json'))
    entry.jobs={author,rater}
    if(corrections){
      entry.jobs.corrections=corrections
      for(const [action,id] of Object.entries(corrections))await account(id,'gpt-6.2-sol','training correction '+action)
    }
    await account(author,model,'visitor and drawing intent')
    await account(rater,'gpt-6.2-sol','training rater')
  }
}
const calibration={}
const base=join(home,'calibration')
for(const key of (await readdir(base)).sort()){
  const folder=join(base,key)
  const names=(await readdir(folder)).sort()
  if(!names.includes('comparison.json'))continue
  const {id}=await json(join(folder,'comparison.json'))
  await account(id,'gpt-6.2-sol','question-conditioned training rater')
  const files={}
  for(const name of names)files[name]=digest(await readFile(join(folder,name)))
  calibration[key]={id,files}
}
const annotations={}
const annotationRoot=join(home,'annotations')
for(const key of (await readdir(annotationRoot)).sort()){
  const folder=join(annotationRoot,key)
  const names=(await readdir(folder)).sort()
  if(!names.includes('summary.json'))continue
  const files={}
  for(const name of names)files[name]=digest(await readFile(join(folder,name)))
  const {blind,forced,reciprocal}=await json(join(folder,'summary.json'))
  await account(blind,'claude-opus-5-5','independent anonymous training annotation')
  await account(forced,'gpt-6.2-sol','forced choice training annotation')
  await account(reciprocal,'claude-opus-5-5','reciprocal forced choice training annotation')
  annotations[key]={blind,forced,reciprocal,files}
}
// Register each collection only once its verified evidence and writer selection
// are immutable. An in-flight writer must not change a published manifest.
const tables={}
for(const {suffix} of tableGroups){
  const label='group-'+suffix
  if(!batches['tables-v1-'+suffix])continue
  const path=join(home,'tables/tables-v1')
  const selection=await json(join(path,label,'selection.json'))
  const files={}
  for(const group of [...selection.writers,...(selection.sections??[]),label]){
    const dir=join(path,group)
    const paths=await readdir(dir,{recursive:true,withFileTypes:true})
    for(const name of paths.filter(x=>x.isFile()).map(x=>join(x.parentPath,x.name).slice(path.length+1)).sort())
      files[name]=digest(await readFile(join(path,name)))
    if(group!==label){
      const writer=await json(join(dir,'writer.json'))
      await account(writer.id,writer.model,'fictional visitor branches')
    }
  }
  const reader=await json(join(path,label,'blind/rate.job.json'))
  await account(reader.id,reader.model,'anonymous visitor branch annotation')
  const confirmation=await json(join(path,label,'confirmation/registration.json'))
  await account(confirmation.id,confirmation.model,'secondary training annotation without reference or first vote')
  tables[label]={files,selection,reader:reader.id,confirmation:confirmation.id}
}
const authors={}
for(const f of (await readdir(join(home,'authors'),{recursive:true,withFileTypes:true})).filter(f=>f.isFile()).map(f=>join(f.parentPath,f.name).slice(join(home,'authors').length+1)).sort()){
  authors[f]=digest(await readFile(join(home,'authors',f)))
}
const stats={version:1,split:'train',trainingSplit:'wireVM-webmeet/models/splits.json',fictional:true,
  dataSeed:731,authorSeeds:'Seed 731 orders briefs, poles and public questions. Opus does not expose a deterministic generation seed. Preserve completions.',
  sources:'../../profiling/interview-v6/adaptive',reader:(await json(join(source,'job-136da51bf6c5.json'))).reader,
  assignment:'An adaptive visitor keeps its training split in every derivative. No assembled replay is a completed live simulation.',
  authoring:'Opus and Qwen are the recorded interview authors. Codex wrote the offline sketch checks, scenarios and training fact selections. Opus writes each fresh live message and specifies its intended drawing effects.',
  labels:'SOL sees the current reply without the private brief. The question calibration adds the actual preceding prompt. Retain agreement on an intended direction. Direct labels require a matching source wire. Knowledge effects use the pinned training program. Every retained trajectory executes in the VM.',
  costNote:'USD is the pworker meter. A zero for Opus does not establish that the provider charged nothing. Not a billing statement.',
  ...(Object.keys(tables).length?{tables}:{}),meterUSD:Object.values(jobs).reduce((s,j)=>s+j.usd,0),jobs,authors,batches,calibration,...(Object.keys(annotations).length?{annotations,consensus:'Independent direction agreement, with disagreement and missing claims logged. A reference contradiction vetoes the label. Rebuild all worlds with the original question schedule.'}:{})}
const report=JSON.stringify(stats,null,2)+'\n'
if(process.argv.includes('--write'))await writeFile(join(home,'manifest.json'),report)
else if(await readFile(join(home,'manifest.json'),'utf8')!==report)throw Error('Provenance differs')
console.log(Object.keys(jobs).length,'pworker jobs, metered USD',stats.meterUSD)
