// Produce only the assets owned by WebMeet. The host keeps its readers, UI and comparison history.
import {mkdir,readFile,readdir,writeFile} from 'node:fs/promises'
import {join,resolve,dirname} from 'node:path'
import {createHash} from 'node:crypto'
import {asset,manifest,openModel,dataset} from './models/common/release.mjs'
import {applyProfile} from './wireVMTools/common/profile.mjs'
import {functionsFor} from './models/apiLLM/engine.mjs'
import {strategyNames} from './models/index.mjs'
import {unpack} from './models/common/archive.mjs'
import {support} from './wireVMTools/index.mjs'
import {checkLookupBook} from './tools/lookup-book.mjs'

const source=import.meta.dirname
const hash=b=>createHash('sha256').update(b).digest('hex')

export async function build(dest){
  await checkLookupBook()
  const files={}
  async function write(name,data){
    const path=join(dest,name)
    await mkdir(dirname(path),{recursive:true})
    await writeFile(path,data)
    files[name]=hash(data)
  }
  await write('models/index.mjs',await readFile(join(source,'models/index.mjs')))
  for(const dir of ['models/common',...strategyNames.map(name=>'models/'+name),'wireVMTools']){
    const paths=await readdir(join(source,dir),{recursive:dir==='wireVMTools'})
    for(const file of paths.sort()){
      if(!/\.(mjs|LICENSE)$/.test(file)||file==='release.mjs')continue
      const key=dir+'/'+file.replaceAll('\\','/')
      await write(key,await readFile(join(source,key)))
    }
  }
  const deployed={}
  for(const name of Object.keys(manifest.files)){
    if(Object.values(manifest.active).some(m=>name===m.name+'.zip'))continue
    await write('build/'+name,new Uint8Array(await asset(name)))
  }
  await write('models/common/assets/mention-tokens.json',await readFile(join(source,'models/common/assets/mention-tokens.json')))
  const discovery={}
  if(support.names.includes('profiling')){
    const model='models/profiling/',world='wireVMTools/profiling/discovery/'
    const assets={'build/kernels.wasm':files['build/kernels.wasm']}
    for(const file of ['interview.mjs','encoder.mjs','axes.mjs','terms.mjs','inference.mjs','policy.mjs','weights/NOTICE.md','weights/Apache-2.0.LICENSE']){
      await write(model+file,await readFile(join(source,model,file)))
    }
    for(const file of ['encoder.zip','ratings.json','semantics.json','terms-rvss.json','terms-brainvss.json']){
      const key=model+'weights/'+file
      await write(key,await readFile(join(source,key)))
      assets[key]=files[key]
    }
    const schema=world+'policy.json'
    await write(schema,await readFile(join(dataset,'schemas/profiling/discovery/policy.json')))
    assets[schema]=files[schema]
    const {policyConfig}=await import('./models/profiling/interview/policy-config.mjs')
    const settings='interview.json'
    await write('build/'+settings,JSON.stringify(policyConfig))
    const projection=model+'interview/adjacent.mjs'
    await write(projection,await readFile(join(source,projection)))
    const sourceMenu=manifest.active.toolVSS.roleOptions.sourceMenu
    discovery.joint={}
    for(const mode of ['toolVSS','wireVSS']){
      const context=mode==='wireVSS'?'copied':'sum'
      const path=join(source,'models',mode,'weights/candidates/joint-100',mode+'-joint100-'+context)
      const bytes=await readFile(path+'.zip')
      const training=JSON.parse(await readFile(path+'.json','utf8'))
      const header=(await unpack(Uint8Array.from(bytes).buffer)).get('manifest.json')
      const {arm,corpus,menu}=header.simulation
      const sha256=hash(bytes),name='twice-'+mode+'-'+sha256.slice(0,12)
      if(header.mode!==mode||header.variant!=='twice'||header.interview||header.context!==context||
          arm!=='frozen'||corpus!=='joint100'||menu!==header.dataset||training.sha256!==sha256)
        throw Error('Incompatible joint policy for '+mode)
      const positions=4096
      if(mode==='wireVSS'&&header.tensors['pos.weight'].shape[0]!==positions)throw Error('Position table mismatch')
      await write('build/'+name+'.zip',bytes)
      const joint={arm,settings,sourceMenu,positions,version:corpus}
      deployed[mode]={name,mode,arm:'typed',variant:header.variant,dataset:menu,joint,
        label:mode+' · '+corpus,bytes:bytes.length,sha256}
      discovery.joint[mode]={version:corpus,sha256,bytes:bytes.length,positions}
      for(const reader of ['rvss','brainvss']){
        const path='models/'+mode+'/weights/axes-'+reader+'.zip'
        const bytes=await readFile(join(source,path))
        const header=(await unpack(Uint8Array.from(bytes).buffer)).get('manifest.json')
        const terms=JSON.parse(await readFile(join(source,model,'weights/terms-'+reader+'.json')))
        if(header.mode!==mode||header.dataset!==terms.dataset||header.parent!==manifest.files[manifest.active[mode].name+'.zip'])
          throw Error('Inconsistent profile strategy '+mode+' '+reader)
        await write(path,bytes)
        assets[path]=files[path]
      }
      const key='models/'+mode+'/weights/discovery.zip'
      const raw=await readFile(join(source,key))
      const meta=(await unpack(Uint8Array.from(raw).buffer)).get('manifest.json')
      if(meta.mode!==mode||meta.dataset!==files[schema]||meta.semantics!==files[model+'weights/semantics.json']||
        meta.parent!==manifest.files[manifest.active[mode].name+'.zip'])throw Error('Retrain the '+mode+' profile policy')
      await write(key,raw)
      assets[key]=files[key]
    }
    for(const file of ['axes.json','prompts.json','links.json','reflections.json','frameworks.json']){
      const key=world+file
      await write(key,await readFile(join(dataset,'worlds/profiling/discovery',file)))
      assets[key]=files[key]
    }
    const semantics=JSON.parse(await readFile(join(dest,model,'weights/semantics.json')))
    if(semantics.groups!==assets[world+'axes.json'])throw Error('Retrain profile semantics after changing the axes')
    const groups=JSON.parse(await readFile(join(dest,world,'axes.json')))
    discovery.frameworks=JSON.parse(await readFile(join(dest,world,'frameworks.json')))
    discovery.profileAssets=assets
    discovery.profileGroups=groups.map(({id,name,summary,axes})=>({id,name,summary,
      axes:axes.map(({id,name,low})=>({id,name,low,score:null,history:[]}))}))
  }
  const {runtime}=await openModel('wireVSS',{weights:false})
  const active=applyProfile(runtime)
  const apiTools=functionsFor(active).tools.slice(0,-1)
  const apiProfile=hash(JSON.stringify([apiTools,active.lib.effects,support.guidance]))
  const config={...discovery,build:hash(JSON.stringify(files)).slice(0,16),modules:support.names,examples:support.examples(),emptyExamples:support.examples(true),apiProfile,apiCount:apiTools.length}
  await write('webmeet.mjs','export default '+JSON.stringify(config,null,2)+'\n')
  const release=config.build
  const description={release,files,active:deployed,joint:discovery.joint}
  await writeFile(join(dest,'webmeet.json'),JSON.stringify(description,null,2)+'\n')
  console.log('Built WebMeet',release,config.modules.join(', '),Object.keys(files).length,'files')
  return description
}
if(process.argv[1]===import.meta.filename)await build(resolve(process.argv[2]??join(source,'dist')))
