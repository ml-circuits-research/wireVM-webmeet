import contract from './bulk/contract.mjs'
import {bulkRequest} from './bulk/provider.mjs'

export default {
  name:'diagram', label:'Diagram',
  owns:type=>type.startsWith('tool.draw-'),
  extensions:[{contract,wrap:bulkRequest}],
  emptyExamples:['Add a node named API.','Add a node named Cache.'],
  examples:['Connect Client to API.','Move Cache below API.'],
  guidance:'Help the user describe their process as a diagram. Ask about missing endpoints. Never substitute an unrelated edit. Use selections for sets. Deletions require consent.'
}
