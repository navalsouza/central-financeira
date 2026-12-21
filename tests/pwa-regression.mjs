import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const read = (name) => readFileSync(new URL('../pilot/' + name, import.meta.url));
const m = JSON.parse(read('manifest.webmanifest'));
assert.equal(m.scope, '/pilot/'); assert.equal(m.start_url, m.id); assert.equal(m.display, 'standalone');
for (const [i,n] of [192,512].entries()) {
  const png = read(m.icons[i].src);
  assert.equal(png.readUInt32BE(16), n); assert.equal(png.readUInt32BE(20), n);
}
const html = read('index.html').toString();
assert.match(html, /rel="manifest" href="\/pilot\/manifest.webmanifest"/);
assert.match(html, /manifest-src 'self'; worker-src 'self'/);
assert.match(read('offline.html').toString(), /Sem conexão/);
const events = new Map(), saved = new Map(), fetches = [];
let failed = false, called = null;
const self = {location:{origin:'https://central.invalid'},clients:{claim:()=>{}},addEventListener:(k,v)=>events.set(k,v)};
const cache = {put:(k,v)=>saved.set(k,v),match:(k)=>saved.get(k)};
const caches = {open:async()=>cache,keys:async()=>[],delete:async()=>{}};
vm.runInNewContext(read('sw.js').toString(), {self,caches,Response,URL,fetch:async(request,options)=>{
  fetches.push([request, options]);
  if(failed) throw Error('Sem conexão');
  return new Response('página pública', {headers:{'content-type':'text/html'}});
}});
events.get('install')({waitUntil:p=>{called=p}}); await called;
assert.equal(fetches[0][0],'/pilot/offline.html'); assert.equal(fetches[0][1].credentials,'omit');
assert.deepEqual([...saved.keys()], ['/pilot/offline.html']);
function req(path, method='GET', mode='navigate'){
 called=null; events.get('fetch')({request:{url:new URL(path,self.location.origin).href,method,mode},respondWith:p=>{called=p}});return called;
}
for(const path of ['/pilot/?seguir=teste','/pilot/arquivo.json','/migration/google-auth.js','https://example.test/pilot/']) assert.equal(req(path),null);
assert.equal(req('/pilot/','POST'),null); assert.equal(req('/pilot/','GET','cors'),null);
assert.equal(await (await req('/pilot/')).text(),'página pública');
failed=true;
assert.equal(await (await req('/pilot/index.html')).text(),'página pública');
assert.deepEqual([...saved.keys()], ['/pilot/offline.html']);
console.log('Instalação da Central: manifesto e ícones corretos, fallback exclusivo da navegação e nenhum cache financeiro.');
