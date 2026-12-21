import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {checkLinks,checkEffect} from '../../wireVMTools/common/tool-contract.mjs'
import {wire,ref,atom,str} from '../../wireVMTools/common/wires.mjs'

test('a board ID cannot masquerade as a syntax member or the source of a pronoun',()=>{
  const source=JSON.parse(readFileSync(new URL('../common/observations.fixture.json',import.meta.url)))[2]
  const name=source.sentences[0].find(w=>w.slots.some(([,t,v])=>t==='str'&&v==='their'))
  const node=wire('n','draw.node',str('id','n'),str('label','their'))
  const call=wire('t','tool.dialog-resolve',ref('mention','n'))
  const turn=wire('u','channel.turn',atom('speaker','user'),ref('member','n'))
  const forged=wire('v','vm.value',str('text','their'),ref('source','n'))
  const good=wire('g','vm.value',str('text','their'),ref('source',name.id))
  const mem=new Map([name,node,call,turn,forged,good].map(w=>[w.id,w]))
  checkLinks([name,good],mem)
  for(const w of [turn,forged])assert.throws(()=>checkLinks([w],mem),/Bad reference/)
  assert.throws(()=>checkEffect([call],mem),/Bad reference/)
})
