'use strict'
let joining=false,mine=[],others=[]
const speaker=()=>session?.kind==='speaker'
const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Kolkata'}).format(new Date())
const validDetails=d=>d&&typeof d.name==='string'&&d.name.trim()&&typeof d.email==='string'&&/^[^\s@,?&#]+@[^\s@,?&#]+\.[a-z]+$/i.test(d.email)&&['role','bio','experience','org','city','phone','linkedin','date'].every(k=>d[k]===undefined||typeof d[k]==='string')&&Array.isArray(d.skills)&&d.skills.length<=6&&d.skills.length&&d.skills.every(s=>typeof s==='string'&&s.trim())
const feedback=(id,msg)=>$(id).textContent=msg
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
$('account').onclick=()=>{
 if(session){
  const last=session
  if(sharedMode)api('/auth/v1/logout','POST',null,last.token).catch(()=>{})
  session=null;mine=[];others=[];members=[]
  token=null;authVersion++;drafts.clear();deliveries.clear()
  $('detail').replaceChildren();$('editor').reset();$('work').replaceChildren()
  $('account').textContent='Log in / Sign up'
  $('portal').hidden=true;$('portal').replaceChildren()
  document.body.classList.remove('speaking')
  $('route').querySelector('[value=Member]').hidden=true
  $('browse').click();rebuild();return
 }
 accountMode(false);$('entry').showModal()
}
$('auth').onsubmit=async e=>{
 e.preventDefault()
 const f=e.currentTarget
 $('authGo').disabled=true
 try{
  const values=Object.fromEntries(new FormData(f))
  await signIn(values.email,values.password,values.kind,joining)
  f.reset();$('entry').close();$('account').textContent='Log out'
  document.body.classList.toggle('speaking',speaker())
  $('portal').hidden=false
  $('route').querySelector('[value=Member]').hidden=speaker()
  $('browse').click()
  await refreshPortal()
 }catch(error){feedback('authMsg',error.message)}
 finally{$('authGo').disabled=false}
}
async function refreshPortal(){
 const who=session
 if(!who)return
 $('portal').innerHTML='<p>Loading your workspace…</p>'
 try{
  const rows=await records()
  if(who!==session)return
  mine=rows.mine;others=rows.others.filter(x=>validDetails(x.details))
  members=speaker()?[]:others.map(({id,details:d})=>({
   name:d.name.trim(),email:d.email,phone:d.phone,city:d.city,bio:d.bio,experience:d.experience,
   role:String(d.role||''),org:String(d.org||''),skills:d.skills,field:'Registered speaker',
   linkedin:/^https:\/\/([\w-]+\.)?linkedin\.com\/in\//i.test(d.linkedin)?d.linkedin:'',
   type:'Member',memberId:id
  }))
  rebuild()
  $('portal').innerHTML='<div class="row"><div><div class="meta">'+(speaker()?'SPEAKER':'ORGANIZATION')+' PORTAL</div><h2>'+(speaker()?'Find a speaking opportunity':'Plan your next event')+'</h2></div><div class="actions"><button id="refresh">Refresh</button><button id="create" class="primary">'+(speaker()?(mine.length?'Edit profile':'Create profile'):'Post opportunity')+'</button></div></div><p class="muted">'+esc(storageMode)+'</p><div id="own"></div><div id="board"></div>'
  $('refresh').onclick=refreshPortal
  $('create').onclick=()=>edit(speaker()?mine[0]:null)
  $('own').innerHTML=mine.map(({details:d,shared},i)=>'<div class="row own"><div><strong>'+esc(d.name)+'</strong><div class="muted">'+(shared?(speaker()?'Shared with organizations':d.date<today()?'Expired':'Open to speakers'):'Private draft')+'</div></div><div class="actions"><button data-edit="'+i+'">Edit</button><button data-excel="'+i+'">Excel ↓</button><button data-json="'+i+'">JSON ↓</button><button data-del="'+i+'">Delete</button></div></div>').join('')
  $('own').onclick=async e=>{
   const btn=e.target.closest('button')
   if(!btn)return
   const [action,index]=Object.entries(btn.dataset)[0],record=mine[index]
   if(action==='edit')return edit(record)
   if(action==='del'){
    if(!confirm('Delete this record and both stored copies?'))return
    try{await removeRow(record.id);await refreshPortal()}catch(err){alert(err.message)}
    return
   }
   const excel=action==='excel',content=excel?Uint8Array.from(atob(record.excel),x=>x.charCodeAt(0)):JSON.stringify(record.details,null,2)
   const a=document.createElement('a')
   a.href=URL.createObjectURL(new Blob([content],{type:excel?'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet':'application/json'}))
   a.download=(speaker()?'speaker':'event')+'-'+record.id.slice(0,8)+(excel?'.xlsx':'.json')
   a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000)
  }
  if(speaker())board()
  else $('board').innerHTML='<p>'+members.length+' shared speaker profiles available alongside the public directory. Use Registered speakers in the contact filter.</p>'
 }catch(error){
  if(session!==who)return
  members=[];rebuild()
  $('portal').innerHTML='<p role="alert">'+esc(error.message)+'</p><button id="refresh">Retry</button>'
  $('refresh').onclick=refreshPortal
 }
}
function board(){
 $('board').innerHTML='<h3>Open calls</h3><input id="opQuery" aria-label="Search opportunities" placeholder="Topic, city or organization"><div id="events"></div>'
 const events=others.map(r=>r.details).filter(d=>d.date>=today()).sort((a,b)=>String(a.date).localeCompare(String(b.date)))
 const rankEvents=engine(events)
 function drawEvents(){
  const q=$('opQuery').value.trim()
  const matches=q?rankEvents(q,'','',Infinity).map(x=>x.p).filter(d=>events.includes(d)):[...events]
  if(q)for(const d of events)if(norm(String(d.city)).includes(norm(q))&&!matches.includes(d))matches.push(d)
  $('events').innerHTML=matches.map(d=>{
   const body='Hello '+d.org+',\n\nI would like to speak at '+d.name+'.\n\n'+(mine[0]?.details.bio||'')+'\n\nRegards,\n'+(mine[0]?.details.name||'')
   const params=new URLSearchParams({view:'cm',fs:'1',to:d.email,su:'Speaking proposal — '+d.name,body})
   return '<article><div class="meta">'+esc(d.date)+' · '+esc(d.city)+'</div><h3>'+esc(d.name)+'</h3><strong>'+esc(d.org)+'</strong><p class="bio">'+esc(d.bio)+'</p>'+tags(d.skills)+link('https://mail.google.com/mail/?'+params,'Express interest via Gmail')+'</article>'
  }).join('')||'<p class="muted">'+(events.length?'No matching opportunities.':'No open calls yet. Organizations can post opportunities from their portal.')+'</p>'
 }
 $('opQuery').oninput=drawEvents;drawEvents()
}
function edit(row){
 const isSpeaker=speaker(),d=row?.details||{}
 const field=(key,label,kind='text',required=false)=>'<label>'+label+(required?' *':'')+(kind==='long'?'<textarea rows="4" maxlength="1500"':'<input type="'+kind+'" maxlength="180"')+' name="'+key+'" '+(required?'required':'')+(kind==='long'?'></textarea>':'>')+'</label>'
 $('workTitle').textContent=isSpeaker?'Speaker profile':'Speaking opportunity'
 $('work').innerHTML='<form id="record">'+(isSpeaker?'<label class="drop">Autofill from CV<input type="file" id="cv" accept=".pdf,.docx,.txt"><small>Text PDF (first 10 pages), DOCX or TXT · 5 MB. The original stays in this tab.</small></label><div id="scan" role="status"></div>':'')+
 '<div class="pairFields">'+field('name',isSpeaker?'Full name':'Event title','text',true)+field('org',isSpeaker?'Affiliation':'Institute name','text',!isSpeaker)+
 (isSpeaker?field('role','Role or profession','text',true):field('date','Event date','date',true))+field('city',isSpeaker?'City':'Venue or online','text',!isSpeaker)+
 field('email','Contact email','email',true)+(isSpeaker?field('phone','Phone','tel'):'')+'</div>'+
 (isSpeaker?field('linkedin','LinkedIn profile','url'):'')+field('skills','Topics · 1–6, separated by commas','text',true)+
 field('bio',isSpeaker?'About you':'Audience, format and requirements','long',true)+(isSpeaker?field('experience','Past roles and speaking experience','long'):'')+
 '<label class="share"><input type="checkbox" id="share">'+(isSpeaker?'Share the reviewed profile and contact details with all organization accounts.':'Publish these details and contact email to speaker accounts.')+'</label><small>Accounts are self-registered. Leave unchecked to save privately.</small><p role="status" id="saveMsg"></p><button class="primary" id="commitRecord">Save '+(isSpeaker?'profile':'opportunity')+'</button></form>'
 const form=$('record'),button=$('commitRecord')
 form.elements.email.value=session.email
 for(const [key,value] of Object.entries(d))if(form.elements.namedItem(key))form.elements.namedItem(key).value=Array.isArray(value)?value.join(', '):value
 $('share').checked=!!row?.shared
 if(!isSpeaker)form.elements.date.min=today()
 else $('cv').onchange=async e=>{
  const input=e.target,file=input.files[0]
  if(!file)return
  input.disabled=button.disabled=true;feedback('scan','Reading the CV…')
  try{
   const values=parseCV(await cvText(file))
   if(!form.isConnected)return
   const keys=Object.keys(values).filter(k=>values[k])
   if(!keys.length)throw Error('No readable fields. Use a text-based CV or enter details manually.')
   if(row&&!confirm('Replace recognized fields in this draft with CV details?')){feedback('scan','Import cancelled.');return}
   for(const k of keys)form.elements.namedItem(k).value=values[k].slice(0,form.elements.namedItem(k).maxLength)
   $('share').checked=false
   feedback('scan','Filled '+keys.join(', ')+'. Review every field before saving.')
  }catch(error){if(form.isConnected)feedback('scan',error.message||'CV unreadable. Fill in the fields manually.')}
  finally{input.value='';input.disabled=button.disabled=false}
 }
 form.onsubmit=async e=>{
  e.preventDefault()
  if(button.disabled)return
  const values=Object.fromEntries([...new FormData(form)].map(([k,v])=>[k,v.trim()]))
  values.skills=[...new Set(values.skills.split(',').map(v=>v.trim()).filter(Boolean))]
  if(!validDetails(values)||values.skills.length>6||!values.bio||(isSpeaker?!values.role:!values.org||!values.city))return feedback('saveMsg','Complete all required fields, check the email and provide 1–6 topics.')
  if(values.linkedin&&!/^https:\/\/([\w-]+\.)?linkedin\.com\/in\//i.test(values.linkedin))return feedback('saveMsg','Use a full https://www.linkedin.com/in/ profile URL.')
  button.disabled=true
  try{
   await saveRow(row?.id||(isSpeaker?session.id:crypto.randomUUID()),values,$('share').checked)
   $('workspace').close();await refreshPortal()
  }catch(error){feedback('saveMsg',error.message)}
  finally{button.disabled=false}
 }
 $('workspace').showModal();$('workspace').scrollTop=0
}
$('workspace').onclose=()=>$('work').replaceChildren()
