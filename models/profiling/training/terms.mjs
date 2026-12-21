// Estimate which syntax literals discriminate one topic from the other 53.
// Nothing in the chat or test folder is visible here.
import {readFile,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import {dataset} from '../../common/release.mjs'
import {stems} from '../terms.mjs'
import {parse} from '../../../wireVMTools/common/parser.mjs'
import {reading} from '../../../wireVMTools/common/wires.mjs'
const base=join(dataset,'datasets/profiling/discovery/axes')
const read=async path=>readFile(join(base,path),'utf8')
const training=await read((process.argv[2]??'v1')+'/train.jsonl')
const rows=training.trim().split('\n').map(JSON.parse)
const digest=createHash('sha256').update(training).digest('hex')
for(const reader of ['rvss','brainvss']){
  const counts=new Map(),anchors=new Map()
  for(const example of rows){
    if(!example[reader])continue
    const inputs=reading(s=>parse(s,{ordered:true}).map(w=>({...w,slots:w.slots??[]})),example[reader])
    // Short, single-concept training examples define the poles. Downweight
    // repeated situations so that incidental nouns do not become leadership etc.
    const tokens=stems(inputs)
    const keys=tokens.filter(k=>!['like','prefer','enjoy','lov','love'].includes(k))
    const anchor=example.source==='training'&&keys.length===1
    for(const w of tokens){
      if(anchor&&keys[0]===w){
        const map=anchors.get(w)??new Map()
        for(const [label,value] of Object.entries(example.signals))map.set(label,value)
        anchors.set(w,map)
      }
      if(!counts.has(w))counts.set(w,new Map())
      const df=counts.get(w)
      const labels=Object.entries(example.signals)
      for(const [label,value] of labels.length?labels:[['',0]]){
        const v=df.get(label)??[0,0]
        v[0]+=example.source==='sentiment'?.15:1
        if(example.source!=='sentiment')v[1]+=value
        df.set(label,v)
      }
    }
  }
  const terms={}
  for(const [word,df] of counts){
    const explicit=anchors.get(word)
    if(explicit?.size&&explicit.size<=3&&df.size<=16){
      terms[word]=[...explicit].map(([id,sign])=>[id,explicit.size===1?1.7:1.05,sign])
      continue
    }
    if(df.size>7)continue
    const n=[...df.values()].reduce((s,[v])=>s+v,0)
    const values=[]
    for(const [label,[count,sign]] of df){
      if(!label||count/n<.31||count<1.7)continue
      const weight=Math.min(1.75,Math.log1p(count)*(.6+.4*count/n))*Math.sqrt(count/n)
      values.push([label,Number(weight.toFixed(4)),Math.sign(sign)])
    }
    if(values.length)terms[word]=values
  }
  await writeFile(process.env.AXES_OUT?join(process.env.AXES_OUT,'terms-'+reader+'.json'):new URL('../weights/terms-'+reader+'.json',import.meta.url),JSON.stringify({dataset:digest,terms})+'\n')
}
