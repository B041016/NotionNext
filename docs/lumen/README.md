# Personal V6 · NotionNext 淡粉博客部署包

## 1. 本次交付与适用范围

本包是 **NotionNext 源码覆盖包**，不是单独 HTML 网站，不需要把原型自行改写成 React。
基于 NotionNext 上游 main（查阅时 package.json 版本 4.11.0）的 Pages Router、
DynamicLayout、主题目录扫描、SiteDataApi 与 NotionPage 接口编写。
如果你的 fork 是较老版本，先升级或核对这些接口。保留原上游仓库的核心文件和依赖。
本包未使用你的 GitHub 仓库、Notion 数据库或 Netlify 账户实测，不能视为已经部署成功。

本版四项导航：首页、博客、归档、工具。删除个人介绍与分类界面：
- 首页：公告、最近文章，侧栏为活动日历、热门标签、站点统计。
- 博客：单列，无侧栏，独立多选标签、标签名称检索、关键词搜索、分页；
  多标签取交集，关键词匹配标题、摘要与标签（不是全文检索）。
- 归档：按年份展示；文章按 Notion 实际日期排列。
- 工具：只读取公开的 type=Tool、status=Published、slug=toolkit 页面，按二级标题分组。
- 文章详情：真实 Notion 正文渲染、标题下方 AI 摘要、目录及阅读进度。
- 原有分类字段、旧分类路由不必从 NotionNext 核心删除，避免旧链接失效。
  旧分类索引在本主题只给出回到博客的入口；不再提供分类选择或展示。
- 淡粉磨砂、双色图标、全屏动态背景、滚动吸顶、字体/背景/字号/透明度设置，
  以及可拖动的右下角四角星芒 AI 小球。
- AI 使用 `@mlc-ai/web-llm` **0.2.89**，浏览器端 WebGPU + Worker。
  不需要 Ollama、云端模型 API、API Key 或 Netlify GPU。

## 2. GitHub 新分支上传步骤

1. 从自己原本可正常部署的 NotionNext `main` 新建 `personal-v6` 分支。
2. 解压 ZIP；所有文件按解压后的相对路径上传到该分支的仓库根目录。
   不要再套一层 Personal-v6 文件夹。
3. 若此前只上传了 V5 原型，可以保留原 `public/preview` 或删除它；
   不要用旧预览作为正式入口。
4. 若之前已有同名主题、blog 或 tools 自定义路由，先备份并检查冲突。
   Next.js 不允许 `pages/blog.js` 和 `pages/blog/index.js` 同时占据同一路由；
   tools 同理。Notion 文章也不要使用保留路径 `blog`、`tools`、`archive`。
5. 保留原仓库的 `blog.config.js`、`pages/_app.js`、`pages/index.js`、
   `next.config.js`、`netlify.toml`、`package.json` 和 `yarn.lock`。
   不要把下面的依赖示例 JSON 当成整份 package.json。

目标路径（逐项上传）：

| 文件 | 目标位置 |
|---|---|
| index.js | themes/personal/index.js |
| config.js | themes/personal/config.js |
| style.js | themes/personal/style.js |
| UI.js | themes/personal/UI.js |
| assets.js | themes/personal/assets.js |
| data.mjs | themes/personal/data.mjs |
| toolkit.mjs | themes/personal/toolkit.mjs |
| AI.js | themes/personal/AI.js |
| ai.worker.js | themes/personal/ai.worker.js |
| blog.js | pages/blog.js |
| tools.js | pages/tools.js |
| theme.css | public/personal/theme.css |
| toolkit.json | public/personal/toolkit.json |
| install-personal.cjs | scripts/install-personal.cjs |
| export-personal-toolkit.py | scripts/export-personal-toolkit.py |
| prepare_font.py | scripts/prepare_font.py |
| test-personal.mjs | scripts/test-personal.mjs |
| Toolkit.md | docs/personal-v6/Toolkit.md |
| Toolkit.csv | docs/personal-v6/Toolkit.csv |
| package-dependency.json | docs/personal-v6/package-dependency.json |
| README.md | docs/personal-v6/README.md |
| netlify.example.toml | docs/personal-v6/netlify.example.toml |

