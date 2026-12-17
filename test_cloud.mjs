// Offline API contract, synthetic credentials only.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
const code=readFileSync(new URL('store.js',import.meta.url),'utf8')
const log=[]
const replies=[]
async function fetch(url,opts){
 const value=replies.shift()
 log.push({url,...opts})
 assert.ok(value)
 return {ok:!value.error,json:async()=>value}
}
const db=runInNewContext(code.replace(/^const cloudURL=.*$/m,"const cloudURL='https://project.example', publicKey='test'")+
 '\n;({signIn,records,saveRow,removeRow})',{fetch,AbortSignal,TextEncoder,crypto:globalThis.crypto,btoa,workbook:()=>new Uint8Array([1,2])})
const user={id:'user',user_metadata:{speaker_connector_role:'speaker'}}
const credentials={access_token:'sample',user}
const signup=()=>db.signIn('speaker@example.org','example password','speaker',true)
replies.push({user})
await assert.rejects(signup(),/confirm/)
replies.push(credentials,[],{})
await signup()
assert.equal(log.at(-1).headers.Authorization,'Bearer sample')
assert.equal(JSON.parse(log.at(-1).body).kind,'speaker')
replies.push({},[],[{details:{name:'Conference'}}],{})
await db.saveRow('user',{name:'Test'},false)
assert.equal(JSON.parse(log.at(-1).body).shared,false)
assert.match(log.at(-1).headers.Prefer,/merge-duplicates/)
assert.equal((await db.records()).others.length,1)
assert.match(log.at(-1).url,/kind=neq.speaker&shared=eq.true/)
await db.removeRow('user')
assert.equal(log.at(-1).method,'DELETE')
replies.push(credentials,[{kind:'org'}],[],[])
await db.signIn('org@example.org','example password',null,false)
await db.records()
assert.match(log.at(-1).url,/kind=neq.org/)
assert.equal(replies.length,0)
console.log('Cloud request contract passed')
