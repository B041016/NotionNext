import {useEffect,useMemo,useRef,useState} from 'react'
import Link from 'next/link'
import {useRouter} from 'next/router'
import {BACKGROUND,ICONS} from './assets'
import { THEME_COLORS } from './appearance'
import {categoryCounts,matchPosts,monthCells,validateTools} from './data.mjs'

export function Icon({name,className=''}) {
 return <svg className={'ui-icon '+className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" dangerouslySetInnerHTML={{__html:ICONS[name]||ICONS.notebook}}/>
}
export const Background=()=> <div aria-hidden="true" dangerouslySetInnerHTML={{__html:BACKGROUND}}/>
export function Heading({icon,children}) {return <h2 className="section-title"><Icon name={icon}/>{children}</h2>}
export const TagLink=({tag})=><Link className="tag-link" href={{pathname:'/blog',query:{tag}}}>#{tag}</Link>
export const CategoryLink = ({ category }) => (
  <Link className="tag-link category-link" href={{ pathname: '/blog', query: { category } }}>
    <Icon name="folder" />{category}
  </Link>
)
export function Header({name,onSettings}){
 const router=useRouter(), ref=useRef(null), [pinned,setPinned]=useState(false)
 const nav=[['/','首页','home'],['/blog','博客','book'],['/archive','归档','archive'],['/tools','工具','tool']]
 useEffect(()=>{
   const measure=()=>{
     if(!ref.current)return
     const top=ref.current.getBoundingClientRect().top
     setPinned(top<=1&&window.scrollY>0)
     ref.current.closest('#theme-personal')?.style.setProperty('--nav-height',ref.current.offsetHeight+'px')
   }
   measure();window.addEventListener('scroll',measure,{passive:true});window.addEventListener('resize',measure)
   const ro=typeof ResizeObserver!=='undefined'?new ResizeObserver(measure):null
   if(ref.current)ro?.observe(ref.current)
   return()=>{window.removeEventListener('scroll',measure);window.removeEventListener('resize',measure);ro?.disconnect()}
 },[])
 return <header id="siteHeader" ref={ref} className={pinned?'pinned':''}>
   <Link className="brand" href="/">{name}</Link>
   <nav aria-label="主导航" id="nav">{nav.map(([url,label,icon])=>{
     const path=router.pathname
     const on=url==='/'?path==='/':url==='/blog'?path==='/blog'||path.startsWith('/tag')||path.startsWith('/category')||path.includes('slug')||path.includes('[prefix]'):path.startsWith(url)
     return <Link key={url} className={on?'active':''} href={url} aria-current={on?'page':undefined}><Icon name={icon}/><span>{label}</span></Link>
   })}</nav>
   <button className="settings-trigger iconbtn" onClick={onSettings} aria-label="外观设置"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/><circle cx="9" cy="6" r="2" fill="var(--button-fill)"/><circle cx="15" cy="12" r="2" fill="var(--button-fill)"/><circle cx="11" cy="18" r="2" fill="var(--button-fill)"/></svg><span>设置</span></button>
 </header>
}
export function PostList({posts}){
 return <div className="postgrid">{posts.length?posts.map(p=><article className="post-row" data-lumen-reveal key={p.id}>
   <time className="post-date" dateTime={p.date||undefined}>{p.date}</time>
   <div className="post-content"><Link className="post-title" href={p.href}><h2>{p.title}</h2></Link>
    {p.summary&&<p className="post-excerpt">{p.summary}</p>}
    <div className="post-bottom"><div className="meta">{p.category&&<CategoryLink category={p.category}/>} {p.tags.map(t=><TagLink key={t} tag={t}/>)}</div><Link className="readmore" href={p.href}>阅读全文 <Icon name="arrow"/></Link></div>
   </div>
 </article>):<div className="empty">没有符合条件的文章。</div>}</div>
}
export function BlogList({ posts = [], initialTag = '', initialQuery = '', initialCategory = '' }) {
  const router = useRouter()
  const [filters, setFilters] = useState(() => ({
    category: initialCategory,
    selected: initialTag ? [initialTag] : [],
    q: initialQuery
  }))
  const { category, selected, q } = filters
  const [tagQuery, setTagQuery] = useState('')
  const [page, setPage] = useState(1)
  const tags = useMemo(() => [...new Set(posts.flatMap(p => p.tags))].sort((a, b) => a.localeCompare(b, 'zh-CN')), [posts])
  const categories = useMemo(() => categoryCounts(posts), [posts])
  const matches = useMemo(() => matchPosts(posts, selected, q, category), [posts, selected, q, category])
  const pageCount = Math.max(1, Math.ceil(matches.length / 12))
  const current = Math.min(page, pageCount)

  const { isReady, pathname, query: routerQuery } = router
  useEffect(() => {
    if (!isReady || pathname !== '/blog') return
    const { tag, category, q } = routerQuery
    setFilters({
      category: typeof category === 'string' ? category : '',
      selected: (Array.isArray(tag) ? tag : tag ? [tag] : []).filter(t => tags.includes(t)),
      q: typeof q === 'string' ? q : ''
    })
    setPage(1)
  }, [isReady, pathname, routerQuery, tags])

  function change(next) {
    const value = { ...filters, ...next }
    setFilters(value)
    setPage(1)
    if (pathname !== '/blog' || !isReady) return
    const query = {}
    if (value.category) query.category = value.category
    if (value.selected.length) query.tag = value.selected
    if (value.q.trim()) query.q = value.q
    if (typeof routerQuery.theme === 'string') query.theme = routerQuery.theme
    void router.replace({ pathname, query }, undefined, { shallow: true, scroll: false })
  }

  const visible = tags.filter(t => selected.includes(t) || t.toLowerCase().includes(tagQuery.toLowerCase()))
  const choices = category && !categories.some(([name]) => name === category) ? [...categories, [category, 0]] : categories
  return <section className="list-page">
    <div className="pagehead"><h1><Icon name="book"/>博客</h1><input className="search" type="search" aria-label="搜索文章标题、摘要、分类和标签" placeholder="搜索文章…" value={q} onChange={e => change({ q: e.target.value })}/></div>
    <section className="blog-filter" aria-label="文章筛选">
      <div className="filter-line">
        <span className="filter-label"><Icon name="folder"/>分类</span>
        <div className="filter-options" role="group" aria-label="按分类筛选">
          <button className={'chip ' + (!category ? 'on' : '')} aria-pressed={!category} onClick={() => change({ category: '' })}>全部</button>
          {choices.map(([name, count]) => (
            <button key={name} data-lumen-reveal="zoom" className={'chip ' + (category === name ? 'on' : '')} aria-pressed={category === name} onClick={() => change({ category: name })}>{name} <span className="chip-count">{count}</span></button>
          ))}
          {!choices.length && <span className="tag-empty">暂无分类</span>}
        </div>
      </div>
      <div className="filter-line tag-filter-line">
        <span className="filter-label"><Icon name="tag"/>标签</span>
        <div className="tag-filter-body">
          <div className="tag-searchline">
            <input type="search" className="tag-search" aria-label="查找标签" placeholder="查找标签…" value={tagQuery} onChange={e => setTagQuery(e.target.value)}/>
            {selected.length > 0 && <button className="textbtn" onClick={() => change({ selected: [] })}>清除标签</button>}
          </div>
          <div className="filter-options">
            <button className={'chip ' + (!selected.length ? 'on' : '')} aria-pressed={!selected.length} onClick={() => change({ selected: [] })}>全部</button>
            {visible.map(t => <button key={t} data-lumen-reveal="zoom" aria-pressed={selected.includes(t)} className={'chip ' + (selected.includes(t) ? 'on' : '')} onClick={() => change({ selected: selected.includes(t) ? selected.filter(x => x !== t) : [...selected, t] })}><Icon name="tag"/>{t}</button>)}
            {!visible.length && <span>没有匹配标签</span>}
          </div>
        </div>
      </div>
      <div className="filter-footer"><span aria-live="polite">{matches.length} 篇文章</span><button className="textbtn" onClick={() => { setTagQuery(''); change({ category: '', selected: [], q: '' }) }}>重置筛选</button></div>
    </section>
    <PostList posts={matches.slice((current - 1) * 12, current * 12)}/>
    {pageCount > 1 && <div className="pagination"><button className="btn" disabled={current === 1} onClick={() => setPage(current - 1)}>上一页</button><span>{current} / {pageCount}</span><button className="btn" disabled={current === pageCount} onClick={() => setPage(current + 1)}>下一页</button></div>}
  </section>
}

export function ActivityCalendar({posts}){
 const [month,setMonth]=useState(null),[selected,setSelected]=useState('')
 useEffect(()=>{const [y,m]=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit'}).format(new Date()).split('-').map(Number);setMonth([y,m-1])},[])
 const counts=useMemo(()=>posts.reduce((a,p)=>{if(p.date)(a[p.date]||=([])).push(p);return a},{}),[posts])
 if(!month)return <div className="calendar-placeholder"/>
 const [y,m]=month,prefix=`${y}-${String(m+1).padStart(2,'0')}-`
 function shift(n){const d=new Date(y,m+n,1);setMonth([d.getFullYear(),d.getMonth()]);setSelected('')}
 return <><div className="cal-month"><button className="tiny" aria-label="上个月" onClick={()=>shift(-1)}>‹</button><span>{y} 年 {m+1} 月</span><button className="tiny" aria-label="下个月" onClick={()=>shift(1)}>›</button></div>
   <div className="calendar">{['一','二','三','四','五','六','日'].map(d=><span className="dow" key={d}>{d}</span>)}{monthCells(y,m).map((d,i)=>{
     if(!d)return <span className="day out" key={'blank'+i}/>
     const date=prefix+String(d).padStart(2,'0'),n=counts[date]?.length||0
     return <button key={date} className={'day l'+Math.min(4,n)+(selected===date?' selected':'')} title={`${date} · ${n} 篇`} aria-label={`${date}，${n} 篇文章`} onClick={()=>setSelected(date)}>{d}</button>
   })}</div>
   <div className="legend">少 {[0,1,2,3,4].map(level=><i key={level} className={'heat-'+level}/>)} 多</div>
   {selected&&<div className="caldetail">{selected} · {counts[selected]?.length||0} 篇{(counts[selected]||[]).map(p=><Link key={p.id} href={p.href}>{p.title} →</Link>)}</div>}
 </>
}
export function HomeProfile({ profile }) {
  const [failedImage, setFailedImage] = useState('')
  return <section className="panel home-profile">
    <div className="profile-avatar">
      {profile.avatar && failedImage !== profile.avatar
        ? <img src={profile.avatar} width="76" height="76" alt="" onError={() => setFailedImage(profile.avatar)} />
        : <Icon name="sparkle" />}
    </div>
    <h1>{profile.name}</h1>
    {profile.bio && <p>{profile.bio}</p>}
  </section>
}

export function HomeSidebar({ posts }) {
  const counts = new Map()
  posts.forEach(p => p.tags.forEach(t => counts.set(t, (counts.get(t) || 0) + 1)))
  const tags = [...counts].sort((a, b) => b[1] - a[1]).slice(0, 12)
  return <aside className="side home-side" aria-label="站点概览">
    <section className="panel" data-lumen-reveal><Heading icon="calendar">活动日历</Heading><ActivityCalendar posts={posts}/></section>
    <section className="panel" data-lumen-reveal>
      <div className="subhead"><Heading icon="tag">热门标签</Heading><Link className="readmore" href="/blog">全部</Link></div>
      <div className="side-tags">{tags.map(([t, n]) => <Link href={{ pathname: '/blog', query: { tag: t } }} key={t} className="side-tag" data-lumen-reveal="zoom"><Icon name="tag"/>{t}<span>{n}</span></Link>)}{!tags.length && <p>暂无标签</p>}</div>
    </section>
    <section className="panel" data-lumen-reveal>
      <Heading icon="chart">站点统计</Heading>
      <div className="stats"><div><strong>{posts.length}</strong><span>文章</span></div><div><strong>{categoryCounts(posts).length}</strong><span>分类</span></div><div><strong>{counts.size}</strong><span>标签</span></div></div>
    </section>
  </aside>
}
export function ToolkitList({items=[],warning=''}){
 const [q,setQ]=useState(''),[group,setGroup]=useState('')
 const tools=useMemo(()=>validateTools(items),[items]),groups=[...new Set(tools.map(t=>t.group))]
 const filtered=tools.filter(t=>(!group||t.group===group)&&[t.name,t.desc,t.group].join(' ').toLowerCase().includes(q.trim().toLowerCase()))
 return <section><div className="pagehead"><h1><Icon name="tool"/>工具箱</h1><input className="search" placeholder="搜索工具…" aria-label="搜索工具" value={q} onChange={e=>setQ(e.target.value)}/></div>
   <div className="filter-options tool-filters">{['',...groups].map(g=><button key={g} className={'chip '+(g===group?'on':'')} aria-pressed={g===group} onClick={()=>setGroup(g)}>{g||'全部'}</button>)}</div>
   {warning&&<p className="status">{warning}</p>}<p className="result-count">{filtered.length} 个工具</p>
   {groups.filter(g=>filtered.some(t=>t.group===g)).map(g=><section key={g}><h2 className="grouphead"><Icon name={({'开发与调试':'code','设计与创作':'palette','写作与知识':'book','学习与探索':'study','站点与效率':'globe'})[g]||'tool'}/>{g}</h2><div className="toolgrid">{filtered.filter(t=>t.group===g).map(t=><a className="tool" data-lumen-reveal href={t.url} target="_blank" rel="noopener noreferrer" key={t.url}><span className="toolicon">{t.name.slice(0,2).toUpperCase()}</span><div><h3>{t.name}</h3><p>{t.desc}</p></div><span className="arrow" aria-hidden="true">↗</span></a>)}</div></section>)}
   {!filtered.length&&<div className="empty">暂无匹配工具。</div>}
 </section>
}

export function AppearanceSettings({open,onClose,appearance}){
 const dialog=useRef(null)
 const {prefs,bgUrl,hasFont,status,uploading,loaded,update,upload,reset}=appearance
 useEffect(()=>{const d=dialog.current;if(!d)return;if(open&&!d.open)d.showModal();else if(!open&&d.open)d.close()},[open])
 return <dialog id="settings" ref={dialog} onClose={onClose} aria-label="外观设置" onClick={e=>{if(e.target===e.currentTarget){const r=e.currentTarget.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)onClose()}}}>
   <div className="settings-head"><h2>外观设置</h2><button className="closebtn" onClick={onClose} aria-label="关闭设置">×</button></div>
   <div className="settings-body">
    <section className="setting-group"><Heading icon="image">背景</Heading><div className="background-options">{[['blush','淡粉'],['cloud','雾蓝'],['night','夜色']].map(([id,label])=><button key={id} className="bg-option" aria-pressed={prefs.background===id} onClick={()=>update({background:id})}><span className={'swatch '+id+'-swatch'}/>{label}</button>)}</div><div className="setting-row"><label className="btn file-button">上传背景<input type="file" disabled={!loaded||Boolean(uploading)} accept="image/png,image/jpeg,image/webp" onChange={e=>{void upload('bg',e.target.files?.[0]);e.target.value=''}}/></label>{bgUrl&&<button className="textbtn" onClick={()=>update({background:'custom'})}>已上传背景</button>}</div></section>
    <section className="setting-group">
      <Heading icon="palette">主题颜色</Heading>
      <div className="theme-colors" role="group" aria-label="主题配色">
        {THEME_COLORS.map(([color, label]) => <button key={color} className="color-option" style={{ '--swatch': color }} aria-pressed={(prefs.color || THEME_COLORS[0][0]) === color} onClick={() => update({ color })}><span aria-hidden="true"/>{label}</button>)}
        <label className="custom-color"><input type="color" value={prefs.color || THEME_COLORS[0][0]} aria-label="自定义主题颜色" onChange={e => update({ color: e.target.value })}/>自定义</label>
      </div>
    </section>
    <section className="setting-group"><Heading icon="font">字体</Heading><div className="font-options">{[['lanting','兰亭题序'],['system','系统字体'],['serif','宋体']].map(([id,label])=><button key={id} className="font-option" aria-pressed={prefs.font===id} onClick={()=>update({font:id})}><span className={'sample '+id+'-sample'}>你好，世界</span>{label}</button>)}</div><div className="setting-row"><label className="btn file-button">导入字体<input type="file" disabled={!loaded||Boolean(uploading)} accept=".ttf,.otf,.woff,.woff2" onChange={e=>{void upload('font',e.target.files?.[0]);e.target.value=''}}/></label>{hasFont&&<button className="textbtn" onClick={()=>update({font:'custom'})}>已导入字体</button>}</div><div className="font-preview">你好，世界。记录生活，保持好奇。</div><label className="range-row">字号<input type="range" min="14" max="19" value={prefs.size} onChange={e=>update({size:+e.target.value})}/><output>{prefs.size}px</output></label></section>
    <section className="setting-group"><Heading icon="motion">动效</Heading><label className="switch-row">动态背景与界面动画<input type="checkbox" checked={prefs.motion} onChange={e=>update({motion:e.target.checked})}/></label><label className="range-row">背景不透明度<input type="range" min="10" max="96" step="2" value={prefs.glass} onChange={e=>update({glass:+e.target.value})}/><output>{prefs.glass}%</output></label></section>
    {status&&<p className="status" role="status">{status}</p>}
   </div><div className="settings-foot"><button className="textbtn" onClick={reset} disabled={!loaded||Boolean(uploading)}>恢复默认</button><button className="btn primary" onClick={onClose}>完成</button></div>
 </dialog>
}
