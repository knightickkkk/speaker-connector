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
 'academic|academia|academics|researcher|professor|faculty|professors',
 'industry|corporate|practitioner|executive',
 'bengaluru|bangalore','guwahati|iitg','hyderabad|iith',
 'diversity|inclusion|inclusive|dei','women empowerment|empowering women|women leaders',
 'journalism|journalist|news media','author|authors|writing|writer',
 'digital transformation|digitization|digitalisation|digitisation'
].map(x=>x.split('|'))
const links=[[0,10],[0,11],[0,12],[1,6],[1,9],[2,3],[6,7],[6,8],[16,17],[18,19],[20,21],[27,28],[29,30],[29,31]]
const norm=s=>' '+s.toLowerCase().normalize('NFKD').replace(/&/g,' and ').replace(/[^a-z0-9]+/g,' ').trim()+' '
const stop=new Set('a about across also an and any are as at based be both by can conference could deliver discuss do event experience experienced expert experts expertise field find for from give giving guest has have help how i in india indian institute interested into is it keynote like looking me need of on or our person please related research seminar session someone speak speaker speakers speaking student students talk talks that the their to us use uses using want we what who will with work working worked workshop would'.split(' '))
const phrases=concepts.flatMap((g,i)=>g.map(w=>[norm(w),i])).sort((a,b)=>b[0].length-a[0].length)
function parse(s){
 let t=norm(s), ids=new Set()
 for(const [w,i] of phrases)if(t.includes(w)){ids.add(i);t=t.replaceAll(w,' ')}
 return {ids,words:[...new Set(t.trim().split(/ +/).filter(w=>w.length>1&&!stop.has(w)))]}
}
function engine(data){
 const df={},docs=data.map(p=>{
  const tags=norm(p.skills.join(' ')),full=norm([p.name,p.role,p.department,p.org,...p.skills].join(' ')),ids=new Set()
  for(const [w,i] of phrases)if(full.includes(w))ids.add(i)
  for(const w of new Set(full.trim().split(' ')))df[w]=(df[w]||0)+1
  return {p,tags,full,ids}
 })
 return (q='',field='',route='',limit=15)=>{
  const {ids,words}=parse(q),needle=norm(q),hits=[]
  for(const {p,tags,full,ids:has} of docs){
   if(field&&p.field!==field||route&&route!==p.type)continue
   let score=0,strong=0,reasons=[],near=[]
   for(const i of ids){
    if(has.has(i)){
     let term=concepts[i].slice().sort((a,b)=>b.length-a.length).find(w=>tags.includes(norm(w)))||concepts[i].find(w=>full.includes(norm(w)))
     score+=tags.includes(norm(term))?12:8;strong++;reasons.push(term)
    }else if(links.some(([a,b])=>a===i&&has.has(b)||b===i&&has.has(a))){score+=2;near.push(concepts[i][0])}
   }
   for(let w of words){
    let term=[w,w.endsWith('s')?w.slice(0,-1):w+'s'].find(v=>full.includes(norm(v)))
    if(term){strong++;score+=Math.min(9,3+Math.log(1001/(df[term]||1)));reasons.push(term)}
   }
   if(q.trim()){
    if(norm(p.name)===needle)score+=100
    if(full.includes(needle)&&needle.trim().length>1&&strong)score+=5
    if(!score)continue
    score+=strong*strong*6
   }
   hits.push({p,score,strong,reasons,near,total:ids.size+words.length})
  }
  hits.sort((a,b)=>b.score-a.score)
  return hits.slice(0,limit)
 }
}
if(typeof module!=='undefined')module.exports=engine
