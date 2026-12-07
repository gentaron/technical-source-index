import {test} from 'node:test';
import assert from 'node:assert/strict';
import {collect, normalize, permitted, WATCH} from './ai-release-radar.mjs';
const now = Date.parse('2026-12-08T00:00:00Z');
const repo = 'openai/codex';
const record = {sourceId:'github-releases:'+repo,status:'approved',scope:'private-release-metadata',reviewedBy:'fixture',reviewedAt:'2026-12-01T00:00:00Z',expiresAt:'2027-01-01T00:00:00Z',evidenceUrl:'https://example.org/fixture',permissions:{automatedAccess:true,storage:true,redistribution:false,mcpDistribution:false,commercialUse:false,aiProcessing:false}};
const ledger={approvedThirdPartySources:[record]};
const release={draft:false,prerelease:false,tag_name:'v1.2.3',published_at:'2026-12-07T00:00:00Z',body:'DO NOT COPY',author:{login:'example'}};
test('no rights means no network; missing is not zero', async()=>{
 let calls=0;
 const result=await collect({approvedThirdPartySources:[]},{now,watch:WATCH,request:async()=>{calls++;throw Error('unexpected')}});
 assert.equal(calls,0);assert.equal(result.coverage.planned,38);assert.equal(result.coverage.blocked,38);
 assert.ok(result.sources.every(s=>s.count===null));assert.deepEqual(result.entries,[]);
});
test('approval must be unique, current and scope-limited',()=>{
 assert.equal(permitted(ledger,repo,now),true);
 for(const bad of [{...record,expiresAt:'2026-12-02T00:00:00Z'},{...record,reviewedAt:'2026-12-09T00:00:00Z'},{...record,evidenceUrl:'http://example.org'},{...record,permissions:{...record.permissions,redistribution:true}}]){
  assert.equal(permitted({approvedThirdPartySources:[bad]},repo,now),false);
 }
 assert.equal(permitted({approvedThirdPartySources:[record,record]},repo,now),false);
});
test('only approved source is fetched and only factual metadata is retained',async()=>{
 let calls=0;
 const result=await collect(ledger,{now,watch:{harness:[repo,'anthropics/claude-code']},request:async(url,opts)=>{
   calls++;assert.equal(url,'https://api.github.com/repos/openai/codex/releases?per_page=10');
   assert.equal(opts.redirect,'error');return new Response(JSON.stringify([release,release]));
 }});
 assert.equal(calls,1);assert.equal(result.coverage.observed,1);assert.equal(result.entries.length,1);
 assert.equal(result.entries[0].version,'v1.2.3');assert.equal(result.entries[0].verifiedPerformance,false);
 assert.ok(!JSON.stringify(result).includes('DO NOT COPY'));assert.ok(!('author' in result.entries[0]));
});
test('reject stale future drafts malformed tags and malformed dates; preserve prerelease',()=>{
 const rows=normalize(repo,'harness',[release,{...release,tag_name:'v2',published_at:'2026-12-09T00:00:00Z'},{...release,tag_name:'v0',published_at:'2026-11-01T00:00:00Z'},{...release,tag_name:'draft',draft:true},{...release,tag_name:'../oops'},{...release,tag_name:'date',published_at:'bad'},{...release,tag_name:'v2-beta',prerelease:true}],now);
 assert.equal(rows.length,2);assert.equal(rows[1].prerelease,true);
});
test('upstream error differs from valid empty and blocked',async()=>{
 for(const [request,status,count] of [[async()=>new Response('',{status:429}),'http-error',null],[async()=>new Response('[]'),'observed-first-page',0],[async()=>new Response('{}'),'unavailable',null]]){
 const r=await collect(ledger,{now,watch:{harness:[repo]},request});assert.equal(r.sources[0].status,status);assert.equal(r.sources[0].count,count);
 }
});
