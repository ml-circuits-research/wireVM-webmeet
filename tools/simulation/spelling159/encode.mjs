import {createInterface} from 'node:readline'
import {once} from 'node:events'
import {encode} from './appearance.mjs'

for await(const line of createInterface({input:process.stdin})){
  const rows=JSON.parse(line).map(encode)
  if(!process.stdout.write(JSON.stringify(rows)+'\n'))await once(process.stdout,'drain')
}
