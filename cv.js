// The file stays in this tab. Only approved form values are sent to storage.
async function pdfModule(name){
 const r=await fetch('vendor/'+name+'.bin')
 if(!r.ok)throw Error('PDF reader unavailable')
 const js=await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
 return URL.createObjectURL(new Blob([js],{type:'text/javascript'}))
}
let pdfReader
async function cvText(file){
 if(file.size>5*1024*1024)throw Error('Choose a CV under 5 MB.')
 if(/\.txt$/i.test(file.name))return file.text()
 const data=new Uint8Array(await file.arrayBuffer())
 if(/\.docx$/i.test(file.name)){
  const path='word/document.xml'
  const bytes=fflate.unzipSync(data,{filter:f=>f.name===path&&f.originalSize<8000000})[path]
  if(!bytes)throw Error('Cannot read this Word file.')
  const xml=new DOMParser().parseFromString(fflate.strFromU8(bytes),'application/xml')
  return [...xml.getElementsByTagNameNS('*','p')].map(p=>p.textContent.trim()).join('\n')
 }
 if(!/\.pdf$/i.test(file.name))throw Error('Choose PDF, DOCX or TXT.')
 if(!pdfReader){
  const module=await import(await pdfModule('pdf'))
  module.GlobalWorkerOptions.workerSrc=await pdfModule('pdf.worker')
  pdfReader=module
 }
 const doc=await pdfReader.getDocument({data,isEvalSupported:false,disableFontFace:true}).promise
 try{
  let out=''
  for(let i=1;i<=Math.min(doc.numPages,10);i++){
   const page=await doc.getPage(i)
   const {items}=await page.getTextContent()
   let last
   for(const item of items){
    if(!item.str)continue
    const y=item.transform[5]
    if(last&&Math.abs(last-y)>4)out+='\n'
    out+=item.str+' ';last=y
   }
   out+='\n'
  }
  return out
 }finally{await doc.destroy()}
}
function parseCV(raw){
 const lines=raw.split(/\r?\n/).map(s=>s.trim().replace(/\s+/g,' ')).filter(Boolean)
 const text=lines.join('\n')
 const capture=re=>text.match(re)?.[1]?.trim()||''
 const name=lines.slice(0,6).map(l=>l.replace(/^name\s*:?\s*/i,'').split(/[|•]/)[0].trim())
  .find(l=>/^[\p{L}.' -]{3,75}$/u.test(l)&&!/(resume|curriculum|vitae|profile|contact|summary|education|experience|^cv$)/i.test(l))||''
 const email=capture(/([a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,})/i)
 const phone=capture(/((?:\+?91[ .-]?)?[6-9](?:[ .-]?\d){9})\b/)||capture(/(?:phone|mobile|tel)\s*:?\s*(\+?[\d ().-]{8,23})/i)
 const linkedin=capture(/(?:https?:\/\/)?((?:[a-z]+\.)?linkedin\.com\/in\/[\w%-]+)/i)
 const sections=/^(?:(?:professional|work|past|relevant|technical) )?(experience|employment|summary|about me|profile|skills|expertise|education|projects|certifications|awards|languages|publications)\s*(?::\s*(.*))?$/i
 function section(pattern){
  const i=lines.findIndex(l=>pattern.test(l.match(sections)?.[1]||''))
  if(i<0)return ''
  let parts=[lines[i].match(sections)[2]]
  for(let j=i+1;j<lines.length&&!sections.test(lines[j]);j++)parts.push(lines[j])
  return parts.filter(Boolean).join('\n').slice(0,1500)
 }
 const skills=section(/skills|expertise/i).split(/[,;•\n|]/).map(x=>x.trim()).filter(Boolean).slice(0,6).join(', ')
 return {name,email,phone,linkedin:linkedin?'https://'+linkedin:'',skills,
  role:capture(/^(?:title|role|designation)\s*:\s*(.+)$/im),org:capture(/^(?:company|organi[sz]ation|institution)\s*:\s*(.+)$/im),
  city:capture(/^(?:city|location)\s*:\s*(.+)$/im),
  experience:section(/experience|employment/i),bio:section(/summary|about|profile/i)}
}
// A one-row XLSX table. Inline strings keep user text out of Excel formulas.
function workbook(record){
 const columns=Object.keys(record)
 const ns='http://schemas.openxmlformats.org/'
 const office=ns+'officeDocument/2006/relationships'
 const main=ns+'spreadsheetml/2006/main'
 const rel=(type,target)=>'<Relationships xmlns="'+ns+'package/2006/relationships"><Relationship Id="rId1" Type="'+office+'/'+type+'" Target="'+target+'"/></Relationships>'
 const cells=values=>'<row>'+values.map(v=>'<c t="inlineStr"><is><t xml:space="preserve">'+esc((Array.isArray(v)?v.join(', '):v)??'').replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g,'')+'</t></is></c>').join('')+'</row>'
 const files={
  '[Content_Types].xml':'<Types xmlns="'+ns+'package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>',
  '_rels/.rels':rel('officeDocument','xl/workbook.xml'),
  'xl/workbook.xml':'<workbook xmlns="'+main+'" xmlns:r="'+office+'"><sheets><sheet name="Record" sheetId="1" r:id="rId1"/></sheets></workbook>',
  'xl/_rels/workbook.xml.rels':rel('worksheet','worksheets/sheet1.xml'),
  'xl/worksheets/sheet1.xml':'<worksheet xmlns="'+main+'"><sheetData>'+cells(columns)+cells(Object.values(record))+'</sheetData></worksheet>'
 }
 return fflate.zipSync(Object.fromEntries(Object.entries(files).map(([k,v])=>[k,fflate.strToU8(v)])))
}
