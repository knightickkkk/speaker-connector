// Only the public Supabase client key belongs here. Never use a service key.
const cloudURL='https://fltevkopvuvumlxuqwud.supabase.co', publicKey='sb_publishable_XbZq7KySSM4a7rlIZu_dDg_TfJwebri'
const storageMode='Accounts are self-registered.'
// Accounts created before the rename keep working.
const oldRoles={speaker:'celebrity',org:'place'}
const sessionKey='celebrity-connector:session'
let session=null,refreshing=null
function keep(value){
 session=value
 try{value?localStorage.setItem(sessionKey,JSON.stringify(value)):localStorage.removeItem(sessionKey)}catch{}
}
function restoreSession(){
 try{const s=JSON.parse(localStorage.getItem(sessionKey));if(s?.token&&s.id&&['place','celebrity','admin'].includes(s.kind))session=s}catch{}
 return session
}
async function send(path,method,body,token,prefer){
 const headers={apikey:publicKey,'Content-Type':'application/json'}
 if(token)headers.Authorization='Bearer '+token
 if(prefer)headers.Prefer=prefer
 const r=await fetch(cloudURL+path,{method,headers,body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(15000)})
 return {r,result:await r.json().catch(()=>null)}
}
// Access tokens last about an hour. Swap in a new one shortly before that.
async function renew(){
 const old=session
 refreshing||=send('/auth/v1/token?grant_type=refresh_token','POST',{refresh_token:old.refresh},null).then(({r,result})=>{
  if(session!==old)return
  if(!r.ok){keep(null);throw Error('Your session ended. Please log in again.')}
  keep({...old,token:result.access_token,refresh:result.refresh_token,expires:Date.now()+result.expires_in*1000})
 }).finally(()=>refreshing=null)
 await refreshing
}
async function api(path,method='GET',body,token=session?.token,prefer){
 if(token&&token===session?.token&&session.refresh&&Date.now()>session.expires-60000){await renew();token=session?.token}
 const {r,result}=await send(path,method,body,token,prefer)
 if(result?.error_code==='email_address_not_authorized'||result?.code==='email_address_not_authorized')throw Error('Public signup is waiting for the site owner to configure email delivery.')
 if(result?.code==='23505')throw Error('You already sent this request. Check your bookings.')
 if(!r.ok)throw Error(result?.msg||result?.message||'Could not access your account. Please log in again.')
 return result
}
async function signIn(email,password,kind,signup){
 email=email.trim().toLowerCase()
 const auth=await api('/auth/v1/'+(signup?'signup':'token?grant_type=password'),'POST',{email,password,...(signup?{data:{speaker_connector_role:kind}}:{})},null)
 if(!auth.access_token)throw Error('Check your email to confirm your account, then return here to log in.')
 const token=auth.access_token,id=auth.user.id
 const rows=await api('/rest/v1/sc_members?select=kind','GET',null,token)
 const stored=auth.user.user_metadata?.speaker_connector_role
 const role=rows[0]?.kind||oldRoles[stored]||stored
 if(!['place','celebrity','admin'].includes(role))throw Error('Account role missing. Contact the site owner.')
 if(!rows.length)await api('/rest/v1/sc_members','POST',{id,kind:role},token)
 keep({id,email,kind:role,token,refresh:auth.refresh_token,expires:Date.now()+(auth.expires_in||3600)*1000})
}
// The API returns at most 1,000 rows at a time.
async function everyRow(path,token){
 const all=[]
 for(;;){
  const page=await api(path+'&limit=1000&offset='+all.length,'GET',null,token)
  all.push(...page)
  if(page.length<1000)return all
 }
}
// Public profiles only: the contact table is never read here.
const directory=()=>everyRow('/rest/v1/sc_celebrities?published=is.true&select=*&order=name,id',null)
const allProfiles=()=>everyRow('/rest/v1/sc_celebrities?select=*&order=name,id')
async function myProfile(){
 const [profile]=await api('/rest/v1/sc_celebrities?id=eq.'+session.id+'&select=*')
 const [contact]=await api('/rest/v1/sc_contacts?id=eq.'+session.id+'&select=*')
 return profile?{...profile,email:contact?.email||'',phone:contact?.phone||''}:null
}
const upsert=(table,row)=>api('/rest/v1/'+table+'?on_conflict=id','POST',row,session.token,'resolution=merge-duplicates')
// Contact first, so a profile is never published without a way to reach its owner.
async function saveProfile({email,phone,...profile}){
 await upsert('sc_contacts',{id:session.id,email,phone})
 await upsert('sc_celebrities',{id:session.id,...profile})
}
async function removeProfile(){
 await api('/rest/v1/sc_celebrities?id=eq.'+session.id,'DELETE')
 await api('/rest/v1/sc_contacts?id=eq.'+session.id,'DELETE')
}
const bookings=()=>api('/rest/v1/sc_bookings?select=*&order=booking_date,start_time')
const bookedContacts=()=>api('/rest/v1/sc_contacts?select=*')
// Admin: profiles without a login account.
async function adminSave({email,phone,...profile},existing){
 const id=existing?.id||crypto.randomUUID()
 // Editing must not take a profile away from the account that owns it.
 const unowned=existing?{}:{owner:null}
 await upsert('sc_celebrities',{...unowned,...profile,id})
 if(email)await upsert('sc_contacts',{...unowned,id,email,phone})
 else if(existing)await api('/rest/v1/sc_contacts?id=eq.'+id,'DELETE')
}
const contactOf=async id=>(await api('/rest/v1/sc_contacts?id=eq.'+id+'&select=*'))[0]
const adminRemove=id=>api('/rest/v1/sc_celebrities?id=eq.'+id,'DELETE')
const createBooking=row=>api('/rest/v1/sc_bookings','POST',row)
async function setStatus(id,status){
 await api('/rest/v1/sc_bookings?id=eq.'+id,'PATCH',{status})
}
const myEvents=()=>api('/rest/v1/sc_events?place_id=eq.'+session.id+'&select=*&order=event_date')
const openCalls=()=>api('/rest/v1/sc_events?shared=is.true&select=*&order=event_date')
const saveEvent=row=>upsert('sc_events',row)
const removeEvent=id=>api('/rest/v1/sc_events?id=eq.'+id,'DELETE')
