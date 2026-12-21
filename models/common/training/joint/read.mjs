// Materialize the same SOP readings as the browser, with no interpretation
// of natural-language input in the trainer.
import {readFile,writeFile} from 'node:fs/promises'
import {Worker,isMainThread,workerData,parentPort} from 'node:worker_threads'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
const root=resolve(import.meta.dirname,'../../../../../')
const site=pathToFileURL(resolve(process.env.NLU_DEMO??root+'/nlu-demo','docs/build')+'/')
if(!isMainThread){
  globalThis.fetch=async url=>new Response(await readFile(url))
  const {reader,group}=workerData
  const nlu=await import(new URL('nlu/soplang-nlu.mjs',site))
  const bytes=Uint8Array.from(await readFile(new URL('nlu/'+reader+'.zip',site))).buffer
  const engine=await nlu.createReader({strategy:nlu[reader],readings:1,...(reader==='rvss'?{modelUrl:bytes}:{modelURL:bytes})})
  const out=[]
  try{
    for(const row of group){
      let sop
      try{sop=(await engine.propose(row.text)).candidates[0]?.sop}catch{}
      out.push({...row,[reader]:sop??null})
    }
    parentPort.postMessage(out)
  }finally{await engine.close()}
}else{
  const [file,reader,output]=process.argv.slice(2)
  const data=(await readFile(file,'utf8')).trim().split('\n').map(JSON.parse)
  const n=Number(process.env.JOBS??6)
  const parts=await Promise.all(Array.from({length:n},(_,id)=>new Promise((res,rej)=>{
    const group=data.slice(Math.floor(data.length*id/n),Math.floor(data.length*(id+1)/n))
    const worker=new Worker(new URL(import.meta.url),{workerData:{group,reader}})
    worker.on('error',rej).once('message',res)
  })))
  const rows=parts.flat()
  await writeFile(output,rows.map(r=>JSON.stringify(r)).join('\n')+'\n')
  console.log(file,reader,rows.length,rows.filter(r=>r[reader]).length)
}
