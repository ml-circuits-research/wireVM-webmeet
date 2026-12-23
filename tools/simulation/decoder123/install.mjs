// Source-only preparation for a disposable sibling checkout. Never import this
// file into a browser build. The numerical decoder has no Node dependencies.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {existsSync,lstatSync,mkdirSync,readFileSync,realpathSync,renameSync,writeFileSync} from 'node:fs'
import {dirname,join,resolve} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'

const local=fileURLToPath(import.meta.url)
const original=realpathSync(resolve(dirname(local),'../../..'))
const modulePath='tools/simulation/decoder123/runtime.mjs'
const networkPath='models/common/network.mjs'
export const signature='96d7cbf59f23eacc80f0cd76a59061ffc93de8057ee8b67b4de7b46a61056fa3'
const sha=x=>createHash('sha256').update(x).digest('hex')
const fileHash=path=>sha(readFileSync(path))
const scoring=[
  'models/common/binding.mjs','models/common/tensors.mjs','models/common/source-features.mjs',
  'models/common/intents.mjs','wireVMTools/common/policy-contract.mjs',
  'tools/simulation/outcomes118/runtime.mjs'
]

function transform(code,original,replacement){
  const start=code.indexOf(original)
  assert(start>=0&&code.lastIndexOf(original)===start,'Expected one source anchor')
  return code.slice(0,start)+replacement+code.slice(start+original.length)
}

export function overlay(base,mode){
  assert(['audit','joint'].includes(mode),'Choose audit or joint explicitly')
  assert.equal(sha(base),signature,'Unsupported network source')
  // Preserve the exact operation head, argument query computation, learned
  // channels, prior and pre-existing traces. Only branch within its slots.
  let code=transform(base,`      const chosen=project?.ordered||sourceScores?[]:null
      const selected=argumentContext?[]:null
      config.slots[op].forEach((slot,i)=>{`,`      const usesChosen=!!(project?.ordered||sourceScores)
      const dependent=argumentContext==='prefix'||argumentContext==='previous'||!!outcome||
        metadata.argumentOrder==='linked'||metadata.argumentOrder==='counted'
      const domains=[]
      const decoded=decode123('${mode}',op,config.slots[op].length,dependent,(i,picked)=>{
        const selected=argumentContext?picked:null
        const chosen=usesChosen?picked:null`)
  code=transform(code,`        let at=-1,score=-Infinity
        const allowed={}
        if(beforePrior)beforePrior.push({})
        for(let j=0;j<keys.length-1;j++){
          if(!allowedPointer(config,op,i,rep.types,j)||intent&&i===0&&!intent.permitted(rep.types[j]))continue`,`        if(!domains[i]){
          const legal=[]
          for(let j=0;j<keys.length-1;j++){
            if(!allowedPointer(config,op,i,rep.types,j)||intent&&i===0&&!intent.permitted(rep.types[j]))continue
            legal.push(j)
          }
          domains[i]=legal
        }
        const addresses=domains[i]
        const conditional=new Float64Array(addresses.length)
        const before=beforePrior?new Float64Array(addresses.length):null
        let best=-1,score=-Infinity
        for(let k=0;k<addresses.length;k++){
          const j=addresses[k]`)
  code=transform(code,`          if(beforePrior)beforePrior[i][rep.handles[j]]=z/Math.sqrt(width)`,
    `          if(before)before[k]=z/Math.sqrt(width)`)
  code=transform(code,`          if(trace)allowed[rep.handles[j]]=z/Math.sqrt(width)
          if(z>score){score=z;at=j}
        }
        scores.push(allowed)
        if(at===-1){`,`          conditional[k]=z/Math.sqrt(width)
          if(z>score){score=z;best=k}
        }
        return {addresses,logits:conditional,best,before}
      })
      const chosen=usesChosen?decoded.addresses:null
      for(const [i,part] of decoded.rows.entries()){
        const slot=config.slots[op][i],at=decoded.addresses[i]
        const allowed={}
        if(beforePrior)beforePrior.push({})
        if(trace)for(const [k,j] of part.addresses.entries()){
          const handle=rep.handles[j]
          allowed[handle]=part.logits[k]
          if(beforePrior)beforePrior[i][handle]=part.before[k]
        }
        scores.push(allowed)
        if(at===undefined){`)
  code=transform(code,`        chosen?.push(at)
        selected?.push(at)
      })`,`      }`)
  return "import {decode as decode123} from '../../"+modulePath+"'\n"+code
}

function isolated(target,relative){
  const file=join(target,relative)
  for(let path=file;path!==target;path=dirname(path)){
    assert(!existsSync(path)||!lstatSync(path).isSymbolicLink(),'Refusing redirected snapshot path')
  }
  return file
}

export function install(path,mode){
  const target=realpathSync(path)
  assert.notEqual(target,original,'Never install inside the working checkout')
  const network=isolated(target,networkPath)
  const runtime=isolated(target,modulePath)
  const code=overlay(readFileSync(network,'utf8'),mode)
  const helper=readFileSync(join(original,modulePath))
  const modules=Object.fromEntries(scoring.map(f=>[f,fileHash(join(target,f))]))
  if(existsSync(runtime))assert.equal(fileHash(runtime),sha(helper),'Snapshot already has a different decoder')
  else{
    mkdirSync(dirname(runtime),{recursive:true})
    writeFileSync(runtime,helper,{flag:'wx'})
  }
  // Replacement by rename is safe even for a hardlinked disposable snapshot.
  const temporary=network+'.decoder123.new'
  writeFileSync(temporary,code,{flag:'wx'})
  assert.equal(fileHash(network),signature)
  renameSync(temporary,network)
  assert.equal(fileHash(network),sha(code))
  return {version:'decoder123.v1',mode,source:signature,network:sha(code),
    runtime:sha(helper),installer:fileHash(local),modules}
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  assert.equal(process.argv.length,4,'Expected an isolated wireVM-webmeet checkout and audit or joint')
  console.log(JSON.stringify(install(process.argv[2],process.argv[3])))
}
