#!/usr/bin/env node
// Load the declared editor types with the same schema compiler used by the editor.
// With arguments, validate an example under the given schema files.
import {readFileSync,globSync} from 'node:fs'
import {resolve} from 'node:path'
import {parse} from '../wireVMTools/common/parser.mjs'
import {compileState,SOPWorldInstance} from '../wireVMTools/common/sop-world-instance.mjs'
const dataset=resolve(process.env.SOP_LLM_DATASET??resolve(import.meta.dirname,'../../sop-llm-dataset'))
const read=file=>readFileSync(file,'utf8')
const args=process.argv.slice(2)
if(args[0]==='--declarations'){
  // The ownership audit consumes the actual SOP parser's declarations.
  const files=JSON.parse(read(0))
  const rows=files.map(f=>parse(read(f)).filter(w=>w.type==='core.module'||w.type==='core.type'))
  process.stdout.write(JSON.stringify(rows))
}else{
  const cut=args.indexOf('--')
  if(args.length&&(cut<1||cut!==args.length-2))throw Error('Expected schema files followed by -- and one example')
  const schemas=args.length?args.slice(0,cut):globSync('schemas/**/*.sop',{cwd:dataset})
    .filter(f=>!f.includes('/teach/')&&!f.endsWith('/schema.sop')).sort().map(f=>resolve(dataset,f))
  const examples=args.length?[args.at(-1)]:['diagram/editor/catalog','misc/editor/choices','profiling/editor/conversation']
    .map(f=>resolve(dataset,'worlds/'+f+'.sop'))
  const texts=schemas.map(read),rows=texts.flatMap(s=>parse(s))
  const types=rows.filter(w=>w.type==='core.type').map(w=>w.attrs.of[0])
  if(!types.length)throw Error('No type declarations')
  for(const w of rows)if(w.type==='core.slot'&&!types.includes(w.attrs.of[0]))throw Error('Unknown type for '+w.id)
  const profile=compileState(texts,{editor:types})
  let count=0
  for(const file of examples){
    const world=SOPWorldInstance.fromSOP(profile,read(file))
    const wires=[...world]
    if(!wires.length)throw Error('Empty example '+file)
    count+=wires.length
  }
  console.log(schemas.length,'schemas,',types.length,'types,',count,'validated example wires')
}
