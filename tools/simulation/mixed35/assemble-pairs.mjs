// Retain all attempts. Admit an alternate suffix only as part of a complete family.
import {readdir,writeFile} from 'node:fs/promises'
import {gunzipSync,gzipSync} from 'node:zlib'
import {assert,root,join,read,readFile,hash,digest,put} from '../profile31/common.mjs'
import {variations} from './variations.mjs'
const [mode]=process.argv.slice(2)
assert(['write','check'].includes(mode))
const train=root('train')
const base=join(train,'../mixed35')
const dir=join(base,'pairs')
const {result}=await read(join(train,'replies.json'))
const original=gunzipSync(await readFile(join(base,'records.jsonl.gz')))
const parent=new Map(original.toString().trimEnd().split('\n').map(t=>{const r=JSON.parse(t);return [r.id,r]}))
const reports=[],attempts=[],files={},approved=new Map(),lines=[]

async function load(path){
  const bytes=await readFile(join(dir,path))
  files[path]=digest(bytes)
  return path.endsWith('.gz')?gunzipSync(bytes):bytes
}
for(const round of (await readdir(join(dir,'attempts'))).sort()){
  const folder='attempts/'+round+'/'
  for(const name of (await readdir(join(dir,folder))).sort()){
    const file=folder+name,body=await load(file),{row,alternatives}=JSON.parse(body)
    const pass=alternatives.every(r=>r.complete)
    const log={file,body:digest(body),accepted:pass,parent:row.parent,turn:row.turn,
      preserved:alternatives.filter(a=>a.complete).map(a=>a.id),
      rejected:alternatives.filter(a=>!a.complete).map(a=>({id:a.id,turn:a.failure.turn,error:a.failure.error}))}
    attempts.push(log)
    if(pass){
      assert(!approved.has(row.parent))
      approved.set(row.parent,{row,alternatives})
    }
  }
}

assert.equal(approved.size,parent.size)
for(const [id,p] of parent){
  const {row,alternatives}=approved.get(id)
  const source=JSON.parse(await load('authored/'+id.slice(-2)+'.json'))
  assert.deepEqual(row,source)
  const program=new Map(variations(row))
  assert.deepEqual(alternatives.map(r=>r.kind),[...program.keys()])
  const initial=p.turns[row.turn-1].after
  const q=initial.profile.questions.at(-1)
  const replies=row.replies.map(i=>result[i])
  assert.deepEqual(replies.map(a=>a.branch),['high','low','unknown'])
  assert(replies.every(a=>a.split==='train'&&a.visitor===p.visitor&&a.axis===q.axis&&a.question===q.prompt))
  assert(!q.status&&q.axis===row.axis&&!Object.hasOwn(initial.profile.axes,row.axis))
  const history=p.turns.slice(0,row.turn)
  const draw=alternatives.find(a=>a.kind==='drawing').turns[0]
  assert.deepEqual(draw.after.profile,initial.profile)
  assert.notDeepEqual(draw.after.scene,initial.scene)
  for(const alt of alternatives){
    const {kind}=alt
    assert(alt.complete&&!alt.failure&&alt.parent===id&&alt.fork===row.turn&&alt.visitor===p.visitor)
    assert(alt.policy==='none'&&alt.split==='train'&&alt.menu===p.menu&&alt.readerHash===p.readerHash)
    assert.deepEqual(alt.bank,p.bank)
    assert.deepEqual(alt.initial,initial)
    assert.equal(alt.prefix,hash(history))
    const turns=program.get(kind)
    assert.equal(alt.authored,hash({id:alt.id,title:p.title,visitor:p.visitor,split:'train',turns}))
    assert.equal(alt.turns.length,turns.length)
    assert.equal(alt.dialogue.length,2*turns.length)
    let state=initial
    const prior=history.slice()
    for(const [i,t] of alt.turns.entries()){
      assert.equal(t.before,hash(state))
      assert.equal(t.turn,row.turn+i)
      assert.equal(t.context.history,prior.reduce((n,u)=>n+u.exchange.request.length+u.exchange.reply.length,0))
      assert.equal(t.targets.length,t.calls.length+1)
      assert.equal(t.targets.at(-1)[1],0)
      assert.equal(t.targets.at(-1)[0]+1,t.context.positionsAfter)
      for(const [k,speaker,text,syntax] of [[0,'user',t.say,t.syntax],[1,'assistant',t.reply,t.replySyntax]]){
        const line=alt.dialogue[2*i+k]
        assert(line.text===text&&line.syntax===syntax&&line.speaker===speaker&&line.turn===t.turn)
      }
      const drawings=t.calls.filter(c=>c.type.startsWith('tool.draw-'))
      if(turns[i].edits){
        assert.deepEqual(drawings,draw.calls)
        assert.deepEqual(t.after.scene,draw.after.scene)
        assert(t.say.includes(row.body))
      }else{
        assert(!drawings.length)
        assert.deepEqual(t.after.scene,state.scene)
      }
      const closed=t.after.profile.questions.find(r=>r.id===q.id)
      assert.equal(closed.status,turns[i].decline?'declined':turns[i].index!==undefined?'answered':null)
      const answers=t.calls.filter(c=>c.type==='tool.profile-infer')
      const origin=t.origin&&result[t.origin.index]
      if(origin){
        assert(row.replies.includes(t.origin.index))
        assert(t.say.includes(origin.say))
        assert.equal(t.origin.question,q.prompt)
      }
      if(!origin||origin.branch==='unknown')assert.deepEqual(answers,[])
      else assert.deepEqual(answers,[{type:'tool.profile-infer',args:{axis:'axis.'+row.axis,
        score:origin.branch==='high'?'score.4':'score.2'}}])
      if(turns[i].stated)assert.equal(t.after.profile.axes[row.axis],row.provisional.value)
      prior.push(t)
      state=t.after
    }
    lines.push(JSON.stringify(alt))
  }
  reports.push({parent:id,fork:row.turn,axis:row.axis,branches:alternatives.length,
    turns:alternatives.reduce((n,r)=>n+r.turns.length,0),sharedPrefix:hash(history)})
}
const bytes=Buffer.from(lines.join('\n')+'\n')
if(mode==='write')await writeFile(join(dir,'records.jsonl.gz'),gzipSync(bytes,{level:9}),{flag:'wx'})
assert((await load('records.jsonl.gz')).equals(bytes))
const receipt={version:1,split:'train',fictional:true,policyDecisions:0,author:'Codex agent',
  parentRecords:digest(original),files,attempts,reports,branches:lines.length,total:reports.reduce((n,t)=>n+t.turns,0)}
if(mode==='write')await put(join(dir,'lineage.json'),receipt)
else assert.deepEqual(receipt,await read(join(dir,'lineage.json')))
console.log('contrast families',parent.size,'branches',receipt.branches,'training turns',receipt.total,
  'rejected branches',attempts.reduce((n,t)=>n+t.rejected.length,0),'digest',digest(bytes))
