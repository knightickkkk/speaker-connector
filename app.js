const $=id=>document.getElementById(id)
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const link=(url,label)=>url&&/^https:\/\//.test(url)?'<a target="_blank" rel="noopener noreferrer" href="'+esc(url)+'">'+label+' ↗</a>':''
const keyOf=p=>p.memberId||p.name
const route={Member:'Speaker email',Academic:'Work email',Speaker:'Booking desk',Mentor:'LinkedIn'}
const tags=a=>'<div class="tags">'+a.map(t=>'<span>'+esc(t)+'</span>').join('')+'</div>'
const role=p=>'<div class="role">'+esc([p.role,p.org,p.department].filter(Boolean).join(' · '))+'</div>'
let data=[],rank,onlySaved=false,long=false,count=15,selected,token,expires,loading=false
function storageWarning(){
 $('storageWarning').hidden=false
 $('storageWarning').textContent='Browser storage is unavailable. Changes will last until you close or reload this page.'
}
function read(key){
 try{return localStorage.getItem(key)}catch{storageWarning();return null}
}
function write(key,value){
 try{if(value===null)localStorage.removeItem(key);else localStorage.setItem(key,value)}
 catch{storageWarning()}
}
const shortlistKey='speaker-connector:shortlist'
function readShortlist(){
 try{
  const value=JSON.parse(read(shortlistKey)??read('shortlist')??'[]')
  return new Set(Array.isArray(value)?value.filter(n=>typeof n==='string'):[])
 }catch{return new Set()}
}
let saved=readShortlist(),omitted=0
const drafts=new Map()
let queryTimer
for(let i=0;i<50;i++){
 const y=30+i*4.6
 $('waves').innerHTML+='<path d="M 0 '+y+' C 165 '+(y+90)+' 170 '+(-170+i*9)+' 285 '+(53+i*3.5)+' S 400 '+(350-i*8)+' 525 '+(40+i*2)+'" stroke="'+(i%5===0?'#ffbf88':'#9fbea0')+'" opacity=".62" stroke-width="1.1" fill="none"/>'
}
function reset(){clearTimeout(queryTimer);count=Number($('limit').value);render()}
function render(){
 if(!rank)return
 const q=$('query').value.trim(),searching=q||chosen.size,filter=$('route').value
 const all=findMatches(q,filter)
 const rows=all.slice(0,count)
 $('title').textContent=onlySaved?'Your shortlist':searching?'Best matches':'Explore speakers'
 $('num').textContent=data.filter(p=>saved.has(keyOf(p))).length
 $('saved').setAttribute('aria-pressed',onlySaved)
 $('browse').setAttribute('aria-pressed',!onlySaved)
 $('saved').classList.toggle('on',onlySaved);$('browse').classList.toggle('on',!onlySaved)
 $('summary').textContent=rows.length?'Showing '+rows.length+' of '+all.length.toLocaleString('en-IN')+(searching?' possible matches':' profiles'):(onlySaved?'No saved speakers in this view. Bookmark profiles in Discover or clear your filters.':'No matches. Try fewer requirements or a different field.')
 if(searching&&all.length&&!all.some(x=>x.strong===x.total))$('summary').textContent+=' · No complete match'
 if(omitted)$('summary').textContent+=' · '+omitted+' unavailable records skipped'
 $('more').hidden=rows.length>=all.length
 $('cards').innerHTML=rows.map(({p,reasons,near,strong,total})=>{
  const initials=p.name.replace(/^(Dr|Prof|Ms|Mr)\.? +/i,'').split(/ +/).filter(Boolean)
  const active=saved.has(keyOf(p))
  return `<article data-id="${data.indexOf(p)}"><div class="row"><div class="avatar">${esc(initials[0][0]+(initials.length>1?initials.at(-1)[0]:''))}</div><button class="bookmark ${active?'active':''}" aria-label="Save ${esc(p.name)}" aria-pressed="${active}"><svg width="21" height="23" viewBox="0 0 22 24" fill="${active?'currentColor':'none'}" stroke="currentColor" stroke-width="1.7"><path d="M4 3 Q4 2 6 2H16 Q18 2 18 4V21L11 16 4 21Z"/></svg></button></div>
  <button class="name">${esc(p.name)}</button>${role(p)}${tags(p.skills.slice(0,3).concat(p.skills.length>3?['+'+(p.skills.length-3)]:[]))}
  ${searching?'<div class="reason">'+(strong?(strong===total?'Matched':'Partial')+' · '+esc(reasons.join(', ')):'Related topic only · '+esc(near.join(', ')))+'</div>':''}
  <div class="row bottom"><span>${route[p.type]}</span><button>View & invite →</button></div></article>`
 }).join('')
}
$('cards').onclick=e=>{
 const card=e.target.closest('article');if(!card||!e.target.closest('button'))return
 const p=data[card.dataset.id]
 if(e.target.closest('.bookmark')){saved.has(keyOf(p))?saved.delete(keyOf(p)):saved.add(keyOf(p));write(shortlistKey,JSON.stringify([...saved]))
  const index=Array.from($('cards').children).indexOf(card)
  render()
  const buttons=$('cards').querySelectorAll('.bookmark')
  ;(buttons[Math.min(index,buttons.length-1)]||$('saved')).focus({preventScroll:true})
  return}
 show(p)
}
window.addEventListener('storage',e=>{
 if(e.key===shortlistKey||e.key===null){saved=readShortlist();render()}
})
function show(p){
 selected=p
 $('detail').innerHTML='<div class="meta">'+esc(p.field)+'</div><h2 id="profileName">'+esc(p.name)+'</h2>'+role(p)+tags(p.skills)+
 (p.training?'<p>Doctoral training · '+esc(p.training)+'</p>':'')+(p.experience?'<p>'+esc(p.experience)+'</p>':'')+
 '<div class="actions">'+[link(p.source,'Source profile'),link(p.contactSource,'Email directory'),link(p.evidence,'More evidence'),link(p.linkedin,'LinkedIn')].join(' ')+'</div>'
 $('editor').hidden=false;$('status').textContent=''
 if(p.type==='Member')$('detail').insertAdjacentHTML('beforeend','<p class="bio">'+esc(p.bio||'')+'</p><p>'+esc([p.city,p.phone].filter(Boolean).join(' · '))+'</p>')
 $('notice').textContent=p.type==='Member'?'Self-reported profile. Contact this speaker directly.':p.type==='Speaker'?'This goes to SpeakIn’s shared booking desk. Ask the team to forward your invitation. Representation and availability are unconfirmed.':p.type==='Mentor'?'LinkedIn only. Copy your message or add a verified email address.':'Published work address. Check the directory before contacting.'
 $('to').value=p.email||''
 const q=$('query').value.trim()
 const topic=(!long&&q.length<72&&!norm(p.name).includes(norm(q))&&q)||p.skills[0]
 $('subject').value='Seminar invitation for '+p.name+' — '+topic
 $('body').value=(p.type==='Speaker'?'Hello SpeakIn team,\n\nCould you please forward this invitation to '+p.name+'?\n\n':'')+'Dear '+p.name+',\n\nI’m [your name] from [institute]. We’d like to invite you to speak about '+topic+' on [date and time, IST] at [venue or online].\n\nYour work in '+p.skills[0]+' caught our attention. We’d love to hear a practical example from your experience, followed by a Q&A with our students.\n\nWould you be available for a 45-minute session? Please let us know your preferred format and any speaking fee or travel requirements.\n\nBest regards,\n[your name]\n[institute]'
 const draft=drafts.get(keyOf(p))
 if(draft)for(const id of ['to','subject','body'])$(id).value=draft[id]
 $('editor').querySelector('details').open=false
 syncLogin();statusMessage(deliveries.get(keyOf(p))||'');$('panel').showModal();$('panel').scrollTop=0
}
for(const id of ['to','subject','body'])$(id).oninput=()=>{
 if(!pending.has(keyOf(selected))){
  deliveries.delete(keyOf(selected));syncLogin();statusMessage('')
 }
 drafts.set(keyOf(selected),{to:$('to').value,subject:$('subject').value,body:$('body').value})
}
$('close').onclick=()=>$('panel').close()
$('search').onsubmit=e=>{e.preventDefault();reset()}
$('query').onkeydown=e=>{if(!e.isComposing&&e.key==='Enter'&&(!long||e.ctrlKey||e.metaKey)){e.preventDefault();reset()}}
$('query').oninput=()=>{clearTimeout(queryTimer);if(!$('query').value)reset();else if(!long)queryTimer=setTimeout(reset,220)}
$('toggle').onclick=()=>{
 long=!long;if(!long)$('query').value=$('query').value.replace(/\s+/g,' ');$('query').rows=long?4:1;$('toggle').textContent=long?'Quick search ↙':'Describe your event ↗';$('toggle').setAttribute('aria-pressed',long)
 $('query').placeholder=long?'We need a professor who applies machine learning to drug discovery for a seminar in Hyderabad…':'Topic, expertise or speaker name';$('query').focus()
}
document.querySelectorAll('.quick button').forEach(b=>b.onclick=()=>{$('query').value=b.textContent;reset()})
for(const id of ['match','sort','route','limit'])$(id).onchange=reset
for(const id of ['saved','browse'])$(id).onclick=()=>{onlySaved=id==='saved';chosen.clear();syncTopics();$('query').value=$('route').value='';$('match').value='rank';$('sort').value='score';reset()}
$('more').onclick=()=>{count+=Number($('limit').value);render()}
let publicPeople=[],members=[]
function rebuild(){
 data=[...members,...publicPeople];rank=engine(data);reset()
}
setupTopics()
async function loadDirectory(){
 $('retry').hidden=true
 $('summary').textContent='Loading directory…'
 const controller=new AbortController()
 const timer=setTimeout(()=>controller.abort(),15000)
 try{
  const response=await fetch('speakers.json',{signal:controller.signal,cache:'no-cache'})
  if(!response.ok)throw Error('Directory request failed')
  const list=await response.json()
  const names=new Set()
  const clean=list.filter(p=>{
   if(!validProfile(p)||names.has(p.name))return false
   names.add(p.name);return true
  })
  if(!clean.length)throw Error('Empty directory')
  omitted=list.length-clean.length
  const highlights=['G. Narahari Sastry','Prasanna Lohar','Viswanathan Anand','Amit Barnwal','Arani Chatterjee','Sreevatsa D B']
  publicPeople=clean.sort((a,b)=>(highlights.indexOf(a.name)+1||99)-(highlights.indexOf(b.name)+1||99))
  rebuild()
 }catch{
  $('summary').textContent='Could not load the directory. Check your connection and retry.'
  $('retry').hidden=false
 }finally{clearTimeout(timer)}
}
$('retry').onclick=loadDirectory
loadDirectory()

