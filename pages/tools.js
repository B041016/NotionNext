import BLOG from '@/blog.config'
import { siteConfig } from '@/lib/config'
import { fetchGlobalAllData, getSiteDataByPageId, getPostBlocks } from '@/lib/db/SiteDataApi'
import notionAPI from '@/lib/db/notion/getNotionAPI'
import getPageProperties from '@/lib/db/notion/getPageProperties'
import { extractLangId, extractLangPrefix } from '@/lib/utils/pageId'
import { adapterNotionBlockMap } from '@/lib/utils/notion.util'
import { DynamicLayout } from '@/themes/theme'
import { parseToolkit } from '@/themes/personal/toolkit.mjs'
import { validateTools } from '@/themes/personal/data.mjs'
import exportedToolkit from '@/public/personal/toolkit.json'

function uuid(input) {
  const id = String(input || '').trim().replace(/-/g, '').toLowerCase()
  if (!/^[0-9a-f]{32}$/.test(id)) return null
  return id.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5')
}

function recordEntry(table, id) {
  return Object.entries(table || {}).find(([key]) => uuid(key) === id)?.[1]
}

function unwrap(entry) {
  let current = entry
  for (let i = 0; i < 5 && current; i++) {
    if (current.role === 'none' || current.alive === false) return null
    if (current.type || current.properties || current.schema) return current
    current = current.value
  }
  return null
}

function toolkitCandidate(p) {
  return p?.type === 'Tool' &&
    p.status === 'Published' &&
    !p.password &&
    String(p.slug || '').trim().replace(/^\/+|\/+$/g, '') === 'toolkit'
}

function blocked(reason) {
  console.warn('[Toolkit Direct] BLOCKED:', reason)
  return { personalTools: [], toolWarning: reason }
}

function siteRootId(locale) {
  // Select the same root page as fetchGlobalAllData (including language prefixes).
  const roots = String(BLOG.NOTION_PAGE_ID || '').split(',').map(s => s.trim()).filter(Boolean)
  const chosen = roots.filter((id, i) => i === 0 || extractLangPrefix(id) === locale).at(-1)
  return uuid(extractLangId(chosen || ''))
}

// Honour the site's scheduled-publication setting when enabled.
// If the date contains an unsupported time format, fail closed rather than publish.
function dateAllowed(date, config) {
  if (!siteConfig('POST_SCHEDULE_PUBLISH', false, config) || !date) return true
  const zone = date.time_zone || 'Asia/Shanghai'
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
  }).formatToParts(new Date())
  const fields = Object.fromEntries(parts.map(p => [p.type, p.value]))
  const now = `${fields.year}-${fields.month}-${fields.day} ${fields.hour}:${fields.minute}`
  const boundary = (day, time, fallback) => {
    if (!day) return ''
    const value = `${day} ${time || fallback}`
    if (!/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}(?::\d{2})?$/.test(value)) throw new Error('Unsupported Toolkit publication date')
    return value.slice(0, 16)
  }
  const start = boundary(date.start_date, date.start_time, '00:00')
  const end = boundary(date.end_date, date.end_time, '23:59')
  return (!start || now >= start) && (!end || now <= end)
}

