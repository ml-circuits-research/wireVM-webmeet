// Offline training data only. Successful attempts must confirm every transaction.
import {assert,join,digest,hash,root,audit,read,readFile,put} from '../profile31/common.mjs'
import {readdir,writeFile} from 'node:fs/promises'
import {gunzipSync,gzipSync} from 'node:zlib'

const [mode,scope]=process.argv.slice(2)
assert(['write','check'].includes(mode))
const extension=scope==='--extension'
const train=root('train')
const dir=join(train,'../mixed35',extension?'extension':'')
const menu=await read(join(audit,'../mixed35/menu.json'))
const source=await read(join(audit,'toolVSS-packed.json'))
const data=await read(join(train,'replies.json'))
const files={},attempts=[],reports=[],approved=new Map(),authors=new Map()
async function load(path){
  const bytes=await readFile(join(dir,path))
  files[path]=digest(bytes)
  return path.endsWith('.gz')?gunzipSync(bytes):bytes
}

function validate(draft,item){
  assert(item.complete&&!item.failure&&item.policy==='none'&&item.split==='train')
  assert.equal(item.authored,hash(draft))
  assert.equal(item.visitor,draft.visitor)
  assert.equal(item.menu,menu.dataset)
  assert.equal(new Set(item.bank).size,54)
  assert.equal(item.initial.index,0)
  assert.deepEqual(item.initial.scene.objects,[])
  assert.deepEqual(item.initial.profile,{observations:[],axes:{},questions:[]})
  assert.equal(item.turns.length,draft.turns.length)
  assert.equal(item.dialogue.length,item.turns.length*2)
  let state=item.initial,mixed=0,history=0
  const speakers=[],branches=new Set()
  for(const [i,t] of item.turns.entries()){
    const draftTurn=draft.turns[i]
    assert.equal(t.turn,i)
    assert.equal(t.parent,item.id)
    assert.equal(t.split,'train')
    assert.equal(t.before,hash(state))
    assert.equal(t.after.index,state.index+2)
    const [user,reply]=item.dialogue.slice(2*i,2*i+2)
    assert.deepEqual(user,{speaker:'user',turn:i,text:t.say,syntax:t.syntax})
    assert.equal(reply.speaker,'assistant')
    assert.equal(reply.turn,i)
    assert.equal(reply.text,t.reply)
    assert.equal(reply.syntax,t.replySyntax)
    assert.equal(reply.parts.map(p=>p.text).join('\n'),t.reply)
    assert.equal(reply.parts.map(p=>p.syntax).join(' || '),t.replySyntax)
    assert.equal(t.context.condition,'input4')
    assert.equal(t.context.history,history)
    assert.equal(t.context.world,t.worldClasses.length)
    assert.deepEqual(t.context.turns,speakers)
    for(const [role,wires] of [['user',t.exchange.request],['assistant',t.exchange.reply]]){
      const turns=wires.filter(w=>w.type==='channel.turn')
      assert(turns.length>0)
      for(const w of turns){
        assert.deepEqual(w.slots.find(s=>s[0]==='speaker'),['speaker','atom',role])
        speakers.push(role)
      }
      history+=wires.length
    }
    assert(t.targets.length===t.calls.length+1&&t.targets.at(-1)[1]===0)
    assert(t.context.positionsAfter<=menu.positions)
    assert.equal(t.targets.at(-1)[0]+1,t.context.positionsAfter)
    for(const [j,c] of t.calls.entries()){
      const [pos,op,...addresses]=t.targets[j],def=menu.operations[op]
      assert.equal(def.op,c.type)
      assert.equal(def.disabled,null)
      assert.deepEqual(Object.keys(c.args).sort(),def.args.map(a=>a.slot).sort())
      assert(t.targets[j+1][0]>pos)
      for(const [k,arg] of def.args.entries()){
        const n=addresses[k]
        assert(n>=0&&n<menu.constants.length+pos)
        if(n<menu.constants.length){
          const value=menu.constants[n]
          assert.equal(value,c.args[arg.slot])
          assert(arg.options.includes(value))
        }
      }
    }
    if(t.origin){
      const i=t.origin.index
      assert.equal(i,draftTurn.index)
      const prior=data.result[i]
      assert(prior.visitor===item.visitor&&prior.split==='train')
      assert(source.decisions[i].accepted&&source.decisions[i].key===prior.key)
      assert.equal(t.origin.hash,digest(prior.say))
      assert(t.say.includes(prior.say))
      if(prior.axis){
        const open=state.profile.questions.filter(q=>!q.status)
        assert.equal(open.length,1)
        assert.equal(open[0].prompt,prior.question)
        assert.equal(open[0].axis,prior.axis)
        branches.add(prior.branch)
        if(t.calls.some(c=>c.type.startsWith('tool.draw-')))mixed++
      }
    }else assert.equal(draftTurn.index,undefined)
    state=t.after
  }
  assert(mixed>0)
  if(!extension)assert(branches.has('high')&&branches.has('low'))
  assert(!state.profile.questions.some(q=>!q.status))
  return {id:item.id,visitor:item.visitor,completed:true,turns:item.turns.length,mixed,
    nodes:state.scene.objects.filter(o=>o.kind==='node').length,
    arrows:state.scene.objects.filter(o=>o.kind==='edge').length,axes:Object.keys(state.profile.axes).length,
    maxPosition:Math.max(...item.turns.map(t=>t.context.positionsAfter))}
}

