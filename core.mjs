import {randomUUID} from 'node:crypto';

export function httpsEndpoint(value) {
  const url = new URL(value);
  if (url.protocol !== 'https:' || url.username || url.password) throw Error('平台接口须为 HTTPS 地址');
  return url;
}

export async function testText({endpoint,model,key},transport=fetch) {
  if (!model?.trim() || !key?.trim()) throw Error('请填写模型 ID 和项目密钥');
  const nonce=randomUUID(), start=Date.now();
  const r=await transport(httpsEndpoint(endpoint),{method:'POST',redirect:'error',signal:AbortSignal.timeout(90000),
    headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},
    body:JSON.stringify({model,messages:[{role:'user',content:'请只回复 '+nonce}],max_tokens:256})});
  const data=await r.json().catch(()=>({}));
  const code=data.error?.code;
  return {at:new Date().toISOString(),pass:r.ok && String(data.choices?.[0]?.message?.content||'').trim()===nonce,
    http:r.status,requested:model,returned:data.model||null,ms:Date.now()-start,
    requestId:r.headers.get('x-request-id')||r.headers.get('x-trace-id')||data.id||null,
    tokens:data.usage?.total_tokens??null,code:code||null,
    guidance:code==='Arrearage'?'请集成部按请求标识核查该项目的付费状态与额度。':''};
}

export function validateCatalog(data) {
  if(!Array.isArray(data.models)||data.models.some(m=>!m||typeof m.id!=='string'||!m.id||!['text','image','vision','video'].includes(m.kind)||!['available','retiring','retired'].includes(m.status)))throw Error('平台目录格式不匹配');
  return data.models;
}
export function recommend(task,models) {
  if(models===null)return {model:task.suggest,reason:'项目示例配置，权益待平台核实'};
  const eligible=models.filter(m=>m.kind===task.kind && m.status==='available');
  const preferred=eligible.find(m=>m.id===task.suggest)||eligible[0];
  return {model:preferred?.id||'',reason:preferred?'来自项目授权目录':'项目目录中暂无可用模型'};
}
export function notices(previous,current){
  return current.flatMap(m=>{
    const old=previous?.find(x=>x.id===m.id);
    if(m.status==='retiring')return [m.id+' 即将下架 · '+(m.retireAt||'日期待平台确认')];
    if(previous && !old && m.status==='available')return [m.id+' 新上架'];
    if(old && old.status!==m.status && m.status==='retired')return [m.id+' 已下架'];
    return [];
  });
}
