import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,existsSync} from 'node:fs'
import {resolve} from 'node:path'
import {execFileSync} from 'node:child_process'
import {
  loadCommonsense,emptyReasonState,solveReasonQuery,renderReasoning
} from '../../wireVMTools/misc/reasoning/index.mjs'
import {
  isFunctionWordQuery,isEntitySelectionQuestion,proofMatchesQuestion
} from '../../wireVMTools/misc/reasoning/explain.mjs'
import {
  talkMenu,smallTalkModule,executeReasonPlan
} from '../../models/textVSA/smalltalk.mjs'
import {emptyWorld} from '../../wireVMTools/profiling/facts.mjs'
import {wire,str,atom} from '../../wireVMTools/common/wires.mjs'

const root=resolve(import.meta.dirname,'../..')
const workspace=resolve(root,'..','..')
const sopRoot=existsSync(resolve(root,'../sop-llm-dataset'))?resolve(root,'../sop-llm-dataset'):resolve(workspace,'sop-llm-dataset')
const labels=JSON.parse(readFileSync(resolve(sopRoot,'datasets/common/simulation/batches/smalltalk181/labels.json'),'utf8'))
const axes=JSON.parse(readFileSync(resolve(sopRoot,'worlds/profiling/discovery/axes.json'),'utf8'))
const cs=await loadCommonsense(readFileSync(resolve(root,'models/textVSA/weights/commonsense.json.gz')))
const placesDb=[
  resolve(sopRoot,'worlds/common/catalog/places-2.sqlite.gz'),
  resolve(workspace,'.worktrees/sop-kb-repair/worlds/common/catalog/places-2.sqlite.gz'),
  resolve(root,'dist/build/knowledge/places-2.sqlite.gz'),
  resolve(root,'../nlu-demo/docs/model-comparison/build/knowledge/places-2.sqlite.gz'),
  resolve(workspace,'nlu-demo/docs/model-comparison/build/knowledge/places-2.sqlite.gz')
].find(p=>existsSync(p))

