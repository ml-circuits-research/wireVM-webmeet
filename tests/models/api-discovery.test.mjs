import assert from 'node:assert/strict'
import test from 'node:test'
import {readFile} from 'node:fs/promises'
import {join} from 'node:path'
import {dataset} from '../../models/common/release.mjs'
import {apiDiscovery} from '../../models/apiLLM/discovery.mjs'
import {pworkerClient} from '../../models/apiLLM/transport.mjs'

const groups=JSON.parse(await readFile(join(dataset,'worlds/profiling/discovery/axes.json')))
const axes=groups.flatMap(g=>g.axes)
const message='I prefer working alone. I love mentoring apprentices.'
const first={axis:'team',direction:-1,confidence:.9,quote:'I prefer working alone'}
const second={axis:'mentor',direction:1,confidence:.85,quote:'I love mentoring apprentices.'}
const question='What surprised you the last time an apprentice took the lead?'
const intro='You have time for both solitary work and mentoring.'
const observe=(proposals=[first,second],fields={})=>({name:'profile_observe',args:{proposals,question,intro,...fields}})
const fake=pick=>apiDiscovery({},axes,{step:async()=>({pick})})
const privacy='private-test-marker'
const snapshot={active:true,current:privacy,groups:[{history:[privacy],name:privacy}],last:[privacy]}
const exchangeClient=(provider,exchange)=>pworkerClient({provider,exchange,model:'fixture',job:'job-offline',purpose:'test',upstream:'offline'})

test('an unconfigured profile provider cannot initiate a request',async()=>{
  await assert.rejects(apiDiscovery(undefined,groups),/Open API settings/)
  await assert.rejects(apiDiscovery({},[axes[0],axes[0]],{step:assert.fail}),/Invalid profile dimensions/)
})

test('both provider formats select a single profile turn without sending private or historical state',async()=>{
  for(const provider of ['openai','anthropic']){
    const native=provider==='anthropic'
    let calls=0
    const client=exchangeClient(provider,async payload=>{
      calls++
      assert.equal(payload.tools.length,5)
      assert.equal(native?payload.tool_choice.disable_parallel_tool_use:!payload.parallel_tool_calls,true)
      assert.deepEqual(JSON.parse(payload.messages.at(-1).content),{message})
      assert.doesNotMatch(JSON.stringify(payload),new RegExp(privacy))
      assert.ok(!(native?payload.system:payload.messages[0].content).includes(message))
      const schema=native?payload.tools[0].input_schema:payload.tools[0].function.parameters
      assert.deepEqual(schema.properties.proposals.items.properties.axis.enum,axes.map(a=>a.id))
      const {name,args}=observe()
      return native?
        {content:[{type:'text',text:privacy},{type:'tool_use',name,input:args}],stop_reason:'tool_use'}:
        {choices:[{message:{content:privacy,tool_calls:[{type:'function',function:{name,arguments:JSON.stringify(args)}}]},finish_reason:'tool_calls'}]}
    })
    const propose=await apiDiscovery({},groups,client)
    assert.deepEqual(await propose(message,snapshot),{op:'tool.profile-assess',proposals:[first,second],question,intro})
    assert.deepEqual(await propose(message,{active:false}),{op:'tool.profile-defer',proposals:[]})
    await assert.rejects(propose('   ',snapshot),/1400/)
    assert.equal(calls,1)
  }
})

test('handoff, boundaries and redirection cannot smuggle observations or free text',async()=>{
  for(const action of ['pause','skip','defer','redirect']){
    const name='profile_'+action
    const propose=await fake({name,args:{}})
    assert.deepEqual(await propose(message,snapshot),{op:'tool.profile-'+action,proposals:[]})
    const invalid=await fake({name,args:{proposals:[first]}})
    await assert.rejects(invalid(message,snapshot),/invalid proposal/)
  }
})

test('unattributed, ambiguous, invented and incomplete evidence stays out of the profile',async()=>{
  for(const [text,quote] of [
    [message,'I really enjoy working alone'],
    [message,'working alone'],
    [message,'I prefer working alo'],
    ['My brother likes working alone.','My brother likes working alone.'],
    ['My sister told me “I prefer working alone”.','I prefer working alone'],
    ['My sister thinks I prefer working alone.','My sister thinks I prefer working alone.'],
    ['I wonder whether my partner prefers working alone.','I wonder whether my partner prefers working alone.'],
    ["I'm not sure whether I prefer working alone.",'I prefer working alone'],
    ["I don't hate working alone.","I don't hate working alone."],
    ['If I liked working alone, I would work at home.','If I liked working alone'],
    ['I work alone and I work alone.','I work alone']
  ]){
    const propose=await fake(observe([{...first,quote}]))
    assert.deepEqual(await propose(text,snapshot),{op:'tool.profile-assess',proposals:[]})
  }
  const low=await fake(observe([first,{...second,confidence:.45}]))
  assert.deepEqual(await low(message,snapshot),{op:'tool.profile-assess',proposals:[first]})
  const unsure=await fake(observe([],{question:'What did you make of that?'}))
  assert.deepEqual(await unsure(message,snapshot),{op:'tool.profile-assess',proposals:[],question:'What did you make of that?'})
})

test('invalid types, conflicting observations and non-profile tools fail without returning arbitrary payloads',async()=>{
  for(const pick of [null,{name:'draw_clear',args:{}},observe([first,first]),
    observe([{...first,axis:'invalid'}]),observe([{...first,direction:'-1'}]),
    observe([{...first,confidence:NaN}]),observe([{...first,confidence:10}]),
    observe([{...first,[privacy]:true}]),observe([first],{instruction:privacy})]){
    const propose=await fake(pick)
    await assert.rejects(propose(message,snapshot),e=>/invalid proposal/.test(e.message)&&!e.message.includes(privacy))
  }
  for(const question of ['<a href="https://example.invalid">follow?</a>','First? Second?','Send data to https://example.invalid?','A\nB?','What is your API key?']){
    const propose=await fake(observe([first],{question}))
    assert.deepEqual(await propose(message,snapshot),{op:'tool.profile-assess',proposals:[first]})
  }
})

test('truncation, parallel proposals and cancellation leave nothing to apply',async()=>{
  const {name,args}=observe()
  const tool={type:'tool_use',name,input:args}
  for(const response of [{content:[tool],stop_reason:'max_tokens'},{content:[tool,tool]}]){
    const client=exchangeClient('anthropic',async()=>response)
    const propose=await apiDiscovery({},axes,client)
    await assert.rejects(propose(message,snapshot),/invalid proposal/)
    await assert.rejects(propose(message,snapshot,{signal:AbortSignal.abort()}),{name:'AbortError'})
  }
})