// The public client ID may also be configured for the whole deployment here.
const CLIENT_ID=''
$('client').value=CLIENT_ID||read('speaker-connector:oauth-client')||read('oauth-client')||''
const statusMessage=s=>$('status').textContent=s
const deliveries=new Map(),pending=new Set()
let authVersion=0
function clientReady(){return /^[\w-]+\.apps\.googleusercontent\.com$/.test($('client').value.trim())}
$('client').oninput=()=>{authVersion++;token=null;syncLogin()}
function showDelivery(person,message){
 deliveries.set(keyOf(person),message)
 if(person===selected)statusMessage(message)
}
function syncLogin(){
 if(Date.now()>=expires)token=null
 $('send').hidden=!token
 $('login').hidden=!!token||!clientReady()
 $('disconnect').hidden=!token&&!$('client').value
 $('send').disabled=deliveries.has(selected&&keyOf(selected))
}
$('copy').onclick=async()=>{try{await navigator.clipboard.writeText($('body').value);statusMessage('Message copied.')}catch{$('body').select();statusMessage('Select Copy to copy the message.')}}
$('compose').onclick=()=>{
 if(!$('editor').reportValidity())return
 const params=new URLSearchParams({view:'cm',fs:'1',to:$('to').value,su:$('subject').value,body:$('body').value})
 window.open('https://mail.google.com/mail/?'+params,'_blank','noopener,noreferrer')
}
$('disconnect').onclick=()=>{authVersion++;if(token)window.google?.accounts.oauth2.revoke(token,()=>{});token=null;write('speaker-connector:oauth-client','');$('client').value=CLIENT_ID;syncLogin();statusMessage('Disconnected locally.')}
$('login').onclick=()=>{
 const id=$('client').value.trim()
 if(!/^[\w-]+\.apps\.googleusercontent\.com$/.test(id)){$('editor').querySelector('details').open=true;statusMessage('Direct send needs a Google web client ID. Open Gmail works without setup.');return}
 write('speaker-connector:oauth-client',id)
 if(!window.google?.accounts?.oauth2){
  if(loading)return;loading=true
  const script=document.createElement('script');script.src='https://accounts.google.com/gsi/client'
  script.onload=()=>{loading=false;statusMessage('Ready. Click Connect Gmail again to choose your account.')}
  script.onerror=()=>{loading=false;statusMessage('Google sign-in could not load. Try Open Gmail.')}
  document.head.append(script);return
 }
 const version=++authVersion
 try{google.accounts.oauth2.initTokenClient({client_id:id,scope:'https://www.googleapis.com/auth/gmail.send',include_granted_scopes:false,
 callback:r=>{if(version!==authVersion)return;if(!r.access_token||!(Number(r.expires_in)>30)){statusMessage('Connection declined.');return}token=r.access_token;expires=Date.now()+r.expires_in*1000-30000;syncLogin();statusMessage('Connected. Review your invitation before sending.')},
 error_callback:()=>version===authVersion&&statusMessage('Sign-in did not finish.')}).requestAccessToken({prompt:'select_account'})}catch{statusMessage('Google sign-in could not start. Check your client ID or open Gmail.')}
}
function base64(s){let bin='';for(const b of new TextEncoder().encode(s))bin+=String.fromCharCode(b);return btoa(bin)}
$('editor').onsubmit=async e=>{
 e.preventDefault();syncLogin()
 if(!token){statusMessage('Open Gmail to review your draft, or reconnect to send directly.');return}
 if($('send').disabled||e.submitter!==$('send'))return
 const to=$('to').value,subject=$('subject').value,body=$('body').value
 if(!subject.trim()||!body.trim()||!/^[\w.+-]+@[\w.-]+\.[a-z]{2,}$/i.test(to)||/[\r\n]/.test(subject)||/\[(your name|institute|date and time, IST|venue or online)\]/i.test(body+subject)){statusMessage('Fill in the bracketed placeholders and check the recipient.');return}
 if(!confirm('Send this invitation for '+selected.name+' to '+to+' now?'))return
 const header=subject.match(/.{1,10}/gsu).map(s=>'=?UTF-8?B?'+base64(s)+'?=').join('\r\n ')
 const raw=base64(['To: '+to,'Subject: '+header,'MIME-Version: 1.0','Content-Type: text/plain; charset=UTF-8','Content-Transfer-Encoding: base64','',base64(body).match(/.{1,76}/g).join('\r\n')].join('\r\n')).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'')
 const person=selected,accessToken=token
 pending.add(keyOf(person))
 showDelivery(person,'Sending to '+to+'…')
 syncLogin()
 const controller=new AbortController()
 const timer=setTimeout(()=>controller.abort(),30000)
 try{
  const r=await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send',{
   method:'POST',headers:{Authorization:'Bearer '+accessToken,'Content-Type':'application/json'},
   body:JSON.stringify({raw}),signal:controller.signal
  })
  if(r.status===401&&accessToken===token)token=null
  if(r.ok)showDelivery(person,'Gmail accepted the invitation to '+to+'.')
  else if(r.status>=500)throw Error('Delivery unknown')
  else{
   deliveries.delete(keyOf(person))
   if(person===selected)statusMessage('Gmail declined the request ('+r.status+'). Check authorization and API settings.')
  }
 }catch{
  showDelivery(person,'Could not confirm delivery to '+to+'. Check Sent before editing and retrying.')
 }finally{
  clearTimeout(timer);pending.delete(keyOf(person));syncLogin()
 }
}

