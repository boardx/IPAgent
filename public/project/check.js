// Browser checks run entirely in memory. Only static labels and row numbers
// go into messages. The quote service must always recheck the submitted brief.
const fields={
  question:['公开技术问题','Engineering question',8,180,5],
  locator:['原文定位','Source locator',2,100,0],
  title:['原文标题','Title',4,240,2],
  excerpt:['原文摘录','Excerpt',40,1500,20]
}

function clean(raw,key,problem){
  const [,,min,max,letters]=fields[key]
  if(typeof raw!=='string'||raw.length>max)return problem('length')
  if(/[\p{Cf}\p{Cs}\x00-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f]/u.test(raw))return problem('characters')
  const s=raw.trim().replace(/\s+/gu,' ')
  const check=s.normalize('NFKC')
  if(s.length<min||check.length>max)return problem('length')
  if(/^[-+=@]/.test(check)||/[<>@\x60]/.test(check))return problem('characters')
  if(/(?:https?|ftp|file|javascript|mailto)\s*:|data\s*:\s*(?:text|image|application)\/|\/\/[a-z0-9]|www\.|(?:[\w-]+\.)+(?:com|org|gov|net|edu|us|cn|ca|co|io|app|dev|uk|jp|de|fr|ai|info|biz|test|example|xyz)\b/i.test(check)||
    /&(?:lt|gt|#\d+|#x[\da-f]+);|\b(?:bearer\s+[\w.-]{8,}|(?:sk|rk)[_-](?:live_|test_|proj-)?[\w-]{8,}|(?:gh[pousr]_|xox[baprs]-|AKIA)[\w-]{8,}|[a-z\d_-]{1,28}SECRET=)|BEGIN [A-Z ]*PRIVATE KEY|\b(?:api[-_ ]?key|password|passphrase|access[-_ ]?token|client[-_ ]?secret|token|secret)\s*[:=]|(?:密钥|密码|口令)\s*[:=]/i.test(check))return problem('private')
  const chars=check.toLowerCase().match(/\p{L}/gu)||[]
  if(letters?(chars.length<letters||new Set(chars).size<Math.min(letters,4)):!/[\p{N}\p{L}]/u.test(check))return problem('letters')
  return s
}

function publication(raw){
  if(typeof raw!=='string'||raw.length>44)return ''
  const id=raw.normalize('NFKC').trim().toUpperCase().replace(/[ ,._/-]/g,'')
  return /^[A-Z]{2}(?:RE|PP|D|H|S|T|X)?\d{3,15}[A-Z]\d{0,2}$/.test(id)?id:''
}

// Four-character overlap works with or without spaces between words.
function shingles(text){
  const key=text.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'')
  const grams=new Set()
  for(let i=0;i+4<=key.length;i++)grams.add(key.slice(i,i+4))
  return grams.size<12||grams.size<key.length/10?null:grams
}
function tooClose(a,b){
  if(a.size>b.size)return tooClose(b,a)
  if(b.size>a.size*1.3)return false
  let hits=0
  for(const g of a)if(b.has(g))hits++
  return 2*hits/(a.size+b.size)>=.90
}

function inspect(brief,warn){
  const question=clean(brief?.question,'question',reason=>warn('question',reason))
  const list=brief?.records
  if(!Array.isArray(list)||list.length<3||list.length>8)return warn('id','count',0)
  const prior=[],used=new Map()
  const records=Array.from(list,(entry,i)=>{
    if(!entry||typeof entry!=='object'||Array.isArray(entry))return warn('id','id',i)
    const id=publication(entry.id)
    if(!id)warn('id','id',i)
    else if(used.has(id))warn('id','duplicate',i,used.get(id))
    else used.set(id,i)
    const text=key=>clean(entry[key],key,reason=>warn(key,reason,i))
    const locator=text('locator'),title=text('title'),excerpt=text('excerpt')
    if(excerpt){
      const grams=shingles(excerpt)
      if(!grams)warn('excerpt','repeat',i)
      else{
        const previous=prior.find(p=>tooClose(grams,p.grams))
        if(previous)warn('excerpt','similar',i,previous.i)
        prior.push({grams,i})
      }
    }
    return {id,title,locator,excerpt}
  })
  return {question,records}
}

export function normalizeCustom(brief){
  return inspect(brief,()=>{throw Error('invalid custom sources')})
}

function hint(lang,key,reason,row,prior){
  const t=(zh,en)=>lang==='zh'?zh:en
  if(reason==='count')return t('请选择 3–8 篇不同的公开文献。','Choose 3–8 different publications.')
  const prefix=row===undefined?'':t(`文献 ${row+1} · `,`Publication ${row+1} · `)
  if(reason==='id')return prefix+t('请填写含国家或机构代码、编号和种类代码的公开号，例如 US7195322B2。','Include the office, number and kind code, e.g. US7195322B2.')
  if(reason==='duplicate')return prefix+t(`公开号与文献 ${prior+1} 重复，请核对或换一篇。`,`This ID matches publication ${prior+1}. Check the number or choose a different publication.`)
  if(reason==='similar')return prefix+t(`摘录与文献 ${prior+1} 过于相似，请核对出处，选用具有不同技术细节的原文。`,`This excerpt closely matches publication ${prior+1}. Check the source and choose a passage with distinct technical details.`)
  const [zh,en,min,max,letters]=fields[key]
  const label=prefix+t(zh,en)+' · '
  if(reason==='length')return label+t(`请填写 ${min}–${max} 个字符，连续空白按一个字符计算。`,`Use ${min}–${max} characters. Repeated spaces count as one.`)
  if(reason==='characters')return label+t('请使用不含特殊符号、邮箱地址或隐藏字符的纯文本。','Use plain text without special symbols, email addresses or hidden characters.')
  if(reason==='private')return label+t('请改用不含网址、标记或敏感信息的公开文字。','Use public text without links, markup or credentials.')
  if(reason==='repeat')return label+t('重复内容过多，请选取包含具体技术细节的原文。','This passage is repetitive. Choose a passage with more technical detail.')
  if(!letters)return label+t('请注明权利要求、段落或附图编号。','Identify a claim, paragraph or figure.')
  return label+t(`需要至少 ${letters} 个汉字或字母，其中至少 ${Math.min(letters,4)} 个不同。`,`Include at least ${letters} letters or ideographs with ${Math.min(letters,4)} distinct characters.`)
}

export function checkProject(form,lang){
  if(form?.topic!=='custom')return []
  const issues=[]
  inspect(form,(key,reason,i,prior)=>{
    const field=i===undefined?key:`records.${i}.${key}`
    issues.push({field,message:hint(lang,key,reason,i,prior)})
  })
  return issues
}
