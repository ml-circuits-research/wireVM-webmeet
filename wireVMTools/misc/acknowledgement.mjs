// Explicit opt-in for joint policies trained on remarks. withAcknowledgement: only the acknowledgement choice, as
// every archive up to 28 December 2026 was taught; the model still supplies both slots. withCourtesy: also the
// courtesy choices of the catalogue (courtesy.mjs), for an archive whose simulation says courtesy
// (tools/simulation/load.mjs) and for the builder of its rows. The acknowledgement is worded the same by both.
import {replyFromCatalog,courtesyReply} from './reply.mjs'
import {acknowledgement as worded} from './acknowledge.mjs'
import {courtesyGroups} from './courtesy.mjs'
import {registry} from '../common/registry.mjs'
import {get} from '../common/wires.mjs'
import diagram from '../diagram/index.mjs'
import profiling from '../profiling/index.mjs'
import knowledge from '../knowledge/index.mjs'

const opted=courteous=>({
  name:'acknowledgement',
  owns:type=>type==='tool.dialog-reply',
  install(host){
    // Another tool that only has to say it has heard, the sketch with nothing new to draw, asks here for the words.
    host.acknowledge=worded
    host.catalogReply=step=>{
      if(step.args.source==='user'&&step.args.choice==='speech.ack')return replyFromCatalog(step)
      if(courteous&&step.args.source==='user'&&courtesyGroups.includes(get(step.mem.get(step.args.choice),'group')))return courtesyReply(step)
      throw Error(courteous?'Only an acknowledgement or a courtesy is enabled':'Only a direct acknowledgement is enabled')
    }
  }
})
export const withAcknowledgement=registry([diagram,profiling,knowledge,opted(false)])
export const withCourtesy=registry([diagram,profiling,knowledge,opted(true)])
