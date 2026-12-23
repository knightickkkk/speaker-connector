// Only the public Supabase client key belongs here. Never use a service key.
const cloudURL='https://fltevkopvuvumlxuqwud.supabase.co', publicKey='sb_publishable_XbZq7KySSM4a7rlIZu_dDg_TfJwebri'
const storageMode='Accounts are self-registered.'
// Accounts created before the rename keep working.
const oldRoles={speaker:'celebrity',org:'place'}
let session=null
async function api(path,method='GET',body,token=session?.token,prefer){
 const headers={apikey:publicKey,'Content-Type':'application/json'}
 if(token)headers.Authorization='Bearer '+token
 if(prefer)headers.Prefer=prefer
 const r=await fetch(cloudURL+path,{method,headers,body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(15000)})
 const result=await r.json().catch(()=>null)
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
 if(!['place','celebrity'].includes(role))throw Error('Account role missing. Contact the site owner.')
 if(!rows.length)await api('/rest/v1/sc_members','POST',{id,kind:role},token)
 session={id,email,kind:role,token}
}
// Public profiles only: the contact table is never read here.
const directory=()=>api('/rest/v1/sc_celebrities?published=is.true&select=*&order=name','GET',null,null)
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
const createBooking=row=>api('/rest/v1/sc_bookings','POST',row)
async function setStatus(id,status){
 await api('/rest/v1/sc_bookings?id=eq.'+id,'PATCH',{status})
}
const myEvents=()=>api('/rest/v1/sc_events?place_id=eq.'+session.id+'&select=*&order=event_date')
const openCalls=()=>api('/rest/v1/sc_events?shared=is.true&select=*&order=event_date')
const saveEvent=row=>upsert('sc_events',row)
const removeEvent=id=>api('/rest/v1/sc_events?id=eq.'+id,'DELETE')
