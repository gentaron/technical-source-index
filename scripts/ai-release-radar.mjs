// Independent private research radar. Never calls the suspended legacy pipeline.
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
const DAY = 86400000;
export const WATCH = Object.freeze({
  harness: ['openai/codex','anthropics/claude-code','anomalyco/opencode','google-gemini/gemini-cli','QwenLM/qwen-code','Aider-AI/aider','cline/cline','RooCodeInc/Roo-Code','block/goose','continuedev/continue','All-Hands-AI/OpenHands','pydantic/pydantic-ai','langchain-ai/langgraph','microsoft/autogen','openai/openai-agents-python','huggingface/smolagents','modelcontextprotocol/specification','modelcontextprotocol/servers'],
  modelRuntime: ['ollama/ollama','ggml-org/llama.cpp','vllm-project/vllm','sgl-project/sglang','huggingface/transformers','huggingface/diffusers','kvcache-ai/ktransformers','ml-explore/mlx-lm','LostRuins/koboldcpp'],
  tools: ['n8n-io/n8n','open-webui/open-webui','Comfy-Org/ComfyUI','langgenius/dify','browser-use/browser-use','run-llama/llama_index','langchain-ai/langchain','openai/openai-python','anthropics/anthropic-sdk-python','modelcontextprotocol/python-sdk','modelcontextprotocol/typescript-sdk'],
});
export const MODEL_LINKS = Object.freeze([
  ['OpenAI','https://openai.com/news/'],['Anthropic','https://www.anthropic.com/news'],
  ['Google DeepMind','https://deepmind.google/blog/'],['Qwen','https://huggingface.co/Qwen'],
  ['DeepSeek','https://huggingface.co/deepseek-ai'],['Meta','https://huggingface.co/meta-llama'],
  ['Mistral','https://mistral.ai/news/'],['Amazon FMR','https://huggingface.co/Amazon-FMR'],
  ['Microsoft','https://www.microsoft.com/en-us/research/'],['MiniMax','https://huggingface.co/MiniMaxAI'],
  ['Moonshot','https://huggingface.co/moonshotai'],['OpenBMB','https://huggingface.co/openbmb'],
  ['Hugging Face','https://huggingface.co/models'],['xAI','https://x.ai/news'],
  ['NVIDIA','https://huggingface.co/nvidia'],['Zhipu / Z.ai','https://huggingface.co/zai-org'],
]);
const validRepo = /^[a-zA-Z0-9_.-]+\/[a-zA-Z0-9_.-]+$/;
const validTag = /^[a-zA-Z0-9_.+/-]{1,128}$/;
const parseTime = value => typeof value === 'string' && /^\d{4}-\d\d-\d\dT/.test(value) ? Date.parse(value) : NaN;
export function permitted(ledger, repo, now) {
  const matches = (Array.isArray(ledger?.approvedThirdPartySources) ? ledger.approvedThirdPartySources : [])
    .filter(x => x?.sourceId === 'github-releases:' + repo);
  if (matches.length !== 1) return false;
  const x = matches[0];
  let evidence;
  try { evidence = new URL(x.evidenceUrl); } catch { return false; }
  return x.status === 'approved' && x.scope === 'private-release-metadata'
    && typeof x.reviewedBy === 'string' && x.reviewedBy.trim().length > 0
    && evidence.protocol === 'https:' && !evidence.username && !evidence.password
    && parseTime(x.reviewedAt) <= now && parseTime(x.expiresAt) > now
    && parseTime(x.reviewedAt) < parseTime(x.expiresAt)
    && x.permissions?.automatedAccess === true && x.permissions?.storage === true
    && x.permissions?.redistribution === false && x.permissions?.mcpDistribution === false
    && x.permissions?.commercialUse === false && x.permissions?.aiProcessing === false;
}
export function normalize(repo, category, data, now, days = 7) {
  if (!validRepo.test(repo) || !Array.isArray(data)) throw new Error('invalid response');
  const seen = new Set();
  return data.flatMap(x => {
    const date = parseTime(x?.published_at);
    const tag = x?.tag_name;
    if (x?.draft !== false || typeof x?.prerelease !== 'boolean' || !Number.isFinite(date)
      || date > now || date < now - days * DAY || typeof tag !== 'string' || !validTag.test(tag)
      || seen.has(tag) || tag.split('/').some(p => !p || p === '.' || p === '..')) return [];
    seen.add(tag);
    return [{repo, category, version: tag, publishedAt: new Date(date).toISOString(),
      prerelease: x.prerelease, url: 'https://github.com/' + repo + '/releases/tag/' + encodeURIComponent(tag),
      evidence: 'official-release-metadata', verifiedPerformance: false}];
  });
}
async function readBounded(response) {
  if (!response.body) throw new Error('empty body');
  const reader = response.body.getReader();
  let length = 0;
  const decoder = new TextDecoder();
  let out = '';
  try {
    while (true) {
      const {value, done} = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > 8 * 1024 * 1024) throw new Error('response too large');
      out += decoder.decode(value, {stream: true});
    }
    return JSON.parse(out + decoder.decode());
  } finally { await reader.cancel().catch(() => {}); }
}
export async function collect(ledger, {now = Date.now(), request = fetch, watch = WATCH} = {}) {
  const entries = [], sources = [];
  const used = new Set();
  for (const [category, repos] of Object.entries(watch)) for (const repo of repos) {
    if (!validRepo.test(repo) || used.has(repo)) continue;
    used.add(repo);
    if (!permitted(ledger, repo, now)) {
      sources.push({repo, category, status:'blocked-rights', count:null}); continue;
    }
    try {
      const res = await request('https://api.github.com/repos/' + repo + '/releases?per_page=10', {
        headers:{Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28','User-Agent':'InfoCollect-private-release-radar'},
        redirect:'error', signal:AbortSignal.timeout(12000)
      });
      if (!res.ok) {
        sources.push({repo, category, status:'http-error', httpStatus:res.status, count:null}); continue;
      }
      const data = await readBounded(res);
      const rows = normalize(repo, category, data, now);
      entries.push(...rows);
      sources.push({repo, category, status:'observed-first-page', count:rows.length, pageLimit:10});
    } catch {
      sources.push({repo, category, status:'unavailable', count:null});
    }
  }
  entries.sort((a,b) => b.publishedAt.localeCompare(a.publishedAt) || a.repo.localeCompare(b.repo));
  return {schemaVersion:1, generatedAt:new Date(now).toISOString(), windowDays:7,
    scope:'private; GitHub release metadata only; model announcement links are manual candidates',
    sources, entries, modelSources:MODEL_LINKS.map(([name,url]) => ({name,url,status:'manual-review-not-collected'})),
    coverage:{planned:sources.length, observed:sources.filter(x=>x.status==='observed-first-page').length,
      blocked:sources.filter(x=>x.status==='blocked-rights').length,
      failed:sources.filter(x=>['http-error','unavailable'].includes(x.status)).length}};
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const ledger = JSON.parse(await readFile(new URL('../config/data-rights.json', import.meta.url),'utf8'));
    const result = await collect(ledger);
    console.log(JSON.stringify(result,null,2));
    if (!result.coverage.observed || result.coverage.failed) process.exitCode = 2;
  } catch { console.error('Radar unavailable: rights ledger or runtime error'); process.exitCode = 2; }
}
