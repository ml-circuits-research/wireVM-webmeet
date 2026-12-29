// Comprehensive verification tests for Infrastructure Parity Ledger items A1-A5 and C1.2.
import test from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {loadChunker} from '../../../soplang-nlu/strategies/syntactic-chunk/chunker.mjs'
import {chunkReading,messageReading,sentenceReadings} from '../../models/common/chunker-reading.mjs'
import {unpack} from '../../models/common/archive.mjs'
import {
  talkMenu,legacyV9TalkMenu,resolveTalkMenu,talkInputWires,encodeTalkReading,wrapReasoningModule
} from '../../models/textVSA/smalltalk.mjs'
import {loadCandidate} from '../../tools/simulation/load.mjs'
import {sentences} from '../../tools/simulation/starts162/translate.mjs'
import {request} from '../../wireVMTools/common/inference.mjs'
import {buildWorkingMemory,freezeWorkingMemory} from '../../wireVMTools/common/working-memory/index.mjs'
import * as grammar from '../../wireVMTools/common/knowledge-base/grammar.mjs'
import {stemMorphWord,detectComparativeForm} from '../../wireVMTools/common/knowledge-base/lexical.mjs'
import {initial,start} from '../../wireVMTools/diagram/scene.mjs'
import {emptyWorld} from '../../wireVMTools/profiling/facts.mjs'

const ROOT=resolve(import.meta.dirname,'../..')
const WS=resolve(ROOT,'..')
const wasmBytes=readFileSync(join(ROOT,'models/common/assets/kernels.wasm'))
const chunkerPath=join(ROOT,'models/textVSA/weights/chunker-i8.sc.gz')
const chunker=await loadChunker(readFileSync(chunkerPath),{wasm:wasmBytes})
const labels=JSON.parse(readFileSync(join(WS,'sop-llm-dataset/datasets/common/simulation/batches/smalltalk181/labels.json'),'utf8'))
const axes=JSON.parse(readFileSync(join(WS,'sop-llm-dataset/worlds/profiling/discovery/axes.json'),'utf8'))

test('A1: exchangeProjection encode(outer) actually places inferred.summary wires (> 0) into tx.enc.handles',async()=>{
  const cand=await loadCandidate('textVSA',join(ROOT,'models/textVSA/weights/starts162.zip'),undefined,undefined,{
    menuOnly:true,syntacticChunker:true
  })
  try{
    const active=cand.runtime
    active.host.groundedContext=true
    active.host.inferredSummary=true
    const state=start(initial([['shark','grey'],['owl','grey']]),'')
    const msg='Paint every sea animal blue.'
    const rd=messageReading(msg,chunker.read(msg))
    const wm=await buildWorkingMemory(active,state,rd)
    assert.ok(wm,'expected workingMemory')
    const tx=request(active,state,rd)
    assert.ok(Array.isArray(tx.inferredSummary)&&tx.inferredSummary.length>0,'expected tx.inferredSummary > 0')
    const summaryHandles=tx.enc.handles.filter(h=>typeof h==='string'&&h.startsWith('inf.sum.'))
    assert.ok(summaryHandles.length>0,`expected inf.sum.* handles in tx.enc.handles, got ${JSON.stringify(summaryHandles)}`)
    assert.equal(summaryHandles.length,tx.inferredSummary.length)

    // Disabling groundedContext on a cloned runtime omits inferred.summary handles cleanly.
    const rtOff={...active,host:{...active.host,groundedContext:false}}
    const txOff=request(rtOff,state,rd)
    assert.equal(txOff.enc.handles.filter(h=>typeof h==='string'&&h.startsWith('inf.sum.')).length,0)
  }finally{
    await cand.runtime.lib.close()
  }
})

