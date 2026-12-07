// Source registry. Inclusion is a monitoring candidate, not a rights approval
// or a claim that the project/endpoint has been live-verified.
import { WATCH, MODEL_LINKS } from './ai-release-radar.mjs';
export const EXTRA_RELEASES = {
  harness:['microsoft/vscode','zed-industries/zed','sst/opentui','simonw/llm','google/adk-python','microsoft/agent-framework','crewAIInc/crewAI','agno-agi/agno','langchain-ai/deepagents','BerriAI/litellm','vercel/ai','e2b-dev/E2B','daytonaio/daytona','anthropics/skills','openai/skills','huggingface/lerobot','OpenInterpreter/open-interpreter','NousResearch/hermes-agent','obra/superpowers'],
  modelRuntime:['ggml-org/whisper.cpp','ggerganov/ggml','pytorch/pytorch','NVIDIA/TensorRT-LLM','flashinfer-ai/flashinfer','Dao-AILab/flash-attention','unslothai/unsloth','huggingface/accelerate','huggingface/peft','huggingface/trl','onnx/onnx','microsoft/onnxruntime','apache/tvm','intel/openvino','google-ai-edge/LiteRT','ml-explore/mlx','pytorch/executorch','NVIDIA/NeMo','InternLM/lmdeploy','sgl-project/sgl-kernel'],
  tools:['FlowiseAI/Flowise','langflow-ai/langflow','janhq/jan','mudler/LocalAI','danny-avila/LibreChat','AnythingLLM/anything-llm','lobehub/lobe-chat','chroma-core/chroma','qdrant/qdrant','milvus-io/milvus','weaviate/weaviate','mem0ai/mem0','microsoft/markitdown','docling-project/docling','microsoft/playwright','microsoft/playwright-mcp','modelcontextprotocol/inspector','modelcontextprotocol/registry','huggingface/huggingface_hub','googleapis/python-genai','openai/openai-node','anthropics/anthropic-sdk-typescript','langfuse/langfuse','Arize-ai/phoenix','promptfoo/promptfoo','stanfordnlp/dspy','openai/evals','UKGovernmentBEIS/inspect_ai','EleutherAI/lm-evaluation-harness','lmarena/arena-hard-auto'],
};
export const HF_AUTHORS = ['Qwen','deepseek-ai','meta-llama','google','mistralai','microsoft','Amazon-FMR','amazon','nvidia','zai-org','MiniMaxAI','moonshotai','openbmb','01-ai','baichuan-inc','tencent','Tencent-Hunyuan','ByteDance-Seed','THUDM','InternLM','Shanghai_AI_Laboratory','HuggingFaceTB','HuggingFaceH4','allenai','NousResearch','tiiuae','CohereForAI','ibm-granite','apple','stabilityai','black-forest-labs','BAAI','ai21labs','upstage','sarvamai','reka-ai','kyutai','nomic-ai','jinaai','intfloat'];
export const DISCOVERY_TOPICS = ['ai-agents','llm','mcp','agent-framework','coding-agent','rag','inference','multimodal','local-llm','ai-tools','model-context-protocol','llmops'];
export const OFFICIAL_CHANGELOGS = [
  ['OpenAI API','https://platform.openai.com/docs/changelog'],['ChatGPT','https://help.openai.com/en/articles/6825453-chatgpt-release-notes'],
  ['Anthropic API','https://platform.claude.com/docs/en/release-notes/overview'],['Claude Code','https://github.com/anthropics/claude-code/releases'],
  ['Gemini API','https://ai.google.dev/gemini-api/docs/changelog'],['GitHub Copilot','https://github.blog/changelog/'],
  ['Cursor','https://cursor.com/changelog'],['Windsurf','https://windsurf.com/changelog'],
  ['Hugging Face','https://huggingface.co/blog'],['OpenRouter','https://openrouter.ai/docs/changelog'],
  ['Groq','https://console.groq.com/docs/changelog'],['Mistral','https://docs.mistral.ai/getting-started/changelog/'],
  ['xAI','https://docs.x.ai/docs/release-notes'],['DeepSeek','https://api-docs.deepseek.com/'],
  ['AWS Bedrock','https://aws.amazon.com/bedrock/whats-new/'],['Azure AI','https://learn.microsoft.com/en-us/azure/ai-foundry/'],
  ['Google Vertex AI','https://cloud.google.com/vertex-ai/generative-ai/docs/release-notes'],
  ['Perplexity','https://docs.perplexity.ai/changelog'],['Cohere','https://docs.cohere.com/changelog'],
  ['ElevenLabs','https://elevenlabs.io/changelog'],['Together AI','https://docs.together.ai/'],['Fireworks AI','https://docs.fireworks.ai/'],
  ['Replicate','https://replicate.com/changelog'],['Cloudflare Workers AI','https://developers.cloudflare.com/changelog/'],
  ['LM Studio','https://lmstudio.ai/changelog'],['Zed','https://zed.dev/releases'],['Vercel AI SDK','https://ai-sdk.dev/'],
];
export const OFFICIAL_FEEDS = [
 ['openai','https://openai.com/news/rss.xml','openai.com'],
 ['google-deepmind','https://deepmind.google/blog/rss.xml','deepmind.google'],
 ['google-ai','https://blog.google/technology/ai/rss/','blog.google'],
 ['hugging-face','https://huggingface.co/blog/feed.xml','huggingface.co'],
 ['aws-ml','https://aws.amazon.com/blogs/machine-learning/feed/','aws.amazon.com'],
 ['nvidia','https://blogs.nvidia.com/feed/','blogs.nvidia.com'],
 ['microsoft-ai','https://blogs.microsoft.com/ai/feed/','blogs.microsoft.com'],
 ['github-changelog','https://github.blog/changelog/feed/','github.blog'],
];
export function buildRegistry() {
  const entries = [];
  const seen = new Set();
  for (const [category, repos] of Object.entries(WATCH)) for (const repo of [...repos,...(EXTRA_RELEASES[category] || [])]) {
    if (seen.has(repo.toLowerCase())) continue;
    seen.add(repo.toLowerCase());
    entries.push({id:'github-releases:'+repo,kind:'github-release',category,target:repo});
  }
  for (const author of HF_AUTHORS) entries.push({id:'hf-models:'+author,kind:'hf-model',category:'models',target:author});
  for (const topic of DISCOVERY_TOPICS) entries.push({id:'github-discovery:'+topic,kind:'github-discovery',category:'discovery',target:topic});
  for(const [target,endpoint,host] of OFFICIAL_FEEDS) entries.push({id:'official-feed:'+target,kind:'official-feed',category:'announcements',target,endpoint,host});
  return entries;
}
export function manualSources() {
  return [...MODEL_LINKS,...OFFICIAL_CHANGELOGS].map(([name,url])=>({name,url,status:'manual-review-not-collected'}));
}
