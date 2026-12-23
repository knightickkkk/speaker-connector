// Temporary Postgres instance. Install @electric-sql/pglite to run this test.
import {PGlite} from '@electric-sql/pglite'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const db=new PGlite()
await db.exec(`create role authenticated; create role anon;
 create schema auth;create table auth.users(id uuid primary key);
 create function auth.uid() returns uuid language sql as $$select nullif(current_setting('test.id',true),'')::uuid$$;
 grant usage on schema auth to authenticated,anon;
 insert into auth.users select ('00000000-0000-0000-0000-00000000000'||n)::uuid from generate_series(1,4)n;
 -- the old tables, so the migration path is exercised
 create table public.sc_accounts(id uuid primary key);
 create table public.sc_records(id uuid primary key, owner uuid references public.sc_accounts(id));`)
await db.exec(readFileSync(new URL('schema.sql',import.meta.url),'utf8'))
const id=n=>'00000000-0000-0000-0000-00000000000'+n
const login=n=>db.exec("reset role;set role authenticated;set test.id='"+id(n)+"'")
const visitor=()=>db.exec("reset role;set test.id='';set role anon")
const rows=async sql=>(await db.query(sql)).rows
const denied=sql=>assert.rejects(db.exec(sql),undefined,sql)
await db.exec(readFileSync(new URL('migrations/012_admin_demo.sql',import.meta.url),'utf8'))
assert.equal((await rows("select to_regclass('public.sc_records') t"))[0].t,null)
// 1, 4 are celebrities; 2, 3 are places
for(const n of [1,2,3,4]){await login(n);await db.query('insert into sc_members(kind) values($1)',[n===2||n===3?'place':'celebrity'])}
await login(1)
await db.exec("insert into sc_contacts(email,phone) values('star@example.org','999')")
await db.exec("insert into sc_celebrities(name,types,bio) values('Star','{Singer,Dancer}','Sings')")
await denied("update sc_celebrities set types='{Wizard}'")
await denied("update sc_celebrities set types='{}'")
await visitor()
assert.equal((await rows('select * from sc_celebrities')).length,0)
await denied('select * from sc_contacts')
await denied('select * from sc_bookings')
await login(2)
const one=(extra='')=>`insert into sc_bookings(celebrity_id,place_name,place_email,booking_type,booking_date,start_time,duration_minutes,mode,topic,message)
 values('${id(1)}','Hall','hall@example.org','one_to_one','2099-01-01','10:00${extra}',30,'online','Careers','Hello')`
await denied(one())                       // not published yet
await login(1);await db.exec('update sc_celebrities set published=true')
await visitor();assert.equal((await rows('select * from sc_celebrities')).length,1)
await login(2)
await db.exec(one())
await denied(one())                       // duplicate pending request
await denied(one(':30').replace('2099','2001'))
await denied(one(':30').replace("'online'","'in_person'"))  // needs a venue
await denied(one(':30').replace("'one_to_one'","'event'"))  // needs event details
await db.exec(`insert into sc_bookings(celebrity_id,place_name,place_email,booking_type,booking_date,start_time,duration_minutes,venue,city,audience,budget,description)
 values('${id(1)}','Hall','hall@example.org','event','2099-02-02','18:00',120,'Main hall','Chennai',500,0,'Annual day')`)
assert.equal((await rows('select celebrity_name from sc_bookings'))[0].celebrity_name,'Star')
assert.equal((await rows('select * from sc_contacts')).length,0)   // pending: hidden
await denied("update sc_bookings set status='accepted'")            // place cannot accept itself
await denied("update sc_bookings set message='changed'")
await denied('delete from sc_bookings')
await denied(`insert into sc_bookings(status) values('accepted')`)
await login(3);assert.equal((await rows('select * from sc_bookings')).length,0)
await login(4)
assert.equal((await rows('select * from sc_bookings')).length,0)
await denied(one())                       // celebrities cannot book
await login(1)
await db.exec("update sc_bookings set status='accepted' where booking_type='one_to_one'")
await db.exec("update sc_bookings set status='declined' where booking_type='event'")
await denied("update sc_bookings set status='accepted' where booking_type='event'")
await login(2);assert.equal((await rows('select email from sc_contacts'))[0].email,'star@example.org')
await login(3);assert.equal((await rows('select * from sc_contacts')).length,0)
await login(2);await db.exec("update sc_bookings set status='cancelled' where booking_type='one_to_one'")
assert.equal((await rows('select * from sc_contacts')).length,0)   // cancelled: hidden again
await db.exec("insert into sc_events(name,org,city,email,event_date,bio,shared) values('Fest','Hall','Chennai','hall@example.org','2099-03-03','Come',true)")
await login(1);assert.equal((await rows('select * from sc_events')).length,1)
await login(3);assert.equal((await rows('select * from sc_events')).length,0)
await visitor();await denied('select * from sc_events')
// Admin role and sample data
await db.exec('reset role')
const seed=readFileSync(new URL('migrations/012_sample_profiles.sql',import.meta.url),'utf8')
await db.exec(seed);await db.exec(seed)
const [stats]=await rows('select count(*)::int n, count(distinct name)::int names, count(distinct city)::int cities from sc_celebrities where is_demo')
assert.deepEqual(stats,{n:1000,names:1000,cities:20})
assert.equal((await rows("select count(distinct t)::int n from sc_celebrities, unnest(types) t where is_demo"))[0].n,8)
await db.exec("insert into auth.users values('"+id(5)+"')")
await login(5)
await denied("insert into sc_members(kind) values('admin')")
await db.exec("reset role;insert into sc_members values('"+id(5)+"','admin')")
await login(5)
await db.exec("insert into sc_celebrities(id,owner,name,types,bio,published) values(gen_random_uuid(),null,'Added','{Actor}','By admin',true)")
const sample=(await rows("select md5('sc-sample-1')::uuid s"))[0].s
await login(2)
await denied("insert into sc_celebrities(id,owner,name,types,bio) values(gen_random_uuid(),null,'Hack','{Actor}','x')")
await db.exec(one().replace(id(1),sample))
await db.exec("update sc_celebrities set name='x' where is_demo")
assert.equal((await rows("select count(*)::int n from sc_celebrities where name='x'"))[0].n,0)
await login(5)
await db.exec("update sc_bookings set status='accepted' where celebrity_id='"+sample+"'")
assert.equal((await rows("select status from sc_bookings where celebrity_id='"+sample+"'"))[0].status,'accepted')
await login(1);await denied("update sc_celebrities set is_demo=true")
await db.exec('reset role')
await db.exec(readFileSync(new URL('migrations/013_profile_details.sql',import.meta.url),'utf8'))
const [d]=await rows('select count(*)::int n, min(popularity)::int lo, max(popularity)::int hi, min(length(bio))::int bio, min(cardinality(past_events))::int ev, min(cardinality(accomplishments))::int ac, count(distinct popularity)::int spread from sc_celebrities where is_demo')
assert.equal(d.n,1000);assert(d.lo>0&&d.hi<=100&&d.bio>200&&d.ev>=2&&d.ac>=2&&d.spread>20,JSON.stringify(d))
await login(1)
await db.exec("update sc_celebrities set followers=10000000, accomplishments='{a}' where id='"+id(1)+"'")
assert.equal((await rows("select popularity from sc_celebrities where id='"+id(1)+"'"))[0].popularity,55)
await denied('update sc_celebrities set popularity=100')
console.log('Popularity range:',d.lo,'to',d.hi)
console.log('Postgres access and booking checks passed')
await db.close()
