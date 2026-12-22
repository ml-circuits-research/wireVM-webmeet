// Offline supervision only. Phase one checks the independent logs, phase two
// applies visitor-wide consistency before preparing any executor input.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {readFile,readdir,writeFile} from 'node:fs/promises'
import {base,roster,root} from './write.mjs'
import {order,lengthSummary} from './answers.mjs'
import {prompt,parse} from './check.mjs'
import {definitions,digest} from '../../interview/sol.mjs'
import {propose} from '../../interview/observations.mjs'
import release from '../../../../nlu-demo/docs/build/manifest.mjs'

const hash=obj=>digest(JSON.stringify(obj))
const encode=rows=>rows.map(r=>JSON.stringify(r)+'\n').join('')
const sign=score=>Math.sign(score-3)
const inc=(bucket,key)=>bucket[key]=(bucket[key]??0)+1
const sheets=new Map(roster.map(v=>[v.id,v]))
const axes=definitions.map(a=>a.id)
const keyFor=row=>hash([row.question,row.reply])
function unique(rows,key){
  const table=new Map(rows.map(r=>[r[key],r]))
  assert.equal(table.size,rows.length,'Duplicate '+key)
  return table
}
function archive(folder){
  const hashes={}
  async function bytes(name,optional=false){
    try{
      const raw=await readFile(join(folder,name))
      hashes[name]=digest(raw)
      return raw
    }catch(e){
      if(optional&&e.code==='ENOENT')return null
      throw e
    }
  }
  const json=async name=>JSON.parse(await bytes(name))
  const lines=async(name,optional=false)=>{
    const raw=await bytes(name,optional)
    return raw?raw.toString().trimEnd().split('\n').filter(Boolean).map(JSON.parse):[]
  }
  return {folder,hashes,json,lines,bytes}
}

// order() checks the writer prompts, requests and content. Keep byte digests
// as well, including rejected attempts used in assembling a matched group.
async function provenance(source,batch){
  const selection=await source.bytes('selection.json',true)
  const {writers,sections=[]}=selection?JSON.parse(selection):{writers:[batch]}
  const authors={}
  for(const name of [...writers,...sections]){
    assert.match(name,/^[a-z0-9-]+$/)
    const folder=archive(join(base,name))
    for(const file of (await readdir(folder.folder)).sort()){
      if(/^(writer|prompts|parts|table-\d+(?:-\d+)?)\.json$|^job-[\w-]+\.author\.jsonl$/.test(file)){
        await folder.bytes(file)
      }
    }
    authors[name]=folder.hashes
  }
  return {roster:digest(await readFile(join(root,'authors/tables-v1/roster.jsonl'))),authors}
}

