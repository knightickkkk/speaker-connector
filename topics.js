const groups = {
 "Computing & AI": [
  "AI & machine learning",
  "Computing & software",
  "Data science & analytics",
  "Electronics & communication",
  "Security & privacy",
  "Technology leadership"
 ],
 "Engineering & materials": [
  "Chemical engineering",
  "Energy & storage",
  "Fluid mechanics & transport",
  "Infrastructure & cities",
  "Manufacturing & operations",
  "Materials & metallurgy",
  "Mechanical & aerospace"
 ],
 "Science & environment": [
  "Biology & biotechnology",
  "Chemistry",
  "Climate & sustainability",
  "Mathematics & statistics",
  "Physics",
  "Water & environment"
 ],
 "Health & medicine": [
  "Health & wellness",
  "Medical technology",
  "Mental health",
  "Pharma & therapeutics"
 ],
 "Business & startups": [
  "Business management",
  "Business strategy",
  "Consulting",
  "Digital transformation",
  "Entrepreneurship",
  "Innovation",
  "Startup development"
 ],
 "Finance & policy": [
  "Banking & finance",
  "Economics",
  "Investment & capital",
  "Policy & governance"
 ],
 "People & leadership": [
  "Behavior & performance",
  "Coaching",
  "Education & learning",
  "Inclusion & empowerment",
  "Leadership",
  "Motivation & resilience",
  "People & teams"
 ],
 "Media, design & society": [
  "Brand strategy",
  "Communication & storytelling",
  "Design & product",
  "Marketing",
  "Media & journalism",
  "Sales & customers",
  "Society & culture",
  "Sports",
  "Writing & publishing"
 ]
}
const chosen=new Set()
let pendingTopics,branch=''
const fieldsList=Object.values(groups).flat()
const aliases={'AI & machine learning':'AI','Chemical engineering':'chemical engineering','Data science & analytics':'data science','Pharma & therapeutics':'pharma','Security & privacy':'cybersecurity','Banking & finance':'finance','Health & wellness':'healthcare','Materials & metallurgy':'metallurgy','Biology & biotechnology':'biotech','Climate & sustainability':'sustainability','Energy & storage':'energy'}
function browseTopics(){
 const query=norm($('findTopic').value).trim()
 const subset=fieldsList.filter(t=>norm(t+' '+(aliases[t]||'')).includes(query))
 const draw=t=>'<button class="leaf" data-topic="'+esc(t)+'" aria-pressed="'+pendingTopics.has(t)+'">'+esc(t)+'<span>'+(pendingTopics.has(t)?'✓':'+')+'</span></button>'
 $('picked').innerHTML=chips(pendingTopics)
 $('tree').innerHTML=query?subset.map(draw).join('')||'<p>Try another specialty.</p>':branch?
 '<button class="back">‹ All branches</button><h3>'+esc(branch)+'</h3>'+groups[branch].map(draw).join(''):
 Object.keys(groups).map(t=>'<button data-branch="'+esc(t)+'">'+esc(t)+'<span>'+groups[t].length+' ›</span></button>').join('')
}
function chips(values){return [...values].map(t=>'<button data-remove="'+esc(t)+'">'+esc(t)+' ×</button>').join('')}
function syncTopics(){
 $('chips').innerHTML=chips(chosen)
 $('topicBtn').textContent=chosen.size?'Topics ('+chosen.size+')':'Topics ＋'
}
function setupTopics(){
 $('topicBtn').onclick=()=>{branch='';pendingTopics=new Set(chosen);$('findTopic').value='';browseTopics();$('picker').showModal()}
 $('findTopic').oninput=browseTopics
 $('tree').onclick=e=>{
  const b=e.target.closest('button')
  if(!b)return
  const {topic,branch:group}=b.dataset
  if(topic)pendingTopics.has(topic)?pendingTopics.delete(topic):pendingTopics.add(topic)
  else branch=group||''
  browseTopics()
 }
 $('picked').onclick=e=>{pendingTopics.delete(e.target.dataset.remove);browseTopics()}
 $('chips').onclick=e=>{chosen.delete(e.target.dataset.remove);syncTopics();reset()}
 $('clearTopics').onclick=()=>{pendingTopics.clear();branch='';$('findTopic').value='';browseTopics()}
 $('applyTopics').onclick=()=>{chosen.clear();pendingTopics.forEach(t=>chosen.add(t));syncTopics();$('picker').close();reset()}
}
function findMatches(q,filter){
 const strict=$('match').value==='all',sort=$('sort').value
 const sources=[...chosen]
 const sets=sources.map(t=>{
  const key=aliases[t]||t
  const ids=new Set(rank(key,'','',Infinity).filter(x=>x.strong&&x.total===x.strong).map(x=>x.p))
  for(const p of data)if(p.skills.includes(t))ids.add(p)
  return ids
 })
 const items=rank(q,'',filter,Infinity)
 if(sources.length&&q&&!strict){
  const seen=new Set(items.map(x=>x.p))
  for(const p of data)if(!seen.has(p)&&(!filter||p.types.includes(filter)))items.push({p,score:0,strong:0,total:1,reasons:[],near:[]})
 }
 const hits=[]
 for(const item of items){
  const p=item.p
  if(onlySaved&&!saved.has(keyOf(p)))continue
  const matched=sources.filter((_,i)=>sets[i].has(p))
  const complete=(!q||item.strong===item.total)&&matched.length===sources.length
  if(strict&&!complete)continue
  if(sources.length&&!matched.length&&(!q||!item.strong))continue
  if($('match').value==='any'&&!item.strong&&!matched.length&&q)continue
  if(!q&&!sources.length){hits.push(item);continue}
  hits.push({...item,strong:(item.strong||0)+matched.length,total:(item.total||0)+sources.length,
   reasons:[...(item.reasons||[]),...matched],near:item.near||[],score:item.score+25*matched.length+(complete?10000000:0)})
 }
 const near=$('near').value
 return hits.sort((a,b)=>{
  if(near){const x=distance(near,a.p.city),y=distance(near,b.p.city);if(x!==y)return x<y?-1:1}
  if(sort==='location')return (cityName(a.p.city)||'~').localeCompare(cityName(b.p.city)||'~')||a.p.name.localeCompare(b.p.name)
  if(sort==='popular')return (b.p.popularity||0)-(a.p.popularity||0)||a.p.name.localeCompare(b.p.name)
  if(sort==='name')return a.p.name.localeCompare(b.p.name)
  if(sort==='breadth')return b.p.skills.length-a.p.skills.length||b.score-a.score
  return b.score-a.score
 })
}
