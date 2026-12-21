import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFile,access} from 'node:fs/promises'
import {dataset} from '../../models/common/release.mjs'
import {join} from 'node:path'

test('the English and Romanian guides expose the same sections, commands and source links',async()=>{
  const root=new URL('../../',import.meta.url)
  let first
  for(const [file,lang] of [['index','en'],['ro','ro']]){
    const html=await readFile(new URL('docs/'+file+'.html',root),'utf8')
    assert.ok(html.includes('<html lang="'+lang+'">'))
    assert.ok(html.includes('id="switchLanguage"'))
    const all=pattern=>[...html.matchAll(pattern)].map(m=>m[1])
    const ids=all(/ id="([^"]+)"/g)
    assert.equal(ids.length,new Set(ids).size)
    const links=all(/ data-source="([^"]+)"/g)
    for(const path of links)await access(new URL(path,root))
    for(const path of all(/ data-data="([^"]+)"/g))await access(join(dataset,path))
    for(const path of all(/ (?:src|href)="(?!#|https?:)([^"]+)"/g))await access(new URL('docs/'+path,root))
    const guide={ids,links,commands:all(/<pre><code>([\s\S]*?)<\/code><\/pre>/g)}
    if(first)assert.deepEqual(guide,first)
    else first=guide
  }
})
