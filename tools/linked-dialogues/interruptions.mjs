// Offline recovery check only. Snapshot each annotated drawing turn with its original history,
// then require the current three-module executor to produce the identical board and response.
import {createInterface} from 'node:readline'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {openModel} from '../../models/common/release.mjs'
import {registry} from '../../wireVMTools/common/registry.mjs'
import diagram from '../../wireVMTools/diagram/index.mjs'
import profiling from '../../wireVMTools/profiling/index.mjs'
import knowledge from '../../wireVMTools/knowledge/index.mjs'
import misc from '../../wireVMTools/misc/index.mjs'
import {dump,restore} from '../../wireVMTools/common/state.mjs'
import {begin,parseProgram} from '../../wireVMTools/common/vm.mjs'
import {open} from '../../wireVMTools/profiling/frames.mjs'
import {sentences,decode,translator,pair} from '../../models/common/training/translate.mjs'
const archive=registry([diagram,profiling,knowledge,misc])
const {runtime:old}=await openModel('toolVSS',{tools:archive,weights:false})
const {runtime:active}=await openModel('toolVSS',{weights:false})
const convert=translator(old.lib)
const hash=s=>createHash('sha256').update(s).digest('hex')
try{
  for await(const line of createInterface({input:process.stdin})){
    const group=JSON.parse(line)
    assert(group.every(r=>r.split==='train'&&r.session===group[0].session))
    const rows=[]
    const result=pair(old.host,old.lib,convert,group,({row,current,translated,calls})=>{
      if(row.example==='context'||!calls.some(c=>c.type.startsWith('tool.draw-')))return
      assert(calls.every(c=>c.type.startsWith('tool.draw-')))
      const before=dump(old.host,current)
      const turn=sentences(row.syntax)
      const reference=begin(old.host,decode,current,turn)
      for(const call of parseProgram(row.calls))reference.step(call)
      const expected=reference.finish()
      const tx=open(active.host,active.lib,decode,restore(active.host,before),turn)
      for(const call of translated)tx.step(call)
      const actual=tx.finish()
      const after=dump(active.host,actual.session)
      assert.equal(after,dump(old.host,expected.session))
      assert.equal(actual.response,expected.response)
      assert.equal(actual.svg,expected.svg)
      rows.push({turn:+row.turn,before:hash(before),after:hash(after),response:hash(expected.response),svg:hash(expected.svg??'')})
    })
    assert(!result.failed,JSON.stringify(result.failed))
    console.log(JSON.stringify({session:group[0].session,source:group[0].source,rows}))
  }
}finally{await old.lib.close();await active.lib.close()}
