-- Run after 012. Adds richer profile details and a popularity score out of 100.
begin;
alter table public.sc_celebrities
 add column accomplishments text[] not null default '{}' check(cardinality(accomplishments)<=10 and length(array_to_string(accomplishments,' '))<=1500),
 add column past_events text[] not null default '{}' check(cardinality(past_events)<=10 and length(array_to_string(past_events,' '))<=1500),
 add column languages text[] not null default '{}' check(cardinality(languages)<=8 and length(array_to_string(languages,' '))<=200),
 add column followers int not null default 0 check(followers between 0 and 2000000000);
-- Followers: up to 50 points (10 million or more). Past events: 5 each, up to 30. Accomplishments: 5 each, up to 20.
alter table public.sc_celebrities add column popularity int generated always as (
 least(50,round(ln(followers+1)/ln(10)*50/7))::int + least(30,cardinality(past_events)*5) + least(20,cardinality(accomplishments)*5)) stored;

-- Fictional details for the untouched sample profiles.
with s as (
 select id, split_part(name,' ',1) as first, city, types[1] as kind, ('x'||substr(md5(id::text),1,7))::bit(28)::int as h
 from public.sc_celebrities where is_demo and bio like 'Sample profile for trying out the site.%'),
t(kind,intro,style,formats,wins,events) as (values
 ('Speaker','speaks about leading teams through change and making hard decisions with incomplete information.','Talks are built around workplace stories, with a practical takeaway and plenty of time for questions.','keynotes, panel discussions and leadership workshops',
  array['Delivered a 100th keynote','Named to a regional speakers list','Published a book on team leadership','Ran a mentoring programme for first-time managers','Moderated a national industry panel'],
  array['Leadership Summit','Founders Forum','College Management Fest','Annual Sales Meet','HR Conclave','Innovation Day']),
 ('Motivational speaker','helps students and working teams deal with setbacks, self-doubt and exam or deadline pressure.','Sessions are energetic and interactive, mixing personal stories with short exercises the audience can repeat later.','college talks, corporate offsites and small coaching circles',
  array['Coached 500 students in goal setting','Created a resilience workshop series','Received a youth mentor award','Published a guide on building habits','Completed 200 campus sessions'],
  array['Youth Conclave','Orientation Week','Team Offsite','Career Carnival','Teachers Day Gathering','Alumni Meet']),
 ('Singer','performs film favourites, indie originals and light classical pieces.','A live set moves from quiet acoustic numbers to crowd sing-alongs, and can be shaped around the occasion.','concerts, college nights, weddings and private sessions',
  array['Released a debut album of originals','Won a state-level singing contest','Recorded playback for a short film','Trained in classical vocals for eight years','Headlined a city music festival'],
  array['Music Festival','College Cultural Night','New Year Concert','Charity Gala','Open-Air Sessions','Founders Day Show']),
 ('Dancer','performs contemporary, folk fusion and classical-inspired choreography.','Shows can be solo or with a troupe, and many organisers add a beginner-friendly workshop before the performance.','stage shows, flash mobs, workshops and opening ceremonies',
  array['Choreographed a 40-member ensemble','Won an inter-state dance championship','Completed a classical dance diploma','Toured a fusion production to six cities','Judged college dance contests'],
  array['Dance Festival','Sports Meet Opening','Cultural Week','Winter Carnival','Heritage Evening','Product Launch Show']),
 ('Actor','works across theatre, web series and short films, with a background in improvisation.','Visits usually include a candid conversation about craft, a short performance and an audience question round.','guest appearances, acting workshops and event hosting',
  array['Played the lead in a touring play','Won a best actor award at a short film festival','Acted in a streaming series','Ran acting workshops for beginners','Hosted an awards evening'],
  array['Theatre Festival','Film Club Evening','Annual Day','Brand Launch','Literature Fest','Awards Night']),
 ('Comedian','writes observational stand-up about campus life, office habits and family group chats.','Sets are clean by default and can be tailored to the crowd in Hindi, English or a mix of both.','stand-up sets, corporate evenings and event hosting',
  array['Performed a first solo hour','Reached the final of a national open mic contest','Written for a sketch comedy channel','Completed a ten-city college tour','Hosted 150 live shows'],
  array['Comedy Night','Annual Office Party','College Fest','Weekend Open Mic','Alumni Dinner','Year-End Gala']),
 ('Athlete','competes at state and national level and speaks about training, injury and staying consistent.','Visits can combine a fitness demonstration with an honest talk about discipline and recovery.','sports day appearances, coaching clinics and talks',
  array['Won a national championship medal','Set a state record','Captained a university team','Coached a junior squad to a title','Completed ten seasons of competition'],
  array['Sports Day','Marathon Flag-Off','Fitness Expo','Coaching Camp','School Athletics Meet','Wellness Week']),
 ('Influencer','creates short videos on student life, travel and everyday technology.','Collaborations can cover live hosting, on-ground coverage and sessions on building an audience honestly.','creator meet-ups, launch events and social media workshops',
  array['Crossed 100 published videos','Won a creator award for education content','Led a digital safety campaign','Spoke on a creator economy panel','Built a weekly newsletter'],
  array['Creator Meet-Up','Tech Fest','Store Launch','Travel Expo','Campus Ambassador Summit','Digital Awareness Drive'])),
d as (
 select s.id,
  s.first||' is based in '||s.city||' and '||t.intro||' '||t.style||' Available for '||t.formats||'. This is a sample profile, not a real person.' as bio,
  array(select t.wins[1+(s.h+n)%5] from generate_series(0,1+s.h%3) n) as wins,
  array(select t.events[1+(s.h/7+n)%6]||' (sample), '||(array['Mumbai','Delhi','Bengaluru','Hyderabad','Chennai','Kolkata','Pune','Jaipur','Lucknow','Kochi'])[1+(s.h/11+n*3)%10]||', '||(2026-n/2) from generate_series(0,1+(s.h/13)%5) n) as events,
  case s.h%4 when 0 then array['Hindi','English'] when 1 then array['English','Hindi','Marathi'] when 2 then array['English','Tamil'] else array['Hindi','English','Bengali'] end as languages,
  round(power(10,3+(s.h/17%4000)/1000.0))::int as followers
 from s join t using(kind))
update public.sc_celebrities c set bio=d.bio, accomplishments=d.wins, past_events=d.events, languages=d.languages, followers=d.followers
from d where c.id=d.id;
commit;