// Check the sign permutation and every decoded row against the provider body.
// An absent field, an explicit unknown and a failed annotation are distinct.
function solScores(raw,asked,signs){
  assert(raw?.asked&&Array.isArray(raw.secondary),'Missing indexed result')
  const used=new Set()
  function score(axis,r,primary=false){
    assert(Object.hasOwn(signs,axis)&&!used.has(axis),'Unknown or repeated dimension')
    used.add(axis)
    assert(typeof r.strong==='boolean'&&typeof r.word==='string'&&typeof r.stated==='boolean','Invalid evidence')
    if(primary&&r.choice==='unknown')return [axis,null,'',false]
    assert(['A','B'].includes(r.choice),'Invalid choice')
    const value=3+signs[axis]*(r.choice==='A'?1:-1)*(r.strong?2:1)
    return [axis,value,r.word,r.stated]
  }
  return [score(asked,raw.asked,true),...raw.secondary.map(r=>score(r.dimension,r))]
}
async function blind(source,rows){
  const job=await source.json('blind/rate.job.json')
  const {id,...registration}=job
  assert.match(id,/^job-[a-zA-Z0-9-]+$/)
  assert.deepEqual(await source.json('blind/rate.json'),registration)
  assert.equal(job.model,'gpt-6.2-sol')
  assert.equal(job.upstream,'openai-sol')
  assert.equal(job.seed,731)
  assert.equal(job.width,8)
  assert.equal(job.total,rows.length)
  assert.equal(job.calls,Math.ceil(rows.length/job.width))
  assert.equal(job.definitions,hash(definitions))
  assert.equal(job.code,digest(await readFile(new URL('./rate.mjs',import.meta.url))))
  assert.equal(job.input,hash(rows.map(({question,reply,id})=>({question,reply,id}))))
  const orderLog=await source.json('anonymous-order.json')
  assert.equal(orderLog.input,job.input)
  assert.deepEqual(orderLog.keys,rows.map(r=>[r.visitor,r.id]))
  assert.deepEqual(orderLog.totals,lengthSummary(rows))
  assert.equal(orderLog.answers,rows.length)
  const labels=await source.lines('blind/scores.jsonl')
  const raw=unique(await source.lines('blind/'+id+'.jsonl'),'start')
  assert.equal(raw.size,job.calls)
  assert.equal(labels.length,rows.length)
  for(let start=0;start<rows.length;start+=job.width){
    const block=rows.slice(start,start+job.width)
    const log=raw.get(start)
    assert(log&&log.attempt===1)
    assert.match(log.request,/^[a-f0-9]{64}$/)
    assert.match(log.systemHash,/^[a-f0-9]{64}$/)
    assert.deepEqual(log.keys,block.map(keyFor))
    assert.deepEqual(log.rows,labels.slice(start,start+block.length))
    const seed=hash(log.keys)
    const signs=Object.fromEntries(axes.map(k=>[k,parseInt(digest(job.seed+'/table/'+seed+'/'+k)[0],16)%2?1:-1]))
    assert.deepEqual(log.signs,signs)
    let payload
    if(log.error){
      assert(log.rows.every(r=>r.failed&&r.error===log.error))
    }else{
      assert(log.upstream===job.upstream&&!log.fallback&&log.cache!=='hit'&&log.status===200)
      const response=JSON.parse(log.response)
      assert.equal(log.model,job.model)
      assert.equal(response.model,log.model)
      assert.equal(response.choices[0].finish_reason,'stop')
      assert.equal(response.choices[0].message.content,log.raw)
      assert.deepEqual(response.usage,log.usage)
      payload=JSON.parse(log.raw)
      assert(Object.keys(payload).every(k=>block.some((_,j)=>k==='r'+j)))
    }
    for(const [j,row] of block.entries()){
      const label=log.rows[j]
      assert.equal(label.i,start+j)
      assert.equal(label.key,keyFor(row))
      if(log.error)continue
      const decode=()=>solScores(payload['r'+j],row.id,signs)
      if(label.failed){
        assert.throws(decode,error=>error.message===label.error)
        assert(!label.scores)
      }else assert.deepEqual(label.scores,decode())
    }
  }
  return {job,labels}
}

