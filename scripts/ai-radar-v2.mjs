import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {buildRegistry,manualSources} from './ai-radar-sources.mjs';
import {parseFeed} from './lib/feeds.mjs';
import {normalize} from './ai-release-radar.mjs';
const DAY=86400000;
const safeId=/^[A-Za-z0-9_][A-Za-z0-9_.-]{0,127}\/[A-Za-z0-9_][A-Za-z0-9_.-]{0,127}$/;
const stamp=x=>typeof x==='string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/.test(x)?Date.parse(x):NaN;
const recent=(x,now)=>Number.isFinite(stamp(x))&&stamp(x)<=now&&stamp(x)>=now-7*DAY;
const urlFor=(base,id)=>base+id.split('/').map(encodeURIComponent).join('/');
export function allowed(ledger,source,now){
  const rows=(Array.isArray(ledger?.approvedThirdPartySources)?ledger.approvedThirdPartySources:[]).filter(x=>x?.sourceId===source.id);
  if(rows.length!==1)return false;
  const x=rows[0], reviewed=stamp(x.reviewedAt), expires=stamp(x.expiresAt);
  let u;try{u=new URL(x.evidenceUrl)}catch{return false}
  const type=source.kind==='github-release'?'release-metadata':'ai-metadata';
  const privateScope=x.scope==='private-'+type, bridgeScope=x.scope==='celint-'+type;
  return x.status==='approved'&&(privateScope||bridgeScope)
    &&typeof x.reviewedBy==='string'&&x.reviewedBy.trim().length>0&&u.protocol==='https:'&&!u.username&&!u.password
    &&reviewed<=now&&expires>now&&reviewed<expires
    &&x.permissions?.automatedAccess===true&&x.permissions?.storage===true
    &&x.permissions?.redistribution===false&&x.permissions?.commercialUse===false
    &&x.permissions?.mcpDistribution===bridgeScope&&x.permissions?.aiProcessing===bridgeScope;
}
export function modelRows(author,items,now){
  if(!Array.isArray(items))throw Error('schema');
  return items.flatMap(x=>{
    if(typeof x?.id!=='string'||!safeId.test(x.id)||x.id.split('/')[0].toLowerCase()!==author.toLowerCase()||x.private!==false)return [];
    const created=recent(x.createdAt,now), updated=recent(x.lastModified,now);
    if(!created&&!updated)return [];
    return [{id:'model:'+x.id,category:'models',event:created?'model-repository-created':'model-repository-updated',name:x.id,
      observedEventAt:new Date(stamp(created?x.createdAt:x.lastModified)).toISOString(),url:urlFor('https://huggingface.co/',x.id),
      evidence:'publisher-repository-metadata',launchConfirmed:false,verifiedPerformance:false,
      access:x.gated===false?'not-gated':x.gated===true||x.gated==='auto'||x.gated==='manual'?'gated':'unknown'}];
  });
}
export function discoveryRows(items,now){
  if(!Array.isArray(items))throw Error('schema');
  return items.flatMap(x=>{
    if(typeof x?.full_name!=='string'||!safeId.test(x.full_name)||x.private!==false||x.fork!==false||x.archived!==false||!recent(x.created_at,now))return [];
    return [{id:'repo:'+x.full_name.toLowerCase(),category:'discovery',event:'new-repository-candidate',name:x.full_name,
      observedEventAt:new Date(stamp(x.created_at)).toISOString(),url:urlFor('https://github.com/',x.full_name),
      evidence:'repository-metadata',launchConfirmed:false,verifiedPerformance:false}];
  });
}
export function announcementRows(source,xml,now){
  if(typeof xml!=='string'||!/<(?:rss|feed)(?:\s|>)/i.test(xml)||!/<\/(?:rss|feed)>/i.test(xml)||/<!DOCTYPE|<!ENTITY/i.test(xml))throw Error('feed schema');
  const out=[];
  for(const item of parseFeed(xml,source.target)){
    let u;try{u=new URL(item.url)}catch{continue}
    if(u.protocol!=='https:'||u.hostname!==source.host||u.username||u.password||!recent(item.publishedAt,now))continue;
    u.hash='';u.search='';
    const type=/\b(model|weights|llm|multimodal)\b/i.test(item.title)?'model-announcement-candidate':/\b(agent|harness|sdk|api|mcp|release|launch|update|introducing|copilot|coding)\b/i.test(item.title)?'tool-announcement-candidate':'official-announcement-candidate';
    out.push({id:'announcement:'+u.href,category:'announcements',event:type,name:source.target,observedEventAt:item.publishedAt,url:u.href,evidence:'official-feed-metadata',launchConfirmed:false,verifiedPerformance:false});
  }
  return out;
}
async function body(res,asText=false){
  if(!res.body)throw Error('empty body');
  const r=res.body.getReader(), d=new TextDecoder();let bytes=0,out='';
  try{while(true){const {done,value}=await r.read();if(done)break;bytes+=value.byteLength;if(bytes>8*1024*1024)throw Error('size');out+=d.decode(value,{stream:true})}return asText?out+d.decode():JSON.parse(out+d.decode())}
  finally{await r.cancel().catch(()=>{})}
}
const hasNext=res=>/rel="next"/i.test(res.headers.get('link')||'');
function endpoint(s,now,page,sort){
  if(s.kind==='official-feed')return s.endpoint;
  if(s.kind==='github-release')return 'https://api.github.com/repos/'+s.target+'/releases?per_page=50&page='+page;
  if(s.kind==='hf-model'){
    const u=new URL('https://huggingface.co/api/models');
    u.searchParams.set('author',s.target);u.searchParams.set('sort',sort);u.searchParams.set('direction','-1');u.searchParams.set('limit','50');
    for(const f of ['createdAt','lastModified','private','gated'])u.searchParams.append('expand',f);
    return u.href;
  }
  const u=new URL('https://api.github.com/search/repositories');
  u.searchParams.set('q','topic:'+s.target+' created:>='+new Date(now-7*DAY).toISOString().slice(0,10)+' is:public fork:false archived:false');
  u.searchParams.set('sort','updated');u.searchParams.set('order','desc');u.searchParams.set('per_page','50');u.searchParams.set('page',String(page));
  return u.href;
}
export async function scan(ledger,{registry=buildRegistry(),now=Date.now(),request=fetch,githubToken='',budget=240}={}){
  const sources=[], events=new Map();let requests=0;const paused=new Set();
  async function fetchOne(s,page,sort){
    const host=s.kind==='official-feed'?'feed:'+s.host:s.kind==='hf-model'?'hf':s.kind==='github-discovery'?'gh-search':'gh-core';
    if(paused.has(host))throw Object.assign(Error('rate limit'),{status:'rate-limited'});
    if(requests>=budget)throw Object.assign(Error('budget'),{status:'budget-exhausted'});
    requests++;
    const headers={Accept:s.kind==='official-feed'?'application/rss+xml, application/atom+xml, application/xml, text/xml':'application/json','User-Agent':'InfoCollect-private-ai-radar'};
    if(host==='gh-core'||host==='gh-search'){
      headers['X-GitHub-Api-Version']='2022-11-28';
      if(githubToken)headers.Authorization='Bearer '+githubToken;
    }
    const res=await request(endpoint(s,now,page,sort),{headers,redirect:'error',signal:AbortSignal.timeout(8000)});
    if(res.status===429||(res.status===403&&res.headers.get('x-ratelimit-remaining')==='0')){
      paused.add(host);throw Object.assign(Error('rate limit'),{status:'rate-limited'});
    }
    if(!res.ok)throw Object.assign(Error('HTTP'),{status:'http-error',httpStatus:res.status});
    return {data:await body(res,s.kind==='official-feed'),next:hasNext(res)};
  }
  for(const s of registry){
    if(!allowed(ledger,s,now)){sources.push({...s,status:'blocked-rights',count:null});continue}
    let rows=[],partial=false,failure=null,pages=0;
    try{
      if(s.kind==='official-feed'){
        const r=await fetchOne(s,1);rows.push(...announcementRows(s,r.data,now));pages++;partial=true;
      }else if(s.kind==='hf-model'){
        for(const sort of ['createdAt','lastModified']){
          const r=await fetchOne(s,1,sort);
          rows.push(...modelRows(s.target,r.data,now));pages++;
          partial ||= r.next||r.data.length>=50;
        }
      }else{
        for(let p=1;p<=2;p++){
          const r=await fetchOne(s,p);
          if(s.kind==='github-release'){
            rows.push(...normalize(s.target,s.category,r.data,now).map(x=>({...x,id:'release:'+x.repo.toLowerCase()+':'+x.version,name:x.repo,event:x.prerelease?'prerelease':'release',observedEventAt:x.publishedAt,launchConfirmed:true})));
          }else{
            rows.push(...discoveryRows(r.data.items,now));
            partial ||= r.data.incomplete_results!==false;
          }
          pages++;
          if(!r.next)break;
          if(p===2)partial=true;
        }
      }
    }catch(e){failure={status:e.status||'unavailable',...(e.httpStatus?{httpStatus:e.httpStatus}:{})}}
    const unique=new Map(rows.map(x=>[x.id,x]));
    for(const x of unique.values()){
      const prev=events.get(x.id);
      if(prev){prev.sourceIds.push(s.id);if(x.observedEventAt>prev.observedEventAt){prev.observedEventAt=x.observedEventAt;prev.event=x.event}}
      else events.set(x.id,{...x,sourceIds:[s.id],collectedAt:new Date(now).toISOString()});
    }
    sources.push({...s,status:failure?(pages?'partial-error':failure.status):partial?'observed-partial':'observed-complete',
      ...(failure?{failure}:{}),pages,count:failure&&!pages?null:unique.size});
  }
  const entries=[...events.values()].sort((a,b)=>b.observedEventAt.localeCompare(a.observedEventAt)||a.id.localeCompare(b.id));
  const byStatus={};for(const s of sources)byStatus[s.status]=(byStatus[s.status]||0)+1;
  const byCategory={};for(const s of sources){const c=byCategory[s.category]??={planned:0,complete:0,partial:0,blocked:0,unavailable:0};c.planned++;if(s.status==='observed-complete')c.complete++;else if(s.status.startsWith('partial-')||s.status==='observed-partial')c.partial++;else if(s.status==='blocked-rights')c.blocked++;else c.unavailable++}
  return {schemaVersion:2,generatedAt:new Date(now).toISOString(),windowDays:7,scope:'private metadata; no capability verification',
    requests,budget,sources,entries,manualSources:manualSources(),coverage:{planned:sources.length,byStatus,byCategory}};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  try{
    const ledger=JSON.parse(await readFile(new URL('../config/data-rights.json',import.meta.url),'utf8'));
    const r=await scan(ledger,{githubToken:process.env.GITHUB_TOKEN||''});
    console.log(JSON.stringify(r,null,2));
    if(!r.sources.some(s=>s.status==='observed-complete'||s.status==='observed-partial')||r.sources.some(s=>!s.status.startsWith('observed-')&&s.status!=='blocked-rights'))process.exitCode=2;
  }catch{console.error('AI radar unavailable');process.exitCode=2}
}
