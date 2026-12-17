// Only the public Supabase client key belongs here. Never use a service key.
const cloudURL='https://fltevkopvuvumlxuqwud.supabase.co', publicKey='sb_publishable_XbZq7KySSM4a7rlIZu_dDg_TfJwebri'
const sharedMode=Boolean(cloudURL&&publicKey)
const storageMode=sharedMode?'Shared portal · accounts are self-registered.':'Local preview · both roles must use this browser. Use sample data and a unique test password. Shared entries are readable on this device.'
let session=null
async function api(path,method='GET',body,token=session?.token){
 const headers={apikey:publicKey,'Content-Type':'application/json'}
 if(token)headers.Authorization='Bearer '+token
 if(method==='POST'&&path.startsWith('/rest/v1/sc_records'))headers.Prefer='resolution=merge-duplicates,return=representation'
 const r=await fetch(cloudURL+path,{method,headers,body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(15000)})
 const result=await r.json().catch(()=>null)
 if(result?.error_code==='email_address_not_authorized'||result?.code==='email_address_not_authorized')throw Error('Public signup is waiting for the organizer to configure email delivery.')
 if(!r.ok)throw Error(result?.msg||result?.message||'Could not access your account. Please log in again.')
 return result
}
function dbRead(key,action='get',value){
 return new Promise((resolve,reject)=>{
  const req=indexedDB.open('speaker-connector-v1',1)
  req.onupgradeneeded=()=>req.result.createObjectStore('accounts')
  req.onerror=()=>reject(Error('Browser database unavailable'))
  req.onsuccess=()=>{
   const db=req.result,tx=db.transaction('accounts',action==='get'||action==='getAll'?'readonly':'readwrite')
   const store=tx.objectStore('accounts')
   const op=action==='getAll'?store.getAll():action==='get'?store.get(key):store[action](value,key)
   tx.oncomplete=()=>{db.close();resolve(op.result)}
   tx.onabort=()=>{db.close();reject(Error('Unable to save locally. Check browser storage or try logging in.'))}
  }
 })
}
const encode=s=>new TextEncoder().encode(s)
const randomBytes=n=>crypto.getRandomValues(new Uint8Array(n))
async function localKey(password,salt){
 const material=await crypto.subtle.importKey('raw',encode(password),'PBKDF2',false,['deriveKey'])
 return crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',iterations:600000,salt},material,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])
}
async function persistLocal(user,rows,action='put'){
 const {salt,key,id,kind,index}=user,iv=randomBytes(12)
 const cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,encode(JSON.stringify({id,kind,rows})))
 await dbRead(index,action,{salt,iv,cipher,visible:rows.filter(r=>r.shared).map(({excel,...r})=>r)})
 user.rows=rows
}
async function signIn(email,password,kind,signup){
 email=email.trim().toLowerCase()
 if(sharedMode){
  const auth=await api('/auth/v1/'+(signup?'signup':'token?grant_type=password'),'POST',{email,password,...(signup?{data:{speaker_connector_role:kind}}:{})})
  if(!auth.access_token)throw Error('Check your email to confirm your account, then return here to log in.')
  const token=auth.access_token,id=auth.user.id
  const rows=await api('/rest/v1/sc_accounts?select=kind','GET',null,token)
  const role=rows[0]?.kind||auth.user.user_metadata?.speaker_connector_role
  if(!['org','speaker'].includes(role))throw Error('Account role missing. Contact the organizer.')
  if(!rows.length)await api('/rest/v1/sc_accounts','POST',{id,kind:role},token)
  session={id,email,kind:role,token}
 }else{
  const index=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',encode(email)))).join('-')
  const existing=await dbRead(index)
  if(signup&&existing)throw Error('Account already exists here. Choose Log in.')
  if(!signup&&!existing)throw Error('Check your email and password or sign up on this device.')
  const salt=existing?.salt||randomBytes(16),key=await localKey(password,salt)
  let user={id:crypto.randomUUID(),index,email,key,salt,kind}
  if(signup)await persistLocal(user,[],'add')
  else{
   try{Object.assign(user,JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:existing.iv},key,existing.cipher))))}
   catch{throw Error('Incorrect email or password.')}
  }
  session=user
 }
}
async function records(){
 if(sharedMode){
  const mine=await api('/rest/v1/sc_records?owner=eq.'+session.id+'&select=*')
  const others=await api('/rest/v1/sc_records?kind=neq.'+session.kind+'&shared=eq.true&select=id,kind,details')
  return {mine,others}
 }
 const others=(await dbRead(null,'getAll')).flatMap(u=>u.visible).filter(r=>r.kind!==session.kind)
 return {mine:session.rows,others}
}
async function saveRow(id,details,shared){
 const user=session
 const row={id,owner:user.id,kind:user.kind,shared,details,excel:btoa(String.fromCharCode(...workbook(details)))}
 if(sharedMode)await api('/rest/v1/sc_records?on_conflict=id','POST',row)
 else await persistLocal(user,[row,...user.rows.filter(r=>r.id!==id)])
}
async function removeRow(id){
 if(sharedMode)await api('/rest/v1/sc_records?id=eq.'+id,'DELETE')
 else await persistLocal(session,session.rows.filter(r=>r.id!==id))
}