// Helper to build minimal reading wire objects matching soplang-nlu syntactic-chunk shape.
function makeReading(text,chunkSpecs=null){
  const tokens=String(text).match(/[A-Za-z0-9']+|[?.!,]/g)??[]
  const sourceOrder=[]
  let sent=0
  for(const tok of tokens){
    const isPunct=/^[?.!,]$/.test(tok)
    const entry={value:tok,sent,...(tok==='?'?{ask:true}:{})}
    if(!isPunct)sourceOrder.push(entry)
    else{
      if(tok==='?'&&sourceOrder.length)sourceOrder.at(-1).ask=true
      if(/^[?.!]$/.test(tok))sent++
    }
  }
  const chunks=chunkSpecs??[]
  const row=Object.assign([],{sourceOrder,chunks})
  const wires=sourceOrder.map((o,i)=>wire('literal.'+i,'vm.value',str('text',o.value),atom('source','user')))
  return {reading:[row],wires}
}

test('Opus 2a: commonsense graph has no geo-kind -> named-place at_loc triples and keeps Copenhagen clean',()=>{
  const geoKinds=new Set([
    'city','town','capital','country','nation','state','province','island',
    'mountain','river','lake','sea','ocean','continent','village','county',
    'region','peninsula','valley','desert'
  ])
  const namedBad=new Set(['germany','austria','canada','colorado','michigan','africa'])
  for(const k of geoKinds){
    for(const e of (cs.bySubject.get(k)??[])){
      if(e.rel!=='at_loc')continue
      assert.ok(!namedBad.has(e.object),`unexpected loose geo-kind triple: ${k} at_loc ${e.object}`)
      if(e.object!=='earth'&&!geoKinds.has(e.object)){
        const isCountry=(cs.bySubject.get(e.object)??[]).some(x=>x.rel==='is_a'&&x.object==='country')
        assert.ok(!isCountry,`geo-kind ${k} must not have at_loc country ${e.object}`)
      }
    }
  }
  assert.equal(cs.capitalCountryOf('copenhagen'),'Denmark')
  const cphLoc=solveReasonQuery(emptyReasonState(),{op:'rop.check',rel:'rel.at_loc',subject:'Copenhagen',object:'Denmark'},{cs})
  assert.equal(cphLoc.verdict,'yes')
})

test('Opus 2a: Naples in Germany -> no, Naples in Italy -> yes, Where is Naples -> italy',()=>{
  const napDe=solveReasonQuery(emptyReasonState(),{op:'rop.check',rel:'rel.at_loc',subject:'Naples',object:'Germany'},{cs})
  assert.equal(napDe.verdict,'no',JSON.stringify(napDe))
  const napIt=solveReasonQuery(emptyReasonState(),{op:'rop.check',rel:'rel.at_loc',subject:'Naples',object:'Italy'},{cs})
  assert.equal(napIt.verdict,'yes',JSON.stringify(napIt))
  const napWhere=solveReasonQuery(emptyReasonState(),{op:'rop.check',rel:'rel.at_loc',subject:'Naples',object:''},{cs,isWhQuestion:true})
  assert.equal(napWhere.verdict,'yes')
  assert.equal(napWhere.values?.[0],'italy')
})

test('Opus 2a: 200 largest cities against Germany (0 false yes) and own country (200/200 yes)',()=>{
  const py=`
import gzip, sqlite3, tempfile, re, json
raw = gzip.open(${JSON.stringify(placesDb)}).read()
with tempfile.NamedTemporaryFile() as tmp:
    tmp.write(raw); tmp.flush()
    con = sqlite3.connect(tmp.name)
    slot_re = re.compile(r'([a-z_]+)=("([^"]*)"|[^\\s]+)')
    rows = con.execute("SELECT id, sop FROM fact WHERE sop LIKE '% k.geo.city %'").fetchall()
    cities = []
    for rid, sop in rows:
        body = sop.split(" ", 2)[2]
        sl = {m.group(1): (m.group(3) if m.group(3) is not None else m.group(2)) for m in slot_re.finditer(body)}
        try: pop = float(sl.get("population","0").replace(",",""))
        except: pop = 0
        if pop > 0 and sl.get("name") and sl.get("country"):
            cities.append((pop, sl["name"], sl["country"]))
    cities.sort(reverse=True)
    print(json.dumps([[n, c] for _, n, c in cities[:200]]))
`
  const top200=JSON.parse(execFileSync('python3',['-c',py],{encoding:'utf8'}))
  assert.equal(top200.length,200)
  const normKey=s=>String(s).trim().toLowerCase().replace(/\u2019/g,"'").replace(/[,.]/g,' ').replace(/\s+/g,' ').trim()
  const normKeyNoDot=s=>String(s).trim().toLowerCase().replace(/\u2019/g,"'").replace(/,/g,' ').replace(/\./g,'').replace(/\s+/g,' ').trim()
  const foldKey=s=>normKeyNoDot(s).normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z' -]/g,' ').replace(/\s+/g,' ').trim()

  const falseGermany=[],missedOwn=[]
  for(const [city,country] of top200){
    const cName=cs.bySubject.has(normKeyNoDot(city))?normKeyNoDot(city):cs.bySubject.has(normKey(city))?normKey(city):foldKey(city)
    const ownName=cs.bySubject.has(normKeyNoDot(country))?normKeyNoDot(country):cs.bySubject.has(normKey(country))?normKey(country):foldKey(country)
    const vsDe=solveReasonQuery(emptyReasonState(),{op:'rop.check',rel:'rel.at_loc',subject:cName,object:'Germany'},{cs})
    if(ownName!=='germany'&&vsDe.verdict==='yes'){
      falseGermany.push({city,country,verdict:vsDe.verdict,steps:vsDe.steps})
    }
    if(ownName==='germany'&&vsDe.verdict!=='yes'){
      missedOwn.push({city,country,verdict:vsDe.verdict})
    }
    const vsOwn=solveReasonQuery(emptyReasonState(),{op:'rop.check',rel:'rel.at_loc',subject:cName,object:ownName},{cs})
    if(vsOwn.verdict!=='yes'){
      missedOwn.push({city,country,cName,ownName,verdict:vsOwn.verdict,steps:vsOwn.steps})
    }
  }
  assert.deepEqual(falseGermany,[],`false Germany yes: ${JSON.stringify(falseGermany.slice(0,5))}`)
  assert.deepEqual(missedOwn,[],`missed own country: ${JSON.stringify(missedOwn.slice(0,10))}`)
})

test('Opus 2b: proofMatchesQuestion rejects all 3 mismatched-proof examples',()=>{
  // 1) "All the red keys open the cellar. This key is red. Does it open the cellar?" -> NOT "Yes — key is red."
  const r1=makeReading('Does it open the cellar?',[
    {kind:'verb',form:'interrogative',parts:[0,2]},
    {kind:'nominal',parts:[1]},
    {kind:'nominal',parts:[3,4]}
  ])
  const v1={verdict:'yes',op:'check',rel:'has_prop',subject:'key',object:'red',steps:['key is red [session]']}
  assert.equal(proofMatchesQuestion(v1,r1.reading),false)
  assert.equal(renderReasoning(v1,'rout.explain',{reading:r1.reading}).text,'I don’t know.')

  // Even if "red" also appeared in the question ("Does the red key open the cellar?")
  const r1b=makeReading('Does the red key open the cellar?',[
    {kind:'verb',form:'interrogative',parts:[0,4]},
    {kind:'nominal',parts:[1,2,3]},
    {kind:'nominal',parts:[5,6]}
  ])
  assert.equal(proofMatchesQuestion(v1,r1b.reading),false)
  assert.equal(renderReasoning(v1,'rout.explain',{reading:r1b.reading}).text,'I don’t know.')

  // 2) "If the alarm sounds, the doors lock. The alarm sounds. Do the doors lock?" -> NOT "Yes — door has lock."
  const r2=makeReading('Do the doors lock?',[
    {kind:'verb',form:'interrogative',parts:[0,3]},
    {kind:'nominal',parts:[1,2]}
  ])
  const v2={verdict:'yes',op:'check',rel:'has_part',subject:'door',object:'lock',steps:['door has lock [commonsense]']}
  assert.equal(proofMatchesQuestion(v2,r2.reading),false)
  assert.equal(renderReasoning(v2,'rout.explain',{reading:r2.reading}).text,'I don’t know.')

  // Contrast: genuine noun-part question "Does a door have a lock?" MUST pass
  const r2ok=makeReading('Does a door have a lock?',[
    {kind:'verb',form:'interrogative',parts:[0,3]},
    {kind:'nominal',parts:[1,2]},
    {kind:'nominal',parts:[4,5]}
  ])
  assert.equal(proofMatchesQuestion(v2,r2ok.reading),true)

  // 3) "The post office closes before the library. The library closes before the pub. Which one closes last?" -> NOT "A close has note."
  const r3=makeReading('Which one closes last?',[
    {kind:'nominal',parts:[0,1]},
    {kind:'verb',form:'interrogative',parts:[2]}
  ])
  const v3={verdict:'yes',openQuery:true,values:['note'],op:'check',rel:'has_part',subject:'close',object:'note',steps:['close has note [commonsense]']}
  assert.equal(proofMatchesQuestion(v3,r3.reading),false)
  assert.equal(renderReasoning(v3,'rout.explain',{reading:r3.reading}).text,'I don’t know.')
})

test('Opus 2b: Who/Which bare-number guard rejects tool.reason-calc on entity selection questions',()=>{
  const q1=makeReading('Lidia ran 5 km and Marco ran 8 km. Who ran further?')
  assert.equal(isEntitySelectionQuestion(q1.reading),true)
  const w1=[wire('a','vm.value',str('text','5')),wire('b','vm.value',str('text','8'))]
  const ran1=executeReasonPlan(emptyWorld(),[{type:'tool.reason-calc',args:{op:'calcop.diff',a:'a',b:'b'}}],w1,{cs,reading:q1.reading})
  assert.equal(ran1.calcFailed,true)
  assert.equal(ran1.reply,'')

  const q2=makeReading('The soup has 300 calories and the salad has 180. Which is the lighter meal?')
  assert.equal(isEntitySelectionQuestion(q2.reading),true)
  const w2=[wire('a','vm.value',str('text','300')),wire('b','vm.value',str('text','180'))]
  const ran2=executeReasonPlan(emptyWorld(),[{type:'tool.reason-calc',args:{op:'calcop.add',a:'a',b:'b'}}],w2,{cs,reading:q2.reading})
  assert.equal(ran2.calcFailed,true)
  assert.equal(ran2.reply,'')

  const q3=makeReading('The book has 300 pages and I read 20 a day. How many days will it take me?')
  assert.equal(isEntitySelectionQuestion(q3.reading),false)
  const w3=[wire('a','vm.value',str('text','300')),wire('b','vm.value',str('text','20'))]
  const ran3=executeReasonPlan(emptyWorld(),[{type:'tool.reason-calc',args:{op:'calcop.div',a:'a',b:'b'}}],w3,{cs,reading:q3.reading})
  assert.equal(ran3.calcFailed,false)
  assert.ok(ran3.reply.includes('15'))
})

test('Opus 2d: isFunctionWordQuery & smallTalkModule refuse meaningless knowledge-find queries',async()=>{
  for(const bad of ['did','do','does','the','a','an','you','i','who','what','which','where','when','why','how','take','say','said']){
    assert.equal(isFunctionWordQuery(bad),true,`expected function word: ${bad}`)
  }
  for(const good of ['chile','paris','ostriches','new york','agatha christie']){
    assert.equal(isFunctionWordQuery(good),false,`expected content word: ${good}`)
  }

  const cfg=await talkMenu(labels,axes)
  const mod=smallTalkModule({
    config:cfg,
    commonsense:cs,
    predictReading(){
      return {
        calls:[{type:'tool.knowledge-find',args:{query:'lit.did',source:'knowledge.general'},origin:'smallTalk'}],
        wires:[wire('lit.did','vm.value',str('text','did'),atom('source','user'))],
        margins:{op:0.5}
      }
    }
  })
  const r=makeReading('Which country did I say I come from?')
  const res=await mod.reply({
    reading:r.reading,nothing:true,protectedReply:false,world:emptyWorld(),talk:{},index:1,scene:{objects:[]}
  })
  assert.equal(res.action,'pass',`should fall through instead of querying "did": ${JSON.stringify(res)}`)
})

test('Opus 2f: NON_OCCUPATION_HEADS is deleted and work validation uses commonsense taxonomy',async()=>{
  const src=readFileSync(resolve(root,'models/textVSA/smalltalk.mjs'),'utf8')
  assert.ok(!src.includes('NON_OCCUPATION_HEADS'),'NON_OCCUPATION_HEADS must be deleted from smalltalk.mjs')

  const cfg=await talkMenu(labels,axes)
  const makeMod=val=>smallTalkModule({
    config:cfg,
    commonsense:cs,
    predictReading(){
      return {
        calls:[{type:'tool.frame-set',args:{subject:'party.user',field:'field.work',value:'lit.v'},origin:'smallTalk'}],
        wires:[wire('lit.v','vm.value',str('text',val),atom('source','user'))],
        margins:{op:0.5,act:0.5,field:0.5,value:0.5}
      }
    }
  })
  const accepts=async(sentence,val)=>{
    const r=makeReading(sentence)
    const res=await makeMod(val).reply({
      reading:r.reading,nothing:true,protectedReply:false,world:emptyWorld(),talk:{},index:0,scene:{objects:[]}
    })
    return (res.calls??[]).some(c=>c.type==='tool.frame-set'&&c.args?.field==='field.work')
  }
  assert.equal(await accepts('I am a nurse.','nurse'),true)
  assert.equal(await accepts('I am a baker.','baker'),true)
  assert.equal(await accepts('I am a taxi driver.','taxi driver'),true)
  assert.equal(await accepts('I am a carpenter.','carpenter'),true)
  assert.equal(await accepts('I am a pilot.','pilot'),true)
  assert.equal(await accepts('I am an alien.','alien'),false)
  assert.equal(await accepts('I am a wizard.','wizard'),false)
  assert.equal(await accepts('I am her brother.','brother'),false)
  assert.equal(await accepts('I am a robot.','robot'),false)
  assert.equal(await accepts('I am tired.','tired'),false)
})

test('Opus 5.3: they/them/their anaphora resolves to knowledgeFocus.term (kbfo-ostrich)',()=>{
  const r1=makeReading('Are they birds?',[
    {kind:'verb',form:'interrogative',parts:[0]},
    {kind:'nominal',parts:[1]},
    {kind:'nominal',parts:[2]}
  ])
  const wires1=[
    wire('lit.they','vm.value',str('text','they'),atom('source','user')),
    wire('lit.birds','vm.value',str('text','birds'),atom('source','user'))
  ]
  const res1=executeReasonPlan(
    emptyWorld(),
    [{type:'tool.reason-query',args:{op:'rop.check',rel:'rel.is_a',subject:'lit.they',object:'lit.birds'}}],
    wires1,
    {cs,knowledgeFocus:{term:'ostriches'},reading:r1.reading}
  )
  assert.equal(res1.lastVerdict.verdict,'yes')
  assert.match(res1.reply,/^Yes — ostrich is a bird\.$/i)

  const r2=makeReading('Can they fly?',[
    {kind:'verb',form:'interrogative',parts:[0,2]},
    {kind:'nominal',parts:[1]}
  ])
  const wires2=[
    wire('lit.they','vm.value',str('text','they'),atom('source','user')),
    wire('lit.fly','vm.value',str('text','fly'),atom('source','user'))
  ]
  const res2=executeReasonPlan(
    emptyWorld(),
    [{type:'tool.reason-query',args:{op:'rop.check',rel:'rel.capable_of',subject:'lit.they',object:'lit.fly'}}],
    wires2,
    {cs,knowledgeFocus:{term:'ostriches'},reading:r2.reading}
  )
  assert.equal(res2.lastVerdict.verdict,'no')
  assert.match(res2.reply,/^No — ostrich cannot fly/i)
})
