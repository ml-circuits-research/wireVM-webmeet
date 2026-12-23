// Read-only JSON envelope checks for otherwise lost writer packets.
// No editor, reader or policy is loaded. No message is inferred or rewritten.
import assert from 'node:assert/strict'
import {existsSync,readFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {gunzipSync} from 'node:zlib'
import {file,digest} from '../backward31/core.mjs'
import {checksum} from '../pairs96/verify.mjs'
import {registry,top} from './submitted.mjs'
import {where} from './unsent.mjs'
import {recovery as firstVersion} from './repair.mjs'

export function envelope(raw){
  let i=0
  const patches=[],literals=[],items=[]
  const skip=()=>{while(i<raw.length&&' \r\n\t'.includes(raw[i]))i++}
  function token(t){
    skip()
    assert(raw.startsWith(t,i),'Unrecognized JSON structure at '+i)
    i+=t.length
  }
  const offset=k=>Buffer.byteLength(raw.slice(0,k))
  token('{');token('"messages"');token(':');token('[')
  for(let key=0;key<100;key++){
    if(key)token(',')
    token('{');token('"key"');token(':');token(String(key));token(',');token('"say"');skip()
    // Only at the verified separator immediately after a complete "say" key.
    if(raw.startsWith('>',i)&&!raw.startsWith('>"',i)){
      // One opening delimiter and an inert, literal trailing annotation.
      // Reject any payload to which that annotation could apply. Never
      // evaluate a writer expression or include it in a training message.
      const start=i+1,suffix='".replace(">","")'
      const end=raw.indexOf(suffix,start)
      assert(end>start&&raw[end+suffix.length]==='}')
      const body=raw.slice(start,end)
      assert(!body.includes('>')&&!body.includes('"')&&!body.includes('\\')&&body.trim())
      assert.equal(JSON.parse('"'+body+'"'),body)
      patches.push({index:i,offset:offset(i),from:'>',to:':"'})
      patches.push({index:end+1,offset:offset(end+1),from:suffix.slice(1),to:''})
      items.push({key,say:body})
      literals.push({key,offset:offset(start),bytes:Buffer.byteLength(body),sha256:checksum(body),bare:true})
      i=end+suffix.length
      token('}')
      continue
    }else if(raw.startsWith('>":',i)){
      patches.push({index:i,offset:offset(i),from:'>"',to:''})
      i+=2
      token(':')
    }else if(raw.startsWith('>"',i)){
      patches.push({index:i,offset:offset(i),from:'>',to:':'})
      i++
      skip()
    }else token(':')
    skip()
    const begin=i
    assert.equal(raw[i++],'"')
    while(i<raw.length&&raw[i]!=='"')i+=raw[i]==='\\'?2:1
    assert.equal(raw[i++],'"')
    const quoted=raw.slice(begin,i)
    const say=JSON.parse(quoted)
    assert(typeof say==='string'&&say.trim())
    items.push({key,say})
    literals.push({key,offset:offset(begin),bytes:Buffer.byteLength(quoted),sha256:checksum(quoted)})
    token('}')
  }
  token(']');token('}');skip()
  assert.equal(i,raw.length)
  assert(patches.length>0,'No supported JSON defect')
  let fixed=raw
  for(const change of [...patches].reverse()){
    const {index,from,to}=change
    assert.equal(fixed.slice(index,index+from.length),from)
    fixed=fixed.slice(0,index)+to+fixed.slice(index+from.length)
  }
  assert.deepEqual(JSON.parse(fixed),{messages:items})
  const source=Buffer.from(raw)
  for(const {key,offset:start,bytes,sha256,bare} of literals){
    const literal=source.subarray(start,start+bytes)
    assert.equal(checksum(literal),sha256)
    assert.equal(bare?literal.toString():JSON.parse(literal),items[key].say)
    assert(patches.every(p=>p.offset+p.from.length<=start||p.offset>=start+bytes))
  }
  let restored=fixed
  for(const {index,from,to} of patches)
    restored=restored.slice(0,index)+from+restored.slice(index+to.length)
  assert.equal(restored,raw)
  return {items,evidence:{method:'paths100-json-envelope-v2',raw:checksum(raw),derived:checksum(fixed),patches,literals}}
}

export function recovery(packet){
  const previous=firstVersion(packet)
  if(previous)return previous
  if(!packet||packet.items.length)return null
  const path=file(top+'replay/part-'+packet.part)
  if(!existsSync(path+'.json'))return null
  const header=readFileSync(path+'.json')
  const prior=JSON.parse(header)
  const {items,...metadata}=packet
  for(const [k,v] of Object.entries(metadata))assert.deepEqual(prior[k],v,k)
  const gz=readFileSync(path+'.jsonl.gz'),decoded=gunzipSync(gz)
  assert.equal(checksum(gz),prior.compressed)
  assert.equal(checksum(decoded),prior.raw)
  assert.deepEqual(prior.counts,{whole:0,pieces:0,boundaries:0})
  assert.deepEqual(prior.errors,{'Missing authored message':100})
  const raw=readFileSync(file(where(packet.campaign)+'part-'+packet.writerPart+'.jsonl'))
  const receipt=JSON.parse(raw)
  assert.equal(checksum(raw),packet.file)
  assert.equal(digest(receipt),packet.sourceHash)
  const lines=decoded.toString().trimEnd().split('\n').map(JSON.parse)
  assert.equal(lines.length,100)
  assert.deepEqual(lines.map(x=>x.id),receipt.ids)
  assert(lines.every(x=>!x.say&&!Object.values(x.verified).some(Boolean)&&x.error==='Missing authored message'))
  if(receipt.code!==0||receipt.num_turns!==1||receipt.subtype!=='success'||!receipt.raw||
     !receipt.model?.includes(packet.campaign.split('paths100')[0]))return null
  let result
  try{result=envelope(receipt.raw)}catch{return null}
  const original={header:checksum(header),compressed:prior.compressed,raw:prior.raw,receipt:packet.file}
  return {items:result.items,recovery:{original,...result.evidence},tools:prior.tools}
}

if(process.argv[1]&&resolve(process.argv[1])===import.meta.filename){
  const {receipt}=registry()
  if(process.argv[2]==='--ready'||process.argv[2]==='--status'){
    const ready=[],unresolved=[],recovered=[]
    for(let i=0;i<100;i++){
      const packet=receipt(i)
      if(!packet||packet.items.length||!existsSync(file(top+'replay/part-'+i+'.json')))continue
      if(!recovery(packet))unresolved.push(i)
      else if(existsSync(file(top+'recovered/part-'+i+'.json')))recovered.push(i)
      else ready.push(i)
    }
    if(process.argv[2]==='--status')console.log({ready,recovered,unresolved})
    else console.log(ready.join(' '))
  }else for(const part of process.argv.slice(2).map(Number)){
    const result=recovery(receipt(part))
    console.log(JSON.stringify({part,...result}))
  }
}
