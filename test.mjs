import test from 'node:test';
import assert from 'node:assert/strict';
import {recommend,notices,testText,validateCatalog,httpsEndpoint} from './core.mjs';
test('授权目录优先，空目录不会推荐未授权模型',()=>{
  const t={kind:'text',suggest:'old'};
  assert.equal(recommend(t,null).model,'old');
  assert.equal(recommend(t,[]).model,'');
  assert.equal(recommend(t,[{id:'old',kind:'text',status:'retiring'},{id:'new',kind:'text',status:'available'}]).model,'new');
});
test('目录上下架、预告日期与异常输入',()=>{
  assert.deepEqual(notices([],[{id:'x',status:'available'}]),['x 新上架']);
  assert.match(notices(null,[{id:'x',status:'retiring',retireAt:'2027-01-01'}])[0],/2027/);
  assert.throws(()=>validateCatalog({models:[{}]}));assert.throws(()=>httpsEndpoint('http://example.org'));
});
test('请求别名、返回模型、随机校验码和用量分别验证',async()=>{
  const r=await testText({endpoint:'https://example.org',key:'fixture',model:'alias'},async(_,opts)=>{
    const p=JSON.parse(opts.body);assert.equal(p.model,'alias');
    return Response.json({model:'canonical',choices:[{message:{content:p.messages[0].content.split(' ').at(-1)}}],usage:{total_tokens:3}});
  });assert.equal(r.pass,true);assert.equal(r.returned,'canonical');assert.equal(r.tokens,3);
});
test('计费限制保留请求标识，缺失用量标未知',async()=>{
  const r=await testText({endpoint:'https://example.org',key:'fixture',model:'alias'},async()=>Response.json({error:{code:'Arrearage'}},{status:400,headers:{'x-request-id':'test-id'}}));
  assert.equal(r.pass,false);assert.equal(r.tokens,null);assert.equal(r.requestId,'test-id');assert.match(r.guidance,/额度/);
});

import {askAssistant} from './assistant.mjs';
test('对话携带前文和当前项目，不将密钥写入模型消息',async()=>{
  const result=await askAssistant({endpoint:'https://example.org',key:'secret-fixture',model:'model',context:{project:'联调项目'},turns:[
    {role:'user',content:'如何配置？'},{role:'assistant',content:'选择文本用途。'},{role:'user',content:'然后呢？'}
  ]},async(_,options)=>{
    const {messages}=JSON.parse(options.body);assert.match(messages[0].content,/联调项目/);
    assert.equal(messages.length,4);assert.ok(!options.body.includes('secret-fixture'));
    return Response.json({choices:[{message:{content:'请填写已开通的模型 ID。'}}]});
  });
  assert.equal(result.pass,true);assert.match(result.reply,/模型 ID/);
});
