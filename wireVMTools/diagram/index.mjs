import contract from './bulk/contract.mjs'
import {bulkRequest} from './bulk/provider.mjs'

export default {
  name:'diagram', label:'Diagram',
  owns:type=>type.startsWith('tool.draw-'),
  extensions:[{contract,wrap:bulkRequest}],
  emptyExamples:['Draw a diagram where Web sends requests to API. API connects to Search and Storage.','Draw a flow from Draft to Review to Publish.'],
  examples:['Connect Client to API.','Move Cache below API.'],
  guidance:'Help the user describe their process as a diagram. Ask about missing endpoints. Never substitute an unrelated edit. Use selections for sets. Deletions require consent.'
}
