import assert from 'node:assert/strict'
import test from 'node:test'
import {readFile} from 'node:fs/promises'
import {join} from 'node:path'
import {asset,dataset} from '../../models/common/release.mjs'
import {openDiscovery} from '../../wireVMTools/profiling/discovery/open.mjs'
import {questions} from '../../wireVMTools/profiling/discovery/questions.mjs'
import {registry} from '../../wireVMTools/common/registry.mjs'

const folder=join(dataset,'worlds/profiling/discovery')
const data=async name=>JSON.parse(await readFile(join(folder,name+'.json')))
const load=async file=>{
  if(file==='build/kernels.wasm')return asset('kernels.wasm')
  if(file.endsWith('/policy.json'))return Uint8Array.from(await readFile(join(dataset,'schemas/profiling/discovery/policy.json'))).buffer
  const path=file.startsWith('wireVMTools/')?join(folder,file.split('/').at(-1)):new URL('../../'+file,import.meta.url)
  return Uint8Array.from(await readFile(path)).buffer
}
const game=await openDiscovery(load,()=>.3)
const all=()=>game.snapshot().groups.flatMap(g=>g.axes)
const axis=id=>all().find(a=>a.id===id)
const act=(action,params={})=>game.control({action,...params})
const start=()=>{act('clear');return act('start')}

