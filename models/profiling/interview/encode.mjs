import {readFile,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {openModel} from '../../common/release.mjs'
import {sentences} from '../../common/training/translate.mjs'
import {features,inspectReply} from '../interview.mjs'
const out=process.argv[2]
const read=async name=>JSON.parse(await readFile(join(out,name+'.json')))
const rows=[...(await read('visitors')).flatMap(v=>v.turns),...await read('controls')]
for(const mode of ['toolVSS','wireVSS']){
  const {model,runtime}=await openModel(mode)
  try{
    const data=[]
    for(const r of rows){
      if(!r.syntax)throw Error('Missing reading '+r.input)
      const {syntax}=inspectReply(sentences(r.syntax),1)
      const {average,encoded}=features(model,syntax)
      data.push(Buffer.from(average.buffer),...encoded.map(x=>Buffer.from(x.buffer)))
    }
    await writeFile(join(out,mode+'.f32'),Buffer.concat(data),{flag:'wx'})
    console.log(mode,rows.length,data.length)
  }finally{await runtime.lib.close()}
}
