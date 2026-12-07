import {test} from 'node:test';
import assert from 'node:assert/strict';
import {scan,allowed,modelRows,discoveryRows,announcementRows} from './ai-radar-v2.mjs';
import {buildRegistry,manualSources} from './ai-radar-sources.mjs';
const now=Date.parse('2026-12-08T00:00:00Z'), date='2026-12-07T00:00:00Z', old='2026-11-01T00:00:00Z';
const sources=[{id:'github-releases:openai/codex',kind:'github-release',category:'harness',target:'openai/codex'},{id:'hf-models:Qwen',kind:'hf-model',category:'models',target:'Qwen'},{id:'github-discovery:mcp',kind:'github-discovery',category:'discovery',target:'mcp'}];
const approval=s=>({sourceId:s.id,status:'approved',scope:s.kind==='github-release'?'private-release-metadata':'private-ai-metadata',reviewedBy:'fixture',reviewedAt:date,expiresAt:'2027-01-01T00:00:00Z',evidenceUrl:'https://example.org/fixture',permissions:{automatedAccess:true,storage:true,redistribution:false,mcpDistribution:false,commercialUse:false,aiProcessing:false}});
const ledger={approvedThirdPartySources:sources.map(approval)};
const model={id:'Qwen/Test',private:false,gated:false,createdAt:date,lastModified:date,cardData:'SECRET BODY'};
const release={draft:false,prerelease:false,tag_name:'v1.0',published_at:date,body:'SECRET BODY'};
const repo={full_name:'example/new-agent',private:false,fork:false,archived:false,created_at:date,description:'SECRET BODY'};
const reply=(x,headers={})=>new Response(JSON.stringify(x),{headers});
test('large registry is unique and default deny makes zero requests',async()=>{
 const registry=buildRegistry();assert.ok(registry.length>=150);assert.equal(new Set(registry.map(x=>x.id.toLowerCase())).size,registry.length);
 assert.ok(manualSources().length>=40);
 const r=await scan({approvedThirdPartySources:[]},{now,request:()=>assert.fail('network')});
 assert.equal(r.requests,0);assert.equal(r.coverage.byStatus['blocked-rights'],registry.length);assert.equal(r.entries.length,0);assert.ok(r.sources.every(s=>s.count===null));
});
test('rights scope, expiry and duplicate approval enforced',()=>{
 assert.equal(allowed(ledger,sources[1],now),true);
 for(const a of [{...approval(sources[1]),scope:'private-release-metadata'},{...approval(sources[1]),expiresAt:date},{...approval(sources[1]),reviewedAt:'bad'},{...approval(sources[1]),permissions:{...approval(sources[1]).permissions,aiProcessing:true}}])assert.equal(allowed({approvedThirdPartySources:[a]},sources[1],now),false);
 assert.equal(allowed({approvedThirdPartySources:[approval(sources[1]),approval(sources[1])]},sources[1],now),false);
});
test('model updates are not confirmed launches; foreign and private repos excluded',()=>{
 const r=modelRows('Qwen',[model,{...model,id:'Qwen/Old',createdAt:old},{...model,id:'Other/Test'},{...model,id:'Qwen/Private',private:true},{...model,id:'Qwen/Future',createdAt:'2027-01-01T00:00:00Z',lastModified:old}],now);
 assert.equal(r.length,2);assert.equal(r[0].event,'model-repository-created');assert.equal(r[1].event,'model-repository-updated');assert.ok(r.every(x=>!x.launchConfirmed));
 assert.equal(discoveryRows([repo,{...repo,fork:true},{...repo,archived:true},{...repo,private:true}],now).length,1);
});
test('multi-source collection, dedup, no raw content and no token to HF',async()=>{
 const r=await scan(ledger,{registry:sources,now,githubToken:'fixture-secret',request:async(url,opts)=>{
  if(url.startsWith('https://huggingface.co/')){assert.equal(opts.headers.Authorization,undefined);return reply([model])}
  assert.equal(opts.headers.Authorization,'Bearer fixture-secret');
  return url.includes('/search/')?reply({items:[repo],incomplete_results:false}):reply([release]);
 }});
 assert.equal(r.requests,4);assert.equal(r.entries.length,3);assert.equal(r.coverage.byStatus['observed-complete'],3);
 assert.ok(!JSON.stringify(r).includes('SECRET BODY'));assert.ok(!JSON.stringify(r).includes('fixture-secret'));
});
test('pagination limit and partial failures are visible',async()=>{
 const r=await scan(ledger,{registry:[sources[0]],now,request:async()=>reply([release],{link:'<https://example.org/next>; rel="next"'})});
 assert.equal(r.requests,2);assert.equal(r.entries.length,1);assert.equal(r.sources[0].status,'observed-partial');
 const q=await scan(ledger,{registry:[sources[0]],now,budget:1,request:async()=>reply([release],{link:'<https://example.org/next>; rel="next"'})});
 assert.equal(q.sources[0].status,'partial-error');assert.equal(q.sources[0].failure.status,'budget-exhausted');
});
test('HTTP error and rate limit do not become zero',async()=>{
 const r=await scan(ledger,{registry:sources,now,request:async(url)=>url.includes('huggingface')?new Response('',{status:429}):new Response('',{status:503})});
 assert.equal(r.sources[0].status,'http-error');assert.equal(r.sources[1].status,'rate-limited');assert.ok(r.sources.every(s=>s.count===null));
});

test('official feed is metadata only, publisher-bound, and partial',async()=>{
 const feed={id:'official-feed:openai',kind:'official-feed',category:'announcements',target:'openai',endpoint:'https://openai.com/news/rss.xml',host:'openai.com'};
 const item=(url,title)=>'<item><title>'+title+'</title><link>'+url+'</link><pubDate>Mon, 07 Dec 2026 00:00:00 GMT</pubDate><description>SECRET BODY</description></item>';
 const xml='<rss version="2.0"><channel>'+item('https://openai.com/news/model','New model')+item('https://other.example/news','Model')+'</channel></rss>';
 assert.equal(announcementRows(feed,xml,now).length,1);
 assert.throws(()=>announcementRows(feed,'<html>error</html>',now));
 const r=await scan({approvedThirdPartySources:[approval(feed)]},{registry:[feed],now,githubToken:'secret',request:async(url,opts)=>{
   assert.equal(url,feed.endpoint);assert.equal(opts.headers.Authorization,undefined);return new Response(xml);
 }});
 assert.equal(r.entries[0].event,'model-announcement-candidate');assert.equal(r.entries[0].launchConfirmed,false);assert.equal(r.sources[0].status,'observed-partial');assert.ok(!JSON.stringify(r).includes('SECRET BODY'));
});
