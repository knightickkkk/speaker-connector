// Offline API contract, synthetic credentials only.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
const code=readFileSync(new URL('store.js',import.meta.url),'utf8')
const log=[],replies=[]
async function fetch(url,opts){
 assert.ok(replies.length,'unexpected request '+url)
 const value=replies.shift()
 log.push({url,...opts})
 return {ok:!value?.code,json:async()=>value}
}
const db=runInNewContext(code.replace(/^const cloudURL=.*$/m,"const cloudURL='https://project.example', publicKey='test'")+
 '\n;({signIn,directory,saveProfile,createBooking,setStatus,current:()=>session})',{fetch,AbortSignal})
const user={id:'user',user_metadata:{speaker_connector_role:'celebrity'}}
const credentials={access_token:'sample',user}
const signup=()=>db.signIn('star@example.org','example password','celebrity',true)
replies.push({user})
await assert.rejects(signup(),/confirm/)
replies.push(credentials,[],null)
await signup()
assert.equal(log.at(-1).headers.Authorization,'Bearer sample')
assert.equal(JSON.parse(log.at(-1).body).kind,'celebrity')
replies.push([])
await db.directory()
assert.equal(log.at(-1).headers.Authorization,undefined)  // public browsing is anonymous
assert.doesNotMatch(log.at(-1).url,/contacts/)
replies.push(null,null)
await db.saveProfile({name:'Star',email:'star@example.org',phone:'',published:false})
assert.match(log.at(-2).url,/sc_contacts/)
assert.equal(JSON.parse(log.at(-1).body).email,undefined)  // contact never goes in the public table
assert.match(log.at(-1).headers.Prefer,/merge-duplicates/)
replies.push({code:'23505'})
await assert.rejects(db.createBooking({}),/already sent/)
replies.push(null)
await db.setStatus('b1','accepted')
assert.equal(log.at(-1).method,'PATCH')
assert.equal(log.at(-1).body,'{"status":"accepted"}')
// Accounts from before the rename map to the new roles.
replies.push({access_token:'t',user:{id:'o',user_metadata:{speaker_connector_role:'org'}}},[],null)
await db.signIn('old@example.org','example password',null,false)
assert.equal(db.current().kind,'place')
assert.equal(replies.length,0)
console.log('Cloud request contract passed')
