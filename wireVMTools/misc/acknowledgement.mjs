// Explicit opt-in for joint policies trained on remarks. Only the existing
// acknowledgement choice is available. The model still supplies both slots.
import {replyFromCatalog} from './reply.mjs'
import {registry} from '../common/registry.mjs'
import diagram from '../diagram/index.mjs'
import profiling from '../profiling/index.mjs'
import knowledge from '../knowledge/index.mjs'

const acknowledgement={
  name:'acknowledgement',
  owns:type=>type==='tool.dialog-reply',
  install(host){
    host.catalogReply=step=>{
      if(step.args.choice!=='speech.ack'||step.args.source!=='user')
        throw Error('Only a direct acknowledgement is enabled')
      return replyFromCatalog(step)
    }
  }
}
export const withAcknowledgement=registry([diagram,profiling,knowledge,acknowledgement])
