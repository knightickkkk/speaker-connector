-- 1,000 fictional sample profiles. Safe to run twice.
-- Remove them all with: delete from public.sc_celebrities where is_demo;
with g as (select i, (i-1)%50 as f, (i-1)/50 as l from generate_series(1,1000) i),
p as (
 select i,
  (array['Aarav','Aditi','Advait','Akira','Amara','Anaya','Arjun','Avni','Bhavya','Charu','Dev','Diya','Eshan','Farah','Gauri','Harsh','Ira','Ishaan','Jiya','Kabir','Kavya','Kiran','Lavanya','Madhav','Mahira','Manav','Meher','Mihir','Naina','Neel','Nisha','Ojas','Pari','Pranav','Rhea','Rohan','Saanvi','Samar','Sana','Shaurya','Tanvi','Tara','Uday','Urvi','Vanya','Veer','Vihaan','Yash','Zara','Zoya'])[f+1]
   ||' '||substr('ABCDEFGHIJKLMNOPRSTV',l+1,1)||'.' as name,
  1+(f+l*3)%8 as t,
  (array['Mumbai','Delhi','Bengaluru','Hyderabad','Chennai','Kolkata','Pune','Ahmedabad','Jaipur','Lucknow','Kochi','Chandigarh','Indore','Bhopal','Patna','Guwahati','Visakhapatnam','Coimbatore','Nagpur','Surat'])[1+(i*7+l)%20] as city
 from g)
insert into public.sc_celebrities(id,owner,is_demo,name,types,skills,role,city,bio,experience,published)
select md5('sc-sample-'||i)::uuid, null, true, name,
 case when i%6=0 then array[kind[t], kind[1+(t%8)]] else array[kind[t]] end,
 case t when 1 then array['Leadership','Communication & storytelling'] when 2 then array['Motivation & resilience','Coaching']
  when 6 then array['Communication & storytelling'] when 7 then array['Sports','Motivation & resilience'] when 8 then array['Marketing','Brand strategy']
  else array['Society & culture'] end,
 (array['Keynote speaker','Motivational coach','Vocalist','Dance performer','Screen and stage actor','Stand-up comic','Athlete','Content creator'])[t],
 city,
 'Sample profile for trying out the site. Not a real person. Based in '||city||' and open to 1-to-1 sessions and live events.',
 (3+i%15)||' years of fictional experience.', true
from p, lateral (select array['Speaker','Motivational speaker','Singer','Dancer','Actor','Comedian','Athlete','Influencer'] as kind) k
on conflict (id) do nothing;
