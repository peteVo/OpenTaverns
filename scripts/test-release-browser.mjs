import { spawn } from 'node:child_process';
import { existsSync, lstatSync, mkdirSync, mkdtempSync, openSync, closeSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root=resolve(fileURLToPath(new URL('..',import.meta.url)));
const args=process.argv.slice(2);
const permittedArgs=/^(--jobs=[1-4]|--port=[1-9]\d{3,4}|--list)$/;
if(args.some(a=>!permittedArgs.test(a))||new Set(args.map(a=>a.split('=')[0])).size!==args.length){
  throw Error('Usage: npm run check:release-browser -- [--jobs=1..4] [--port=1024..65535] [--list]');
}
const option=(name,fallback)=>Number(args.find(a=>a.startsWith(name+'='))?.split('=')[1]??fallback);
const jobs=option('--jobs',4), port=option('--port',3511);
if(port<1024||port+jobs-1>65535)throw Error('Choose a range of unprivileged ports through 65535.');
const specs=readdirSync(resolve(root,'tests/e2e'),{withFileTypes:true})
  .filter(entry=>entry.isFile()&&entry.name.endsWith('.spec.ts')).map(entry=>'tests/e2e/'+entry.name).sort();
if(specs.length<jobs)throw Error('Not enough browser specs for the requested job count.');
const groups=Array.from({length:jobs},(_,i)=>specs.filter((_file,n)=>n%jobs===i));
const groupsText=groups.map((files,i)=>['Group '+(i+1)+' : '+(port+i),...files].join('\n')).join('\n\n');
if(args.includes('--list')) {
  console.log(groupsText);
  process.exit(0);
}

// A normal production Vite build can otherwise read untracked dotenv files.
// Reject rather than inspect values that may be private.
for(const prefix of [root,resolve(root,'apps/web')]){
  for(const name of ['.env','.env.local','.env.production','.env.production.local']){
    if(existsSync(resolve(prefix,name)))throw Error('Use a clean checkout without dotenv files for this default-enabled run.');
  }
}
const overrides=Object.keys(process.env).filter(key=>(key.startsWith('VITE_')||key.startsWith('OPENTAVERNS_'))&&key!=='OPENTAVERNS_BROWSER_PATH');
if(overrides.length)throw Error('Unset OpenTaverns runtime or Vite overrides for the default-enabled run: '+overrides.sort().join(', '));
const dataRoot=resolve(root,'.test-data');
if(existsSync(dataRoot)&&lstatSync(dataRoot).isSymbolicLink())throw Error('.test-data must be a local directory, not a symlink.');
mkdirSync(dataRoot,{recursive:true});
const dir=mkdtempSync(resolve(dataRoot,'release-browser-'));
console.log('Release browser logs: '+dir);
writeFileSync(resolve(dir,'groups.txt'),groupsText+'\n');

const alive=new Set();
let interrupted=false;
function stop(){
  interrupted=true;
  for(const child of alive)child.kill();
}
process.on('SIGINT',stop);
process.on('SIGTERM',stop);
function run(command,options,log) {
  return new Promise((done)=>{
    const fd=openSync(log,'wx');
    let child;
    try{child=spawn(command,options,{cwd:root,stdio:['ignore',fd,fd]});}finally{closeSync(fd);}
    alive.add(child);
    const finish=(code)=>{alive.delete(child);done(code);};
    child.once('error',()=>finish(1));
    child.once('exit',code=>finish(code??1));
  });
}
try{
  const npm=process.env.npm_execpath;
  if(!npm)throw Error('Run this command through npm.');
  const buildLog=resolve(dir,'build.log');
  const build=await run(process.execPath,[npm,'run','build'],buildLog);
  if(interrupted||build!==0)throw Error('Build did not pass. See '+buildLog);
  const codes=await Promise.all(groups.map(async(files,i)=>{
    const log=resolve(dir,'group-'+(i+1)+'.log');
    const code=await run(process.execPath,['scripts/test-e2e.mjs','--port='+(port+i),'--development','--workers=1',
      '--output='+resolve(dir,'group-'+(i+1)),...files],log);
    const summary=readFileSync(log,'utf8').split('\n').filter(line=>/^\s+\d+ (passed|skipped|failed)\b/.test(line));
    console.log('Group '+(i+1)+': '+(summary.join('; ').trim()||(code===0?'passed':'failed; see '+log)));
    return code;
  }));
  if(interrupted||codes.some(code=>code!==0))throw Error('Release browser matrix did not pass. See '+dir);
  console.log('Default-enabled matrix passed across '+specs.length+' browser specs. Development scenarios were enabled only in the isolated test servers.');
}finally{
  process.off('SIGINT',stop);
  process.off('SIGTERM',stop);
}