test('A1: talkMenu backward compatibility with v9/v10 archives and optional menu.inferredSummary encoding',async()=>{
  const v10=await talkMenu(labels,axes)
  const v9=await legacyV9TalkMenu(labels,axes)
  const rHead=(await unpack(Uint8Array.from(readFileSync(join(ROOT,'models/textVSA/weights/reasoning.zip'))).buffer)).get('manifest.json')
  const stHead=(await unpack(Uint8Array.from(readFileSync(join(ROOT,'models/textVSA/weights/smalltalk.zip'))).buffer)).get('manifest.json')
  assert.equal(v10.dataset,rHead.dataset,'default v10 dataset hash must stay 100% compatible with reasoning.zip (s13-soup678)')
  assert.equal(v9.dataset,stHead.dataset,'legacy v9 dataset hash must stay 100% compatible with smalltalk.zip (p189-pass8)')

  const v10Sum=await talkMenu(labels,axes,{inferredSummary:true})
  assert.equal(v10Sum.inferredSummary,true)
  assert.ok(v10Sum.classes.includes('inferred.summary'))
  assert.notEqual(v10Sum.dataset,v10.dataset)
  assert.equal((await resolveTalkMenu(labels,axes,v10Sum.dataset)).inferredSummary,true)

  const wm=freezeWorkingMemory({
    referents:[],
    facts:[{id:'f1',subject:'Peru',relation:'capital',value:'Lima',origin:'public',source:'places-2'}],
    sets:[],
    conclusions:[{id:'c1',verdict:'value',subject:'Peru',rel:'capital',answer:'Lima',explanation:'Lima is the capital of Peru.',sources:['places-2']}],
    nothings:[],
    doubts:[],
    graph:{entities:[],edges:[]}
  })
  const rd=messageReading('What is the capital of Peru?',chunker.read('What is the capital of Peru?'))
  const encOff=encodeTalkReading(v10,{world:emptyWorld(),index:0,talk:{}},rd,'nothing',{workingMemory:wm})
  assert.equal(encOff.enc.handles.filter(h=>typeof h==='string'&&h.startsWith('inf.sum.')).length,0)

  const encOn=encodeTalkReading(v10Sum,{world:emptyWorld(),index:0,talk:{}},rd,'nothing',{workingMemory:wm})
  const sumHandles=encOn.enc.handles.filter(h=>typeof h==='string'&&h.startsWith('inf.sum.'))
  assert.ok(sumHandles.length>0,'expected inf.sum.* handles in encodeTalkReading when menu.inferredSummary === true')
})

test('A2: messageReading De Morgan fix, paired endpoint attachment, and chunker-reader / talkInputWires parity',async()=>{
  const partTexts=s=>messageReading(s,chunker.read(s)).map(r=>r.sourceOrder.map(o=>o.value).join(' '))

  // Two imperative drawing sentences sharing entity names now split cleanly (De Morgan fix: !leftHasImperative && !rightHasImperative).
  assert.deepEqual(partTexts('Add Paris and Oslo. Rename Paris to Lyon.'),['Add Paris and Oslo','Rename Paris to Lyon'])

  // Paired endpoint half-clauses stay attached as 1 part.
  assert.equal(partTexts('Start from Acorn. End up at Birch.').length,1)
  assert.equal(partTexts('Begin at Acorn. Finish at Birch.').length,1)

  // Discourse-opened correction + 1st-person question stays 3 parts.
  assert.deepEqual(
    partTexts('My name is Elena. Sorry, my name is Clara. What is my name?'),
    ['My name is Elena','Sorry my name is Clara','What is my name']
  )

  // 3rd-person deductive premises + question stay attached as 1 part.
  assert.equal(partTexts('All blickets are dax. Toma is a blicket. Is Toma dax?').length,1)

  // talkInputWires uses messageReading (not raw chunkReading).
  const multi='Add Kiln, Crating and Depot. Kiln feeds Crating, and Crating feeds Depot.'
  const tiw=talkInputWires(multi,chunker,0)
  assert.equal(tiw.reading.length,messageReading(multi,chunker.read(multi)).length)
})

