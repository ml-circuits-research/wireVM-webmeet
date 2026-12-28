// Only the editor's active vocabulary is shipped. No runtime file loading or directory discovery.
import assert from 'node:assert/strict'
import {readFile,writeFile} from 'node:fs/promises'
import {resolve} from 'node:path'
import {compileState,SOPWorldInstance} from '../wireVMTools/common/sop-world-instance.mjs'
import {parse} from '../wireVMTools/common/parser.mjs'

const dataset=resolve(process.env.SOP_LLM_DATASET??resolve(import.meta.dirname,'../../sop-llm-dataset'))
const source=resolve(dataset,'worlds/diagram/editor/lookup.json')
const modulePath=new URL('../wireVMTools/diagram/lookup-book.mjs',import.meta.url)
const effectPath=new URL('../wireVMTools/common/effect-profile.mjs',import.meta.url)
const read=path=>readFile(resolve(dataset,path),'utf8')

// Refresh only the lookup result type in the shared, precompiled execution profile.
// Check every drawing observation and result contract against its source declarations.
async function drawingContracts(write){
  const schema=await read('schemas/diagram/worlds/editor/drawing.sop')
  const types=parse(schema).filter(w=>w.type==='core.type').map(w=>w.attrs.of[0])
  const compiled=compileState([schema],{execution:types})
  assert.deepEqual(compiled.fields['draw.outcome']?.basis,{kind:['string'],many:['true']},
    'Archived lookups require an optional repeated string basis')
  assert.deepEqual(compiled.fields['draw.outcome'].guessed,{enum:['attributes','overlap']})
  assert.deepEqual(compiled.fields['draw.outcome'].skipped,{kind:['string'],many:['true']})
  const active=structuredClone((await import(effectPath)).default)
  if(write)active.profile.fields['draw.outcome']=compiled.fields['draw.outcome']
  for(const type of types){
    assert.deepEqual(active.profile.fields[type],compiled.fields[type],'Stale drawing fields for '+type)
    assert.deepEqual(active.profile.bases[type],compiled.bases[type],'Stale drawing bases for '+type)
  }
  const effectSchema=await read('schemas/common/worlds/editor/effects.sop')
  const profile=compileState([effectSchema],{effects:['state.effect']})
  const rules=SOPWorldInstance.fromSOP(profile,await read('worlds/diagram/editor/effects.sop'))
  const expected={}
  for(const w of rules){
    const all=key=>w.slots.filter(([name])=>name===key).map(([, ,value])=>value)
    for(const call of all('call')){
      assert(!Object.hasOwn(expected,call),'Duplicate effect for '+call)
      expected[call]=Object.fromEntries(['must','may','many','writes'].map(key=>[key,all(key)]))
    }
  }
  if(write){
    for(const type of Object.keys(expected)){
      assert(Object.hasOwn(active.effects,type),'A new operation must have an installed contract')
      active.effects[type]=expected[type]
    }
  }
  const drawing=Object.fromEntries(Object.entries(active.effects).filter(([call])=>call.startsWith('tool.draw-')))
  assert.deepEqual(drawing,expected,'Drawing effect declarations differ from SOP')
  if(write)await writeFile(effectPath,'// Drawing outcomes regenerated from SOP by npm run lookup-book.\nexport default '+JSON.stringify(active)+'\n')
}