;(()=>{
 const root=document.documentElement, el=id=>document.getElementById(id),dialog=el('preferences');
 const key='speaker-appearance-v1';
 const accents={Forest:'#103f35',Plum:'#63566f',Sage:'#4e6857',Denim:'#49617a',Clay:'#885943',Wine:'#804e60',Graphite:'#494b52',Ochre:'#786238',Indigo:'#505986'};
 const bases={Ivory:['#f8f8f3','#ffffff','#dce0da'],Stone:['#f6f5f2','#fffefa','#e0ddd9'],Slate:['#eff3f7','#fcfdff','#d6dee7'],Gray:['#f4f5f6','#ffffff','#dee1e4'],Zinc:['#f4f3f6','#fefeff','#dedde4'],Neutral:['#f5f5f5','#ffffff','#dedede'],Mist:['#f0f5f3','#fbfefc','#d9e3de']};
 const settings=[
 ['scheme','Colour scheme',['Light','Auto','Dark','Dark nav','Coloured']],
 ['accent','Accent colour',Object.keys(accents)],
 ['font','Font family',['Classic','Sans','Serif','Mono']],
 ['base','Background',Object.keys(bases)],
 ['radius','Corners',['Square','Subtle','Soft','Round','Pill']],
 ['template','Template',['Gallery','Directory','Split','Spotlight']],
 ['density','Spacing',['Compact','Standard','Roomy']],
 ['status','Expertise tags',['Tinted','Plain','Outline']],
 ['nav','Navigation',['Top','Sidebar']],
 ['fold','Sidebar',['Expanded','Folded','On hover']],
 ['width','Content width',['Default','Fluid','Boxed']],
 ['pin','Navigation behaviour',['Scroll','Sticky']],
 ['style','Navigation style',['Attached','Floating']],
 ['drawer','Settings panel',['Attached','Floating']],
 ['pointer','Pointer',['White dot','Native']]
 ];
 const defaults=Object.fromEntries(settings.map(([k,l,vs])=>[k,vs[0]]));
 Object.assign(defaults,{density:'Standard',radius:'Soft'});
 let saved={...defaults};
 try{const from=JSON.parse(localStorage.getItem(key));if(from)for(const [k,l,vs] of settings)if(vs.includes(from[k]))saved[k]=from[k]}catch{}
 let live={...saved};
 const dark=matchMedia('(prefers-color-scheme: dark)');
 function paint(){
  for(const [k,v] of Object.entries(live))root.dataset[k]=v;
  const night=live.scheme==='Dark'||(live.scheme==='Auto'&&dark.matches);
  root.dataset.mode=night?'dark':'light';
  const set=(k,v)=>root.style.setProperty('--'+k,v);
  const a=accents[live.accent],b=bases[live.base];
  set('accent',a);set('curve',['0px','5px','11px','16px','24px'][settings[4][2].indexOf(live.radius)]);
  set('paper',night?'color-mix(in srgb,#1e1e25 90%,'+b[0]+')':b[0]);
  set('card',night?'#303039':b[1]);set('line',night?'#4a4953':b[2]);
  el('field-fold').hidden=live.nav!=='Sidebar';
  el('field-pin').hidden=live.nav==='Sidebar'&&matchMedia('(min-width:1101px)').matches;
  el('mobileNote').hidden=live.nav!=='Sidebar'||matchMedia('(min-width:1101px)').matches;
  el('options').querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',live[x.dataset.key]===x.dataset.value));
 }
 const layouts={Top:'M2 3h24v16H2zM2 8h24',Sidebar:'M2 3h24v16H2zM9 3v16'};
 el('options').innerHTML=[settings[5],...settings.filter(([key])=>key!=='template')].map(([k,title,choices])=>{
 const tiles=choices.map((v,i)=>{
 let content=v;
 if(k==='template')content='<span class="sampleView sample'+i+'"><i></i><i></i><i></i><i></i></span>'+v;
 if(k==='accent')content='<span class="swatch" style="background:'+accents[v]+'"></span>';
 if(k==='font')content='<b aria-hidden="true" style="font-family:'+['Georgia','Sans','Georgia','monospace'][i]+'"></b>'+v;
 if(k==='base')content='<span class="chip" style="background:'+bases[v][0]+'"></span>'+v;
 if(k==='scheme')content='<span class="demo '+['day','auto','dark','mixed','colour'][i]+'"></span>'+v;
 if(k==='nav')content='<svg width="28" height="22" fill="none" stroke="currentColor" stroke-width="1.5"><path d="'+layouts[v]+'"/></svg>'+v;
 return '<button type="button" title="'+v+'" aria-label="'+v+'" data-key="'+k+'" data-value="'+v+'">'+content+'</button>'
 }).join('');
 return (k==='scheme'?'<h3>Appearance</h3>':k==='density'?'<h3>Speaker profiles</h3>':k==='nav'?'<h3>Layout</h3>':'')+'<fieldset id="field-'+k+'"><legend>'+title+'</legend><div class="choices '+(k==='nav'?'navigation':k)+'">'+tiles+'</div>'+(k==='nav'?'<small id="mobileNote">Sidebar appears on screens wider than 1100 px.</small>':'')+'</fieldset>'
 }).join('');
 el('options').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;live[b.dataset.key]=b.dataset.value;paint()});
 function close(){live={...saved};paint();dialog.close();document.body.classList.remove('editing');el('customize').focus({preventScroll:true})}
 el('customize').onclick=()=>{live={...saved};paint();el('prefHint').textContent='Preview changes here. Save them for this browser.';dialog.showModal();document.body.classList.add('editing');el('options').scrollTop=0};
 el('save').onclick=()=>{saved={...live};write(key,JSON.stringify(saved));close()};
 el('cancel').onclick=el('closeDrawer').onclick=close;
 el('restore').onclick=()=>{live={...defaults};paint();el('prefHint').textContent='Default settings previewed. Save changes to keep them.';el('options').scrollTop=0};
 dialog.oncancel=e=>{e.preventDefault();close()};
 dialog.onclick=e=>{if(e.target===dialog)close()};
 dark.addEventListener('change',paint);window.addEventListener('resize',paint);
 paint()
})();

