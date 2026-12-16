import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';
for(const key of ["LEAD_WEBHOOK_URL","DATACRAZY_WEBHOOK_URL","TURNSTILE_SECRET_KEY","SUPABASE_SERVICE_ROLE_KEY"]) delete process.env[key];
const moduleUrl = source => 'data:text/javascript;base64,' + Buffer.from(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText).toString('base64');
const optionsUrl = moduleUrl(readFileSync(new URL('../src/lib/form-options.ts', import.meta.url), 'utf8'));
const options = await import(optionsUrl);
const stubUrl = moduleUrl('export function getSupabaseClient() { throw new Error("Public form must not use Manager session"); } export function getPublicSupabaseClient() { return globalThis.testSupabase; }');
const framework = moduleUrl('export const createServerFn=()=>({validator:validate=>({handler:fn=>async ({data})=>fn({data:validate(data)})})})');
const request = moduleUrl('export const getRequest=()=>({url:"https://www.felipe.solutions"}),getRequestIP=()=>null');
const settingsUrl = moduleUrl(readFileSync(new URL('../src/lib/site-settings.ts', import.meta.url), 'utf8').replace('"@tanstack/react-start"',JSON.stringify(framework)).replace('"@tanstack/react-start/server"',JSON.stringify(request)).replace('"./lead-guard"',JSON.stringify(moduleUrl("export const takeSlot=()=>true"))).replace('import.meta.env["VITE_TURNSTILE_SITE_KEY"]','undefined').replace('"./supabase"' , JSON.stringify(stubUrl)).replace('"./form-options"', JSON.stringify(optionsUrl)));
const { submitLead, settingsToRow, DEFAULT_SITE_SETTINGS } = await import(settingsUrl);
const payload = { consent:true,name:'Teste', company:'Empresa', role:'Gestor', whatsapp:'+5511999999999', email:'teste@example.com', segment:'Tecnologia', monthlyLeads:'Até 50', teamSize:'1 pessoa', mainChallenge:'Organizar a operação', tools:['CRM','WhatsApp'], source:'test',pageUrl:'https://example.com',utm:{utm_source:'test'} };

test('normaliza telefones e preserva DDI de países com o mesmo prefixo', () => {
  assert.equal(options.internationalPhone('BR','(11) 99999-9999'), '+5511999999999');
  assert.equal(options.internationalPhone('PT','912345678'), '+351912345678');
  assert.equal(options.internationalPhone('CA','4165551234'), '+14165551234');
  assert.equal(options.internationalPhone('BR','123'), undefined);
  assert.equal(options.internationalPhone('BR','5511999999999'), undefined);
  assert.equal(options.internationalPhone('XX','12345678'), undefined);
  assert.equal(options.internationalPhone('PT','123456789012345'), undefined);
});
test('normaliza opções do Manager e oferece padrões para configurações antigas', () => {
  assert.deepEqual(options.normalizeOptions([' CEO ', '', 'CEO', 'CFO'],[]), ['CEO','CFO']);
  assert.deepEqual(options.normalizeOptions(undefined,['Diretor']), ['Diretor']);
  const row = settingsToRow({...DEFAULT_SITE_SETTINGS,formRoles:[' Novo cargo ', 'Novo cargo']});
  assert.deepEqual(row.form_roles,['Novo cargo']);
});
test('salva ferramentas e envia webhook após salvar; erro no banco nunca vira sucesso', async () => {
  const originalFetch = globalThis.fetch;
  process.env.LEAD_WEBHOOK_URL='https://example.com/webhook';
  delete process.env.TURNSTILE_SECRET_KEY;
  let record, webhook;
  globalThis.testSupabase = {from: table => {assert.equal(table,'leads'); return {insert: async value => {record=value;return {error:null};}};}};
  globalThis.fetch = (url, init) => { webhook = {url,init}; return Promise.resolve({ok:true}); };
  try {
    await submitLead({data:payload});
    assert.deepEqual(record.tools,['CRM','WhatsApp']);
    assert.equal(record.whatsapp,'+5511999999999');
    assert.equal(webhook.init.method,'POST');
    assert.deepEqual(JSON.parse(webhook.init.body).tools,payload.tools);
    webhook = undefined;
    globalThis.testSupabase = {from:()=>({insert:async()=>({error:new Error('database unavailable')})})};
    await assert.rejects(submitLead({data:payload}), /database unavailable/);
    assert.equal(webhook,undefined);
  } finally { delete process.env.LEAD_WEBHOOK_URL; globalThis.fetch=originalFetch; delete globalThis.testSupabase; }
});

test('banco sem coluna tools recebe todas as respostas pelo campo existente, sem perder ferramentas', async () => {
  const records = [];
  globalThis.testSupabase = {from:()=>({insert:async record=>{
    records.push(record);
    return {error:records.length===1 ? {code:'PGRST204',message:"Could not find the 'tools' column of 'leads' in the schema cache"} : null};
  }})};
  try {
    await submitLead({data:payload});
    assert.equal(records.length,2);
    assert.equal('tools' in records[1],false);
    assert.equal(records[1].main_challenge,'Organizar a operação\n\nFerramentas atuais: CRM, WhatsApp');
    assert.equal(records[1].whatsapp,payload.whatsapp);
  } finally {delete globalThis.testSupabase;}
});
test('não repete gravação em erro de permissão ou indisponibilidade', async () => {
  let calls = 0;
  globalThis.testSupabase = {from:()=>({insert:async()=>{calls++;return {error:{code:'42501',message:'permission denied'}};}})};
  try {
    await assert.rejects(submitLead({data:payload}));
    assert.equal(calls,1);
  } finally {delete globalThis.testSupabase;}
});

test('conexão pública é reutilizada e não persiste nem renova sessão do Manager', async () => {
  const configurations = [];
  globalThis.testCreateClient = (_url, _key, config) => {configurations.push(config); return {kind:'public'};};
  const sdkStub = moduleUrl('export const createClient = (...args) => globalThis.testCreateClient(...args);');
  const source = readFileSync(new URL('../src/lib/supabase.ts', import.meta.url),'utf8').replace('"@supabase/supabase-js"',JSON.stringify(sdkStub));
  try {
    const clientModule = await import(moduleUrl(source));
    assert.equal(clientModule.getPublicSupabaseClient(),clientModule.getPublicSupabaseClient());
    assert.equal(configurations.length,1);
    assert.deepEqual(configurations[0].auth,{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false,storageKey:'public-lead-form'});
  } finally {delete globalThis.testCreateClient;}
});
test('recusa falta de consentimento e campo armadilha',async()=>{
 for(const extra of [{consent:false},{website:'spam'}])
 await assert.rejects(submitLead({data:{...payload,...extra}}),/Revise/);
});
test('CRM e webhook iguais recebem um único POST sem token nem dados da verificação',async t=>{
  globalThis.testSupabase={from:()=>({insert:async()=>({error:null})})};
  process.env.LEAD_WEBHOOK_URL=process.env.DATACRAZY_WEBHOOK_URL='https://example.org/mock';
  const mock=t.mock.method(globalThis,'fetch',async()=>new Response(null,{status:202}));
  try{
    await submitLead({data:{...payload,verification:'sensitive',pageUrl:'https://example.org/?token=sensitive'}});
    assert.equal(mock.mock.callCount(),1);
    assert.equal(mock.mock.calls[0].arguments[1].body.includes('sensitive'),false);
  }finally{delete process.env.LEAD_WEBHOOK_URL;delete process.env.DATACRAZY_WEBHOOK_URL;delete globalThis.testSupabase}
});
