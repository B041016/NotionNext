import BLOG from '@/blog.config'
import {siteConfig} from '@/lib/config'
import {fetchGlobalAllData,getPostBlocks} from '@/lib/db/SiteDataApi'
import {adapterNotionBlockMap} from '@/lib/utils/notion.util'
import {DynamicLayout} from '@/themes/theme'
import {parseToolkit} from '@/themes/personal/toolkit.mjs'
import {validateTools} from '@/themes/personal/data.mjs'
import exportedToolkit from '@/public/personal/toolkit.json'
export default function ToolsPage(props){
 return <DynamicLayout theme={siteConfig('THEME',BLOG.THEME,props.NOTION_CONFIG)} layoutName="LayoutTools" {...props}/>
}
export async function getStaticProps({locale}){
 const data=await fetchGlobalAllData({from:'personal-tools',locale,requireAvailableData:true})
 const {siteInfo,NOTION_CONFIG,tagOptions}=data
 console.log('[Toolkit Debug]', JSON.stringify({
  total: data.allPages?.length || 0,
  candidates: (data.allPages || [])
    .filter(p =>
      p.title === 'Toolkit' ||
      p.type === 'Tool' ||
      p.slug === 'toolkit'
    )
    .map(p => ({
      title: p.title,
      type: p.type,
      status: p.status,
      slug: p.slug,
      protected: Boolean(p.password)
    }))
}))
 const matches=(data.allPages||[]).filter(p=>p.type==='Tool'&&p.status==='Published'&&!p.password&&String(p.slug||'').replace(/^\/+|\/+$/g,'')==='toolkit')
 let personalTools=[],toolWarning=''
 if(matches.length===1){
   try{
     const p=matches[0],raw=await getPostBlocks(p.id,'personal-toolkit',{cacheVersion:p.lastEditedDate})
     if(!raw)throw Error('Toolkit 数据为空')
     personalTools=parseToolkit(p.id,adapterNotionBlockMap(raw))
     if(!personalTools.length)toolWarning='Toolkit 暂无符合格式的工具。'
   }catch(e){throw Error('Toolkit 同步失败，请检查公开页面及正文格式。')}
 }else if(matches.length>1){throw Error('请保留唯一的 Published Tool / toolkit 页面。')}
 else if(process.env.PERSONAL_TOOLKIT_FALLBACK==='true'){personalTools=validateTools(exportedToolkit);toolWarning='当前显示手动导出的工具数据。'}
 else{toolWarning='尚未找到已公开发布的 Toolkit 页面。'}
 const props=JSON.parse(JSON.stringify({siteInfo:siteInfo||{},NOTION_CONFIG:NOTION_CONFIG||{},tagOptions:tagOptions||[],categoryOptions:[],personalTools,toolWarning}))
 return {props,revalidate:process.env.EXPORT?undefined:Math.max(1,Number(siteConfig('NEXT_REVALIDATE_SECOND',BLOG.NEXT_REVALIDATE_SECOND,NOTION_CONFIG))||60)}
}
