import {validateTools} from './data.mjs'
const normalize=s=>String(s||'').replace(/-/g,'').toLowerCase()
export function parseToolkit(id,recordMap){
 const index=new Map(Object.entries(recordMap?.block||{}).map(([key,e])=>[normalize(key),e?.value?.value||e?.value||e]))
 const root=index.get(normalize(id))
 if(!root||!Array.isArray(root.content))throw Error('Toolkit 正文读取失败')
 let group='',result=[]
 for(const key of root.content){
   const block=index.get(normalize(key))
   const parts=block?.properties?.title
   if(!Array.isArray(parts))continue
   const plain=parts.map(p=>typeof p?.[0]==='string'?p[0]:'').join('').trim()
   if(['sub_header','heading_2'].includes(block.type)){group=plain;continue}
   if(!group||!['bulleted_list','bulleted_list_item'].includes(block.type))continue
   const linked=parts.find(p=>typeof p?.[0]==='string'&&p[1]?.some?.(d=>d?.[0]==='a'&&typeof d[1]==='string'))
   if(!linked)continue
   const url=linked[1].find(d=>d?.[0]==='a')[1],name=linked[0].trim()
   const desc=plain.slice(plain.indexOf(name)+name.length).replace(/^[\s—–\-：:]+/,'')
   result.push({group,name,url,desc})
 }
 return validateTools(result)
}
