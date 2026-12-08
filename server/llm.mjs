import { CONCEPTS, QUESTION_TYPES } from '../public/js/analyzer.js';

const MAX_BATCH_SIZE = 10;

export async function classifyWithLLM({ questions, provider = {}, signal }) {
  const batches = chunk(questions, MAX_BATCH_SIZE);
  const results = [];
  for (const batch of batches) {
    results.push(...await classifyBatch({ questions: batch, provider, signal }));
  }
  return results;
}

async function classifyBatch({ questions, provider, signal }) {
  const settings = resolveProvider(provider);
  const response = await fetch(settings.url, {
    method: 'POST',
    signal,
    headers: {
      'Content-Type': 'application/json',
      ...(settings.apiKey ? { Authorization: `Bearer ${settings.apiKey}` } : {})
    },
    body: JSON.stringify({
      model: settings.model,
      temperature: 0.08,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: '你是严谨的大学课程题库分析助手。只输出合法 JSON 对象，不要输出 Markdown、解释或思考过程。' },
        { role: 'user', content: buildPrompt(questions) }
      ]
    })
  });

  const text = await response.text();
  if (!response.ok) throw new Error(`大模型服务返回 ${response.status}: ${text.slice(0, 300)}`);
  const parsed = parseChatJSON(text);
  if (!Array.isArray(parsed)) throw new Error('大模型没有返回分类数组。');

  return parsed.map(item => {
    const confidence = Number(item.confidence);
    return {
      id: String(item.id || ''),
      type: QUESTION_TYPES.includes(item.type) ? item.type : undefined,
      conceptIds: Array.isArray(item.conceptIds)
        ? [...new Set(item.conceptIds.map(String))].filter(id => CONCEPTS.some(concept => concept.id === id))
        : [],
      confidence: Number.isFinite(confidence) ? confidence : 0.6,
      evidence: Array.isArray(item.evidence) ? item.evidence.map(String).slice(0, 4) : []
    };
  }).filter(item => item.id && (item.type || item.conceptIds.length));
}

function resolveProvider(provider) {
  const envBaseUrl = process.env.LLM_BASE_URL;
  const envModel = process.env.LLM_MODEL;
  const baseUrl = envBaseUrl || (provider.baseUrl ? assertLoopbackUrl(provider.baseUrl) : 'http://localhost:11434/v1');
  const model = envModel || provider.model || 'qwen3:8b';
  return {
    url: `${baseUrl.replace(/\/$/, '')}/chat/completions`,
    model,
    apiKey: process.env.LLM_API_KEY || ''
  };
}

function assertLoopbackUrl(input) {
  let url;
  try {
    url = new URL(input);
  } catch {
    throw new Error('本地模型 Base URL 无效。');
  }

  const host = url.hostname.toLowerCase();
  const isLoopback = host === 'localhost' || host === '127.0.0.1' || host === '[::1]' || host === '::1';
  if (url.protocol !== 'http:' || !isLoopback) {
    throw new Error('浏览器提交的模型地址只允许 http://localhost 或 http://127.0.0.1；云端服务请在服务器环境变量 LLM_BASE_URL 中配置。');
  }
  return url.origin + url.pathname;
}

function buildPrompt(questions) {
  return JSON.stringify({
    instruction: [
      '请为每道题判断题型和知识点。',
      `题型只能是：${QUESTION_TYPES.join('、')}。`,
      'conceptIds 必须且只能从 conceptCatalog.id 中选择，优先选择 1-3 个最核心知识点，禁止编造 ID。',
      'confidence 为 0 到 1 的数字，evidence 用简短中文列出依据。',
      '只输出 JSON 对象：{"classifications":[{"id":"q-1","type":"计算题","conceptIds":["function-limit"],"confidence":0.91,"evidence":["题面出现 lim 和“求”"]}]}'
    ].join('\n'),
    conceptCatalog: CONCEPTS.map(item => ({ id: item.id, name: item.name, discipline: item.discipline })),
    questions: questions.map(question => ({
      id: question.id,
      text: String(question.text || '').slice(0, 2200)
    }))
  }, null, 2);
}

function parseChatJSON(text) {
  try {
    const chat = JSON.parse(text);
    return normalizeParsed(parseLooseJSON(chat.choices?.[0]?.message?.content));
  } catch {
    return normalizeParsed(parseLooseJSON(text));
  }
}

function normalizeParsed(value) {
  if (Array.isArray(value)) return value;
  if (value && Array.isArray(value.classifications)) return value.classifications;
  if (value && Array.isArray(value.results)) return value.results;
  if (value && Array.isArray(value.items)) return value.items;
  throw new Error('模型返回中没有 classifications 数组。');
}

function parseLooseJSON(value) {
  const text = String(value || '')
    .replace(/<think(?:ing)?\b[^>]*>[\s\S]*?<\/think(?:ing)?>/gi, '')
    .replace(/^```json\s*/i, '')
    .replace(/```$/, '')
    .trim();

  try {
    return JSON.parse(text);
  } catch {}

  const objectStart = text.indexOf('{');
  const objectEnd = text.lastIndexOf('}');
  if (objectStart >= 0 && objectEnd > objectStart) {
    try {
      return JSON.parse(text.slice(objectStart, objectEnd + 1));
    } catch {}
  }

  const start = text.indexOf('[');
  const end = text.lastIndexOf(']');
  if (start >= 0 && end > start) return JSON.parse(text.slice(start, end + 1));
  throw new Error('无法解析模型返回的 JSON。');
}

function chunk(items, size) {
  const result = [];
  for (let index = 0; index < items.length; index += size) {
    result.push(items.slice(index, index + size));
  }
  return result;
}
