// Read frozen predictions and official score reports only. Run after scoring.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {open} from './archive.mjs'
import {inspector} from './inspect.mjs'
import {analyze} from './tables.mjs'
import {scriptHashes,inputHashes,write} from './files.mjs'
import {markdown} from './report.mjs'

const [root,destination,...extra]=process.argv.slice(2)
assert(root&&!extra.length,'Usage: node join.mjs NETWORKS_ROOT [NEW_DIRECTORY]')
assert(!destination||!existsSync(destination),'Use a fresh output path')
const archive=open(root)
const code=scriptHashes('archive.mjs','inspect.mjs','names.mjs','tables.mjs','report.mjs','join.mjs')
const helpers=inputHashes(['networks115/io','order108/io','networks115/reference','tolerance93/classify',
  'capacity117/offered','capacity117/trace'].map(f=>'nlu-demo/benchmarks/webmeet/scripts/context/'+f+'.mjs'))
const {inspect,lock}=await inspector(archive.proof.control)
const rows=[]
for(const input of archive.rows())rows.push(inspect(input))
const tables=analyze(rows)
archive.verify(tables)
assert.equal(tables.edit.assigned,1808)
assert.equal(tables.noEdit.assigned,499)
assert.equal(new Set(rows.map(r=>r.family)).size,69)
const status={}
for(const row of rows)for(const k of ['B','I','C','N']){
  const totals=status[k]??={}
  totals[row[k].status]=(totals[row[k].status]??0)+1
}
const summary={study:'regions134',panel:'networks115',stage:'paths100',visibility:'development',
  code,helpers,projector:lock,archive:archive.proof,status,tables}
write(destination,summary,rows,markdown(summary))
