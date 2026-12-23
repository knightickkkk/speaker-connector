'use strict'
let joining=false,adminQuery='',profile=null,events=[],requests=[],calls=[],everyone=[],pendingBook=null,turnNo=0
const famous=()=>session?.kind==='celebrity'
const admin=()=>session?.kind==='admin'
const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Kolkata'}).format(new Date())
const validEmail=s=>/^[^\s@,?&#]+@[^\s@,?&#]+\.[a-z]+$/i.test(s)
const feedback=(id,msg)=>$(id).textContent=msg
const nice=s=>s[0].toUpperCase()+s.slice(1)
const bookingName={one_to_one:'1-to-1 session',event:'Event at a location'}
for(const b of document.querySelectorAll('.exit'))b.onclick=()=>b.closest('dialog').close()
function accountMode(signup){
 joining=signup
 $('entryTitle').textContent=$('authGo').textContent=joining?'Sign up':'Log in'
 $('newRole').hidden=!joining
 $('switchAuth').textContent=joining?'Log in':'Sign up'
 $('auth').elements.password.autocomplete=joining?'new-password':'current-password'
 $('scope').textContent=storageMode
 feedback('authMsg','')
}
$('switchAuth').onclick=()=>accountMode(!joining)
function signedOut(){
 keep(null);adminQuery='';profile=null;events=[];requests=[];calls=[];everyone=[];contacts.clear()
 token=null;authVersion++;drafts.clear();deliveries.clear()
 $('detail').replaceChildren();$('editor').reset();$('work').replaceChildren()
 $('account').textContent='Log in / Sign up'
 $('mine').hidden=true;$('portal').replaceChildren()
 $('browse').click()
}
$('account').onclick=()=>{
 if(session){
  api('/auth/v1/logout','POST',null,session.token).catch(()=>{})
  return signedOut()
 }
 pendingBook=null;accountMode(false);$('entry').showModal()
}
function signedIn(){
 $('account').textContent='Log out'
 $('mine').hidden=false
 $('mine').textContent=admin()?'Admin':famous()?'My profile':'My bookings'
}
$('mine').onclick=()=>{setView('portal');refreshPortal()}
$('auth').onsubmit=async e=>{
 e.preventDefault()
 const f=e.currentTarget
 $('authGo').disabled=true
 try{
  const values=Object.fromEntries(new FormData(f))
  await signIn(values.email,values.password,values.kind,joining)
  f.reset();$('entry').close();signedIn()
  const wanted=pendingBook;pendingBook=null
  if(wanted&&session.kind==='place')book(wanted.person,wanted.type)
  else $('mine').click()
 }catch(error){feedback('authMsg',error.message)}
 finally{$('authGo').disabled=false}
}
function bookingCard(b){
 const contact=famous()||admin()?null:contacts.get(b.celebrity_id)
 const unowned=admin()&&everyone.some(p=>p.id===b.celebrity_id&&!p.owner)
 const facts=[b.booking_date+' at '+b.start_time.slice(0,5)+' IST',b.duration_minutes+' minutes',
  b.mode==='online'?'Online':b.mode?'In person':'',[b.venue,b.city].filter(Boolean).join(', '),
  b.audience?'Audience '+b.audience.toLocaleString('en-IN'):'',b.budget!=null?'Budget ₹'+b.budget.toLocaleString('en-IN'):''].filter(Boolean)
 const button=(status,label)=>'<button data-status="'+status+'" data-id="'+esc(b.id)+'">'+label+'</button>'
 const live=b.booking_date>=today()
 return '<article><div class="meta">'+esc(bookingName[b.booking_type])+' · '+esc(nice(b.status))+'</div><h3>'+esc(famous()?b.place_name:admin()?b.place_name+' → '+b.celebrity_name:b.celebrity_name)+'</h3><p>'+esc(facts.join(' · '))+'</p>'+
  (b.topic?'<strong>'+esc(b.topic)+'</strong>':'')+'<p class="bio">'+esc(b.message||b.description)+'</p>'+
  ((famous()||unowned)&&b.status==='accepted'?'<p>Contact: '+esc(b.place_email)+'</p>':'')+
  (contact&&b.status==='accepted'?'<p>Contact: '+esc([contact.email,contact.phone].filter(Boolean).join(' · '))+'</p><button data-write="'+esc(b.celebrity_id)+'">Write email →</button>':'')+
  '<div class="actions">'+((famous()||unowned)&&b.status==='pending'&&live?button('accepted','Accept')+button('declined','Decline'):'')+
  (session.kind==='place'&&['pending','accepted'].includes(b.status)&&live?button('cancelled','Cancel booking'):'')+'</div></article>'
}
async function refreshPortal(){
 const who=session
 if(!who)return
 const turn=++turnNo,stale=()=>who!==session||turn!==turnNo
 $('portal').innerHTML='<p>Loading your workspace…</p>'
 try{
  const place=who.kind==='place'
  const [list,own,shared,unlocked]=await Promise.all([bookings(),famous()?myProfile():place?myEvents():allProfiles(),famous()?openCalls():[],place?bookedContacts():[]])
  if(stale())return
  requests=list
  if(famous()){profile=own;calls=shared}
  else if(place){events=own;contacts.clear();for(const c of unlocked)contacts.set(c.id,c)}
  else everyone=own
  const [label,title,action]=admin()?['ADMIN','Manage celebrities','Add celebrity']:famous()?['CELEBRITY','Your profile and bookings',profile?'Edit profile':'Create profile']:['PLACE','Plan your next event','Post open call']
  const empty=famous()?'No requests yet. Publish your profile so places can find you.':admin()?'No booking requests yet.':'No bookings yet. Open a celebrity in Discover to book.'
  $('portal').innerHTML='<div class="row"><div><div class="meta">'+label+'</div><h2>'+title+'</h2></div><div class="actions"><button id="refresh">Refresh</button><button id="create" class="primary">'+action+'</button></div></div><p id="portalMsg" role="alert"></p><div id="own"></div><h3>'+(place?'My bookings':'Booking requests')+'</h3><div id="requests" class="cardList">'+
   (requests.map(bookingCard).join('')||'<p class="muted">'+empty+'</p>')+'</div><div id="board"></div>'
  $('refresh').onclick=refreshPortal
  $('create').onclick=()=>admin()?editProfile(null):famous()?editProfile(profile):editEvent()
  $('requests').onclick=async e=>{
   const b=e.target.closest('button')
   if(!b)return
   if(b.dataset.write){const person=data.find(p=>p.id===b.dataset.write);return person?show(person):feedback('portalMsg','This profile is no longer public. Email the address shown.')}
   const {status,id}=b.dataset
   if(status!=='accepted'&&!confirm(nice(status==='declined'?'decline':'cancel')+' this booking?'))return
   b.disabled=true
   try{await setStatus(id,status);await refreshPortal()}catch(err){feedback('portalMsg',err.message);b.disabled=false}
  }
  if(admin())manage();else drawOwn()
  if(famous())board()
 }catch(error){
  if(!session){signedOut();accountMode(false);$('entry').showModal();return feedback('authMsg',error.message)}
  if(stale())return
  $('portal').innerHTML='<p role="alert">'+esc(error.message)+'</p><button id="refresh">Retry</button>'
  $('refresh').onclick=refreshPortal
 }
}
function manage(){
 $('own').innerHTML='<input id="adminFind" aria-label="Find a celebrity" placeholder="Find by name or city"><p class="muted" id="adminCount"></p><div id="adminList"></div>'
 const draw=()=>{
  const q=$('adminFind').value.trim().toLowerCase()
  const found=everyone.filter(p=>(p.name+' '+p.city).toLowerCase().includes(q))
  $('adminCount').textContent=found.length.toLocaleString('en-IN')+' records'+(found.length>20?' · showing 20, search to narrow':'')
  $('adminList').innerHTML=found.slice(0,20).map(p=>'<div class="row own"><div><strong>'+esc(p.name)+'</strong><div class="muted">'+esc([p.types.join(', '),p.city,p.is_demo?'Sample':'',p.published?'Public':'Hidden'].filter(Boolean).join(' · '))+'</div></div><div class="actions"><button data-edit="'+p.id+'">Edit</button><button data-del="'+p.id+'">Delete</button></div></div>').join('')
 }
 $('adminFind').value=adminQuery
 $('adminFind').oninput=()=>{adminQuery=$('adminFind').value;draw()}
 draw()
 $('own').onclick=async e=>{
  const b=e.target.closest('button')
  if(!b)return
  const person=everyone.find(p=>p.id===(b.dataset.edit||b.dataset.del))
  try{
   if(b.dataset.edit){const c=await contactOf(person.id);editProfile({...person,email:c?.email||'',phone:c?.phone||''})}
   else if(confirm('Delete '+person.name+' and their bookings?')){await adminRemove(person.id);await refreshPortal();await loadDirectory()}
  }catch(err){feedback('portalMsg',err.message)}
 }
}
function download(record,name,excel){
 const content=excel?workbook(record):JSON.stringify(record,null,2)
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([content],{type:excel?'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet':'application/json'}))
 a.download=name+(excel?'.xlsx':'.json')
 a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000)
}
function drawOwn(){
 const list=famous()?(profile?[profile]:[]):events
 $('own').innerHTML=list.map((d,i)=>'<div class="row own"><div><strong>'+esc(d.name)+'</strong><div class="muted">'+(famous()?(d.published?'Public in the directory':'Private draft'):!d.shared?'Private draft':d.event_date<today()?'Expired':'Open to celebrities')+'</div></div><div class="actions"><button data-edit="'+i+'">Edit</button><button data-excel="'+i+'">Excel ↓</button><button data-json="'+i+'">JSON ↓</button><button data-del="'+i+'">Delete</button></div></div>').join('')
 $('own').onclick=async e=>{
  const btn=e.target.closest('button')
  if(!btn)return
  const [action,index]=Object.entries(btn.dataset)[0],record=list[index]
  if(action==='edit')return famous()?editProfile(record):editEvent(record)
  if(action==='del'){
   if(!confirm(famous()?'Delete your profile? Its bookings are deleted too.':'Delete this open call?'))return
   try{await(famous()?removeProfile():removeEvent(record.id));await refreshPortal();if(famous())await loadDirectory()}catch(err){feedback('portalMsg',err.message)}
   return
  }
  download(record,(famous()?'celebrity':'event')+'-'+record.id.slice(0,8),action==='excel')
 }
}
function board(){
 $('board').innerHTML='<h3>Open calls</h3><input id="opQuery" aria-label="Search open calls" placeholder="Type, city or organization"><div id="events" class="cardList"></div>'
 const upcoming=calls.filter(d=>d.event_date>=today())
 function drawEvents(){
  const q=norm($('opQuery').value).trim()
  const matches=upcoming.filter(d=>!q||norm([d.name,d.org,d.city,d.bio,...d.types].join(' ')).includes(q))
  $('events').innerHTML=matches.map(d=>{
   const body='Hello '+d.org+',\n\nI would like to take part in '+d.name+'.\n\n'+(profile?.bio||'')+'\n\nRegards,\n'+(profile?.name||'')
   const params=new URLSearchParams({view:'cm',fs:'1',to:d.email,su:'Interest in '+d.name,body})
   return '<article><div class="meta">'+esc(d.event_date)+' · '+esc(d.city)+'</div><h3>'+esc(d.name)+'</h3><strong>'+esc(d.org)+'</strong><p class="bio">'+esc(d.bio)+'</p>'+tags(d.types)+link('https://mail.google.com/mail/?'+params,'Express interest via Gmail')+'</article>'
  }).join('')||'<p class="muted">'+(upcoming.length?'No matching open calls.':'No open calls yet.')+'</p>'
 }
 $('opQuery').oninput=drawEvents;drawEvents()
}
const field=(key,label,kind='text',required=false,extra='')=>'<label>'+label+(required?' *':'')+(kind==='long'?'<textarea rows="4" maxlength="1500" ':'<input type="'+kind+'" maxlength="180" ')+extra+' name="'+key+'" '+(required?'required':'')+(kind==='long'?'></textarea>':'>')+'</label>'
const typeBoxes=legend=>'<fieldset class="types"><legend>'+legend+'</legend>'+celebrityTypes.map(t=>'<label><input type="checkbox" name="types" value="'+t+'">'+t+'</label>').join('')+'</fieldset>'
function openForm(title,html,values={}){
 $('workTitle').textContent=title
 $('work').innerHTML=html
 const form=$('record')
 for(const [key,value] of Object.entries(values)){
  const input=form.elements.namedItem(key)
  if(key==='types')for(const box of form.querySelectorAll('[name=types]'))box.checked=value.includes(box.value)
  else if(input&&input.type!=='checkbox')input.value=Array.isArray(value)?value.join(', '):value
 }
 $('workspace').showModal();$('workspace').scrollTop=0
 return form
}
function formValues(form){
 const values={}
 for(const [k,v] of new FormData(form))if(k!=='types'&&typeof v==='string')values[k]=v.trim()
 if(form.querySelector('[name=types]'))values.types=new FormData(form).getAll('types')
 return values
}
// Runs a save once, and reports problems next to the button.
function onSave(form,action){
 form.onsubmit=async e=>{
  e.preventDefault()
  const button=$('commitRecord')
  if(button.disabled)return
  button.disabled=true;feedback('saveMsg','')
  try{await action(formValues(form))}
  catch(error){if(form.isConnected)feedback('saveMsg',error.message)}
  finally{button.disabled=false}
 }
}
const foot=label=>'<p role="status" id="saveMsg"></p><button class="primary" id="commitRecord">'+label+'</button></form>'
const lineFields=['accomplishments','past_events']
function editProfile(existing){
 const boss=admin(),d={...(existing||(boss?{}:{email:session.email}))}
 for(const k of lineFields)if(d[k])d[k]=d[k].join('\n')
 if(d.languages)d.languages=d.languages.join(', ')
 const form=openForm(boss?(existing?'Edit celebrity':'Add celebrity'):'Celebrity profile','<form id="record"><label class="drop">Autofill from CV<input type="file" id="cv" accept=".pdf,.docx,.txt"><small>Text PDF (first 10 pages), DOCX or TXT · 5 MB. The original stays in this tab.</small></label><div id="scan" role="status"></div>'+
  typeBoxes('Celebrity type * (choose one or more)')+
  '<div class="pairFields">'+field('name','Full or stage name','text',true)+field('role','Role or profession')+field('org','Affiliation')+field('city','City')+field('email','Contact email','email',!boss)+field('phone','Phone','tel')+'</div>'+
  field('linkedin','LinkedIn profile','url')+field('skills','Topics · up to 6, separated by commas')+field('bio','About you','long',true)+field('experience','Experience','long')+field('accomplishments','Accomplishments · one per line, up to 10','long')+field('past_events','Past events · one per line, up to 10','long')+
  '<div class="pairFields">'+field('languages','Languages, separated by commas')+field('followers','Total social followers','number',false,'min="0" max="2000000000"')+'</div>'+
  '<label class="share"><input type="checkbox" id="share">Publish this profile. Anyone can see it. Email and phone are shown only to places with an accepted booking.</label>'+foot('Save profile'),d)
 $('share').checked=existing?!!existing.published:boss
 $('cv').onchange=async e=>{
  const input=e.target,file=input.files[0],button=$('commitRecord')
  if(!file)return
  input.disabled=button.disabled=true;feedback('scan','Reading the CV…')
  try{
   const values=parseCV(await cvText(file))
   if(!form.isConnected)return
   const keys=Object.keys(values).filter(k=>values[k])
   if(!keys.length)throw Error('No readable fields. Use a text-based CV or enter details manually.')
   if(existing&&!confirm('Replace recognized fields in this draft with CV details?')){feedback('scan','Import cancelled.');return}
   for(const k of keys)form.elements.namedItem(k).value=values[k].slice(0,form.elements.namedItem(k).maxLength)
   $('share').checked=false
   feedback('scan','Filled '+keys.join(', ')+'. Review every field before saving.')
  }catch(error){if(form.isConnected)feedback('scan',error.message||'CV unreadable. Fill in the fields manually.')}
  finally{input.value='';input.disabled=button.disabled=false}
 }
 onSave(form,async values=>{
  values.types||=[]
  values.skills=[...new Set(values.skills.split(',').map(v=>v.trim()).filter(Boolean))]
  if(!values.types.length)throw Error('Choose at least one celebrity type.')
  if(!values.name||!values.bio||(values.email?!validEmail(values.email):!boss))throw Error('Add a name, a short introduction and a valid email.')
  if(values.skills.length>6)throw Error('Use up to 6 topics.')
  if(values.linkedin&&!/^https:\/\/([\w-]+\.)?linkedin\.com\/in\//i.test(values.linkedin))throw Error('Use a full https://www.linkedin.com/in/ profile URL.')
  for(const k of lineFields)values[k]=values[k].split('\n').map(v=>v.trim()).filter(Boolean)
  values.languages=values.languages.split(',').map(v=>v.trim()).filter(Boolean)
  values.followers=Number(values.followers||0)
  if(lineFields.some(k=>values[k].length>10))throw Error('Use up to 10 accomplishments and 10 past events.')
  if(values.languages.length>8)throw Error('Use up to 8 languages.')
  values.city=cityName(values.city)
  const record={...values,published:$('share').checked}
  await(boss?adminSave(record,existing):saveProfile(record))
  $('workspace').close();await refreshPortal();await loadDirectory()
 })
}
function editEvent(row){
 const form=openForm('Open call','<form id="record"><div class="pairFields">'+field('name','Event title','text',true)+field('org','Place name','text',true)+field('event_date','Event date','date',true,'min="'+today()+'"')+field('city','Venue or online','text',true)+field('email','Contact email','email',true)+'</div>'+
  typeBoxes('Looking for')+field('bio','Audience, format and requirements','long',true)+
  '<label class="share"><input type="checkbox" id="share">Publish these details and contact email to celebrity accounts.</label>'+foot('Save open call'),row||{email:session.email})
 $('share').checked=!!row?.shared
 const id=row?.id||crypto.randomUUID()
 onSave(form,async values=>{
  if(!values.name||!values.org||!values.city||!values.bio||!validEmail(values.email))throw Error('Complete all required fields and check the email.')
  await saveEvent({id,...values,types:values.types||[],shared:$('share').checked})
  $('workspace').close();await refreshPortal()
 })
}
function book(person,type){
 if(!session){$('panel').close();pendingBook={person,type};accountMode(false);$('entry').showModal();feedback('authMsg','Log in or sign up as a place to book '+person.name+'.');return}
 if(session.kind!=='place')return
 $('panel').close()
 const one=type==='one_to_one'
 const last=requests.at(-1)
 const form=openForm(bookingName[type]+' · '+person.name,'<form id="record"><div class="pairFields">'+
  field('place_name','Your place or organization','text',true)+field('place_email','Your contact email','email',true)+
  field('booking_date','Date','date',true,'min="'+today()+'"')+field('start_time','Start time (IST)','time',true)+
  field('duration_minutes','Duration in minutes','number',true,'min="15" max="1440" step="5"')+
  (one?'<label>Meeting *<select name="mode"><option value="online">Online</option><option value="in_person">In person</option></select></label>'+field('venue','Meeting place (in person only)')+field('topic','Topic or purpose','text',true):
   field('venue','Venue','text',true)+field('city','City','text',true)+field('audience','Expected audience size','number',true,'min="1" max="1000000"')+field('budget','Budget offered (₹)','number',true,'min="0" max="1000000000"'))+
  '</div>'+(one?field('message','Message to the celebrity','long',true):field('description','Event description','long',true))+
  '<small>This sends a request. It is confirmed only if the celebrity accepts. The site does not take payments.</small>'+foot('Send request'),
  {place_email:session.email,place_name:last?.place_name||'',duration_minutes:one?30:120})
 if(one)form.elements.mode.onchange=e=>{form.elements.venue.required=e.target.value==='in_person'}
 onSave(form,async values=>{
  if(!validEmail(values.place_email))throw Error('Check your contact email.')
  if(one&&values.mode==='in_person'&&!values.venue)throw Error('Add the meeting place.')
  for(const k of ['duration_minutes','audience','budget'])if(k in values)values[k]=Number(values[k])
  await createBooking({celebrity_id:person.id,booking_type:type,...values})
  $('workspace').close();$('mine').click()
 })
}
$('workspace').onclose=()=>$('work').replaceChildren()
// Stay logged in across reloads.
if(restoreSession()){signedIn();if(session.kind==='place')refreshPortal()}