// Reconstruct every confirmation request independently of the stored result.
// Only the asked axis and SOL's secondary proposals were submitted to Opus.
async function confirmations(source,batch,rows,labels){
  const job=await source.json('confirmation/registration.json')
  assert.match(job.id,/^job-[a-zA-Z0-9-]+$/)
  assert.equal(job.name,batch)
  assert.equal(job.model,'claude-opus-5-5')
  assert.equal(job.seed,731)
  assert.equal(job.width,8)
  assert.equal(job.cap,4000)
  assert.deepEqual(job.options,{output_config:{effort:'low'}})
  assert.equal(job.total,Math.ceil(rows.length/job.width))
  assert.equal(job.definitions,hash(definitions))
  assert.equal(job.code,digest(await readFile(new URL('./check.mjs',import.meta.url))))
  const inputs=rows.map(({question,reply,id},i)=>({
    i,key:keyFor(rows[i]),question,reply,axes:[...new Set([id,...(labels[i].scores??[]).map(s=>s[0])])].sort()
  }))
  assert.equal(job.inputs,hash(inputs))
  const logged=unique(await source.lines('confirmation/results.jsonl',true),'start')
  const raw=unique(await source.lines('confirmation/'+job.id+'.reader.jsonl',true),'visitor')
  const checks=[],blocks=[]
  for(let start=0;start<inputs.length;start+=job.width){
    const block=inputs.slice(start,start+job.width),tag='block-'+start
    const rec=logged.get(start),r=raw.get(tag)
    const {request:{system,text},codes}=prompt(block,start)
    const request=hash({model:job.model,system,messages:[{role:'user',content:text}],max_tokens:job.cap,stream:false,...job.options})
    if(rec){
      assert.deepEqual(rec.keys,block.map(row=>row.key))
      assert.deepEqual(rec.codes,codes)
    }
    if(r)assert.equal(r.request,request)
    let error,verified
    if(!r||!rec)error=!r?'missingRaw':'missingResult'
    else if(r.error){
      assert.equal(rec.error,r.error)
      assert(!rec.rows)
      error='readerFailure'
    }else{
      assert.equal(r.model,job.model)
      assert.equal(r.stop,'end_turn')
      let decoded
      try{decoded=parse(r.raw,block,codes)}catch(e){
        assert.equal(e.message,rec.error)
        assert(!rec.rows)
        error='invalidResponse'
      }
      if(!error){
        assert(!rec.error)
        assert.deepEqual(rec.rows,decoded)
        verified=decoded
      }
    }
    const status=!error?'read':error.startsWith('missing')?'missing':'failed'
    blocks.push({start,size:block.length,request,status,error,reason:rec?.error,
      rawHash:r&&hash(r),resultHash:rec&&hash(rec)})
    for(const [j,row] of block.entries()){
      checks.push({status,start,directions:verified?Object.fromEntries(verified[j].directions):{}})
      assert.equal(row.i,checks.length-1)
    }
    logged.delete(start)
    raw.delete(tag)
  }
  assert(!logged.size&&!raw.size,'Unexpected confirmation block')
  return {job,checks,blocks}
}

async function readings(source,rows){
  const files=(await readdir(source.folder)).filter(k=>/^syntax-\d+-of-\d+\.jsonl$/.test(k)).sort()
  assert(files.length,'Use preview for an audit before the syntax run')
  const slots=new Map()
  for(const file of files){
    const [,part,,total]=file.slice(0,-6).split('-')
    assert(+total===files.length&&+part<+total)
    for(const r of await source.lines(file)){
      assert(Number.isInteger(r.i)&&r.i>=0&&r.i<rows.length&&r.i%+total===+part&&!slots.has(r.i))
      assert.equal(r.reader,release.files['nlu/rvss.zip'].sha256)
      assert.equal(r.input,digest(rows[r.i].reply))
      assert(r.syntax||r.error)
      slots.set(r.i,r)
    }
  }
  assert.equal(slots.size,rows.length,'Syntax shards incomplete')
  return rows.map((_,i)=>slots.get(i))
}

function compare(row,axis,score,word,stated,label,check,ref){
  const primary=axis===row.id
  const assigned=ref!==undefined
  const sol=label.failed?'failed':score===null?'abstained':'direction'
  const direction=sol==='direction'?sign(score):null
  const second=check.directions[axis]
  const opus=check.status!=='read'?check.status:second===null?'abstained':'direction'
  assert(opus!=='direction'||second===1||second===-1)
  const pair=label.failed?'failedSOL':opus==='failed'?'failedOpus':opus==='missing'?'missingOpus':
    direction===null?(second===null?'bothAbstain':'opusOnly'):
    second===null?'solOnly':direction===second?'agree':'opposite'
  const againstSheet=d=>!assigned||d==null?null:d===sign(ref)?'agree':'opposite'
  const item={axis,primary,hint:row.extra.includes(axis),sheet:ref??null,
    sol,score:score??null,word,stated,opus,opusDirection:second??null,
    solVsSheet:againstSheet(direction),opusVsSheet:againstSheet(second),pair,
    complete:false,value:null}
  if(assigned){
    if(sol==='failed')item.reason='failedSOL'
    else if(sol==='abstained')item.reason='unexpressedPrimary'
    else if(direction!==sign(ref))item.reason='oppositeToSheet'
    else{
      // A direction on the sheet requires the first blind reader. The second
      // reader cannot add a missing score or increase its strength.
      item.reason='sheetAndSOL'
      item.complete=pair==='agree'
      const strength=item.complete?Math.min(Math.abs(score-3),Math.abs(ref-3)):1
      item.value=3+direction*strength
    }
  }else{
    item.reason=pair==='agree'?'bothReaders':pair
    item.complete=pair==='agree'||pair==='bothAbstain'
    if(pair==='agree')item.value=3+direction
  }
  return item
}

