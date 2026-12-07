import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {buildRegistry,manualSources} from '../scripts/ai-radar-sources.mjs';
import {allowed} from '../scripts/ai-radar-v2.mjs';
const files=new Map([['/',['index.html','text/html']],['/radar.css',['radar.css','text/css']],['/radar.js',['radar.js','text/javascript']],['/view-model.js',['view-model.js','text/javascript']]]);
export function emptySnapshot(ledger,now=Date.now()){
 const sources=buildRegistry().map(s=>({...s,status:allowed(ledger,s,now)?'not-collected':'blocked-rights',count:null}));
 return {schemaVersion:2,generatedAt:null,entries:[],sources,manualSources:manualSources()};
}
export function projectSnapshot(raw,ledger,now=Date.now()){
 const base=emptySnapshot(ledger,now);
 if(raw?.schemaVersion!==2||!Array.isArray(raw.sources)||!Array.isArray(raw.entries)||!Number.isFinite(Date.parse(raw.generatedAt))||Date.parse(raw.generatedAt)>now||Date.parse(raw.generatedAt)<now-7*86400000)return base;
 const approved=new Set(base.sources.filter(x=>x.status==='not-collected').map(x=>x.id));
 const known=new Map(raw.sources.map(x=>[x.id,x]));
 const validStatuses=new Set(['observed-complete','observed-partial','partial-error','http-error','rate-limited','budget-exhausted','unavailable']);
 base.sources=base.sources.map(s=>{const x=known.get(s.id);return approved.has(s.id)&&validStatuses.has(x?.status)?{...s,status:x.status,count:Number.isSafeInteger(x.count)&&x.count>=0?x.count:null}:s});
 const observed=new Set(base.sources.filter(x=>['observed-complete','observed-partial','partial-error'].includes(x.status)).map(x=>x.id));
 base.entries=raw.entries.filter(x=>Array.isArray(x?.sourceIds)&&x.sourceIds.length&&x.sourceIds.every(id=>observed.has(id))&&Number.isFinite(Date.parse(x.observedEventAt))&&Date.parse(x.observedEventAt)<=now&&Date.parse(x.observedEventAt)>=now-7*86400000).map(x=>Object.fromEntries(['id','category','event','name','version','observedEventAt','url','evidence','access'].filter(k=>typeof x[k]==='string').map(k=>[k,x[k]])));
 base.generatedAt=raw.generatedAt;return base;
}
export function makeServer({loadLedger=()=>readFile(new URL('../config/data-rights.json',import.meta.url),'utf8').then(JSON.parse),loadSnapshot=async()=>null}={}){
 return createServer(async(req,res)=>{
  const host=req.headers.host||'';
  if(!/^(?:127\.0\.0\.1|localhost)(?::\d+)?$/.test(host)||req.headers['sec-fetch-site']==='cross-site'){res.writeHead(403).end();return}
  const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY','Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; img-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'"};
  if(!['GET','HEAD'].includes(req.method)){res.writeHead(405,{...headers,Allow:'GET, HEAD'}).end();return}
  const pathname=req.url?.split('?')[0];
  try{
   let body,type;
   if(pathname==='/snapshot.json'){const ledger=await loadLedger();let raw=null;try{raw=await loadSnapshot()}catch{}body=JSON.stringify(projectSnapshot(raw,ledger));type='application/json'}
   else if(files.has(pathname)){const [name,mime]=files.get(pathname);body=await readFile(new URL('ui/'+name,import.meta.url));type=mime}
   else{res.writeHead(404,headers).end();return}
   res.writeHead(200,{...headers,'Content-Type':type+'; charset=utf-8'});res.end(req.method==='HEAD'?undefined:body);
  }catch{res.writeHead(503,headers).end('Radar unavailable')}
 });
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const args=process.argv.slice(2);const file=args[0];const port=Number(process.env.RADAR_PORT||8788);
 const loadSnapshot=file?async()=>{const raw=await readFile(file);if(raw.length>16*1024*1024)throw Error('snapshot limit');return JSON.parse(raw.toString('utf8'))}:undefined;
 makeServer({loadSnapshot}).listen(port,'127.0.0.1',()=>console.log('Private radar: http://127.0.0.1:'+port));
}
