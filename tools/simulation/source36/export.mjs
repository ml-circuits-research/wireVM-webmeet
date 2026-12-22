// Compute training features using the same numeric implementation as the portable archive.
import {createInterface} from 'node:readline'
import {sourceFeatures} from '../../../models/common/source-features.mjs'
for await(const line of createInterface({input:process.stdin})){
 const {types,edges,start,end,kind,calls}=JSON.parse(line)
 const get=sourceFeatures(types,edges,start,end,kind)
 const used=[]
 for(const {slots,args} of calls){
   for(const {ids,role} of slots){
     for(const j of ids){
       const x=get(j,used,role)
       process.stdout.write(Buffer.from(x.buffer))
     }
   }
   used.push(...args)
 }
}
