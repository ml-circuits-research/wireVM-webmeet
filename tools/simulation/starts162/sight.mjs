// sight.mjs WEIGHTS.zip...: does the first decision depend on WHICH names are on the drawing?
// The same request, on boards of equal size, with and without the first name in it.
import {loadCandidate} from '../load.mjs'
import {configure} from '../shared93/variants.mjs'
import {aligned,close} from '../contrasts74/reader.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
import {request} from '../../../wireVMTools/common/inference.mjs'
import {initial,start} from '../../../wireVMTools/diagram/scene.mjs'
const names='Mail,Desk,Bakery,Night Market,invoice queue,Harbor,search index,Lighthouse,Print Shop,Pilot,ticket office,Orchard'.split(',')
const asks={'arrow':['Connect X to Y.','Draw an arrow from X to Y.','X leads to Y.','Point X at Y.'],
  'show/draw':['Draw X as a star.','Show X in blue.','Show X leading to Y with an arrow.','Draw X.']}
for(const file of process.argv.slice(2)){
  const {model,runtime}=await loadCandidate('wireVSS',file,undefined,undefined,{reusePrefix:false,circuits:false})
  await configure('place111',model,runtime)
  const T={}
  for(const kind in asks)for(const a of asks[kind])for(let i=0;i<names.length;i++){
    const X=names[i],Y=names[(i+5)%12],Z=[1,2,3].map(k=>names[(i+k)%12])
    const x=await aligned(a.replace('X',X).replace('Y',Y)),read=sentences(x.syntax,x.sourceOrder)
    for(const [board,labels] of [['blank',[]],['first name there',[X,Z[0],Z[1]]],['only others',Z]]){
      const tx=request(runtime,start(initial(labels.map(l=>[l,'grey']))),read)
      let op;try{op=(model.begin()(tx.enc)?.type??'STOP').replace(/^tool\.(draw-)?/,'')}catch{op='error'}
      const t=T[kind+' | '+board]??={};t[op]=(t[op]??0)+1
    }
  }
  console.log(file.split('/').at(-1));for(const k in T)console.log('  '+k.padEnd(30),JSON.stringify(T[k]))
  await model.close?.();await runtime.lib.close()
}
await close()
