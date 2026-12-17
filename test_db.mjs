// Temporary Postgres instance. Install @electric-sql/pglite to run this test.
import {PGlite} from '@electric-sql/pglite'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const db=new PGlite()
await db.exec(`create role authenticated; create role anon;
 create schema auth;create table auth.users(id uuid primary key);
 create function auth.uid() returns uuid language sql as $$select current_setting('test.id')::uuid$$;
 grant usage on schema auth to authenticated;
 insert into auth.users select ('00000000-0000-0000-0000-00000000000'||n)::uuid from generate_series(1,3)n;`)
await db.exec(readFileSync(new URL('schema.sql',import.meta.url),'utf8'))
const id=n=>'00000000-0000-0000-0000-00000000000'+n
const login=n=>db.exec("set role authenticated;set test.id='"+id(n)+"'")
const count=async n=>{await login(n);return (await db.query('select * from sc_records')).rows.length}
for(const n of [1,2,3]){
 await login(n)
 await db.query('insert into sc_accounts(kind) values($1)',[n===2?'org':'speaker'])
}
await login(1)
const post="insert into sc_records(id,kind,details,excel)values(auth.uid(),'speaker','{}','test')"
await db.exec(post)
assert.equal(await count(1),1)
assert.equal(await count(2),0)
await login(1)
await db.exec(post+" on conflict(id) do update set shared=true")
assert.equal(await count(2),1)
assert.equal(await count(3),0)
await login(2)
await db.exec("delete from sc_records")
assert.equal(await count(1),1)
await assert.rejects(db.exec("update sc_accounts set kind='org'"))
await assert.rejects(db.exec("insert into sc_records(id,kind,details,excel) values(gen_random_uuid(),'org','{}','test')"))
await db.exec('reset role;set role anon')
await assert.rejects(db.query('select * from sc_records'))
console.log('Postgres access checks passed')
await db.close()