GitHub 网页上传文本：Add file → Create new file，文件名直接输入完整相对路径，
粘贴内容并 Commit 到 personal-v6。也可本地整理后用 Git/GitHub Desktop 提交整个目录。
docs 目录中的文档不影响运行，可只保存在本地。
不修改上游主题注册文件：当前 NotionNext 会扫描 themes 子目录。

## 3. 依赖：必须先更新 package.json 与 yarn.lock

在本地 checkout 新分支，或 GitHub 网页 Code → Codespaces 中打开该分支。
使用 Node.js 22 与 Yarn 1.22.22，执行：

```bash
corepack enable
corepack prepare yarn@1.22.22 --activate
yarn add --exact @mlc-ai/web-llm@0.2.89
```

或者，在仓库根目录执行：

```bash
node scripts/install-personal.cjs
```

二选一。预期 package.json 的原有 dependencies 中新增（若原已存在则替换版本）：

```json
"@mlc-ai/web-llm": "0.2.89"
```

提交实际变化后的 `package.json` 与 `yarn.lock`。
**不要只修改 package.json 而保持不匹配的 yarn.lock；不要用空 lockfile 或删掉原依赖。**
本包不提供一份猜测生成的完整 package.json/yarn.lock，因为你的 fork 版本与依赖树未知。
若在 Codespaces 中提交：

```bash
git status
git add package.json yarn.lock
git commit -m "Pin WebLLM 0.2.89"
git push origin personal-v6
```

在真实 checkout 可先运行 `node scripts/test-personal.mjs` 进行数据逻辑测试。
再设置本地 `.env.local`，执行 `yarn dev`、`yarn build` 验证。

## 4. Notion 设置

使用既有 NotionNext 内容根页面，保留原模板字段与原来已有的分类字段。
不再需要为文章填写 category，但不要强行删除上游使用的字段或更改旧文章的 URL。

### 主库

title、type、status、slug、tags、date、summary、password 等字段沿用原模板。
`summary` 为富文本/文本；`tags` 为多选。正常文章 type=Post、status=Published。
有 password 的文章仍走上游保护流程，且不纳入公开列表、活动统计和 AI 上下文。

### 公告

主库新建公告：type=Notice，status=Published。正文填写公告。
不设置公告密码。首页通过上游 `notice` 数据及 NotionPage 渲染。
没有公告时首页直接呈现最近文章。

### Toolkit

主库中新建唯一一条记录：
- title = Toolkit
- type = Tool（需要手动新增单选选项）
- status = Published
- slug = toolkit
- password 留空
- tags 可留空

导入 `docs/personal-v6/Toolkit.md`，复制正文到这个页面。
每一组使用二级标题（Heading 2），每条工具使用带链接的项目符号列表：

```markdown
## 开发与调试

- [GitHub](https://github.com/) — 代码托管与版本管理
```

正式 `/tools` 路由使用 NotionNext 的 `fetchGlobalAllData`、
`getPostBlocks` 和 `adapterNotionBlockMap` 在服务端读取此页。
只提取页面直属分组标题、列表中第一个普通 HTTP/HTTPS 链接及说明；
不会执行页面中的 HTML/JS，也不读取嵌套页面作为工具。
修改 Notion 工具页之后，随上游数据缓存与 Next.js ISR 刷新而更新，
不是每次客户端访问都直接向 Notion 发请求。

`Toolkit.csv` 是备用的独立表格模板，不需要同时导入。
若希望手动导出 Markdown：将 Notion 导出文本更新到 docs/personal-v6/Toolkit.md，
然后执行：

```bash
python scripts/export-personal-toolkit.py
```

