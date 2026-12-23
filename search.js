// Phrase concepts are matched independently of the 50 editorial fields.
const concepts = [
 'ai|artificial intelligence|machine learning|ml|deep learning|neural networks|generative ai|genai|artificial intelligence and machine learning',
 'pharma|pharmaceuticals|pharmaceutical|pharmacy|drug design|drug discovery|drug delivery|drug development|medicinal chemistry|therapeutics|drug research',
 'rare earth|rare earths|earth metals|rare earth metals|rare earth elements|rare earth minerals|lanthanides|ree',
 'critical minerals|critical metals|strategic minerals',
 'extraction|recovery|extractive|separation',
 'recycling|circular economy|waste reuse',
 'healthcare|health care|medical|medicine|clinical|health',
 'medtech|medical devices|medical technology|biomedical engineering',
 'cancer|oncology|anticancer',
 'biotech|biotechnology|bioengineering',
 'data science|analytics|data analytics|data and analytics|data mining',
 'natural language processing|nlp|language models|llms|llm',
 'computer vision|image processing|image recognition',
 'cybersecurity|cyber security|information security|network security|computer security|infosec',
 'chip design|vlsi|semiconductors|semiconductor|microelectronics|chips',
 'quantum computing|quantum information|quantum computation',
 'electric vehicles|ev|evs|electric mobility',
 'batteries|battery|energy storage',
 'clean energy|renewable energy|renewables|green energy|alternative energy',
 'solar|photovoltaics|photovoltaic',
 'climate change|climate|global warming|decarbonisation|decarbonization',
 'sustainability|sustainable|esg',
 'water treatment|wastewater|water purification|waste water|water quality',
 'farming|agriculture|agri|agritech|agricultural',
 'supply chains|supply chain|logistics',
 'fluid dynamics|fluid mechanics|cfd|computational fluid dynamics',
 'robotics|robots|robot',
 'startups|start ups|startup|start up|entrepreneurship|entrepreneurs|entrepreneur|founder|founders',
 'venture capital|vc|startup funding|angel investing|angel investor',
 'finance|financial|finances',
 'fintech|financial technology|digital banking',
 'investing|investments|investment|wealth management|capital markets',
 'economics|economic|economist',
 'public policy|policy|government|governance',
 'teaching|education|pedagogy|educator',
 'mental health|psychology|psychological|mental wellness|mental wellbeing',
 'hr|human resources|human resource|talent management|people management',
 'leadership|leaders|leader|leading teams',
 'ceo|chief executive officer|chief executive',
 'marketing|advertising|branding|brand strategy',
 'storytelling|story telling|narrative',
 'sports|sport|athletics|athletes|athlete',
 'singer|singers|singing|vocalist|musician',
 'dancer|dancers|dancing|choreographer',
 'actor|actors|actress|acting',
 'comedian|comedians|comedy|stand up',
 'motivational speaker|motivational|motivation|inspirational',
 'influencer|influencers|content creator',
 'academic|academia|academics|researcher|professor|faculty|professors',
 'industry|corporate|practitioner|executive',
 'bengaluru|bangalore','guwahati|iitg','hyderabad|iith',
 'diversity|inclusion|inclusive|dei','women empowerment|empowering women|women leaders',
 'journalism|journalist|news media','author|authors|writing|writer',
 'chemical engineering|chemical engineer|chemical engineers|chem eng|chemeng|process engineering',
 'digital transformation|digitization|digitalisation|digitisation'
].map(x=>x.split('|'))
const links=[[0,10],[0,11],[0,12],[1,6],[1,9],[2,3],[6,7],[6,8],[16,17],[18,19],[20,21],[27,28],[29,30],[29,31]]
const norm=s=>' '+s.toLowerCase().normalize('NFKD').replace(/&/g,' and ').replace(/[^a-z0-9]+/g,' ').trim()+' '
const stop=new Set('a applies applying applied across about also an and any are as at based be both by can conference could deliver discuss do event experience experienced expert experts expertise field find for from give giving guest has have help how i in india indian institute interested into is it keynote like looking me need of on or our person please related research seminar session someone speak speaking student students talk talks that the their to us use uses using want we what who will with work working worked workshop would'.split(' '))
// Consume longer phrases first, so "mental health" alone does not imply clinical medicine.
const phrases=concepts.flatMap((group,id)=>group.map(term=>({term,id,text:norm(term)})))
 .sort((a,b)=>b.text.length-a.text.length)
