import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {scan,allowed} from './ai-radar-v2.mjs';
import {buildRegistry} from './ai-radar-sources.mjs';
const HOUR=3600000;
const endpoint='https://celint-undercurrent.netlify.app/api/infocollect-ingest';
export function envelope(snapshot,ledger,now=Date.now(),registry=buildRegistry()){
 const map=new Map(registry.map(s=>[s.id,s]));
 const authorized=new Map();
 for(const s of registry)if(allowed(ledger,s,now)){
  const a=ledger.approvedThirdPartySources.find(x=>x.sourceId===s.id);
  if(a.scope.startsWith('celint-')&&a.permissions.aiProcessing===true&&a.permissions.mcpDistribution===true)authorized.set(s.id,Date.parse(a.expiresAt));
 }
 const generatedAt=snapshot.generatedAt, generated=Date.parse(generatedAt);
 if(!Number.isFinite(generated)||generated>now||generated<now-HOUR||snapshot.schemaVersion!==2)throw Error('Stale snapshot');
 const expires=Math.min(generated+6*HOUR,...authorized.values());
 if(expires<=now)throw Error('expired');
 const sources=snapshot.sources.filter(s=>map.has(s.id)).map(s=>({id:s.id,category:map.get(s.id).category,status:authorized.has(s.id)?s.status:'blocked-rights',count:authorized.has(s.id)?s.count:null}));
 const observed=new Set(sources.filter(s=>['observed-complete','observed-partial','partial-error'].includes(s.status)).map(s=>s.id));
 const entries=snapshot.entries.filter(e=>Array.isArray(e.sourceIds)&&e.sourceIds.length&&e.sourceIds.every(id=>observed.has(id))).slice(0,2000).map(e=>({
  id:e.id,name:e.name,category:e.category,event:e.event,observedEventAt:e.observedEventAt,url:e.url,sourceIds:e.sourceIds,authorizedUntil:new Date(Math.min(...e.sourceIds.map(id=>authorized.get(id)))).toISOString(),...(e.version?{version:e.version}:{})
 }));
 return {schemaVersion:1,origin:'gentaron/infocollect',generatedAt,expiresAt:new Date(expires).toISOString(),sources,entries};
}
export async function send(payload,{celintToken,bridgeToken,request=fetch}={}){
 if(typeof celintToken!=='string'||!celintToken||!(/^[A-Za-z0-9_-]{43,128}$/).test(bridgeToken||''))throw Error('Bridge credentials missing');
 const body=JSON.stringify(payload);if(Buffer.byteLength(body)>1024*1024)throw Error('Snapshot exceeds bridge limit');
 const res=await request(endpoint,{method:'POST',headers:{Authorization:'Bearer '+celintToken,'X-InfoCollect-Token':bridgeToken,'Content-Type':'application/json'},body,redirect:'error',signal:AbortSignal.timeout(15000)});
 if(res.status!==204)throw Error('Bridge HTTP '+res.status);
 return {status:'sent',sources:payload.sources.length,entries:payload.entries.length};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{const load=()=>readFile(new URL('../config/data-rights.json',import.meta.url),'utf8').then(JSON.parse);const ledger=await load();
 const snap=await scan(ledger,{githubToken:process.env.GITHUB_TOKEN||''});
 const out=envelope(snap,await load());
 console.log(JSON.stringify(await send(out,{celintToken:process.env.CELINT_TOKEN,bridgeToken:process.env.INFOCOLLECT_BRIDGE_TOKEN})));
 }catch(e){console.error('CELINT bridge failed');process.exitCode=2;}
}
