/* Run from the root of the existing NotionNext checkout: node scripts/install-personal.cjs
   Add the exact dependency and update the existing Yarn 1 lockfile. */
const fs=require('node:fs'),path=require('node:path'),{spawnSync}=require('node:child_process');
const root=path.resolve(__dirname,'..'), manifest=path.join(root,'package.json');
const p=JSON.parse(fs.readFileSync(manifest,'utf8'));
if(!p.dependencies?.next||!p.dependencies?.react)throw Error('Use the existing NotionNext root; do not create a new package.json.');
const cmd=process.platform==='win32'?'yarn.cmd':'yarn';
const v=spawnSync(cmd,['--version'],{cwd:root,encoding:'utf8',shell:process.platform==='win32'});
if(v.status!==0||!v.stdout?.trim().startsWith('1.'))throw Error('Install/enable Yarn 1.22.22 first (corepack prepare yarn@1.22.22 --activate).');
const run=spawnSync(cmd,['add','--exact','@mlc-ai/web-llm@0.2.89'],{cwd:root,stdio:'inherit',shell:process.platform==='win32'});
if(run.status!==0)process.exit(run.status||1);
const after=JSON.parse(fs.readFileSync(manifest,'utf8'));
if(after.dependencies['@mlc-ai/web-llm']!=='0.2.89')throw Error('Unexpected dependency version');
console.log('Done. Commit package.json and yarn.lock along with the source overlay.');
