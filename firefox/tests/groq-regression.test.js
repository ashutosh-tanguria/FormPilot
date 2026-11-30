import test from 'node:test';
import assert from 'node:assert/strict';
import {endpoint,originPattern,callProvider,listModels,providers} from '../src/engine.js';
const cfg={provider:'Groq',key:'dummy',model:'openai/gpt-oss-120b',base:'https://api.groq.com'};
test('Groq canonical base ignores stale saved origin',()=>{assert.equal(endpoint(cfg),'https://api.groq.com/openai/v1');assert.equal(originPattern(cfg),'https://api.groq.com/*');assert.equal(providers.Groq.model,'openai/gpt-oss-120b');});
test('Groq model discovery uses OpenAI-compatible route',async()=>{const old=globalThis.fetch;try{globalThis.fetch=async(url,o)=>{assert.equal(url,'https://api.groq.com/openai/v1/models');assert.equal(o.headers.Authorization,'Bearer dummy');return new Response(JSON.stringify({data:[{id:cfg.model}]}));};assert.deepEqual(await listModels(cfg),[cfg.model]);}finally{globalThis.fetch=old;}});
test('Groq completion uses OpenAI-compatible route',async()=>{const old=globalThis.fetch;try{globalThis.fetch=async(url,o)=>{assert.equal(url,'https://api.groq.com/openai/v1/chat/completions');assert.equal(o.headers.Authorization,'Bearer dummy');assert.equal(JSON.parse(o.body).model,cfg.model);return new Response(JSON.stringify({choices:[{message:{content:'ok'}}]}));};assert.equal(await callProvider(cfg,[{role:'system',content:'a'},{role:'user',content:'b'}]),'ok');}finally{globalThis.fetch=old;}});
