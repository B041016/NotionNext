import {useEffect,useMemo,useState} from 'react'
import Link from 'next/link'
import {useRouter} from 'next/router'
import {siteConfig} from '@/lib/config'
import BLOG from '@/blog.config'
import NotionPage from '@/components/NotionPage'
import ShareBar from '@/components/ShareBar'
import Comment from '@/components/Comment'
import {PostLock} from '../example/components/PostLock'
import {AIProvider,PostSummary,useAI} from './AI'
import {articleText,dayKey,publicPosts,tagNames} from './data.mjs'
import {AppearanceSettings,Background,BlogList,CategoryLink,Header,Heading,HomeProfile,HomeSidebar,Icon,PostList,TagLink,ToolkitList} from './UI'
import {useAppearance} from './appearance'
import {usePageMotion} from './Motion'
import {Style} from './style'
import CONFIG from './config'

export function LayoutBase({children,NOTION_CONFIG,slotTop}){
 const appearance=useAppearance(),[settings,setSettings]=useState(false)
 const {prefs,bgUrl}=appearance
 const name=siteConfig('PERSONAL_NAME',CONFIG.PERSONAL_NAME,NOTION_CONFIG)||CONFIG.PERSONAL_NAME
 const router=useRouter()
 const home=router.pathname==='/'
 const routeKey=router.asPath.split(/[?#]/,1)[0]
 const {page,entered,navigating}=usePageMotion(prefs.motion,router,routeKey)
 const background=prefs.background==='custom'&&!bgUrl?'blush':prefs.background
 return <div id="theme-personal" className={prefs.motion?'':'motion-off'} data-background={background} data-font={prefs.font}
  style={{'--font-size':prefs.size+'px','--sheet-alpha':prefs.glass/100,'--custom-wallpaper':bgUrl?`url("${bgUrl}")`:'none','--lumen-color':prefs.color||undefined}}>
   <Style/>
   <Background/>
   <AIProvider>
     <div className={'shell'+(home?' home-shell':'')}><Header name={name} onSettings={()=>setSettings(true)}/>
       {navigating&&<div className="route-progress" aria-hidden="true"/>}
       <main className="personal-main">
         <div className={'page lumen-page '+(entered?'lumen-entered':'lumen-first')} key={routeKey} ref={page}>
           <div className="lumen-page-light" aria-hidden="true"/>
           {slotTop}{children}
         </div>
       </main>
       <footer><span>© {new Date().getFullYear()} {name}</span><Link href="/archive">所有文章 ↗</Link></footer>
     </div>
     <AppearanceSettings open={settings} onClose={()=>setSettings(false)} appearance={appearance}/>
   </AIProvider>
 </div>
}
export function LayoutIndex({posts=[],latestPosts=[],notice,siteInfo,NOTION_CONFIG}){
 const all=useMemo(()=>publicPosts(posts.length?posts:latestPosts),[posts,latestPosts])
 const router=useRouter()
 const avatar=String(siteConfig('AVATAR',siteInfo?.icon,NOTION_CONFIG) || siteInfo?.icon || '')
 const profile={
   name:siteConfig('AUTHOR',BLOG.AUTHOR,NOTION_CONFIG),
   bio:siteConfig('BIO',BLOG.BIO,NOTION_CONFIG),
   avatar:avatar?.startsWith('/')&&!avatar.startsWith('//')?`${router.basePath}${avatar}`:avatar
 }
 const recentCount=Number(siteConfig('PERSONAL_RECENT_COUNT',CONFIG.PERSONAL_RECENT_COUNT,NOTION_CONFIG))||CONFIG.PERSONAL_RECENT_COUNT
 return <div className="columns home-columns">
   <HomeProfile profile={profile}/>
   <div className="left home-content">
     {notice&&!notice.password&&<section className="home-notice"><div className="subhead"><Heading icon="bell">{notice.title||'公告'}</Heading><time className="notice-date">{dayKey(notice)}</time></div>{notice.blockMap?<div className="notice-body"><NotionPage post={notice}/></div>:<p>{notice.summary||'暂无公告正文。'}</p>}</section>}
     <section className="home-feed" data-lumen-reveal><div className="subhead feed-heading"><Heading icon="notebook">最近文章</Heading><Link className="readmore" href="/blog">全部文章 <Icon name="arrow"/></Link></div><PostList posts={all.slice(0,recentCount)}/></section>
   </div>
   <HomeSidebar posts={all}/>
 </div>
}
export function LayoutPostList({posts=[],tag,category}){
 const all=useMemo(()=>publicPosts(posts),[posts])
 return <BlogList posts={all} initialTag={typeof tag==='string'?tag:tag?.name||''} initialCategory={typeof category==='string'?category:category?.name||''}/>
}
export function LayoutBlog({personalPosts=[]}){return <BlogList posts={personalPosts}/>}
export function LayoutTools({personalTools=[],toolWarning=''}){return <ToolkitList items={personalTools} warning={toolWarning}/>}
export function LayoutSearch({posts=[],keyword}){return <BlogList posts={publicPosts(posts)} initialQuery={typeof keyword==='string'?keyword:''}/>}
export function LayoutArchive({posts=[],archivePosts}){
 const all=publicPosts(posts.length?posts:Object.values(archivePosts||{}).flat())
 const years=[...new Set(all.map(p=>p.date.slice(0,4)||'未注明日期'))]
 return <section className="archive"><div className="pagehead"><h1><Icon name="archive"/>归档</h1></div>{!years.length&&<p className="empty">暂无归档文章。</p>}{years.map(y=><section key={y} data-lumen-reveal><h2 className="year">{y}</h2><div className="timeline">{all.filter(p=>(p.date.slice(0,4)||'未注明日期')===y).map(p=><Link key={p.id} href={p.href} data-lumen-reveal><time>{p.date.slice(5)}</time><span>{p.title}</span></Link>)}</div></section>)}</section>
}
export function LayoutCategoryIndex({categoryOptions=[]}){
 return <section className="list-page">
   <div className="pagehead"><h1><Icon name="folder"/>分类</h1></div>
   <div className="filter-options">{categoryOptions.map(({name})=><CategoryLink key={name} category={name}/>)}</div>
   <Link className="btn" href="/blog">浏览全部文章</Link>
 </section>
}
export function LayoutTagIndex({tagOptions=[]}){
 return <section className="list-page"><div className="pagehead"><h1><Icon name="tag"/>标签</h1></div><div className="filter-options">{tagOptions.map(t=><TagLink key={t.name} tag={t.name}/>)}</div><Link className="btn" href="/blog">返回博客</Link></section>
}
function Catalog({toc=[],postId}){
 const [active,setActive]=useState(''),[progress,setProgress]=useState(0)
 useEffect(()=>{
   function read(){
     const body=document.querySelector('#article-wrapper'),header=document.querySelector('#siteHeader')
     if(!body)return
     const offset=(header?.offsetHeight||74)+28
     const b=body.getBoundingClientRect()
     setProgress(Math.max(0,Math.min(100,Math.round((innerHeight-b.top)/Math.max(1,b.height)*100))))
     const sections=body.querySelectorAll('.notion-h')
     let last=''
     sections.forEach(h=>{if(h.getBoundingClientRect().top<=offset)last=(h.getAttribute('data-id')||h.id||'').replace(/-/g,'')})
     setActive(last)
   }
   read();window.addEventListener('scroll',read,{passive:true});window.addEventListener('resize',read)
   return()=>{window.removeEventListener('scroll',read);window.removeEventListener('resize',read)}
 },[postId])
 if(!toc.length)return null
 return <aside className="article-side"><Heading icon="list">文章目录</Heading><div className="reading-track"><div style={{width:progress+'%'}}/></div><span className="status">阅读进度 {progress}%</span><nav className="toc-list" aria-label="文章目录">{toc.map(t=>{
   const id=String(t.id||'').replace(/-/g,'')
   return <a key={id} href={'#'+id} className={active===id?'current':''} style={{paddingLeft:9+Math.min(4,Math.max(0,t.indentLevel||0))*10}} onClick={e=>{
     const el=document.getElementById(id)||[...document.querySelectorAll('#article-wrapper .notion-h')].find(h=>(h.getAttribute('data-id')||'').replace(/-/g,'')===id)
     if(el){e.preventDefault();el.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches||document.getElementById('theme-personal')?.classList.contains('motion-off')?'instant':'smooth',block:'start'})}
   }}>{t.text}</a>
 })}</nav></aside>
}
function Article({post}){
 const ai=useAI(),body=useMemo(()=>articleText(post),[post])
 const setArticle=ai?.setArticle
 useEffect(()=>{if(!setArticle)return;setArticle(body?{id:post.id,title:post.title,body}:null);return()=>setArticle(null)},[setArticle,body,post.id,post.title])
 const isPublic=post.type==='Post'&&post.status==='Published'&&!post.password
 return <div className={'columns article-columns '+(!post.toc?.length?'no-toc':'')}><article className="article">
   <Link className="backlink" href="/blog">← 返回博客</Link><h1>{post.title}</h1>
   {isPublic&&<PostSummary key={post.id} post={post} body={body}/>}
   <div className="meta article-meta"><time>{dayKey(post)}</time>{post.category&&<CategoryLink category={post.category}/>} {tagNames(post).map(t=><TagLink key={t} tag={t}/>)}</div>
   <div id="article-wrapper">{post.blockMap?<NotionPage post={post}/>:<p>暂无正文。</p>}<ShareBar post={post}/></div>
   <Comment frontMatter={post}/>
   <div className="article-end"><Link className="btn" href="/blog">← 返回文章列表</Link><button className="btn" onClick={()=>window.scrollTo({top:0,behavior:'auto'})}>回到顶部 ↑</button></div>
 </article>{post.toc?.length>0&&<Catalog toc={post.toc} postId={post.id}/>}</div>
}
export function LayoutSlug({post,lock,validPassword}){
 if(lock)return <PostLock validPassword={validPassword}/>
 if(!post)return <Layout404/>
 return <Article key={post.id||post.slug} post={post}/>
}
export function Layout404(){return <div className="empty"><h1>404</h1><p>未找到页面。</p><Link className="btn primary" href="/">返回首页</Link></div>}
export const THEME_CONFIG=CONFIG