function parse(s){
 let text=norm(s)
 const terms=new Map()
 for(const {id,term,text:phrase} of phrases){
  if(!text.includes(phrase))continue
  if(!terms.has(id))terms.set(id,term)
  text=text.replaceAll(phrase,' ')
 }
 const words=new Set(text.trim().split(/ +/).filter(w=>w.length>1&&!stop.has(w)))
 return {terms,words}
}
function engine(data){
 const df=new Map()
 const docs=data.map(p=>{
  // Names are searchable separately. Do not combine a surname with a job title.
  const name=norm(p.name),skills=p.skills.map(norm)
  const parts=[...p.skills,...(p.types||[]),p.org,p.role,p.city,p.bio,p.experience,...(p.languages||[]),...(p.accomplishments||[])].filter(Boolean)
  const terms=new Map(),text=parts.map(norm).join('|')
  for(const [index,part] of parts.entries()){
   for(const [id,term] of parse(part).terms){
    if(!terms.has(id))terms.set(id,{term,skill:index<skills.length})
   }
  }
  const words=new Set(text.split(/[^a-z0-9]+/).filter(Boolean))
  for(const w of words)df.set(w,1+(df.get(w)||0))
  return {p,name,terms,text,words,skills}
 })
 return (q='',field='',type='',limit=15)=>{
  const {terms,words}=parse(q),needle=norm(q),hits=[]
  const total=terms.size+words.size
  const searching=!!q.trim()
  if(searching&&!needle.trim())return []
  for(const doc of docs){
   const {p,name}=doc
   if((field&&!p.skills.includes(field))||(type&&!p.types.includes(type)))continue
   if(!searching){hits.push({p,score:0});continue}
   if(name===needle||(needle.trim().length>1&&name.includes(needle))){
    hits.push({p,score:name===needle?1e6:500,strong:1,total:1,reasons:['name'],near:[]})
    continue
   }
   let score=0,topics=0
   const reasons=[],near=[]
   for(const [id,requested] of terms){
    const found=doc.terms.get(id)
    if(found){
     const exact=doc.text.includes(norm(requested))
     const context=id>=48&&id<=52
     if(!context)topics++
     score+=context?5:(found.skill?12:8)+(exact&&requested.length>3?3:0)
     reasons.push(exact&&requested.length>3?requested:found.term)
    }else{
     const pair=links.find(([a,b])=>(id===a&&doc.terms.has(b))||(id===b&&doc.terms.has(a)))
     if(pair){score+=2;near.push(doc.terms.get(pair.find(i=>i!==id)).term)}
    }
   }
   for(const word of words){
    const variants=[word]
    if(word.length>3)variants.push(word.endsWith('s')?word.slice(0,-1):word+'s')
    const term=variants.find(w=>doc.words.has(w))
    if(!term)continue
    score+=Math.min(9,3+Math.log((data.length+1)/df.get(term)))
    reasons.push(term)
   }
   if(!score)continue
   const strong=reasons.length
   if(doc.text.includes(needle)&&strong)score+=5
   score+=strong*strong*6+topics*topics*5
   hits.push({p,score,strong,reasons,near:[...new Set(near)],total})
  }
  return hits.sort((a,b)=>b.score-a.score).slice(0,limit)
 }
}
if(typeof module!=='undefined')module.exports=engine

// Approximate city centres, for sorting by distance.
const cities={Mumbai:[19.08,72.88],Delhi:[28.61,77.21],Bengaluru:[12.97,77.59],Hyderabad:[17.39,78.49],Chennai:[13.08,80.27],Kolkata:[22.57,88.36],Pune:[18.52,73.86],Ahmedabad:[23.02,72.57],Jaipur:[26.91,75.79],Lucknow:[26.85,80.95],Kochi:[9.93,76.27],Chandigarh:[30.73,76.78],Indore:[22.72,75.86],Bhopal:[23.26,77.41],Patna:[25.59,85.14],Guwahati:[26.14,91.74],Visakhapatnam:[17.69,83.22],Coimbatore:[11.02,76.96],Nagpur:[21.15,79.09],Surat:[21.17,72.83]}
const cityAliases={bangalore:'Bengaluru','new delhi':'Delhi',bombay:'Mumbai',madras:'Chennai',calcutta:'Kolkata',cochin:'Kochi',vizag:'Visakhapatnam'}
function cityName(s=''){
 const key=s.trim().toLowerCase()
 return cityAliases[key]||Object.keys(cities).find(c=>c.toLowerCase()===key)||s.trim()
}
function distance(from,to){
 const a=cities[cityName(from)],b=cities[cityName(to)]
 if(!a||!b)return Infinity
 const rad=x=>x*Math.PI/180,h=Math.sin(rad(b[0]-a[0])/2)**2+Math.cos(rad(a[0]))*Math.cos(rad(b[0]))*Math.sin(rad(b[1]-a[1])/2)**2
 return Math.round(12742*Math.asin(Math.sqrt(h)))
}
const celebrityTypes=['Speaker','Motivational speaker','Singer','Dancer','Actor','Comedian','Athlete','Influencer']
// Keep a damaged record from breaking the page.
function validProfile(p){
 const text=x=>typeof x==='string'&&!!x.trim()
 if(!p||![p.id,p.name,p.bio].every(text))return false
 if(!Array.isArray(p.types)||!p.types.length||!p.types.every(t=>celebrityTypes.includes(t)))return false
 return Array.isArray(p.skills)&&p.skills.length<=6&&p.skills.every(text)
}
if(typeof module!=='undefined')Object.assign(module.exports,{validProfile,celebrityTypes,cities,cityName,distance})