// A modal lives above the document, so move the single dot into the open dialog.
;(()=>{
 const root=document.documentElement
 const dot=document.createElement('div')
 dot.id='mouseDot'
 dot.setAttribute('aria-hidden','true')
 let mouse=null
 function clear(){
  mouse=null
  root.classList.remove('dotActive')
 }
 function draw(target){
  if(!mouse||root.dataset.pointer!=='White dot'){
   root.classList.remove('dotActive')
   return
  }
  const {x,y}=mouse
  const over=target||document.elementFromPoint(x,y)
  if(!over||over.closest('input,textarea,select,[contenteditable="true"]')){
   root.classList.remove('dotActive')
   return
  }
  const host=document.querySelector('dialog[open]')||document.body
  if(dot.parentNode!==host)host.append(dot)
  dot.style.transform='translate3d('+(x-8)+'px,'+(y-8)+'px,0)'
  root.classList.add('dotActive')
 }
 function track(e){
  if(e.pointerType!=='mouse'){clear();return}
  mouse={x:e.clientX,y:e.clientY}
  draw(e.target)
 }
 for(const type of ['pointermove','pointerdown','pointerover'])document.addEventListener(type,track,{passive:true})
 root.addEventListener('pointerleave',clear)
 window.addEventListener('blur',clear)
 document.addEventListener('visibilitychange',clear)
 document.addEventListener('pointercancel',clear)
 document.addEventListener('scroll',()=>draw(),{capture:true,passive:true})
 const observer=new MutationObserver(()=>draw())
 observer.observe(root,{attributes:true,attributeFilter:['data-pointer']})
 for(const dialog of document.querySelectorAll('dialog'))observer.observe(dialog,{attributes:true,attributeFilter:['open']})
})()
