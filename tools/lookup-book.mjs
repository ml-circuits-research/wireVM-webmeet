// Only the editor's active vocabulary is shipped. No runtime file loading or directory discovery.
import assert from 'node:assert/strict'
import {readFile,writeFile} from 'node:fs/promises'
import {resolve} from 'node:path'

const dataset=resolve(process.env.SOP_LLM_DATASET??resolve(import.meta.dirname,'../../sop-llm-dataset'))
const source=resolve(dataset,'worlds/diagram/editor/lookup.json')
const modulePath=new URL('../wireVMTools/diagram/lookup-book.mjs',import.meta.url)

async function lookupBook(write=false){
  const book=JSON.parse(await readFile(source,'utf8'))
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
  console.log('Verified the portable diagram lookup vocabulary.')
}