async function lookupBook(write=false){
  const book=JSON.parse(await readFile(source,'utf8'))
  await drawingContracts(write)
  const parameters=JSON.parse(await read('worlds/diagram/editor/parameters.json'))
  const destination=new URL('../wireVMTools/diagram/parameters/book.mjs',import.meta.url)
  const artifact='// Generated from worlds/diagram/editor/parameters.json by npm run lookup-book.\n'+
    'export default '+JSON.stringify(parameters,null,2)+'\n'
  if(write)await writeFile(destination,artifact)
  assert.equal(await readFile(destination,'utf8'),artifact,'Stale diagram parameter vocabulary')
  assert.deepEqual((await import(destination)).default,parameters)
  // The wordings of an acknowledgement, for the reply tool from version 10 of execution.
  const wordings=JSON.parse(await read('worlds/misc/editor/acknowledgements.json'))
  const spoken=new URL('../wireVMTools/misc/acknowledgement-book.mjs',import.meta.url)
  // A wording and its reading stand at the same place of two lists.
  const pairs=list=>({wording:list.map(e=>e.text),reading:list.map(e=>e.syntax)})
  const {about,plain,more,...words}=wordings
  const worded='// Generated from worlds/misc/editor/acknowledgements.json by npm run lookup-book.\n'+
    'export default '+JSON.stringify({plain:pairs(plain),more:pairs(more),...words},null,2)+'\n'
  if(write)await writeFile(spoken,worded)
  assert.equal(await readFile(spoken,'utf8'),worded,'Stale acknowledgement wordings')
  for(const list of ['plain','more'])assert(wordings[list].length>=30&&wordings[list].every(e=>e.text&&e.syntax.startsWith('@')),list)
  assert.equal(new Set(wordings.plain.map(e=>e.text)).size,wordings.plain.length)
  // The wordings of a courtesy, by the group of the choice and by whether it stands alone or beside a request.
  const {about:_,...courtesies}=JSON.parse(await read('worlds/misc/editor/courtesies.json'))
  const polite=new URL('../wireVMTools/misc/courtesy-book.mjs',import.meta.url)
  const kind=Object.fromEntries(Object.entries(courtesies).map(([g,v])=>[g,{alone:pairs(v.alone),beside:pairs(v.beside)}]))
  const courteous='// Generated from worlds/misc/editor/courtesies.json by npm run lookup-book.\n'+
    'export default '+JSON.stringify(kind,null,2)+'\n'
  if(write)await writeFile(polite,courteous)
  assert.equal(await readFile(polite,'utf8'),courteous,'Stale courtesy wordings')
  for(const [g,v] of Object.entries(courtesies))for(const k of ['alone','beside'])
    assert(v[k].length>=5&&new Set(v[k].map(e=>e.text)).size===v[k].length&&v[k].every(e=>e.text&&e.syntax.startsWith('@')),g+' '+k)
  // The written pieces and judged {about} templates of smallTalk replies, compiled into columnar tables with indexed conditions.
  const talkData=JSON.parse(await read('worlds/misc/editor/talk.json'))
  const talkPath=new URL('../wireVMTools/misc/talk-book.mjs',import.meta.url)
  const idxMap=list=>Object.fromEntries(list.map((v,i)=>[v,i]))
  const actMap=idxMap(talkData.acts),toneMap=idxMap(talkData.tones),topicMap=idxMap(talkData.topics)
  const moveMap=idxMap(talkData.moves),fieldMap=idxMap(talkData.fields)
  const kinds=talkData.kinds??['person','animal','place','thing','food','activity','event','work','subject','time','body','none']
  const kindMap=idxMap(kinds)
  const reqIdx=(v,map,label)=>{assert(Object.hasOwn(map,v),'Unknown talk '+label+' '+v);return map[v]}
  const packList=(vals,map)=>vals===null?null:vals.map(v=>reqIdx(v,map,'condition'))
  const packTable=(rows,withMove=false)=>({
    id:rows.map(r=>r.id),
    wording:rows.map(r=>r.text),
    act:rows.map(r=>packList(r.act,actMap)),
    tone:rows.map(r=>packList(r.tone,toneMap)),
    topic:rows.map(r=>packList(r.topic,topicMap)),
    ...(withMove?{
      move:rows.map(r=>reqIdx(r.move,moveMap,'move')),
      field:rows.map(r=>r.field===null?-1:reqIdx(r.field,fieldMap,'field'))
    }:{}),
    needs:rows.map(r=>packList(r.needs??[],fieldMap)),
    beside:rows.map(r=>r.beside?1:0),
    sentences:rows.map(r=>r.sentences),
    questions:rows.map(r=>r.questions)
  })
  const tplRows=talkData.templates??[]
  const packTemplates=rows=>({
    id:rows.map(r=>r.id),
    wording:rows.map(r=>r.text),
    act:rows.map(r=>reqIdx(r.act,actMap,'act')),
    move:rows.map(r=>reqIdx(r.move,moveMap,'move')),
    kind:rows.map(r=>reqIdx(r.kind,kindMap,'kind')),
    tone:rows.map(r=>packList(r.tone??null,toneMap)),
    topic:rows.map(r=>packList(r.topic??null,topicMap)),
    field:rows.map(r=>r.field===null||r.field===undefined?-1:reqIdx(r.field,fieldMap,'field')),
    needs:rows.map(r=>packList(r.needs??[],fieldMap)),
    sentences:rows.map(r=>r.sentences),
    questions:rows.map(r=>r.questions)
  })
  const talkCompiled={
    acts:talkData.acts,
    tones:talkData.tones,
    topics:talkData.topics,
    moves:talkData.moves,
    fields:talkData.fields,
    kinds,
    sensitive:talkData.sensitive,
    socialActs:talkData.socialActs??['greeting','farewell','thanks','praise','apology','complaint','listen','plain','about-assistant'],
    abstractTopics:talkData.abstractTopics??['other','mood','sleep','news','language','screen','music','drawing','assistant','family','children','love','friends','day','place'],
    toneGroups:talkData.toneGroups??{positive:['cheerful','playful'],heavy:['low','worried','annoyed']},
    fallbacks:talkData.fallbacks??{ask:['more','comment','none'],recall:['comment','more','none'],streak:['comment','recall','none']},
    movesAfterAct:talkData.movesAfterAct,
    reactions:packTable(talkData.reactions),
    lines:packTable(talkData.lines),
    movePieces:packTable(talkData.moves_pieces,true),
    templates:packTemplates(tplRows)
  }
  const talkModule='// Generated from worlds/misc/editor/talk.json by npm run lookup-book.\n'+
    'export default '+JSON.stringify(talkCompiled,null,2)+'\n'
  if(write)await writeFile(talkPath,talkModule)
  assert.equal(await readFile(talkPath,'utf8'),talkModule,'Stale smallTalk wordings')
  const allTalkIds=[...talkCompiled.reactions.id,...talkCompiled.lines.id,...talkCompiled.movePieces.id,...talkCompiled.templates.id]
  assert.equal(new Set(allTalkIds).size,allTalkIds.length,'Duplicate smallTalk piece id')
  assert(talkCompiled.reactions.id.length>=100&&talkCompiled.lines.id.length>=100&&talkCompiled.movePieces.id.length>=100,'Too few smallTalk pieces')
  const references=JSON.parse(await readFile(resolve(dataset,'worlds/diagram/editor/references.json'),'utf8'))
  const overlay=new URL('../wireVMTools/diagram/reference-book.mjs',import.meta.url)
  const exported='// Generated from worlds/diagram/editor/references.json by npm run lookup-book.\n'+
    'export default '+JSON.stringify(references,null,2)+'\n'
  if(write)await writeFile(overlay,exported)
  assert.equal(await readFile(overlay,'utf8'),exported,'Stale reference vocabulary')
  assert.deepEqual((await import(overlay)).default,references)
  // Words that point at what the conversation named before; the virtual machine resolves them from its register.
  const register=JSON.parse(await readFile(resolve(dataset,'worlds/diagram/editor/register.json'),'utf8'))
  const registerPath=new URL('../wireVMTools/diagram/register-book.mjs',import.meta.url)
  const registerModule='// Generated from worlds/diagram/editor/register.json by npm run lookup-book.\n'+
    'export default '+JSON.stringify(register,null,2)+'\n'
  if(write)await writeFile(registerPath,registerModule)
  assert.equal(await readFile(registerPath,'utf8'),registerModule,'Stale register vocabulary')
  // The words of a description that holds no name, for the lookup from version 16 of execution.
  const described=JSON.parse(await read('worlds/diagram/editor/described.json'))
  const describedPath=new URL('../wireVMTools/diagram/described-book.mjs',import.meta.url)
  const describedModule='// Generated from worlds/diagram/editor/described.json by npm run lookup-book.\n'+
    'export default '+JSON.stringify(described,null,2)+'\n'
  if(write)await writeFile(describedPath,describedModule)
  assert.equal(await readFile(describedPath,'utf8'),describedModule,'Stale vocabulary of descriptions')
  // Profiling report additions and knowledge anaphora words (runtime.zip stays frozen).
  const convWires=parse(await read('worlds/profiling/editor/conversation.sop'))
  const refWires=parse(await read('worlds/profiling/editor/references.sop'))
  const slotOf=(w,k)=>w.attrs?.[k]?.[0]!==undefined?JSON.parse(w.attrs[k][0]):undefined
  const report={}
  for(const w of convWires)if(w.type==='vm.entry'&&slotOf(w,'category')==='talk-report')report[slotOf(w,'name')]=slotOf(w,'content')
  const knowledgeRef=refWires.filter(w=>w.type==='vm.entry'&&slotOf(w,'category')==='talk-reference'&&/(?:^| )(?:place|object)(?: |$)/.test(slotOf(w,'content')??'')).map(w=>slotOf(w,'name')).sort()
  assert(report.unnamed&&knowledgeRef.includes('it'),'Missing profiling report vocabulary')
  const reportData={report,knowledgeRef}
  const reportPath=new URL('../wireVMTools/profiling/report-book.mjs',import.meta.url)
  const reportModule='// Generated from worlds/profiling/editor/{conversation,references}.sop by npm run lookup-book.\n'+
    'export default '+JSON.stringify(reportData,null,2)+'\n'
  if(write)await writeFile(reportPath,reportModule)
  assert.equal(await readFile(reportPath,'utf8'),reportModule,'Stale profiling report vocabulary')
  assert.deepEqual((await import(reportPath)).default,reportData)
  const expected='// Generated from worlds/diagram/editor/lookup.json by npm run lookup-book.\n'+
    'export default '+JSON.stringify(book,null,2)+'\n'
  if(write)await writeFile(modulePath,expected)
  if(await readFile(modulePath,'utf8')!==expected)
    throw Error('Drawing lookup vocabulary is stale. Run npm run lookup-book.')
  const portable=await import(modulePath)
  assert.deepEqual(portable.default,book,'Drawing lookup export must equal lookup.json')
}

export const checkLookupBook=()=>lookupBook()

if(process.argv[1]===import.meta.filename){
  const flags=process.argv.slice(2)
  if(flags.length&&!(flags.length===1&&flags[0]==='--check'))
    throw Error('Run node tools/lookup-book.mjs with no options or --check.')
  await lookupBook(!flags.length)
  console.log('Verified the diagram vocabulary, observation fields and drawing effects.')
}
