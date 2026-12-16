import test from 'node:test';
import assert from 'node:assert/strict';
import {protect} from '../src/lib/public-site.ts';
import {takeSlot,checkTurnstile} from '../src/lib/lead-guard.ts';
test('indexação e cache',()=>{
 const headers=url=>protect(new Response('ok'),new URL(url)).headers;
 assert.equal(headers('https://www.felipe.solutions/').has('X-Robots-Tag'),false);
 assert.match(headers('https://preview.vercel.app/').get('X-Robots-Tag'),/noindex/);
 for(const route of ['manager-felipe','obrigado']){
 const h=headers('https://www.felipe.solutions/'+route);
 assert.match(h.get('X-Robots-Tag'),/noindex/);
 assert.match(h.get('Cache-Control'),/no-store/);
 }
});
test('limite por origem e janela',()=>{
 for(let i=0;i<5;i++)assert.ok(takeSlot('a',0));
 assert.equal(takeSlot('a',1),false);
 assert.ok(takeSlot('b',1));
 assert.ok(takeSlot('a',60000));
});
test('Turnstile exige domínio e ação corretos',async t=>{
 t.mock.method(globalThis,'fetch',async()=>Response.json({success:true,hostname:'www.felipe.solutions',action:'diagnostico'}));
 await assert.rejects(checkTurnstile('x','secret','example.org'));
 await checkTurnstile('x','secret','www.felipe.solutions');
});
