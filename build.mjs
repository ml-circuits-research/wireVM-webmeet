// Produce only the assets owned by WebMeet. The host keeps its readers, UI and comparison history.
import {mkdir,readFile,readdir,writeFile} from 'node:fs/promises'
import {join,resolve,dirname} from 'node:path'
import {createHash} from 'node:crypto'
import {asset,manifest,openModel} from './models/release.mjs'
import {applyProfile} from './wireVMTools/common/profile.mjs'
import {functionsFor} from './models/apiLLM/engine.mjs'
import {support} from './wireVMTools/index.mjs'

const source=import.meta.dirname
const hash=b=>createHash('sha256').update(b).digest('hex')

export async function build(dest){
  const files={}
  async function write(name,data){
    const path=join(dest,name)
    await mkdir(dirname(path),{recursive:true})
    await writeFile(path,data)
    files[name]=hash(data)
  }
  for(const dir of ['models/vss','models/apiLLM','wireVMTools']){
    for(const file of (await readdir(join(source,dir),{recursive:true})).sort()){
      if(!/\.(mjs|LICENSE)$/.test(file))continue
      const key=join(dir,file)
      await write(key,await readFile(join(source,key)))
    }
  }
  for(const name of Object.keys(manifest.files))await write('build/'+name,new Uint8Array(await asset(name)))
  const {runtime}=await openModel('wireVSS',{weights:false})
  const active=applyProfile(runtime)
  const apiTools=functionsFor(active).tools.slice(0,-1)
  const apiProfile=hash(JSON.stringify([apiTools,active.lib.effects,support.guidance]))
  const config={build:hash(JSON.stringify(files)).slice(0,16),modules:support.names,examples:support.examples(),emptyExamples:support.examples(true),apiProfile,apiCount:apiTools.length}
  await write('webmeet.mjs','export default '+JSON.stringify(config,null,2)+'\n')
  const release=config.build
  const description={release,files,active:manifest.active}
  await writeFile(join(dest,'webmeet.json'),JSON.stringify(description,null,2)+'\n')
  console.log('Built WebMeet',release,config.modules.join(', '),Object.keys(files).length,'files')
  return description
}
if(process.argv[1]===import.meta.filename)await build(resolve(process.argv[2]??join(source,'dist')))
