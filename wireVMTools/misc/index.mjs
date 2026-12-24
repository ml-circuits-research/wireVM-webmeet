import {replyFromCatalog} from './reply.mjs'
import {acknowledgement} from './acknowledge.mjs'

export default {
  name:'misc', label:'Other',
  owns:type=>type==='tool.dialog-reply',
  install(host){host.catalogReply=replyFromCatalog;host.acknowledge=acknowledgement},
  examples:['Good morning.'],
  guidance:'Use catalogue replies for social turns.'
}