async function readDirectToolkit(id, locale, config) {
  const pageId = uuid(id)
  if (!pageId) return blocked('NOTION_TOOLKIT_PAGE_ID 格式不正确，请填写 Toolkit 页面的 32 位 ID。')
  const rootId = siteRootId(locale)
  if (!rootId) return blocked('无法确认当前站点的 Notion 主数据库 ID。')
  console.log('[Toolkit Direct] reading page:', pageId)

  // Only the database identity/schema are needed from site data, not its page list.
  // The selected database view no longer determines whether the tool page is read.
  const site = await getSiteDataByPageId({ pageId: rootId, from: 'personal-toolkit-schema' })
  const collectionId = uuid(site?.collectionId)
  const schema = site?.schema
  if (!collectionId || !schema || !Object.keys(schema).length) {
    throw new Error('[Toolkit Direct] 无法获取主数据库字段定义，请检查 NOTION_PAGE_ID。')
  }

  // Read the target page directly, without the allPages list or page-block cache.
  // This is server-side only and uses NotionNext's existing request/rate-limit logic.
  let raw
  try {
    raw = await notionAPI.getPage(pageId)
  } catch (e) {
    console.warn('[Toolkit Direct] REQUEST_FAILED:', e?.name || 'Error', e?.statusCode || e?.status || '')
    throw new Error('[Toolkit Direct] Notion 页面请求失败，请检查页面公开权限及连接。')
  }
  const entry = recordEntry(raw?.block, pageId)
  const page = unwrap(entry)
  if (!page || page.type !== 'page' || uuid(page.id) !== pageId || page.alive === false) {
    return blocked('未取得有效 Toolkit 页面，请检查页面 ID、公开权限及是否已删除。')
  }
  if (uuid(page.parent_id) !== collectionId || (page.parent_table && page.parent_table !== 'collection')) {
    return blocked('Toolkit 不属于当前 NotionNext 主数据库，请检查复制的页面链接。')
  }

  // Verify real database properties instead of using getPost(), whose standalone
  // page adapter may assign a synthetic Published status.
  const names = BLOG.NOTION_PROPERTY_NAME || {}
  const fieldNames = new Set(
    ['title', 'type', 'status', 'slug', 'password', 'date'].flatMap(key => [key, names[key]]).filter(Boolean)
  )
  const selectedSchema = Object.fromEntries(Object.entries(schema).filter(([, field]) => fieldNames.has(field?.name)))
  for (const field of ['type', 'status', 'slug']) {
    if (!Object.values(selectedSchema).some(s => s.name === (names[field] || field))) {
      return blocked('主数据库缺少 Toolkit 必需属性：' + field)
    }
  }
  const p = await getPageProperties(pageId, page, selectedSchema, null, [])
  // Check both mapped and literal password properties so an empty alias cannot
  // conceal a nonempty password field.
  const passwordFields = Object.entries(schema).filter(([, s]) => s?.name === 'password' || s?.name === names.password)
  const protectedPage = Boolean(p?.password) || passwordFields.some(([key]) => {
    const value = page.properties?.[key]
    return Array.isArray(value) ? value.some(part => String(part?.[0] || '').trim()) : Boolean(value)
  })
  console.log('[Toolkit Direct] metadata:', JSON.stringify({
    type: p?.type || '', status: p?.status || '', slug: p?.slug || '',
    protected: protectedPage, blocks: Object.keys(raw.block || {}).length
  }))
  if (protectedPage || !toolkitCandidate(p)) {
    return blocked('Toolkit 必须为 Tool / Published / toolkit，且密码为空。')
  }
  if (!dateAllowed(p.date, config)) return blocked('Toolkit 尚未到发布时间或已超过发布期限。')

  const adapted = adapterNotionBlockMap(raw)
  // Only read direct child blocks with valid access and matching parent when
  // parent metadata is present. Never export subpages or other raw Notion data.
  const safeBlocks = {}
  for (const [key, item] of Object.entries(adapted?.block || {})) {
    const normalizedKey = uuid(key)
    if (!normalizedKey) continue
    const value = unwrap(recordEntry(raw.block, normalizedKey))
    if (!value) continue
    if (normalizedKey !== pageId && value.parent_id && uuid(value.parent_id) !== pageId) continue
    safeBlocks[key] = item
  }
  const personalTools = parseToolkit(pageId, { block: safeBlocks })
  console.log('[Toolkit Direct] SUCCESS:', JSON.stringify({ tools: personalTools.length }))
  return {
    personalTools,
    toolWarning: personalTools.length ? '' : '已读取 Toolkit 页面，但未解析出工具。请检查二级标题、带链接的项目符号列表。'
  }
}

export default function ToolsPage(props) {
  return <DynamicLayout theme={siteConfig('THEME', BLOG.THEME, props.NOTION_CONFIG)} layoutName="LayoutTools" {...props} />
}

export async function getStaticProps({ locale }) {
  const data = await fetchGlobalAllData({ from: 'personal-tools', locale, requireAvailableData: true })
  const { siteInfo, NOTION_CONFIG, tagOptions } = data
  let personalTools = [], toolWarning = ''
  const directId = String(process.env.NOTION_TOOLKIT_PAGE_ID || '').trim()

  if (directId) {
    // Explicit page ID has priority; do not silently substitute example data.
    ;({ personalTools, toolWarning } = await readDirectToolkit(directId, locale, NOTION_CONFIG))
  } else {
    // Preserve original V6 behaviour when the new environment variable is absent.
    const matches = (data.allPages || []).filter(toolkitCandidate)
    if (matches.length === 1) {
      const p = matches[0]
      const raw = await getPostBlocks(p.id, 'personal-toolkit', { cacheVersion: p.lastEditedDate })
      if (!raw) throw new Error('Toolkit 数据为空')
      personalTools = parseToolkit(p.id, adapterNotionBlockMap(raw))
      if (!personalTools.length) toolWarning = 'Toolkit 暂无符合格式的工具。'
    } else if (matches.length > 1) {
      throw new Error('请保留唯一的 Published Tool / toolkit 页面。')
    } else if (process.env.PERSONAL_TOOLKIT_FALLBACK === 'true') {
      personalTools = validateTools(exportedToolkit)
      toolWarning = '当前显示手动导出的工具数据。'
    } else {
      toolWarning = '尚未找到 Toolkit 页面，请配置 NOTION_TOOLKIT_PAGE_ID。'
    }
  }

  const props = JSON.parse(JSON.stringify({
    siteInfo: siteInfo || {},
    NOTION_CONFIG: NOTION_CONFIG || {},
    tagOptions: tagOptions || [],
    categoryOptions: [],
    personalTools,
    toolWarning
  }))
  return {
    props,
    revalidate: process.env.EXPORT ? undefined : Math.max(1, Number(siteConfig('NEXT_REVALIDATE_SECOND', BLOG.NEXT_REVALIDATE_SECOND, NOTION_CONFIG)) || 60)
  }
}
