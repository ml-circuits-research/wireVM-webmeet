// Offline records. The reader process opens the source tape only.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync,existsSync,writeFileSync} from 'node:fs'
import {gunzipSync,gzipSync} from 'node:zlib'
import {fileURLToPath} from 'node:url'

export const here=fileURLToPath(new URL('.',import.meta.url))
export const sampleSha='20281631fde5b8722f458d2de5610bc14e84fc55b83fe425ac391a73b93d2eec'
export const panelSha='114e2093190340f3c5f7471fe7c7344700deab89a65aa09a9795978c1f095dba'
export const sha=b=>createHash('sha256').update(b).digest('hex')
export const digest=value=>sha(JSON.stringify(value))
export const line=data=>JSON.stringify(data)+'\n'

export function read(path,signature){
  const bytes=readFileSync(path)
  assert.equal(sha(bytes),signature,path)
  return bytes
}

export function open(tag){
  assert(/^[A-Za-z0-9]+$/.test(tag))
  const base=here+'../../../runs/preflight149/'+tag+'/'
  const panel=JSON.parse(read(base+'panel.json',panelSha))
  assert.equal(panel.sample,sampleSha)
  assert.equal(panel.size,107)
  return {base,panel}
}

export function save(path,bytes){
  const hash=sha(bytes)
  if(existsSync(path))read(path,hash)
  else writeFileSync(path,bytes,{flag:'wx'})
  return hash
}

export function archive(path,values){
  const raw=values.map(line).join(''),b=gzipSync(raw,{level:5})
  return {compressed:save(path,b),raw:sha(raw),bytes:b.length}
}

export function tape(path,meta,n){
  const buffer=read(path,meta.compressed)
  assert.equal(buffer.length,meta.bytes)
  const payload=gunzipSync(buffer)
  assert.equal(sha(payload),meta.raw)
  const lines=payload.toString('utf8').split('\n')
  assert.equal(lines.pop(),'')
  const values=lines.map(x=>JSON.parse(x))
  assert.equal(values.length,n)
  assert.equal(new Set(values.map(x=>x.rank)).size,n)
  return values
}
