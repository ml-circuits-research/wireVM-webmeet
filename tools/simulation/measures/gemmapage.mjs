// gemmapage.mjs SITE_DOCS [message...]: the chat with toolLLM in headless Chromium: start time, time a message, errors, memory.
import {readFile} from 'node:fs/promises'
import {resolve,extname} from 'node:path'
import {pathToFileURL} from 'node:url'
const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_PATH))
const siteDir=resolve(process.argv[2]),url='https://ml-circuits-research.github.io/nlu-demo/',says=process.argv.slice(3)
const browser=await chromium.launch({executablePath:'/usr/bin/chromium',headless:true})
const mime={'.mjs':'text/javascript','.json':'application/json','.wasm':'application/wasm','.html':'text/html','.css':'text/css'}
const page=await (await browser.newContext({viewport:{width:1280,height:900}})).newPage(),errors=[]
page.on('pageerror',e=>errors.push(String(e).slice(0,200)))
await page.route(url+'**',async route=>{
  let name=decodeURIComponent(new URL(route.request().url()).pathname.slice(new URL(url).pathname.length));if(!name||name.endsWith('/'))name+='index.html'
  await route.fulfill({body:await readFile(resolve(siteDir,name)),contentType:mime[extname(name)]??'application/octet-stream'}).catch(()=>{})
})
await page.goto(url+'guide.html')
await page.evaluate(()=>localStorage.setItem('circuit-chat.preferences',JSON.stringify({...JSON.parse(localStorage.getItem('circuit-chat.preferences')??'{}'),mode:'toolLLM'})))
let t=Date.now()
await page.goto(url+'?sample=1')
page.on('console',m=>console.log('console',m.text().slice(0,200)));let was='';const watch=setInterval(async()=>{const now=await page.evaluate(()=>[...document.querySelectorAll('[role=status],#status,.status,#stage')].map(e=>e.innerText).join(' | ')+' | '+document.getElementById('message').placeholder).catch(()=>'');if(now!==was)console.log(Date.now()-t,was=now)},500)
await page.waitForFunction(()=>!document.getElementById('message').readOnly,null,{timeout:50000}).catch(async()=>{console.log('NOT READY',(await page.innerText('body')).slice(0,700),errors);process.exit(1)});clearInterval(watch)
console.log('ready after',Date.now()-t,'ms')
for(const say of says.length?says:['Make Client red.','Undo that.']){
  t=Date.now();const n=await page.locator('#log .reply').count()
  await page.fill('#message',say);await page.click('#send')
  await page.waitForFunction(n=>document.querySelectorAll('#log .reply').length>n&&!document.getElementById('message').readOnly,n,{timeout:60000}).catch(()=>{})
  console.log(Date.now()-t,'ms',say,'->',(await page.locator('#log .reply').last().innerText()).replace(/\n+/g,' / ').slice(0,300))
}
console.log('errors',JSON.stringify(errors))
await browser.close()
