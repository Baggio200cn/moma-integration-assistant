import {askAssistant} from './assistant.mjs';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import {testText,httpsEndpoint,validateCatalog,recommend,notices} from './core.mjs';
const env=process.env, port=Number(env.PORT||18437),localHost='127.0.0.1:'+port;
const forwarded=env.CODESPACES==='true' && env.CODESPACE_NAME && env.GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN
  ? 'https://'+env.CODESPACE_NAME+'-'+port+'.'+env.GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN : '';
const publicUrl=env.PUBLIC_ORIGIN || forwarded;
const origin=publicUrl ? httpsEndpoint(publicUrl).origin : 'http://'+localHost;
const read=p=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^\uFEFF/,''));
const dir=env.STATE_DIR||'state', file=path.join(dir,'project.json');
const previous=fs.existsSync(file)?read(file):null;
const defaultProject=previous?.name==='驭课接入示例'?'project.yuke.json':'project.example.json';
const project=read(env.PROJECT_FILE||defaultProject);
fs.mkdirSync(dir,{recursive:true});
const state=previous??{name:project.name,catalog:null,alerts:[],receipts:[],reports:[],policy:'daily'};
if(state.name!==project.name)throw Error('请给此项目指定单独的 STATE_DIR');
function save(){fs.writeFileSync(file+'.tmp',JSON.stringify(state),{mode:0o600});fs.renameSync(file+'.tmp',file);}
const token=randomUUID(), day=at=>new Date(Date.parse(at)+8*3600000).toISOString().slice(0,10);
function report(period,rows){
  const known=rows.filter(r=>Number.isFinite(r.tokens));
  return {period,calls:rows.length,passed:rows.filter(r=>r.pass).length,reportedTokens:known.reduce((n,r)=>n+r.tokens,0),missingUsage:rows.length-known.length};
}
function daily(){
  if(state.policy!=='daily')return;
  for(const d of new Set(state.receipts.map(r=>day(r.at)))){
    if(d<day(new Date().toISOString())&&!state.reports.some(r=>r.period===d)){
      state.reports.push(report(d,state.receipts.filter(r=>day(r.at)===d)));save();
    }
  }
}
let refreshing=false, catalogError='';
async function refresh(){
  if(!env.CATALOG_URL||refreshing)return;
  refreshing=true;
  try{
    const r=await fetch(httpsEndpoint(env.CATALOG_URL),{redirect:'error',signal:AbortSignal.timeout(15000),headers:env.CATALOG_TOKEN?{Authorization:'Bearer '+env.CATALOG_TOKEN}:{}});
    if(!r.ok)throw Error('目录 HTTP '+r.status);
    const current=validateCatalog(await r.json());
    const alerts=notices(state.catalog,current);
    state.alerts=[...new Set([...state.alerts,...alerts])].slice(-100);
    state.catalog=current;state.synced=new Date().toISOString();save();catalogError='';
  }catch{catalogError='目录同步失败，请核查平台地址、授权和数据格式。';}finally{refreshing=false;}
}
await refresh();setInterval(()=>{void refresh();daily()},60000).unref();
const page=fs.readFileSync(new URL('./index.html',import.meta.url),'utf8').replace('__LOCAL_TOKEN__',token);
let testing=false;
http.createServer(async(req,res)=>{
  const json=(status,data)=>{res.writeHead(status,{'Content-Type':'application/json;charset=utf-8'});res.end(JSON.stringify(data));};
  res.setHeader('Cache-Control','no-store');res.setHeader('X-Frame-Options','SAMEORIGIN');
  if(![new URL(origin).host,localHost,'localhost:'+port].includes(req.headers.host))return json(403,{error:'非法 Host'});
  if(req.method==='GET'&&req.url==='/'){res.writeHead(200,{'Content-Type':'text/html;charset=utf-8'});return res.end(page);}
  if(req.method==='GET'&&req.url==='/assistant-logo.png'){res.writeHead(200,{'Content-Type':'image/png'});return res.end(fs.readFileSync(new URL('./assistant-logo.png',import.meta.url)));}
  if(req.method==='GET'&&req.url==='/widget.js'){res.writeHead(200,{'Content-Type':'text/javascript'});return res.end(fs.readFileSync(new URL('./widget.js',import.meta.url)));}
  if(req.method!=='POST'||req.headers.origin!==origin||req.headers['x-local-token']!==token)return json(403,{error:'请从本机助手页面操作'});
  try{
    let body='';for await(const chunk of req){body+=chunk;if(body.length>65536)return json(413,{error:'输入过长'});}
    const input=JSON.parse(body||'{}');
    if(req.url==='/state'){daily();return json(200,{project:project.name,tasks:project.tasks.map(t=>({...t,...recommend(t,state.catalog)})),synced:state.synced,alerts:state.alerts,catalogError,policy:state.policy,reports:state.reports,receipts:state.receipts});}
    if(req.url==='/policy'&&['daily','project-end'].includes(input.policy)){state.policy=input.policy;save();return json(200,{ok:true});}
    if(req.url==='/finish'){const item=report('项目结束',state.receipts);if(state.policy==='project-end'){state.reports=state.reports.filter(r=>r.period!==item.period);state.reports.push(item);save();}return json(200,item);}
    if(req.url==='/chat'){
      const task=project.tasks.find(t=>t.name===input.task);
      if(!task || task.kind!=='text')return json(400,{error:'请选择文本用途'});
      const context={project:project.name,task:task.name,recommendation:recommend(task,state.catalog),catalogSynced:state.synced||null,
        lastTest:state.receipts.filter(r=>r.task===task.name).at(-1)||null,alerts:state.alerts.slice(-5),policy:state.policy};
      const answer=await askAssistant({endpoint:env.TEXT_ENDPOINT||'https://www.mobileopentokenaccess.com/maas/ai/aiFactoryServer/v1/apis/1/v1/chat/completions',
        model:input.model,key:input.key,turns:input.turns,context});
      return json(200,answer);
    }
    if(req.url==='/test'){
      const task=project.tasks.find(t=>t.name===input.task);
      if(task?.kind!=='text')return json(400,{error:'当前适配器支持文本实测'});
      if(testing)return json(409,{error:'正在等待上一笔回执'});
      testing=true;
      try{const r=await testText({endpoint:env.TEXT_ENDPOINT||'https://www.mobileopentokenaccess.com/maas/ai/aiFactoryServer/v1/apis/1/v1/chat/completions',model:input.model,key:input.key});
        state.receipts.push({...r,task:task.name});save();return json(200,r);
      }finally{testing=false;}
    }
    return json(404,{error:'未知操作'});
  }catch{return json(400,{error:'未取得有效结果，请核对输入和网络。请求超时请先查单。'});}
}).listen(port,'127.0.0.1',()=>console.log(origin));