test('every dimension has a voice, independent prompts and valid links',async()=>{
  const groups=await data('axes'),prompts=await data('prompts'),links=await data('links')
  const {voices,patterns}=await data('reflections')
  assert.equal(groups.length,8)
  const axes=groups.flatMap(g=>g.axes.map(a=>({...a,group:g.id})))
  const bank=questions(axes,prompts)
  assert.equal(new Set(bank.map(q=>q.text)).size,3294)
  assert.equal(game.size,bank.length)
  assert.equal(new Set(axes.map(a=>a.id)).size,54)
  for(const [from,to,weight,reason] of links){
    assert.ok(voices[from]&&voices[to]&&reason&&Math.abs(weight)<=1)
    assert.notEqual(axes.find(a=>a.id===to).group,'business')
  }
  const phrases=new Set()
  for(const a of axes)for(const b of axes){
    if(a.id===b.id)continue
    for(const x of ['high','low'])for(const y of ['high','low']){
      for(const frame of patterns.pair)phrases.add(frame.replace('{a}',voices[a.id][x]).replace('{b}',voices[b.id][y]))
    }
  }
  assert.equal(phrases.size,54*53*4*patterns.pair.length)
  await assert.rejects(registry([]).openActivity('profiling',load),/unavailable/)
})
test('one story changes several views, linked estimates are reversible and do not cascade',()=>{
  start()
  const entry=game.respond('I quit my job and started a small software company with two friends.')
  assert.ok(axis('initiative').score>60&&axis('risk').score>60)
  assert.equal(axis('care').score,null)
  assert.equal(axis('agency').score,null)
  assert.deepEqual(axis('agency').hint.sources,['initiative'])
  assert.equal(axis('agency').history.length,0)
  assert.ok(all().filter(a=>a.group==='business').every(a=>!a.hint&&a.score===null))
  act('rejectHint',{axis:'agency'})
  assert.equal(axis('agency').hint,undefined)
  act('confirm',{axis:'initiative',turn:1})
  assert.equal(axis('initiative').confirmed,true)
  act('reverse',{axis:'initiative',turn:1})
  assert.ok(axis('initiative').score<50)
  assert.equal(axis('autonomy').hint,undefined)
  act('dismiss',{axis:'initiative',turn:1})
  assert.equal(axis('initiative').score,null)
  const next=game.respond('I learned how to play the piano on my own.')
  assert.notEqual(entry.text,next.text)
})
test('a pair of observations can connect opposite preferences in one answer',()=>{
  start()
  const entry=game.respond('I prefer working alone but love mentoring young engineers.')
  assert.ok(axis('team').score<40&&axis('mentor').score>60)
  assert.match(entry.text,/think alone/)
  assert.match(entry.text,/someone else learn/)
  assert.ok(axis('helping').hint)
  const q=act('explore',{axis:'helping'}).text
  assert.equal(q,game.snapshot().current)
  assert.notEqual(act('skip').text,q)
})
test('negative statements, contradictory answers and unrelated people stay distinct',()=>{
  start()
  game.respond('My brother loves reading fiction and history.')
  assert.equal(game.snapshot().turn,0)
  game.respond('I don’t like reading books.')
  assert.ok(axis('reading').score<40)
  assert.equal(axis('learning').hint,undefined)
  game.respond('I love reading fiction.')
  assert.ok(axis('reading').mixed)
  assert.equal(axis('reading').history.length,2)
  act('dismiss',{axis:'reading',turn:1})
  assert.ok(axis('reading').score>60)
  assert.equal(axis('reading').mixed,false)
})
test('skip, pause, resume, task handoff and clearing do not invent scores',()=>{
  const first=start()
  for(const task of ['Connect Client to API.','How many legs does a hen have?','What is my name?']){
    assert.equal(game.respond(task),null)
  }
  game.respond('Can you solve a quadratic equation for me?')
  assert.equal(game.snapshot().turn,0)
  const skipped=game.respond('Skip this question please.')
  assert.notEqual(skipped.text,first.text)
  game.respond('Stop asking me questions.')
  assert.equal(game.active,false)
  assert.equal(game.respond('I love books.').profile.turn,0)
  assert.equal(act('start').text,skipped.text)
  const distinct=new Set()
  for(let i=0;i<12;i++)distinct.add(act('focus',{group:'culture'}).text)
  assert.equal(distinct.size,12)
  act("clear")
  assert.equal(game.active,true)
  assert.ok(all().every(a=>!a.hint&&a.score===null))
})
test('same opening leads to different follow-ups, ten stories yield two reviews',()=>{
  const first=start()
  const football=game.respond('I enjoy playing football.')
  assert.ok(axis('movement').score>60)
  assert.equal(first.text,start().text)
  const travel=game.respond('I like to travel.')
  assert.ok(axis('travel').score>60)
  assert.notEqual(football.text,travel.text)
  const seen=new Set([travel.text])
  for(const text of [
    'I negotiated our first sales contract and signed two clients.',
    'I write stories and love painting watercolors.',
    'I volunteered at a community center and helped my neighbors.',
    'I love learning a foreign language and reading novels.',
    'I started my own company and left a secure job.',
    'My family comes first, so I protect time with my children.',
    'I plan my week in advance and keep detailed lists.',
    'Teaching junior colleagues to program gives me so much joy.',
    'I go hiking in the mountains and enjoy watching wildlife.'
  ]){
    const reply=game.respond(text)
    assert.ok(reply?.records?.length,text)
    assert.ok(!seen.has(reply.text))
    if([5,10].includes(reply.profile.turn))assert.match(reply.text,/how I’m starting to see it/)
    assert.ok(!reply.text.includes('undefined'))
    seen.add(reply.text)
  }
  assert.equal(game.snapshot().turn,10)
  assert.ok(new Set(all().filter(a=>a.score!==null).map(a=>a.group)).size>=6)
  assert.ok(all().every(a=>a.score===null||a.score>=0&&a.score<=100&&a.history.length))
})
test('an extended first-person account uses the action in context and retains the original wording',async()=>{
  for(const mode of ['toolVSS','wireVSS']){
    const session=await openDiscovery(load,()=>.3,mode)
    const first=session.respond("I'm teaching an evening course about historic buildings for apprentices from two different schools.")
    assert.equal(first.profile.policy[0],'tool.profile-assess')
    assert.ok(first.records.some(r=>r.axis==='mentor'&&r.value>0))
    const study=session.respond("I'm learning digital photography at a studio across town — I had to borrow my first camera.")
    assert.ok(study.records.some(r=>r.axis==='learning'&&r.value>0))
    assert.notEqual(study.text,first.text)
    assert.equal(session.respond('How many legs does a hen have?'),null)
    assert.equal(session.snapshot().turn,2)
  }
})