把生成的 `public/personal/toolkit.json` 提交到 GitHub。
手动数据仅在未找到公开 Toolkit 时，并且显式设置
`PERSONAL_TOOLKIT_FALLBACK=true` 时使用。默认不会假装示例工具就是你的 Notion 数据。
若已找到一个 Toolkit 但 Notion 读取失败，构建/ISR 会报告错误而非悄悄展示旧示例。
正常情况下不需要 Notion 官方 API token，也不需要自建 Notion API 服务。

## 5. 字体（使用你自己持有的原始字体）

本包不附带字体二进制。请使用你已经提供过的 Aa 兰亭题序·国风行楷，
确认公开网站嵌入许可后，在本地解压你原来的字体 ZIP。

```bash
python -m pip install "fonttools[woff]"
python scripts/prepare_font.py "你的字体.ttf" --output public/fonts/lanting.woff2
```

将你生成的 `public/fonts/lanting.woff2` 上传到新分支。
主题会从此 URL 加载它，不需要修改 CSS。
源字体的 vhea 1.1 存在 Chromium 横排网页兼容问题，转换脚本会移除相关竖排表。
若暂不上传，网页会使用系统宋体/衬线备用字体，外观设置仍可导入本地字体。
此处字体授权由站点作者确认；转换不授予新的许可。
外观设置的自定义图片与字体只存储在当前浏览器 IndexedDB，不上传服务器。

## 6. Netlify 正式部署

建议先创建独立测试项目，不覆盖原站点。
Netlify Dashboard → Add new project → Import an existing project → GitHub →
选择 NotionNext 仓库 → Branch to deploy = personal-v6。
如果原项目已经连接该仓库，可在持续部署设置中选择生产分支或开启分支部署。

构建设置：
- Base directory: 留空，仓库根目录
- Package directory: 留空
- Build command: `yarn run build`
- Publish directory: `.next`
- Node.js: 22
- Functions directory: 默认
- Next.js adapter: 保留原有 NotionNext Netlify 配置

上游 netlify.toml 若仍有效就原样保留。
若没有，参考 `docs/personal-v6/netlify.example.toml`，复制到根目录并改名 netlify.toml。
不要用纯静态 export，也不要将 publish 改成 public。

环境变量：

| Key | Value |
|---|---|
| NODE_VERSION | 22 |
| NOTION_PAGE_ID | 真实 Notion 根页面 ID |
| NEXT_PUBLIC_THEME | personal |
| NEXT_PUBLIC_LANG | zh-CN |
| NEXT_PUBLIC_APPEARANCE | light |
| NEXT_PUBLIC_POST_LIST_STYLE | scroll |
| NEXT_PUBLIC_REVALIDATE_SECOND | 60 |
| NEXT_PUBLIC_LINK | 站点 HTTPS URL |
| PERSONAL_TOOLKIT_FALLBACK | false（可选） |

若 Notion Config 页面已定义 `THEME`、`POST_LIST_STYLE` 等，它们可能覆盖环境变量。
把 Config 的 THEME 改为 `personal`，POST_LIST_STYLE 改为 `scroll`，或删除旧覆盖。
POST_LIST_STYLE=scroll 让上游首页传入完整公开文章元数据供热力日历统计，
本主题首页仍只显示最近六篇。对于很大的文章库，后续可改为服务端按日期聚合以减小首页数据体积。
建议关闭 POST_LIST_PREVIEW，避免首页无谓加载文章正文。

站名在 `themes/personal/config.js` 的 PERSONAL_NAME 修改，
也可以尝试在 Notion Config 中设置 PERSONAL_NAME。无需 Logo。

完成上述步骤后点击 Deploy，查看构建日志。
若出现 `Cannot find module '@mlc-ai/web-llm'`，确认依赖与 lockfile 已提交。
若出现 theme fallback，检查主题路径、THEME 覆盖及当前分支。
若工具不存在，检查 Notion type/status/slug 与页面公开权限。
如果上游版本与本包不一致，先升级到相近接口的 NotionNext 版本或针对该版本适配。

## 7. 网页 AI 和文章自动摘要

