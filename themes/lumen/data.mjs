export const MODEL = 'Qwen2.5-0.5B-Instruct-q4f16_1-MLC'
const text = v => typeof v === 'string' ? v : ''
export function tagNames(p) {
  return [...new Set((Array.isArray(p?.tagItems) && p.tagItems.length
    ? p.tagItems.map(t => t?.name) : (Array.isArray(p?.tags) ? p.tags.map(t => typeof t === 'string' ? t : t?.name) : []))
    .filter(t => typeof t === 'string' && t.trim()).map(t => t.trim()))]
}
export function dayKey(p) {
  const raw = p?.date?.start_date || (typeof p?.date === 'string' ? p.date : '')
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw
  const d = new Date(raw || p?.publishDate || p?.publishDay || 0)
  if (!Number.isFinite(+d) || +d === 0) return ''
  return new Intl.DateTimeFormat('sv-SE', {timeZone:'Asia/Shanghai', year:'numeric',month:'2-digit',day:'2-digit'}).format(d)
}
export function postHref(p) {
  const s = text(p?.href || p?.slug || p?.id).trim()
  if (/^https?:\/\//i.test(s)) return s
  if (!s || /^(?:[a-z][a-z\d+.-]*:|\/\/)/i.test(s)) return '/blog'
  return '/' + s.replace(/^\/+/, '')
}
export function publicPosts(items) {
  return (Array.isArray(items) ? items : []).filter(p => p?.type === 'Post' && p.status === 'Published' && !p.password && p.title)
    .map(p => ({
      id:String(p.id || p.slug || p.href || p.title), title:String(p.title), href:postHref(p),
      date:dayKey(p), tags:tagNames(p), category:text(p.category).trim(), summary:text(p.summary)
    })).sort((a,b)=>b.date.localeCompare(a.date))
}
export function categoryCounts(posts) {
  const counts = new Map()
  for (const {category} of posts) {
    if (category) counts.set(category, (counts.get(category) || 0) + 1)
  }
  return [...counts].sort(([a], [b]) => a.localeCompare(b, 'zh-CN'))
}
export function matchPosts(posts,tags,q,category='') {
  const query=String(q||'').trim().toLowerCase()
  return posts.filter(p => (!category || p.category === category) && tags.every(t=>p.tags.includes(t)) && [p.title,p.summary,p.category,...p.tags].join(' ').toLowerCase().includes(query))
}
export function monthCells(year,month) {
  const start=(new Date(year,month,1).getDay()+6)%7
  return [...Array(start).fill(null),...Array.from({length:new Date(year,month+1,0).getDate()},(_,i)=>i+1)]
}
export function safeToolUrl(s) {
  try {const u=new URL(s);return ['https:','http:'].includes(u.protocol)&&!u.username&&!u.password ? u.href : null}catch{return null}
}
export function validateTools(rows) {
  if(!Array.isArray(rows))return []
  const seen=new Set()
  return rows.flatMap(t=>{
    const url=safeToolUrl(t?.url)
    const name=text(t?.name).trim(), group=text(t?.group).trim()
    if(!url||!name||!group||seen.has(group+'\n'+url))return []
    seen.add(group+'\n'+url)
    return [{url,name,group,desc:text(t?.desc)}]
  })
}
// Walk only the current page's reachable text blocks. Skip subpages, databases,
// transclusions, and embedded content. No secret or locked article is used.
export function articleText(post) {
  if(!post||post.password||post.type!=='Post'||post.status!=='Published')return ''
  const blocks=post.blockMap?.block||{}
  const normalize=s=>String(s||'').replace(/-/g,'').toLowerCase()
  const index=new Map(Object.entries(blocks).map(([id,entry])=>[normalize(id),entry?.value?.value||entry?.value||entry]))
  const root=index.get(normalize(post.id))
  if(!root)return ''
  const visited=new Set(), lines=[]
  const skip=new Set(['page','collection_view','collection_view_page','transclusion_reference','transclusion_container','embed','external_object_instance','breadcrumb','divider','alias'])
  const allowed=new Set(['text','header','sub_header','sub_sub_header','bulleted_list','numbered_list','to_do','toggle','quote','callout','code','table_row','equation'])
  function walk(id,depth) {
    const key=normalize(id)
    if(depth>64||visited.has(key))return
    visited.add(key)
    const b=index.get(key)
    if(!b||skip.has(b.type))return
    if(allowed.has(b.type)){
      const parts=Object.values(b.properties||{}).filter(Array.isArray)
      const s=parts.map(a=>a.map(x=>typeof x?.[0]==='string'?x[0]:'').join('')).join(' ').trim()
      if(s)lines.push(s)
    }
    for(const child of b.content||[])walk(child,depth+1)
  }
  for(const child of root.content||[])walk(child,0)
  return lines.join('\n')
}
export function splitText(s,max=1200) {
  const chars=Array.from(s)
  const result=[]
  for(let i=0;i<chars.length;i+=max)result.push(chars.slice(i,i+max).join(''))
  return result.filter(s=>s.trim())
}
export function fingerprint(s) {
  let h=2166136261
  for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}
  return (h>>>0).toString(16)+'-'+s.length
}