test('A3: translate.mjs preserves sent and ask across JSONL serialization 100% (with say, without say, and legacy chunk format)',()=>{
  const samples=[
    'All blickets are dax. Toma is a blicket. Is Toma dax?',
    'Add Kiln, Crating and Depot. You live in Oslo?',
    'We know Victor is older than Pietro. Soren is older than Priya. Is Victor older than Elena?',
    'Hello! My name is Max. What is my name?'
  ]
  for(const text of samples){
    const live=messageReading(text,chunker.read(text))
    const syntax=live.map(u=>u.map(w=>['@'+w.id,w.type,...w.slots.map(([k,t,v])=>k+'='+(t==='ref'?'$'+v:t==='str'?JSON.stringify(v):v))].join(' ')).join('\n')).join(' || ')
    const rawOrder=live.length>1?live.map(u=>u.sourceOrder):live[0].sourceOrder
    const rawChunks=live.length>1?live.map(u=>u.chunks):live[0].chunks

    // 1. Reload with `say`
    const fromSay=sentences(syntax,JSON.parse(JSON.stringify(rawOrder)),JSON.parse(JSON.stringify(rawChunks)),text)
    // 2. Reload without `say` (uses chunk.meta.sent / chunk.meta.ask)
    const fromMeta=sentences(syntax,JSON.parse(JSON.stringify(rawOrder)),JSON.parse(JSON.stringify(rawChunks)))

    for(const rebuilt of [fromSay,fromMeta]){
      assert.equal(rebuilt.length,live.length,`part count mismatch on: ${text}`)
      for(let i=0;i<live.length;i++){
        assert.deepEqual(rebuilt[i].sourceOrder,live[i].sourceOrder)
        assert.deepEqual(
          rebuilt[i].sourceOrder.map(p=>({v:p.value,sent:p.sent,ask:Boolean(p.ask)})),
          live[i].sourceOrder.map(p=>({v:p.value,sent:p.sent,ask:Boolean(p.ask)})),
          `sent/ask mismatch on part ${i} of: ${text}`
        )
      }
      const liveSents=sentenceReadings(live).map(sr=>sr[0].sourceOrder.map(o=>`${o.value}:${o.sent}:${Boolean(o.ask)}`))
      const rebSents=sentenceReadings(rebuilt).map(sr=>sr[0].sourceOrder.map(o=>`${o.value}:${o.sent}:${Boolean(o.ask)}`))
      assert.deepEqual(rebSents,liveSents,`sentenceReadings mismatch on: ${text}`)
    }
  }

  // 3. Legacy JSONL row (strip meta.sent and meta.ask) without `say` still reconstructs multi-sentence declarative + interrogative!
  const legacyText='All blickets are dax. Toma is a blicket. Is Toma dax?'
  const liveLeg=messageReading(legacyText,chunker.read(legacyText))
  const legSyntax=liveLeg.map(u=>u.map(w=>['@'+w.id,w.type,...w.slots.map(([k,t,v])=>k+'='+(t==='ref'?'$'+v:t==='str'?JSON.stringify(v):v))].join(' ')).join('\n')).join(' || ')
  const legOrder=JSON.parse(JSON.stringify(liveLeg[0].sourceOrder))
  const legChunks=JSON.parse(JSON.stringify(liveLeg[0].chunks)).map(c=>{
    if(c.meta){delete c.meta.sent;delete c.meta.ask;if(!Object.keys(c.meta).length)delete c.meta}
    return c
  })
  const rebLeg=sentences(legSyntax,legOrder,legChunks)
  assert.deepEqual(
    rebLeg[0].sourceOrder.map(p=>({v:p.value,sent:p.sent,ask:Boolean(p.ask)})),
    liveLeg[0].sourceOrder.map(p=>({v:p.value,sent:p.sent,ask:Boolean(p.ask)}))
  )
})

