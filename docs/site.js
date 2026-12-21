const {operations,modules}=webmeetCatalog
const byId=id=>document.getElementById(id)
const repo='https://github.com/ml-circuits-research/'
function source(path,project='wireVM-webmeet'){
  return repo+project+(path.endsWith('/')?'/tree/main/':'/blob/main/')+path
}
for(const link of document.querySelectorAll('[data-source]'))link.href=source(link.dataset.source)
for(const link of document.querySelectorAll('[data-data]'))link.href=source(link.dataset.data+'/','sop-llm-dataset')
const text=globalThis.webmeetText[document.documentElement.lang]
const {titles,scopes}=text
for(const t of operations){
  const key=t.name.slice(5)
  t.description=text.descriptions[key]
  t.searchTerms=Object.values(globalThis.webmeetText).flatMap(locale=>[
    locale.descriptions[key],...t.writes.map(w=>locale.scopes[w]??w)
  ])
}
const escapeHTML=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const tag=(name,text)=>'<span class="tag '+name+'">'+escapeHTML(text)+'</span>'
const moduleField=byId('moduleFilter'),query=byId('query'),mode=byId('mode')
const order=Object.keys(titles)
modules.sort((a,b)=>order.indexOf(a.name)-order.indexOf(b.name))
for(const mod of modules){
  const {name,enabled,examples}=mod
  const [title,summary]=titles[name]??[name,'']
  const count=operations.filter(t=>t.module===name).length
  moduleField.add(new Option(name,name))
  const card=document.createElement('a')
  card.className='card'
  card.href='#module-'+name
  card.innerHTML=tag(name,name)+'<b>'+escapeHTML(title)+'</b><p>'+escapeHTML(summary)+'</p>'+
    (examples?.length?'<q lang="en">'+escapeHTML(examples[0])+'</q>':'')+
    '<span class="see">'+count+' '+(count===1?text.one:text.many)+(enabled?'':' · '+text.off)+' ↗</span>'
  byId('modules').append(card)
}
const active=operations.filter(t=>t.enabled)
const local=active.filter(t=>t.local)
const counts={all:operations.length,active:active.length,local:local.length,extra:active.length-local.length}
byId('totals').textContent=text.total.replace(/\{(\w+)\}/g,(_,key)=>counts[key])
const normalize=s=>s.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'')
const matches={local:t=>t.local&&t.enabled,api:t=>t.enabled,only:t=>!t.local&&t.enabled,off:t=>!t.enabled}
const available=t=>!t.enabled?text.off:t.local?text.both:text.api
const sorted=operations.sort((a,b)=>order.indexOf(a.module)-order.indexOf(b.module)||a.name.localeCompare(b.name))
const perPage=8
let page=0
const chip=x=>'<code>'+escapeHTML(x)+'</code>'
const list=items=>items.length?items.map(chip).join(' '):text.none
function row(t){
  const details=document.createElement('details')
  details.id=t.name
  const args=t.args.map(([key,type])=>key+' = '+type)
  details.innerHTML='<summary><span class="op"><code>'+escapeHTML(t.name)+'</code>'+tag(t.module,t.module)+
    '<small>'+available(t)+'</small></span><span>'+escapeHTML(t.description)+'</span></summary>'+
    '<dl><dt>'+text.args+'</dt><dd>'+list(args)+'</dd>'+
    '<dt>'+text.outputs+'</dt><dd>'+list(t.outputs)+'</dd>'+
    '<dt>'+text.effects+'</dt><dd>'+(t.writes.length?t.writes.map(x=>escapeHTML(scopes[x]??x)).join(', '):text.readonly)+'</dd></dl>'+
    '<div class="links"><a href="#'+t.name+'">'+text.link+'</a><a href="'+source('wireVMTools/'+t.module+'/')+'">'+text.source+' ↗</a></div>'
  return details
}
function show(target){
  const terms=normalize(query.value.trim()).split(/\s+/)
  const items=sorted.filter(t=>{
    if(moduleField.value&&t.module!==moduleField.value)return false
    if(mode.value&&!matches[mode.value](t))return false
    const searchable=normalize([t.name,t.module,...t.searchTerms,...t.args.flat(),...t.outputs].join(' '))
    return terms.every(word=>searchable.includes(word))
  })
  const pages=Math.ceil(items.length/perPage)
  if(target)page=Math.floor(items.findIndex(t=>t.name===target)/perPage)
  page=Math.max(0,Math.min(page,pages-1))
  const start=page*perPage
  byId('tools').replaceChildren(...items.slice(start,start+perPage).map(row))
  byId('count').textContent=items.length?(start+1)+'–'+Math.min(start+perPage,items.length)+' '+text.of+' '+items.length:text.empty
  byId('page').textContent=pages?text.page+' '+(page+1)+' '+text.of+' '+pages:''
  byId('previous').disabled=page===0
  byId('next').disabled=page>=pages-1
  if(target&&byId(target))byId(target).open=true
}
function reset(){
  query.value=mode.value=moduleField.value=''
  page=0
}
function filter(){
  page=0
  history.replaceState(null,'','#catalog')
  show()
}
for(const control of [query,moduleField,mode])control.addEventListener('input',filter)
byId('reset').onclick=()=>{reset();filter();query.focus()}
for(const [id,delta] of [['previous',-1],['next',1]])byId(id).onclick=()=>{
  page+=delta
  history.replaceState(null,'','#catalog')
  show()
  document.querySelector('.filters').scrollIntoView()
  document.querySelector('#tools summary')?.focus({preventScroll:true})
}
function route(){
  const key=location.hash.slice(1)
  const target=operations.some(op=>op.name===key)?key:null
  if(!key.startsWith('module-')&&!target)return
  reset()
  if(!target)moduleField.value=key.slice(7)
  show(target)
  requestAnimationFrame(()=>(byId(target)??byId('catalog')).scrollIntoView())
}
const links=[...document.querySelectorAll('nav a')]
function mark(){
  const current=links.filter(a=>byId(a.hash.slice(1)).getBoundingClientRect().top<150).at(-1)??links[0]
  for(const a of links){
    if(a===current)a.setAttribute('aria-current','location')
    else a.removeAttribute('aria-current')
  }
}
window.addEventListener('scroll',mark,{passive:true})
window.addEventListener('hashchange',route)
document.addEventListener('click',event=>{
  const link=event.target.closest('a')
  if(link&&link.hash===location.hash&&link.hash)route()
})
const languageLink=byId('switchLanguage')
function updateLanguageLink(){
  const url=new URL(languageLink.getAttribute('href').split(/[?#]/)[0],location.href)
  const current=document.querySelector('nav [aria-current]')?.hash||'#overview'
  const open=[...document.querySelectorAll('details[open]')].map(d=>d.id)
  for(const field of [query,moduleField,mode]){
    if(field.value)url.searchParams.set(field.id,field.value)
  }
  if(page)url.searchParams.set('page',page+1)
  if(open.length)url.searchParams.set('open',open.join(','))
  url.hash=current==='#catalog'&&open.length?open[0]:current
  languageLink.href=url.href
}
languageLink.addEventListener('click',updateLanguageLink)
languageLink.addEventListener('focus',updateLanguageLink)
const params=new URLSearchParams(location.search)
for(const field of [query,moduleField,mode]){
  if(params.has(field.id))field.value=params.get(field.id)
}
page=Math.max(0,Number.parseInt(params.get('page'),10)-1||0)
const openIds=(params.get('open')||'').split(',').filter(id=>operations.some(t=>t.name===id))
show()
if(params.size){
  for(const id of openIds)if(byId(id))byId(id).open=true
  const id=location.hash.slice(1)
  const anchor=byId(id)??byId('catalog')
  if(id)requestAnimationFrame(()=>anchor.scrollIntoView())
  history.replaceState(null,'',location.pathname+location.hash)
}else route()
mark()
