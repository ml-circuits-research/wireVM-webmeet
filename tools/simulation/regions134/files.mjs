import assert from 'node:assert/strict'
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs'
import {gzipSync} from 'node:zlib'
import {join} from 'node:path'
import {sha,hash} from '../../../../nlu-demo/benchmarks/webmeet/scripts/context/networks115/io.mjs'

export const project=new URL('../../../../',import.meta.url)
export const results=new URL('nlu-demo/benchmarks/webmeet/results/context/',project)
export const bench=new URL('nlu-demo/benchmarks/webmeet/scripts/context/',project)
export const hashObject=o=>sha(JSON.stringify(o))
export const paths100='32f9f36eaaa8ffaf6dcc1888560261f54a22dced18552aa6a6ed3c1babdfd7c7'
export const scriptHashes=(...scripts)=>Object.fromEntries(['files.mjs','PROTOCOL.md','paired.mjs',
  ...scripts].map(k=>[k,hash(new URL(k,import.meta.url))]))
export const read=path=>readFileSync(new URL(path,project))
export const inputHashes=files=>Object.fromEntries(files.map(p=>[p,sha(read(p))]))

export function write(dir,summary,rows,report){
  assert(rows.length&&summary.tables.all.assigned===rows.length)
  if(dir){
    const raw=rows.map(r=>JSON.stringify(r)+'\n').join('')
    const compressed=gzipSync(raw,{level:9})
    const records={n:rows.length,raw:sha(raw),compressed:sha(compressed)}
    mkdirSync(dir)
    const save=(name,content)=>writeFileSync(join(dir,name),content,{flag:'wx'})
    save('pairs.jsonl.gz',compressed)
    save('report.md',report)
    save('summary.json',JSON.stringify({...summary,records,markdown:sha(report)},null,2)+'\n')
  }
  console.log(report)
}

export const table=(head,rows)=>[head,head.map(()=>'---'),...rows].map(cols=>'| '+cols.join(' | ')+' |').join('\n')
