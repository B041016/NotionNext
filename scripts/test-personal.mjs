import assert from 'node:assert/strict'
import {publicPosts,matchPosts,monthCells,articleText,validateTools,dayKey,splitText,fingerprint,MODEL} from '../themes/personal/data.mjs'
import {parseToolkit} from '../themes/personal/toolkit.mjs'
const mk=(id,more={})=>({id,title:id,type:'Post',status:'Published',href:'/'+id,date:{start_date:'2026-11-19'},tagItems:[{name:'Notion'},{name:'AI'}],summary:'示例',...more})
const posts=publicPosts([mk('open'),mk('second',{tags:['CSS'],tagItems:[]}),mk('private',{password:'protected',summary:'secret'}),mk('draft',{status:'Draft'}),mk('tool',{type:'Tool'})])
assert.equal(posts.length,2)
assert.deepEqual(posts[0].tags,['Notion','AI'])
assert.equal(matchPosts(posts,['Notion','AI'],'示例').length,1)
assert.equal(matchPosts(posts,['Notion','CSS'],'').length,0)
assert.equal(dayKey({date:{start_date:'2026-11-19'}}),'2026-11-19')
assert.equal(dayKey({publishDate:Date.UTC(2026,10,18,17)}),'2026-11-19')
assert.equal(monthCells(2026,10).filter(Boolean).length,30)
assert.equal(monthCells(2028,1).filter(Boolean).length,29)
assert.equal(validateTools([{name:'X',group:'g',url:'javascript:alert(1)'},{name:'Y',group:'g',url:'https://example.com'}]).length,1)
const block=(type,title,content)=>({value:{type,properties:{title},content}})
const record={block:{root:block('page',[],['heading','tool','nested','bad']),heading:block('sub_header',[['开发与调试']],[]),tool:block('bulleted_list',[['GitHub',[['a','https://github.com/']]],[' — 代码托管']],[]),nested:block('page',[['内部页面']],['secret']),secret:block('text',[['secret']],[]),bad:block('bulleted_list',[['bad',[['a','javascript:alert(1)']]]],[])}}
assert.deepEqual(parseToolkit('root',record),[{group:'开发与调试',name:'GitHub',url:'https://github.com/',desc:'代码托管'}])
const text=articleText(mk('root',{blockMap:record}))
assert.ok(text.includes('GitHub')&&!text.includes('secret'))
assert.equal(articleText(mk('root',{password:'protected',blockMap:record})),'')
assert.equal(splitText('甲'.repeat(2500)).length,3)
assert.notEqual(fingerprint('正文'),fingerprint('新正文'))
assert.equal(MODEL,'Qwen2.5-0.5B-Instruct-q4f16_1-MLC')
console.log('Personal V6 fixture tests passed.')