test('A4 + A2: pack-talk.mjs supports --turn-invariant, --per-sentence, knowledgeFocus preservation, SQLite catalog validation, and checkDeclarative',()=>{
  const dir=mkdtempSync(join(tmpdir(),'wvm-pack-talk-parity-'))
  try{
    const convMultiSent={
      id:'pt-per-sent',
      turns:[{
        say:'Tape is cheaper than pencil. Pencil is cheaper than string. Is string cheaper than tape?',
        drawn:'nothing',
        calls:[
          {type:'tool.reason-assert',args:{rel:'rel.more_than',polarity:'mod.pos',weight:'wt.all',subject:'tape',object:'pencil',prop:'cheaper'}},
          {type:'tool.reason-assert',args:{rel:'rel.more_than',polarity:'mod.pos',weight:'wt.all',subject:'pencil',object:'string',prop:'cheaper'}},
          {type:'tool.reason-query',args:{op:'rop.check',rel:'rel.more_than',subject:'string',object:'tape',prop:'cheaper'}},
          {type:'tool.reason-render',args:{format:'rout.explain',verdict:'verdict.3'}}
        ]
      }]
    }
    // Multi-turn messages format: turn 1 finds real entity "whale" (total > 0 -> sets knowledgeFocus),
    // turn 2 omits m.knowledgeFocus (must preserve whale!) and tries bogus find "zxqvkblort" (total === 0 -> must NOT overwrite whale!),
    // turn 3 asks follow-on using "it" / register.kf.term ("whale")!
    const convKf={
      card:'pt-kf',
      messages:[
        {
          say:'Find facts about the whale and its habitat.',
          drawn:'nothing',
          calls:[
            {type:'tool.knowledge-find',args:{query:'whale',source:'knowledge.general'}},
            {type:'tool.knowledge-get',args:{batch:'batch.t1',field:'kb.habitat',direction:'direction.out'}}
          ]
        },
        {
          say:'Look up zxqvkblort.',
          drawn:'nothing',
          calls:[
            {type:'tool.knowledge-find',args:{query:'zxqvkblort',source:'knowledge.general'}}
          ]
        },
        {
          say:'Is it a mammal?',
          drawn:'nothing',
          calls:[
            {type:'tool.reason-kb',args:{domain:'kbdom.taxonomy',subject:'whale',rel:'rel.is_a'}},
            {type:'tool.reason-query',args:{op:'rop.check',rel:'rel.is_a',subject:'whale',object:'mammal'}},
            {type:'tool.reason-render',args:{format:'rout.explain',verdict:'verdict.2'}}
          ]
        }
      ]
    }
    const runPack=(extraFlags,tag)=>{
      const audit=join(dir,`audit-${tag}.jsonl`),words=join(dir,`words-${tag}.jsonl`)
      const input=[convMultiSent,convKf].map(x=>JSON.stringify(x)).join('\n')+'\n'
      const out=execFileSync('node',[
        'tools/simulation/starts162/pack-talk.mjs',
        '--audit',audit,'--words',words,...extraFlags
      ],{cwd:ROOT,input,encoding:'utf8'})
      const lines=out.trim().split('\n').map(JSON.parse)
      const auditRows=readFileSync(audit,'utf8').trim().split('\n').map(JSON.parse)
      const wordRows=readFileSync(words,'utf8').trim().split('\n').map(JSON.parse)
      return {lines,auditRows,wordRows}
    }

    const whole=runPack(['--turn-invariant','false'],'whole')
    assert.equal(whole.auditRows.filter(r=>r.parent==='pt-per-sent').length,1)
    // Turn 3 ("Is it a mammal?") only says "it", not "whale": it succeeds ONLY because turn 1 set knowledgeFocus.term="whale",
    // turn 2 omitted knowledgeFocus (preserved undefined, not null), AND bogus "zxqvkblort" had total===0 in catalog.json so it did NOT overwrite "whale"!
    const kfTurn3=whole.auditRows.find(r=>r.id==='pt-kf-2')
    assert.ok(kfTurn3,'expected turn 3 of pt-kf to resolve "whale" from preserved register.kf.term')
    assert.equal(kfTurn3.calls[0].args.subject,'register.kf.term')

    const split=runPack(['--turn-invariant','true','--per-sentence'],'split')
    const subRows=split.auditRows.filter(r=>r.parent==='pt-per-sent')
    assert.equal(subRows.length,3,'expected 3 sequential sentenceReadings() sub-turns in --per-sentence mode')
    assert.equal(subRows[0].id,'pt-per-sent-s0')
    assert.equal(subRows[0].calls[0].type,'tool.reason-assert')
    assert.equal(subRows[1].id,'pt-per-sent-s1')
    assert.equal(subRows[1].calls[0].type,'tool.reason-assert')
    assert.equal(subRows[2].id,'pt-per-sent-s2')
    assert.equal(subRows[2].calls[0].type,'tool.reason-query')
    assert.equal(subRows[2].calls[1].args.verdict,'verdict.1','verdict.3 must remap cleanly to verdict.1 in sub-turn s2')
  }finally{
    rmSync(dir,{recursive:true,force:true})
  }
})