function resolve(rows,labels,checks,people=sheets){
  // No order imposed by the shuffle or the eventual adaptive interview may
  // decide which side of a contradiction wins.
  const votes=new Map()
  const evidence=rows.map((r,i)=>{
    const label=labels[i],check=checks[i],ref=people.get(r.visitor).reference
    const scores=label.failed?[[r.id,null,'',false]]:label.scores
    assert.equal(scores[0][0],r.id)
    const claims=scores.map(([axis,score,word,stated])=>{
      const item=compare(r,axis,score,word,stated,label,check,ref[axis])
      if(item.reason==='bothReaders'){
        if(!votes.has(r.visitor))votes.set(r.visitor,new Map())
        const local=votes.get(r.visitor)
        if(!local.has(axis))local.set(axis,{low:[],high:[]})
        local.get(axis)[item.value<3?'low':'high'].push(i)
      }
      return item
    })
    return {visitor:r.visitor,id:r.id,i,key:label.key,replyHash:digest(r.reply),length:r.length,
      extra:r.extra,unproposedHints:r.extra.filter(k=>!claims.some(c=>c.axis===k)),
      solError:label.error,confirmationBlock:check.start,claims}
  })
  const references=[],dropped=new Set()
  for(const visitor of [...new Set(rows.map(r=>r.visitor))].sort()){
    const assigned=people.get(visitor).reference
    const additions={},conflicts=[]
    for(const axis of axes){
      const vote=votes.get(visitor)?.get(axis)
      if(!vote)continue
      assert(!Object.hasOwn(assigned,axis))
      if(vote.low.length&&vote.high.length){
        dropped.add(visitor+'/'+axis)
        conflicts.push({axis,...vote})
      }else additions[axis]=vote.low.length?2:4
    }
    references.push({visitor,assigned,additions,conflicts,reference:{...assigned,...additions}})
  }
  for(const entry of evidence){
    for(const c of entry.claims)if(dropped.has(entry.visitor+'/'+c.axis)){
      c.visitorConflict=true
      c.removedValue=c.value
      c.value=null
      c.complete=false
    }
    entry.labelsComplete=entry.claims.every(c=>c.complete)
  }
  return {references,evidence}
}

