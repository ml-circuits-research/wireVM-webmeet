// Requests written before any model output was seen. Expected results are read
// only by the scorer. Developer-visible from now on, never sealed evidence.
const c=(group,text,nodes,edges)=>({group,text,nodes,edges:edges.map(e=>e.split('>'))})
export const cases=[
 // one clause, two new nodes
 c('pair','Connect Billing to Ledger.',['Billing','Ledger'],['Billing>Ledger']),
 c('pair','Draw an arrow from Gateway to Orders.',['Gateway','Orders'],['Gateway>Orders']),
 c('pair','Parser -> Compiler',['Parser','Compiler'],['Parser>Compiler']),
 c('pair','The scheduler sends jobs to the worker.',['scheduler','worker'],['scheduler>worker']),
 c('pair','Add Sensor and Hub and link Sensor to Hub.',['Sensor','Hub'],['Sensor>Hub']),
 c('pair','Create a box called Intake with an arrow to a box called Triage.',['Intake','Triage'],['Intake>Triage']),
 c('pair','I need two boxes, Editor and Printer, with an arrow from Editor to Printer.',['Editor','Printer'],['Editor>Printer']),
 c('pair','Make a node named Camera pointing to a node named Recorder.',['Camera','Recorder'],['Camera>Recorder']),
 // one clause or symbol chain, three or more nodes
 c('chain','Intake -> Triage -> Ward',['Intake','Triage','Ward'],['Intake>Triage','Triage>Ward']),
 c('chain','Draw a chain from Seed to Sprout to Bloom to Harvest.',['Seed','Sprout','Bloom','Harvest'],['Seed>Sprout','Sprout>Bloom','Bloom>Harvest']),
 c('chain','Connect Mixer to Oven and Oven to Packer.',['Mixer','Oven','Packer'],['Mixer>Oven','Oven>Packer']),
 c('chain','Draw arrows from Router to Printer and from Router to Laptop.',['Router','Printer','Laptop'],['Router>Printer','Router>Laptop']),
 c('chain','Connect Hub to Lamp, Fan and Heater.',['Hub','Lamp','Fan','Heater'],['Hub>Lamp','Hub>Fan','Hub>Heater']),
 c('chain','Add Browser, Proxy and Server and connect them in that order.',['Browser','Proxy','Server'],['Browser>Proxy','Proxy>Server']),
 // separate clauses or sentences, second one reuses a node
 c('sentences','Billing sends invoices to Ledger. Ledger sends reports to Audit.',['Billing','Ledger','Audit'],['Billing>Ledger','Ledger>Audit']),
 c('sentences','Connect Tank to Pump. Connect Pump to Valve.',['Tank','Pump','Valve'],['Tank>Pump','Pump>Valve']),
 c('sentences','Draw an arrow from Draft to Review. Then draw an arrow from Review to Publish.',['Draft','Review','Publish'],['Draft>Review','Review>Publish']),
 c('sentences','Add a box called Router. Connect it to a box called Switch.',['Router','Switch'],['Router>Switch']),
 c('sentences','Create a node named Library. Create a node named Reader. Draw an arrow from Library to Reader.',['Library','Reader'],['Library>Reader']),
 c('sentences','Draw Kitchen and Table. Kitchen points to Table.',['Kitchen','Table'],['Kitchen>Table']),
 c('sentences','Add Player. Add Score. Connect Player to Score.',['Player','Score'],['Player>Score']),
 c('sentences','The browser calls the gateway. The gateway calls the database.',['browser','gateway','database'],['browser>gateway','gateway>database']),
 c('sentences','Make a box called Quarry and draw an arrow from it to a box called Mill.',['Quarry','Mill'],['Quarry>Mill']),
 c('sentences','Draw a box for Orders, then point it at a box for Shipping.',['Orders','Shipping'],['Orders>Shipping']),
 // all nodes first, then arrows
 c('listed','Create nodes Alpha, Beta and Gamma. Connect Alpha to Beta and Beta to Gamma.',['Alpha','Beta','Gamma'],['Alpha>Beta','Beta>Gamma']),
 c('listed','I want three boxes: Farm, Truck and Market. Draw arrows from Farm to Truck and from Truck to Market.',['Farm','Truck','Market'],['Farm>Truck','Truck>Market']),
 c('listed','Add Teacher, Student and Exam. The teacher writes the exam. The student takes the exam.',['Teacher','Student','Exam'],['Teacher>Exam','Student>Exam']),
 c('listed','Draw Client, Broker and Store. Client goes to Broker. Broker goes to Store.',['Client','Broker','Store'],['Client>Broker','Broker>Store']),
 // described process
 c('process','Rain fills the river, and the river feeds the lake.',['Rain','river','lake'],['Rain>river','river>lake']),
 c('process','Draw a flow where Signup leads to Verify and Verify leads to Welcome.',['Signup','Verify','Welcome'],['Signup>Verify','Verify>Welcome']),
 c('process','Show how Payment triggers Shipping and Shipping triggers Email.',['Payment','Shipping','Email'],['Payment>Shipping','Shipping>Email']),
 c('process','Requests enter through Proxy, which forwards them to Auth.',['Proxy','Auth'],['Proxy>Auth']),
 // nodes only, a correct answer has no arrow
 c('nodes','Add a box called Router.',['Router'],[]),
 c('nodes','Create nodes named Alpha and Beta.',['Alpha','Beta'],[]),
 c('nodes','Add Sun, Moon and Star.',['Sun','Moon','Star'],[]),
 c('nodes','Create a node named Library. Create a node named Reader.',['Library','Reader'],[]),
 c('nodes','Draw four boxes: North, South, East and West.',['North','South','East','West'],[]),
 c('nodes','Add Player. Add Score. Add Timer.',['Player','Score','Timer'],[]),
 c('nodes','I need a Kitchen node and a Table node.',['Kitchen','Table'],[]),
 c('nodes','Make a red box called Alarm.',['Alarm'],[])
].map((x,i)=>({id:'r'+String(i).padStart(2,'0'),...x}))