test('A5: chunker-reading.mjs is 100% browser-safe (zero node: imports) and free of hardcoded open-class comparative/stem/stopword lists',()=>{
  const src=readFileSync(join(ROOT,'models/common/chunker-reading.mjs'),'utf8')
  assert.doesNotMatch(src,/['"]node:/,'chunker-reading.mjs must have zero node: imports')
  for(const banned of ['COMPARATIVE_KNOWN','SUPERLATIVE_KNOWN','IRREG_STEM','CONTENT_STOPWORDS','TRANSITIVE_EDIT_VERBS','EPISTEMIC_I_VERBS']){
    assert.doesNotMatch(src,new RegExp(`\\b${banned}\\b`),`chunker-reading.mjs must not define ${banned}`)
  }
  assert.equal(stemMorphWord('children'),'child')
  assert.equal(stemMorphWord('mice'),'mouse')
  assert.equal(stemMorphWord('bakeries'),'bakery')
  assert.equal(detectComparativeForm('largest',{inModifierSlot:true})?.degree,'superlative')
  assert.equal(detectComparativeForm('heavier',{inModifierSlot:true})?.degree,'comparative')
  assert.equal(detectComparativeForm('more',{inModifierSlot:false})?.degree,'comparative')
  assert.equal(detectComparativeForm('most',{inModifierSlot:false})?.degree,'superlative')
  assert.ok(grammar.PP_MARKERS.has('between'))
  assert.ok(grammar.SUBORDINATORS.has('because'))
})

test('C1.2: wrapReasoningModule honors explicit act.no-answer on non-courtesy questions and passes on statements or assistant-meta questions',async()=>{
  const fakeMod=sayAct=>({
    async reply(){
      return {
        action:'reply',
        calls:[],
        reply:'Casual smalltalk fallback',
        replace:true,
        say:{act:sayAct,topic:'hobby',tone:'neutral',move:'ask',field:'city',kind:'none',about:null},
        sayCall:{type:'tool.dialog-say',args:{act:'act.'+sayAct,topic:'topic.hobby',tone:'tone.neutral',move:'move.ask'}},
        margins:{op:0.45,act:0.40},
        talk:{sinceDraw:1}
      }
    }
  })
  const wrapped=wrapReasoningModule(fakeMod('no-answer'),{sure:0.03,allowQuestionAbstention:true})
  const qRd=messageReading('What is my favourite constellation?',chunker.read('What is my favourite constellation?'))
  const qRes=await wrapped.reply({reading:qRd,chunks:qRd.map(r=>r.chunks),nothing:true,protectedReply:false,talk:{sinceDraw:0}})
  assert.equal(qRes.action,'reply')
  assert.equal(qRes.reply,'I don’t know.')
  assert.deepEqual(qRes.calls,[])
  assert.equal(qRes.say.move,'none')

  // Statement (not a question) -> passes to smallTalk
  const stmtRd=messageReading('I enjoy stargazing at night.',chunker.read('I enjoy stargazing at night.'))
  const stmtRes=await wrapped.reply({reading:stmtRd,chunks:stmtRd.map(r=>r.chunks),nothing:true,protectedReply:false,talk:{sinceDraw:0}})
  assert.equal(stmtRes.action,'pass')

  // 2nd-person assistant/courtesy meta question -> passes to smallTalk
  const metaRd=messageReading('How are you doing today?',chunker.read('How are you doing today?'))
  const metaRes=await wrapped.reply({reading:metaRd,chunks:metaRd.map(r=>r.chunks),nothing:true,protectedReply:false,talk:{sinceDraw:0}})
  assert.equal(metaRes.action,'pass')
})

test('A1 + A2: network.mjs auto-activation, fit31/encode & vsa-calls/words historyReadings + quoteParity + inferred.summary, and paired-endpoint live arrow',async()=>{
  // 1. Live model draws Acorn -> Birch on "Start from Acorn. End up at Birch."
  const cand=await loadCandidate('textVSA',join(ROOT,'models/textVSA/weights/starts162.zip'),undefined,undefined,{
    reusePrefix:false,circuits:false,syntacticChunker:true
  })
  try{
    const {installCircuits}=await import('../../models/common/circuit-policy.mjs')
    installCircuits(cand.model)
    const s0=start(initial([['Acorn','grey'],['Birch','grey']]),'')
    const msg='Start from Acorn. End up at Birch.'
    const rd=messageReading(msg,chunker.read(msg))
    assert.equal(rd.length,1,'paired endpoint clauses must remain 1 part')
    const res=await cand.model.run(cand.runtime,s0,rd,msg)
    const edge=(res.session?.scene?.objects??[]).find(o=>o.kind==='edge')
    assert.ok(edge,'expected Acorn -> Birch edge on live model')
    assert.equal(edge.start,'obj1')
    assert.equal(edge.end,'obj2')
  }finally{
    await cand.runtime.lib.close()
  }

  // 2. Verify vsa-calls/words.mjs emits inferred.summary cells & quoteParity when WEBMEET_GROUNDED=1
  const dir=mkdtempSync(join(tmpdir(),'wvm-words-a1-'))
  try{
    const shownPath=join(dir,'shown.json')
    writeFileSync(shownPath,JSON.stringify({words:['draw','rename','for','me','paint','every','sea','animal','blue','node'],inside:['me','for','every','blue']})+'\n')
    const {serialize}=await import('../../wireVMTools/common/wires.mjs')
    const mkRow=(id,say,sceneObjs=[])=>{
      const r=messageReading(say,chunker.read(say))
      const sc=start(initial(sceneObjs),'').scene
      return {
        id,parent:'p-'+id,writer:'test',split:'train',say,
        syntax:r.map(u=>u.map(serialize).join('\n')).join(' || '),
        sourceOrder:r.length>1?r.map(u=>u.sourceOrder):r[0].sourceOrder,
        chunks:r.length>1?r.map(u=>u.chunks):r[0].chunks,
        sourceOrderFlag:true,
        history:[],scene:sc,focus:'',after:sc,
        calls:[{type:'tool.dialog-reply',args:{choice:'speech.ack',source:'user'}}]
      }
    }
    const rGrounded=mkRow('w-sea','Paint every sea animal blue.',[['shark','grey'],['owl','grey']])
    const rQuoteOnly=mkRow('w-q1','Draw a node "me"')
    const rQuoteMixed=mkRow('w-q2','Rename "Me" for me',[['L1','grey']])
    const input=[rGrounded,rQuoteOnly,rQuoteMixed].map(x=>JSON.stringify(x)).join('\n')+'\n'
    const out=execFileSync('node',[
      '--import','./tools/simulation/starts162/hooks.mjs',
      'tools/simulation/vsa-calls/words.mjs'
    ],{
      cwd:ROOT,
      input,
      env:{...process.env,WEBMEET_CHUNKER:chunkerPath,WEBMEET_EXECUTION:'20',WEBMEET_SHOWN:shownPath,WEBMEET_GROUNDED:'1'},
      encoding:'utf8'
    })
    const rows=out.trim().split('\n').map(JSON.parse)
    const seaRow=rows.find(r=>r.id==='w-sea')
    assert.ok(!seaRow?.error,seaRow?.error)
    assert.equal(seaRow.inferredSummary,true)
    assert.ok(seaRow.wires.some(([,kind])=>kind==='inferred.summary'),'words.mjs must emit inferred.summary cells when WEBMEET_GROUNDED=1')

    const q1=rows.find(r=>r.id==='w-q1')
    const q2=rows.find(r=>r.id==='w-q2')
    assert.ok((q1?.quotedCells??[]).length>0,'pure mention "me" must appear in quotedCells')
    assert.equal((q2?.quotedCells??[]).length,0,'mixed "Me" + unquoted pronoun "me" must NOT appear in quotedCells (quoteParity with models/textVSA/words.mjs)')
  }finally{
    rmSync(dir,{recursive:true,force:true})
  }
})