function count(evidence){
  const primary={},secondary={},sheet={},outside={},reasons={},directions={}
  const comparisons={}
  const hasSyntax=evidence.some(e=>Object.hasOwn(e,'syntaxHash'))
  let proposals=0,confirmed=0,correctedStrength=0,dropped=0,empty=0,complete=0
  let direct=0,inferred=0,invalidCitations=0,unproposedHints=0
  for(const e of evidence){
    unproposedHints+=e.unproposedHints.length
    if(e.labelsComplete)complete++
    if(e.labelsComplete&&e.claims.every(c=>c.value===null))empty++
    for(const c of e.claims){
      const group=c.primary?primary:secondary
      const side=c.sheet===null?outside:sheet
      inc(group,c.visitorConflict?'visitorConflict':c.reason)
      inc(reasons,c.reason)
      inc(side,c.pair)
      const role=(c.primary?'primary':'secondary')+(c.sheet===null?'Outside':'Sheet')
      const cell=comparisons[role]??={claims:0,sol:{},opus:{},solVsSheet:{},opusVsSheet:{},pair:{},retained:0}
      cell.claims++
      for(const field of ['sol','opus','solVsSheet','opusVsSheet','pair']){
        if(c[field]!==null)inc(cell[field],c[field])
      }
      if(c.sol==='direction')proposals++
      if(c.removedValue!=null)dropped++
      if(c.value!==null){
        confirmed++
        cell.retained++
        if(Math.abs(c.score-3)>Math.abs(c.value-3))correctedStrength++
        inc(directions,c.value)
      }
      if(c.basis==='stated')direct++
      if(c.basis==='inferred')inferred++
      if(c.unverifiedQuote)invalidCitations++
    }
  }
  return {replies:evidence.length,complete,incomplete:evidence.length-complete,empty,
    solProposals:proposals,confirmed,dropped,correctedStrength,directions,
    primary,secondary,byReasonBeforeConflicts:reasons,sheet,outside,comparisons,unproposedHints,
    execution:hasSyntax?{direct,inferred,invalidCitations,ratings:direct+inferred,
      complete:evidence.filter(e=>e.complete).length,failedSyntax:evidence.filter(e=>!e.syntaxHash).length}:null}
}

// A syntax failure never creates an executable score. A direction that lacks
// its exact current wire remains an inference and is explicitly accounted for.
function rating(c,syntax){
  const {axis,value,word,stated}=c
  const proof=stated&&word?propose({},1,syntax,{[axis]:value},[[axis,value,word,true]]):null
  const exact=!!proof&&!proof.rejected.length
  if(stated&&!exact)c.unverifiedQuote=true
  c.basis=exact?'stated':'inferred'
  // The replay chooses the turn dynamically. Keep its local wire ID here.
  if(exact)c.wire=proof.wires[proof.axes[0][3]].id
  return [axis,value,exact?word:'',exact]
}
function assemble(rows,evidence,syntax){
  const groups=new Map()
  for(const [i,e] of evidence.entries()){
    const {visitor,id,question,reply}=rows[i],reading=syntax[i],ratings=[]
    e.syntaxHash=reading.syntax?digest(reading.syntax):null
    if(!reading.syntax)e.readerError=reading.error
    if(reading.syntax)for(const c of e.claims){
      if(c.value===null)continue
      ratings.push(rating(c,reading.syntax))
    }
    if(!groups.has(visitor))groups.set(visitor,[])
    e.complete=e.labelsComplete&&!!reading.syntax
    groups.get(visitor).push({id,question,reply,syntax:reading.syntax,ratings,complete:e.complete})
  }
  return [...groups.keys()].sort().map(visitor=>{
    const v=sheets.get(visitor),answers=groups.get(visitor)
    const partner=roster.find(p=>p.pair===v.pair&&p.id!==visitor)
    assert(v.split==='train'&&groups.has(partner.id))
    assert.equal(answers.length,axes.length)
    assert.equal(new Set(answers.map(r=>r.id)).size,axes.length)
    return {visitor,answers}
  })
}

