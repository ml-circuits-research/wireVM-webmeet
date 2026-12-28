// The courtesy choices of the reply tool. Mechanics of the tool only: which choice is given is the policy's, and none of
// its decisions is exercised here. An archive taught the acknowledgement alone keeps it alone (withAcknowledgement).
import test from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {openModel} from '../../models/common/release.mjs'
import {withAcknowledgement,withCourtesy} from '../../wireVMTools/misc/acknowledgement.mjs'
import {courtesy,alone} from '../../wireVMTools/misc/courtesy.mjs'
import book from '../../wireVMTools/misc/courtesy-book.mjs'
import {applyProfile} from '../../wireVMTools/common/profile.mjs'
import {expandedRequest} from '../../wireVMTools/common/request.mjs'
import {initial,start} from '../../wireVMTools/diagram/scene.mjs'
import {wire,str,atom,ref} from '../../wireVMTools/common/wires.mjs'

const fragment=(...words)=>{
  const rows=[wire('c','syntax.clause',atom('form','fragment'),...words.map(w=>str('discourse',w)))]
  rows.sourceOrder=words.map(value=>({value,wires:['c']}))
  return rows
}
const order=()=>{
  const rows=[wire('n','syntax.nominal',str('head','Kiln')),wire('v','syntax.clause',atom('form','imperative'),str('verb','add'),ref('complement','n'))]
  rows.sourceOrder=[{value:'add',wires:['v']},{value:'Kiln',wires:['n']}]
  return rows
}

test('a courtesy alone is worded warmly, beside a request in a few words, the whole message where it was cut',()=>{
  assert.equal(alone([fragment('Thanks')]),true)
  assert.equal(alone([fragment('Hi'),order()]),false)
  const part=Object.assign([fragment('Hi')],{completeReading:[fragment('Hi'),order()]})
  assert.equal(alone(part),false)
  assert(book.greet.alone.wording.includes(courtesy('greet',{},[fragment('Hello','hello')]).wording))
  assert(book.greet.beside.wording.includes(courtesy('greet',{},part).wording))
})
test('no wording of a list comes twice before all have come once, and a reading goes with each',()=>{
  let story={}
  const said=[]
  for(let i=0;i<book.thanks.alone.wording.length;i++){
    const r=courtesy('thanks',story,[fragment('Cheers')]);story=r.story;said.push(r.wording)
    assert.equal(r.reading,book.thanks.alone.reading[book.thanks.alone.wording.indexOf(r.wording)])
  }
  assert.equal(new Set(said).size,said.length)
  assert.equal(story.courtesy.count,said.length)
})
test('only an archive taught the courtesies may give them; the acknowledgement is the same with both',async()=>{
  const reply=async(tools,choice)=>{
    const {runtime}=await openModel('wireVSS',{weights:false,tools})
    try{
      runtime.host.variedReplies=true
      const tx=expandedRequest(applyProfile(runtime),start(initial([])),[fragment('Hello')],'')
      await tx.step({type:'tool.dialog-reply',args:{choice,source:'user'}})
      return tx.finish().response
    }finally{await runtime.lib.close()}
  }
  await assert.rejects(reply(withAcknowledgement,'speech.greet'),/Only a direct acknowledgement/)
  assert(book.greet.alone.wording.includes(await reply(withCourtesy,'speech.greet')))
  assert.equal(await reply(withCourtesy,'speech.ack'),await reply(withAcknowledgement,'speech.ack'))
  await assert.rejects(reply(withCourtesy,'speech.self-age'),/Only an acknowledgement or a courtesy/)
})
test('the twenty conversations of the courtesy operations are well formed for the builder',()=>{
  const out=execFileSync('node',['tools/simulation/starts162/check.mjs','tests/simulation/courtesy.jsonl'],{cwd:new URL('../..',import.meta.url),encoding:'utf8'})
  assert.match(out,/conversations: 20,\s+problems: 0/)
})
