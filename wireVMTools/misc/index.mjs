import {replyFromCatalog} from './reply.mjs'

export default {
  name:'misc', label:'Other',
  owns:type=>type==='tool.dialog-reply',
  install(host){host.catalogReply=replyFromCatalog},
  examples:['Good morning.'],
  guidance:'Use catalogue replies for social turns.'
}