async function audit(batch,mode){
  assert(/^[a-z0-9-]+$/.test(batch)&&['preview','write','verify'].includes(mode))
  const source=archive(join(base,batch))
  const {rows,failed,recovered}=await order(source.folder)
  assert(rows.length&&!failed.length)
  const writers=await provenance(source,batch)
  const {job,labels}=await blind(source,rows)
  const second=await confirmations(source,batch,rows,labels)
  const {references,evidence}=resolve(rows,labels,second.checks)
  const preview=mode==='preview'
  const syntax=preview?null:await readings(source,rows)
  const records=preview?null:assemble(rows,evidence,syntax)
  const groups=key=>Object.fromEntries(Object.entries(Object.groupBy(evidence,e=>e[key])).map(([k,g])=>[k,count(g)]))
  const totals=count(evidence)
  const report={batch,split:'train',policyDecisions:false,mode:preview?'preliminary':'verified',
    reader:job.id,confirmation:second.job.id,inputs:job.input,orderedAnswers:hash(rows),lengths:lengthSummary(rows),
    labels:totals,byLength:groups('length'),byVisitor:groups('visitor'),recovered,writers,
    failedLabels:labels.filter(l=>l.failed).length,confirmationBlocks:second.blocks,
    failedConfirmations:second.checks.filter(c=>c.status==='failed').length,
    missingConfirmations:second.checks.filter(c=>c.status==='missing').length,
    addedDimensions:references.reduce((n,r)=>n+Object.keys(r.additions).length,0),
    conflicts:references.flatMap(r=>r.conflicts.map(c=>({visitor:r.visitor,...c}))),
    affectedReplies:evidence.filter(e=>e.claims.some(c=>c.visitorConflict)).length,
    syntaxFailures:totals.execution?.failedSyntax??null,
    complete:totals.execution?.complete??null,proposals:totals.execution?.ratings??null,
    invalidCitations:totals.execution?.invalidCitations??null,raw:source.hashes}
  const summary={batch,mode,labels:report.labels,byLength:report.byLength,
    failedLabels:report.failedLabels,failedConfirmations:report.failedConfirmations,
    missingConfirmations:report.missingConfirmations,addedDimensions:report.addedDimensions,
    conflicts:report.conflicts.length,affectedReplies:report.affectedReplies,syntaxFailures:report.syntaxFailures,
    complete:report.complete,proposals:report.proposals,invalidCitations:report.invalidCitations}
  if(!preview){
    assert.equal(report.proposals,records.flatMap(r=>r.answers).reduce((n,r)=>n+r.ratings.length,0))
    const output=encode(records),ledger=encode(evidence),plans=encode(references)
    report.sha256=digest(output)
    report.evidence=digest(ledger)
    report.references=digest(plans)
    const files=[['evidence.jsonl',ledger],['references.jsonl',plans],['verified.jsonl',output],
      ['audit.json',JSON.stringify(report,null,2)+'\n']]
    if(mode==='write'){
      const prior=await readdir(source.folder)
      assert(!files.some(([name])=>prior.includes(name)),'Preserve the previous assembly')
    }
    for(const [name,text] of files){
      const path=join(source.folder,name)
      if(mode==='write')await writeFile(path,text,{flag:'wx'})
      else assert.equal(await readFile(path,'utf8'),text)
    }
  }
  console.log(JSON.stringify(summary))
}
// Entirely in memory. Check both raw answer protocols and the eventual
// training labels, including reversal of an earlier cross-family agreement.
function smoke(){
  const asked={choice:'unknown',strong:false,word:'',stated:false}
  const secondary=[{...asked,choice:'B',strong:true,dimension:'care'}]
  const signs={care:-1,lead:1}
  assert.deepEqual(solScores({asked,secondary},'lead',signs),[['lead',null,'',false],['care',5,'',false]])
  assert.throws(()=>solScores({asked,secondary:[...secondary,...secondary]},'lead',signs))
  const block=[{i:0,key:'x',question:'Q',reply:'R',axes:['care','lead']}]
  const {codes,request}=prompt(block,0)
  assert.deepEqual(Object.keys(JSON.parse(request.text).items.r0),['question','reply','axes'])
  const raw=JSON.stringify({r0:{care:codes.care===1?'A':'B',lead:'?'}})
  assert.deepEqual(parse(raw,block,codes)[0].directions,[['care',1],['lead',null]])
  assert.throws(()=>parse('{"r0":{"lead":"A"}}',block,codes))

  const people=new Map([['a',{reference:{lead:5}}],['b',{reference:{lead:5}}]])
  const rows=[],labels=[],checks=[]
  function add(visitor,id,proposals,directions,status='read'){
    rows.push({visitor,id,reply:'R',length:'short',extra:[]})
    labels.push(proposals?{scores:proposals.map(([k,s])=>[k,s,'',false])}:{failed:true,error:'unreadable'})
    checks.push({status,directions})
  }
  add('a','care',[['care',5]],{care:1})
  add('b','care',[['care',5]],{care:1})
  add('a','lead',[['lead',5],['care',1]],{lead:1,care:-1})
  add('b','lead',[['lead',5],['care',1]],{lead:null,care:null})
  add('b','team',[['team',null]],{team:null})
  add('a','team',null,{team:1})
  const {references,evidence}=resolve(rows,labels,checks,people)
  assert.deepEqual(references[0].reference,{lead:5})
  assert.deepEqual(references[0].conflicts,[{axis:'care',low:[2],high:[0]}])
  assert.deepEqual(references[1].reference,{lead:5,care:4})
  assert.deepEqual(evidence.map(e=>e.labelsComplete),[false,true,false,false,true,false])
  assert.deepEqual(evidence.map(e=>e.claims.map(c=>c.value)),[[null],[4],[5,null],[4,null],[null],[null]])
  const totals=count(evidence)
  assert.equal(totals.dropped,2)
  assert.equal(totals.empty,1)
  assert.equal(totals.confirmed,3)
  assert.equal(totals.primary.failedSOL,1)
  const judge=(score,other,ref,status='read')=>compare(rows[0],'care',score,'',false,{},
    {status,directions:{care:other}},ref)
  assert.equal(judge(1,-1,5).reason,'oppositeToSheet')
  assert.equal(judge(1,-1,2).value,2)
  assert.equal(judge(1,-1,1).value,1)
  assert.equal(judge(1,1,1).value,2)
  assert.equal(judge(null,null,1).complete,false)
  assert.equal(judge(null,1).reason,'opusOnly')
  assert.equal(judge(5,-1).reason,'opposite')
  assert.equal(judge(5,undefined,undefined,'failed').reason,'failedOpus')
  assert.equal(judge(5,undefined,undefined,'missing').reason,'missingOpus')

  const syntax='@w1 syntax.nominal head="proof"'
  const c={axis:'care',value:4,word:'proof',stated:true}
  assert.deepEqual(rating(c,syntax),['care',4,'proof',true])
  assert.equal(c.wire,'u0.w1')
  const missing={axis:'care',value:4,word:'absent',stated:true}
  assert.deepEqual(rating(missing,syntax),['care',4,'',false])
  assert(missing.unverifiedQuote)

  const pair=roster.filter(r=>r.pair===roster[0].pair)
  const cases=pair.flatMap(v=>definitions.map(d=>({visitor:v.id,id:d.id,question:d.question,
    reply:'proof',extra:[],length:'short',brief:'private'})))
  const mock=cases.map(({visitor,id})=>sheets.get(visitor).reference[id]??null)
  const first=cases.map(({id},i)=>({scores:[[id,mock[i],'proof',true]]}))
  const second=cases.map(({id},i)=>({status:'read',directions:{[id]:mock[i]&&sign(mock[i])}}))
  const table=resolve(cases,first,second)
  const unavailable=mock.findIndex(Boolean)
  const records=assemble(cases,table.evidence,cases.map((_,i)=>i===unavailable?{syntax:null,error:'unavailable'}:{syntax}))
  assert.equal(records.length,2)
  const answers=records.flatMap(r=>r.answers)
  assert.equal(answers.length,108)
  assert.equal(answers.filter(a=>a.complete).length,107)
  for(const a of answers){
    assert.deepEqual(Object.keys(a),['id','question','reply','syntax','ratings','complete'])
    if(!a.syntax)assert.deepEqual(a.ratings,[])
  }
  const stats=count(table.evidence).execution
  assert.equal(stats.failedSyntax,1)
  assert.equal(stats.direct,mock.filter(Boolean).length-1)
  assert.equal(stats.inferred,0)
  console.log('Offline table audit checks passed')
}
if(import.meta.main){
  if(process.argv[2]==='--smoke')smoke()
  else await audit(...process.argv.slice(2))
}