依赖固定为 `@mlc-ai/web-llm`: `0.2.89`，
默认模型 `Qwen2.5-0.5B-Instruct-q4f16_1-MLC`。
该模型在 0.2.89 的官方内置清单中存在，预计显存需求约 945 MB，
首次下载的实际大小与显存需求不是同一指标。
用户需要网络下载模型、支持 WebGPU 的浏览器及 HTTPS/localhost。
下载和推理发生在访客浏览器内，不调用收费云模型 API。
第一次打开博客不会自动下载模型；访客点击启用后才加载。
AI 聊天和摘要共用同一个 Web Worker 模型实例，避免重复加载和主线程长时间阻塞。
悬浮球默认浏览器右下角，可拖动。模型已启用后跨页面复用，
刷新后需要重新初始化（通常会复用浏览器缓存）。

文章标题下：
- Notion `summary` 已有值：直接显示保存的摘要，任何访客均可阅读。
- 为空：提示启用网页 AI；模型就绪后自动归纳当前公开文章，不需要再手动发送问题。
- 每篇公开文章的摘要在用户浏览到它且模型已启用时自动生成，缓存以正文指纹和模型版本为键。
- 正文通过已由上游清理的 Notion recordMap 读取，跳过子页面与数据库。
  长文本分段后再汇总；图片、复杂公式和嵌入内容不是完整多模态理解。
- 支持重新总结、复制摘要。需要所有访客无需模型也能直接看到摘要时，
  由作者在网页中生成后复制回 Notion summary。
- 不写回 Notion，不要求 Ollama，不会在 Netlify 构建时运行 AI。
- 密码保护的文章不自动总结，不作为聊天上下文。

网页 AI 不是服务器自动批量预生成方案：访客未启用模型且 Notion 未保存摘要时，
会明确显示未生成状态。要做到发布前全站所有摘要已经存在，仍需作者保存摘要
或另行配置有授权的服务端生成流程。本版本遵循仅使用 WebLLM 的要求。

## 8. 验收

本包新增 JS/JSX、CSS、Python 源码已做语法检查；
纯数据模块使用模拟 Notion recordMap 测试，包括公开文章过滤、日期时区、
多标签交集、跨月日历、Toolkit 解析、链接安全、私密子页排除、摘要分段与指纹。
当前环境没有你的实际 fork、依赖安装环境、真实 Notion、Netlify 或 WebGPU 设备，
未运行完整上游 yarn build、真实浏览器模型推理、生产站点 ISR 测试。
请在新分支先完成以下验收再替换原站：

1. 打开 `/`、`/blog`、`/archive`、`/tools` 及实际文章 URL，刷新均可访问。
2. 首页公告来自 Notion，热力统计与全部公开文章日期一致。
3. 无分类入口/侧栏，无个人介绍；博客无侧栏，多标签组合正确。
4. Toolkit 修改后随缓存与 ISR 刷新，工具链接安全。
5. 文章真实 Notion 渲染、标题下摘要、目录跳转，保护文章不暴露正文。
6. 在桌面/手机检查背景动画、导航吸顶、AI 球默认位置与拖动。
7. 字体与背景设置保存、动画开关和减少动态效果生效。
8. HTTPS WebGPU 浏览器点击启用，检查下载进度、聊天回答、自动摘要及重复打开缓存。
9. Netlify 构建日志无错误，再将 production branch 切换到 personal-v6 或合并至 main。

## 9. 上游参考

- NotionNext：https://github.com/notionnext-org/NotionNext
- 主题入口：https://github.com/notionnext-org/NotionNext/blob/main/themes/example/index.js
- 数据接口：https://github.com/notionnext-org/NotionNext/blob/main/lib/db/SiteDataApi.js
- Netlify：https://docs.netlify.com/build/frameworks/framework-setup-guides/nextjs/overview/
- WebLLM v0.2.89：https://github.com/mlc-ai/web-llm/tree/v0.2.89
- WebLLM 模型清单：https://github.com/mlc-ai/web-llm/blob/v0.2.89/src/config.ts