for(const key of (await readdir(join(dir,'authored'))).sort()){
  const script=JSON.parse(await load('authored/'+key))
  assert.equal(key,script.id.slice(-2)+'.json')
  assert(!authors.has(script.id))
  authors.set(script.id,script)
}
for(const round of (await readdir(join(dir,'attempts'))).sort()){
  const folder='attempts/'+round+'/'
  for(const name of (await readdir(join(dir,folder))).sort()){
    const file=folder+name,bytes=await load(file),item=JSON.parse(bytes)
    const log={file,id:item.id,body:digest(bytes),authored:item.authored,accepted:item.complete,turns:item.turns.length}
    assert.equal(name,item.id.slice(-2)+'.json.gz')
    if(item.complete){
      assert(!approved.has(item.id))
      approved.set(item.id,{item,bytes})
    }else{
      const {turn,error,script}=item.failure
      assert.equal(hash(script),item.authored)
      assert.equal(turn,item.turns.length)
      log.rejection={turn,error}
    }
    attempts.push(log)
  }
}
assert.equal(authors.size,extension?16:14)
assert.equal(approved.size,authors.size)
const bodies=[]
for(const [id,script] of authors){
  const {item,bytes}=approved.get(id)
  reports.push(validate(script,item))
  bodies.push(bytes)
}
assert.equal(new Set(reports.map(r=>r.visitor)).size,14)
const aggregate=Buffer.concat(bodies)
const archive=join(dir,'records.jsonl.gz'),receipt=join(dir,'lineage.json')
if(mode==='write')await writeFile(archive,gzipSync(aggregate,{level:9}),{flag:'wx'})
const recorded=await load('records.jsonl.gz')
assert(recorded.equals(aggregate))
const lineage={version:1,source:extension?'mixed35-extension':'mixed35',split:'train',fictional:true,policyDecisions:0,
  author:'Codex agent',prior:'profile31/train',priorFiles:source.inputs,decisions:hash(source.decisions),
  menu:hash(menu),condition:'input4',files,attempts,reports,total:reports.reduce((n,t)=>n+t.turns,0)}
if(mode==='write')await put(receipt,lineage)
else assert.deepEqual(lineage,await read(receipt))
console.log(lineage.source,'training conversations',reports.length,'turns',lineage.total,'rejected attempts',
  attempts.filter(t=>!t.accepted).length,'digest',digest(recorded))
