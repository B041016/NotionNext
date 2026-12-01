import BLOG from '@/blog.config'
import {siteConfig} from '@/lib/config'
import {fetchGlobalAllData} from '@/lib/db/SiteDataApi'
import {DynamicLayout} from '@/themes/theme'
import {publicPosts} from '@/themes/personal/data.mjs'
export default function BlogPage(props){
 return <DynamicLayout theme={siteConfig('THEME',BLOG.THEME,props.NOTION_CONFIG)} layoutName="LayoutBlog" {...props}/>
}
export async function getStaticProps({locale}){
 const data=await fetchGlobalAllData({from:'personal-blog',locale,requireAvailableData:true})
 const {siteInfo,NOTION_CONFIG,tagOptions}=data
 const props=JSON.parse(JSON.stringify({siteInfo:siteInfo||{},NOTION_CONFIG:NOTION_CONFIG||{},tagOptions:tagOptions||[],categoryOptions:[],personalPosts:publicPosts(data.allPages)}))
 return {props,revalidate:process.env.EXPORT?undefined:Math.max(1,Number(siteConfig('NEXT_REVALIDATE_SECOND',BLOG.NEXT_REVALIDATE_SECOND,NOTION_CONFIG))||60)}
}
