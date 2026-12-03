import test from 'node:test';
import assert from 'node:assert/strict';
import {validateInput} from '../../dotz/phoenix/commerce/worker.mjs';
import {analyzeWorkflow} from '../../dotz/phoenix/commerce/vendor/workflow-rescue.mjs';
import {preparePaidServer} from '../../dotz/phoenix/commerce/x402.mjs';
import worker from '../../dotz/phoenix/commerce/worker.mjs';

test('existing analyzer finds a broken reference with explicit static evidence',()=>{
 const w={nodes:[{id:'s',name:'Start',type:'n8n-nodes-base.manualTrigger'}],connections:{Start:{main:[[{node:'Missing',type:'main',index:0}]]}}};
 const r=analyzeWorkflow(validateInput({workflow:w}));
 assert.ok(r.findings.some(f=>f.code==='MISSING_REFERENCED_NODE'&&f.classification==='CONFIRMED_STRUCTURE'));
 assert.ok(r.limitations.some(x=>x.includes('no workflow code')));
});
test('untrusted exports are bounded and credential values rejected',()=>{
 assert.throws(()=>validateInput({workflow:{nodes:Array(201).fill({}),connections:{}}}),/200 nodes/);
 assert.throws(()=>validateInput({workflow:{nodes:[{parameters:{api_key:'private-value'}}],connections:{}}}),/credential-like/);
 let deep={};let x=deep;for(let i=0;i<30;i++){x.next={};x=x.next;}
 assert.throws(()=>validateInput({workflow:{nodes:[deep],connections:{}}}),/nesting/);
});
test('no x402 provider module or payment path loads without verified activation',async()=>{
 await assert.rejects(preparePaidServer({payTo:'0x0000000000000000000000000000000000000000'}),/Paid activation blocked/);
});

test('GET and HEAD on /agents/mcp return 200 with noindex and the discovery note', async () => {
  const env = { PUBLIC_ORIGIN: 'https://elyraon.com.co' };
  const note = 'This is the ELYRAON Workflow Rescue MCP endpoint; connect with an MCP client via POST JSON-RPC';
  for (const method of ['GET', 'HEAD']) {
    const res = await worker.fetch(new Request('https://elyraon.com.co/agents/mcp', { method }), env);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('x-robots-tag'), 'noindex, nofollow');
    assert.match(res.headers.get('content-type') || '', /text\/html/);
    const body = await res.text();
    if (method === 'HEAD') assert.equal(body, '');
    else assert.match(body, new RegExp(note.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  }
});
test('OPTIONS and POST routing on /agents/mcp stay unchanged, and GET /agents/a2a stays 405', async () => {
  const env = { PUBLIC_ORIGIN: 'https://elyraon.com.co' };
  const opt = await worker.fetch(new Request('https://elyraon.com.co/agents/mcp', { method: 'OPTIONS' }), env);
  assert.equal(opt.status, 204);
  assert.equal(opt.headers.get('access-control-allow-origin'), '*');
  assert.equal(opt.headers.get('access-control-allow-methods'), 'GET, POST, OPTIONS');
  assert.equal(opt.headers.get('access-control-allow-headers'), 'authorization, content-type, idempotency-key, mcp-protocol-version, mcp-session-id');
  assert.equal(await opt.text(), '');
  const a2a = await worker.fetch(new Request('https://elyraon.com.co/agents/a2a', { method: 'GET' }), env);
  assert.equal(a2a.status, 405);
  assert.equal(a2a.headers.get('allow'), 'POST, OPTIONS');
  assert.deepEqual(await a2a.json(), { error: 'POST JSON-RPC required' });
  const post = await worker.fetch(new Request('https://elyraon.com.co/agents/mcp', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-11-25', capabilities: {}, clientInfo: { name: 'test', version: '1' } } }) }), env);
  assert.equal(post.status, 200);
  const body = await post.json();
  assert.equal(body.result.serverInfo.name, 'elyreon-workflow-rescue');
  assert.equal(body.result.protocolVersion, '2025-11-25');
});
