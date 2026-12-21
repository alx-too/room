import {
  ALL_SUBJECT_CONCEPTS,
  getSubjectPack,
  selectSubjectPackId
} from './subject-packs.js';
import { parseLocalDate, toLocalDateString } from './date-utils.js';
import { reviewState } from './forgetting.js';

export { toLocalDateString };

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'have', 'has', 'are', 'was',
  'were', 'your', 'you', 'what', 'when', 'where', 'which', 'would', 'should', 'could',
  'their', 'there', 'then', 'than', 'into', 'using', 'used', 'use', 'find', 'show',
  'prove', 'calculate', 'compute', 'problem', 'question', 'exercise', 'solution',
  'answer', 'given', 'following', 'each', 'such', 'will', 'can', 'let', 'sin', 'cos',
  'tan', 'log', 'sqrt', 'text', '请', '进行', '已知', '利用', '判断', '指出'
]);

export const DISCIPLINES = [
  { id: 'math', name: '数学', aliases: ['数学', '高数', '高等数学', '微积分', 'calculus', 'mathematics'], color: 'blue' },
  { id: 'linear-algebra', name: '线性代数', aliases: ['线代', '线性代数', 'linear algebra'], color: 'purple' },
  { id: 'probability', name: '概率统计', aliases: ['概率', '统计', '概率论', '概率统计', 'probability', 'statistics'], color: 'teal' },
  { id: 'discrete-math', name: '离散数学', aliases: ['离散数学', '离散结构', 'discrete mathematics', 'discrete math'], color: 'blue' },
  { id: 'cs', name: '计算机', aliases: ['计算机', '数据结构', '算法', '编程', 'computer science'], color: 'orange' },
  { id: 'physics', name: '物理', aliases: ['物理', '力学', '电磁学', 'physics'], color: 'indigo' },
  { id: 'electronics', name: '电子电气', aliases: ['电路', '电子', '电气', '电路分析', 'circuit', 'electronics'], color: 'indigo' },
  { id: 'chemistry', name: '化学', aliases: ['化学', '无机化学', '分析化学', '有机化学', '化工', '化学工程', 'chemistry'], color: 'green' },
  { id: 'economics', name: '经济管理', aliases: ['经济', '金融', '会计', '管理', 'economics', 'finance'], color: 'amber' },
  { id: 'general', name: '通识/其他', aliases: [], color: 'gray' }
];

function makeConcept(id, name, discipline, aliases = [], skills = [], difficulty = 3) {
  return {
    id,
    name,
    discipline,
    aliases: [name, ...aliases],
    skills,
    difficulty,
    prereqs: [],
    signals: [],
    avoid: [],
    template: { name: '', steps: [], pitfalls: [] }
  };
}

const LEGACY_CONCEPTS = [
  makeConcept('array-string', '数组与字符串', 'cs', ['数组', '字符串', 'array', 'string', 'slice'], ['遍历', '双指针', '前缀和'], 2),
  makeConcept('linked-list', '链表', 'cs', ['链表', 'linked list'], ['虚拟头节点', '快慢指针', '反转链表']),
  makeConcept('stack-queue', '栈与队列', 'cs', ['栈', '队列', 'stack', 'queue', 'deque'], ['单调性', '括号匹配', '广度优先辅助']),
  makeConcept('hash-table', '哈希表', 'cs', ['哈希', '散列', '字典', 'map', 'hash', 'hashmap', 'dictionary'], ['键值映射', '去重', '计数']),
  makeConcept('tree', '树与二叉树', 'cs', ['二叉树', '树', '遍历', 'tree', 'binary tree', 'bst', 'root', 'leaf'], ['前中后序遍历', '层序遍历', '递归/迭代']),
  makeConcept('graph-bfs-dfs', '图搜索', 'cs', ['图', '广度优先', '深度优先', 'bfs', 'dfs', 'graph', '邻接表', '最短路径'], ['队列搜索', '递归/栈搜索', '访问标记']),
  makeConcept('sorting', '排序算法', 'cs', ['排序', '快排', '归并', '冒泡', '堆排序', 'sorting', 'quicksort', 'mergesort', 'bubble sort'], ['比较排序', '分治', '稳定性分析']),
  makeConcept('dynamic-programming', '动态规划', 'cs', ['动态规划', 'dp', 'dynamic programming', '状态转移', '最优子结构', '记忆化'], ['定义状态', '状态转移方程', '空间压缩'], 5),
  makeConcept('greedy', '贪心算法', 'cs', ['贪心', 'greedy'], ['贪心选择', '交换论证'], 4),
  makeConcept('complexity', '复杂度分析', 'cs', ['复杂度', '时间复杂度', '空间复杂度', 'big o', 'time complexity', 'space complexity', 'o(n)', 'o(log n)'], ['循环计数', '递归树', '主定理']),
  makeConcept('oop', '面向对象编程', 'cs', ['对象', '类', '继承', '多态', '封装', 'object', 'class', 'inheritance', 'polymorphism', 'interface'], ['类设计', '接口实现']),
  makeConcept('database', '数据库与 SQL', 'cs', ['数据库', 'sql', 'database', 'join', 'select from', '索引', '事务'], ['查询设计', '范式', '索引优化']),
  makeConcept('os-concurrency', '操作系统与并发', 'cs', ['操作系统', '线程', '进程', '并发', '锁', '内存', '调度', 'deadlock', 'thread', 'process', 'concurrency'], ['同步互斥', '死锁条件', '调度算法']),
  makeConcept('network', '计算机网络', 'cs', ['网络', 'tcp', 'udp', 'http', 'osi', '路由', 'packet'], ['协议分层', '握手挥手', '报文分析']),
  makeConcept('mechanics', '力学', 'physics', ['牛顿', '受力分析', '速度', '加速度', '动量', '功', 'force', 'velocity', 'newton'], ['受力图', '守恒定律', '运动方程']),
  makeConcept('electromagnetism', '电磁学', 'physics', ['电场', '磁场', '电势', '电流', '电磁感应', 'electric field', 'magnetic field'], ['场强叠加', '楞次定律']),
  makeConcept('chemical-equilibrium', '化学平衡', 'chemistry', ['化学平衡', '反应速率', '勒夏特列', 'chemical equilibrium'], ['平衡常数', '移动方向']),
  makeConcept('organic-reactions', '有机反应', 'chemistry', ['有机', '官能团', '取代', '加成', 'organic reaction'], ['结构识别', '反应机理']),
  makeConcept('supply-demand', '供需与弹性', 'economics', ['供给', '需求', '弹性', '均衡价格', 'supply', 'demand', 'elasticity'], ['供需曲线', '弹性计算']),
  makeConcept('accounting-cycle', '会计循环', 'economics', ['会计分录', '借贷', '资产负债表', '利润表', 'journal entry', 'balance sheet'], ['分录编制', '报表勾稽'])
];

export const CONCEPTS = [...ALL_SUBJECT_CONCEPTS, ...LEGACY_CONCEPTS];

const CONCEPT_BY_ID = new Map(CONCEPTS.map(item => [item.id, item]));
const CONCEPT_BY_ALIAS = new Map();
for (const item of CONCEPTS) {
  for (const alias of item.aliases) CONCEPT_BY_ALIAS.set(normalizeAlias(alias), item);
}

const CUE_TERMS = [...new Set(CONCEPTS.flatMap(item => item.aliases))]
  .filter(alias => /[\u4e00-\u9fff]/.test(alias) ? alias.length >= 2 : alias.replace(/[^a-z0-9]/gi, '').length >= 3)
  .sort((a, b) => b.length - a.length);

export const QUESTION_TYPES = ['选择题', '填空题', '证明题', '编程题', '简答题', '计算题', '分析题', '综合题'];
const QUESTION_HEADER = /^\s*(?:(?:question|problem|exercise|task|quiz|exam|题|题目)\s*)?(?:#\s*)?(?:\d{1,3}|[一二三四五六七八九十百]+)[.)、:：]\s*(.+)$/i;
const CHINESE_HEADER = /^\s*第\s*(?:\d{1,3}|[一二三四五六七八九十百]+)\s*题[\s:：.-]*(.*)$/;
const FORMULA_PATTERN = /(\\frac|\\sum|\\int|\\lim|\\det|\\Pr|\bP\s*\(|\bE\s*\(|\bVar\s*\(|\\begin\{|[=≈≤≥<>]|[∑∫√∞πλμσ]|\b[A-Za-z]\([A-Za-z0-9, ]+\)\s*=)/g;
const CODE_PATTERN = /(```|def\s+\w+\s*\(|function\s+\w+\s*\(|class\s+\w+|for\s*\(|while\s*\(|if\s*\(.+\)\s*\{|=>|#include|public\s+(static\s+)?\w+.*\()/g;
const AUTO_THRESHOLD = 0.76;
const REVIEW_THRESHOLD = 0.45;
const MARGIN_THRESHOLD = 0.12;

export function normalizeText(input) {
  return String(input || '')
    .replace(/\r\n?/g, '\n')
    .replace(/[\t\u00a0]/g, ' ')
    .replace(/[ \u3000]{2,}/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function normalizeAlias(input) {
  return String(input || '')
    .toLowerCase()
    .normalize('NFKC')
    .replace(/['’"`‘]+/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function classifyQuestionType(text) {
  const value = String(text || '').toLowerCase();
  const rules = [
    ['选择题', /选择|单选|多选|multiple\s+choice|select\s+(all|one)/],
    ['填空题', /填空|填入|下划线|_{2,}|blank|fill\s+in/],
    ['证明题', /证明|求证|show\s+that|prove|demonstrate/],
    ['编程题', /编程|编写程序|代码|implement|write\s+(a\s+)?(program|function|code)|code/],
    ['简答题', /简述|说明|解释|什么是|为什么|explain|describe|why|what\s+is/],
    ['计算题', /计算|求|求解|evaluate|calculate|compute|solve|find\s+the\s+(value|derivative|integral|solution)/],
    ['分析题', /分析|比较|评价|设计|analy[sz]e|compare|design|evaluate/]
  ];
  const scores = rules.map(([type, pattern]) => ({ type, score: pattern.test(value) ? 1 : 0, evidence: pattern.source }));
  const best = scores.find(item => item.score) || { type: '综合题', score: 0.45, evidence: '未命中明确题型指令' };
  return { type: best.type, confidence: best.score ? 0.86 : 0.45, evidence: best.evidence };
}

export function detectQuestionType(text) {
  return classifyQuestionType(text).type;
}

export function splitQuestions(text, sourceName = 'material', context = {}) {
  const normalized = normalizeText(text);
  const lines = normalized.split('\n');
  const chunks = [];
  let current = null;
  let sawHeader = false;

  const pushCurrent = () => {
    if (!current) return;
    const body = current.lines.join('\n').trim();
    if (body) chunks.push({ number: current.number, title: current.title, body, sourceName });
  };

  for (const line of lines) {
    const match = line.match(QUESTION_HEADER) || line.match(CHINESE_HEADER);
    if (match) {
      sawHeader = true;
      pushCurrent();
      current = { number: chunks.length + 1, title: (match[1] || line.trim()).slice(0, 120), lines: [line] };
    } else if (current) {
      current.lines.push(line);
    }
  }
  pushCurrent();

  if (!sawHeader) {
    const fallback = normalized
      .split(/\n\s*\n/)
      .map((part, index) => ({ number: index + 1, title: firstLine(part), body: part.trim(), sourceName }))
      .filter(item => item.body.length > 80);
    if (fallback.length > 1) return { questions: fallback.map((item, index) => withSignals(item, index, context)), confidence: 'low', method: 'paragraph-fallback' };
    return { questions: [withSignals({ number: 1, title: firstLine(normalized), body: normalized, sourceName }, 0, context)], confidence: 'low', method: 'single-block' };
  }

  return {
    questions: chunks.map((item, index) => withSignals(item, index, context)),
    confidence: chunks.length > 1 ? 'medium' : 'low',
    method: chunks.length > 1 ? 'numbered-headers' : 'single-block'
  };
}

function firstLine(value) {
  return value.split('\n').find(Boolean)?.slice(0, 90) || '未命名题目';
}

function withSignals(item, index = 0, context = {}) {
  const text = item.body;
  const formulas = uniqueMatches(text, FORMULA_PATTERN);
  const codeSignals = uniqueMatches(text, CODE_PATTERN);
  const typeInfo = classifyQuestionType(text);
  const matches = matchConcepts(text, formulas.length, codeSignals.length, context.subjectId);
  const statusInfo = classificationStatus(matches);
  const selected = matches.filter(match => match.score >= REVIEW_THRESHOLD).slice(0, 3);
  const primary = selected[0]?.concept;
  const prereqIds = [...new Set(selected.flatMap(match => match.concept.prereqs || []))];
  const evidence = [
    ...selected.slice(0, 3).flatMap(match => match.evidence.slice(0, 3)),
    ...(formulas.length ? [{ kind: 'formula', text: `公式信号：${formulas.slice(0, 3).join('、')}` }] : []),
    ...(codeSignals.length ? [{ kind: 'code', text: `代码信号：${codeSignals.slice(0, 2).join('、')}` }] : []),
    { kind: 'source', text: `来源：${item.sourceName}` }
  ];

  return {
    id: `q-${index + 1}`,
    number: item.number,
    sourceName: item.sourceName,
    title: item.title,
    text,
    type: typeInfo.type,
    typeConfidence: typeInfo.confidence,
    discipline: primary?.discipline || 'general',
    conceptIds: selected.map(match => match.concept.id),
    conceptNames: selected.map(match => match.concept.name),
    candidates: matches.slice(0, 5).map(match => ({
      id: match.concept.id,
      name: match.concept.name,
      score: match.score,
      evidence: match.evidence.map(entry => entry.text).slice(0, 3)
    })),
    classificationStatus: statusInfo.status,
    reviewReason: statusInfo.reason,
    conceptConfidence: selected[0]?.score || 0.25,
    formulaCount: formulas.length,
    codeSignalCount: codeSignals.length,
    prereqIds,
    prereqNames: prereqIds.map(id => CONCEPT_BY_ID.get(id)?.name).filter(Boolean),
    archetype: primary?.template?.name || '',
    archetypeSteps: primary?.template?.steps || [],
    topicTerms: [...new Set([...selected.map(match => match.concept.name), ...extractTopicTerms(text)])].slice(0, 12),
    evidence,
    overridden: false,
    estimatedMinutes: estimateQuestionMinutes(text, formulas.length, codeSignals.length)
  };
}

function classificationStatus(matches) {
  const top = matches[0];
  const second = matches[1];
  if (!top) return { status: 'unknown', reason: '没有命中课程包中的明确符号或知识点' };
  const margin = top.score - (second?.score || 0);
  if (top.score >= AUTO_THRESHOLD && margin >= MARGIN_THRESHOLD) {
    return { status: 'auto', reason: '规则证据充分，且与第二候选差距明显' };
  }
  if (top.score >= REVIEW_THRESHOLD) {
    return { status: 'review', reason: margin < MARGIN_THRESHOLD ? '多个知识点得分接近' : '证据不足，需要人工确认' };
  }
  return { status: 'unknown', reason: '候选知识点置信度过低' };
}

function matchConcepts(text, formulaCount = 0, codeCount = 0, subjectId = null) {
  const pack = subjectId ? getSubjectPack(subjectId) : null;
  const pool = pack?.concepts || CONCEPTS;
  const normalized = normalizeAlias(text);
  const matches = [];

  for (const conceptItem of pool) {
    const matchedAliases = [];
    for (const alias of conceptItem.aliases) {
      if (aliasAppears(normalized, alias)) matchedAliases.push(alias);
    }

    const matchedSignals = [];
    for (const feature of conceptItem.signals || []) {
      if (feature.pattern.test(text)) matchedSignals.push(feature);
    }

    if (!matchedAliases.length && !matchedSignals.length) continue;

    const longest = matchedAliases.reduce((a, b) => a.length >= b.length ? a : b, '');
    let score = 0;
    if (matchedAliases.length) {
      score += 0.28 + Math.min(0.24, longest.replace(/[^a-z0-9\u4e00-\u9fff]/gi, '').length * 0.03);
      if (matchedAliases.length > 1) score += Math.min(0.08, matchedAliases.length * 0.025);
    }
    score += Math.min(0.46, matchedSignals.reduce((sum, feature) => sum + feature.weight, 0));
    if (formulaCount && ['math', 'linear-algebra', 'probability', 'physics', 'electronics', 'chemistry'].includes(conceptItem.discipline)) score += Math.min(0.08, formulaCount * 0.02);
    if (codeCount && conceptItem.discipline === 'cs') score += Math.min(0.16, codeCount * 0.05);

    const matchedAvoid = [];
    for (const conflict of conceptItem.avoid || []) {
      if (conflict.pattern.test(text)) {
        score -= conflict.penalty;
        matchedAvoid.push(conflict);
      }
    }

    score = Math.min(0.98, Math.max(0, Math.round(score * 100) / 100));
    if (score < 0.28) continue;

    matches.push({
      concept: conceptItem,
      score,
      evidence: [
        ...[...new Set(matchedAliases)].slice(0, 4).map(alias => ({ kind: 'concept', text: `知识点证据：${alias}` })),
        ...matchedSignals.slice(0, 4).map(feature => ({ kind: 'signal', text: `结构信号：${feature.label}` })),
        ...matchedAvoid.map(conflict => ({ kind: 'avoid', text: `冲突修正：${conflict.label}` }))
      ]
    });
  }

  matches.sort((a, b) => b.score - a.score || b.concept.aliases.length - a.concept.aliases.length);
  return matches.filter((match, index) => index < 6 && match.score >= 0.28);
}

function aliasAppears(normalizedText, alias) {
  const value = normalizeAlias(alias);
  if (!value) return false;

  if (/^[a-z0-9][a-z0-9()_.+#:/-]*$/.test(value)) {
    const escaped = value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`(^|[^a-z0-9])${escaped}(?:s['’]?)?($|[^a-z0-9])`, 'i').test(normalizedText);
  }

  return normalizedText.includes(value);
}

function uniqueMatches(text, pattern) {
  const global = new RegExp(pattern.source, pattern.flags.includes('g') ? pattern.flags : `${pattern.flags}g`);
  return [...new Set([...text.matchAll(global)].map(match => match[0]))];
}

export function estimateQuestionMinutes(text, formulaCount = 0, codeSignalCount = 0) {
  const lengthMinutes = Math.ceil(String(text || '').length / 420) * 8;
  return Math.min(45, Math.max(12, lengthMinutes + formulaCount * 2 + codeSignalCount * 4));
}

export function sourceWeight(fileName = '') {
  const name = String(fileName || '').toLowerCase();
  if (/(final|期末|真题|考试卷|exam)/.test(name)) return 3;
  if (/(midterm|期中|practice|练习|习题|mock)/.test(name)) return 2.5;
  if (/(homework|assignment|hw|作业)/.test(name)) return 2.5;
  if (/(slide|lecture|note|讲义|课件|笔记)/.test(name)) return 1.2;
  return 1.5;
}

export function extractTopicTerms(text) {
  const value = String(text || '');
  const terms = new Set();

  for (const cue of CUE_TERMS) {
    if (value.toLowerCase().includes(cue.toLowerCase())) terms.add(cue);
  }

  const englishWords = value.toLowerCase().match(/[a-z][a-z0-9+#-]{3,}/g) || [];
  for (const word of englishWords) {
    const clean = word.replace(/[-+#]+$/g, '');
    if (!STOP_WORDS.has(clean) && !/^\d/.test(clean)) terms.add(clean);
  }

  return [...terms].slice(0, 12);
}

export function getConceptOptions(subjectId = null) {
  const pack = subjectId ? getSubjectPack(subjectId) : null;
  const pool = pack?.concepts || CONCEPTS;
  return pool.map(item => ({
    id: item.id,
    name: item.name,
    discipline: item.discipline,
    skills: item.skills,
    prereqs: item.prereqs || [],
    template: item.template || null
  }));
}

export function detectDiscipline(questions = [], courseName = '') {
  const scores = new Map();
  const course = normalizeAlias(courseName);
  for (const discipline of DISCIPLINES) {
    for (const alias of discipline.aliases) {
      if (course.includes(normalizeAlias(alias))) scores.set(discipline.id, (scores.get(discipline.id) || 0) + 2);
    }
  }
  for (const question of questions) {
    if (!question.discipline) continue;
    scores.set(question.discipline, (scores.get(question.discipline) || 0) + (question.conceptConfidence || 0.5));
  }
  const [id, score] = [...scores.entries()].sort((a, b) => b[1] - a[1])[0] || ['general', 0];
  const info = DISCIPLINES.find(item => item.id === id) || DISCIPLINES.at(-1);
  return { id: info.id, name: info.name, confidence: Math.min(0.95, 0.35 + score * 0.12) };
}

export function buildTopicMap(questions, mastery = {}, now = new Date()) {
  const topics = new Map();

  for (const question of questions) {
    const conceptIds = question.conceptIds?.length ? question.conceptIds : ['general'];
    for (const conceptId of conceptIds) {
      const conceptItem = CONCEPT_BY_ID.get(conceptId);
      const id = conceptItem?.id || 'general';
      if (!topics.has(id)) {
        topics.set(id, {
          id,
          name: conceptItem?.name || '未归类综合问题',
          discipline: conceptItem?.discipline || 'general',
          frequency: 0,
          weightedScore: 0,
          confidenceTotal: 0,
          formulaCount: 0,
          codeSignalCount: 0,
          sources: new Set(),
          questionIds: [],
          totalQuestionMinutes: 0,
          types: new Map(),
          skills: new Set(conceptItem?.skills || []),
          evidence: new Set(),
          prereqIds: conceptItem?.prereqs || [],
          chapter: conceptItem?.chapter || '',
          template: conceptItem?.template || { name: '', steps: [], pitfalls: [] }
        });
      }

      const topic = topics.get(id);
      const weight = sourceWeight(question.sourceName);
      topic.frequency += 1;
      topic.weightedScore += weight;
      topic.confidenceTotal += question.conceptConfidence || question.typeConfidence || 0.5;
      topic.formulaCount += question.formulaCount;
      topic.codeSignalCount += question.codeSignalCount;
      topic.sources.add(question.sourceName);
      topic.totalQuestionMinutes += question.estimatedMinutes;
      topic.questionIds.push(question.id);
      topic.types.set(question.type, (topic.types.get(question.type) || 0) + 1);
      for (const skill of conceptItem?.skills || []) topic.skills.add(skill);
      for (const evidence of question.evidence || []) {
        if (['concept', 'signal', 'formula', 'code', 'avoid'].includes(evidence.kind) || (evidence.kind === 'llm' && !evidence.text.startsWith('大模型置信度'))) topic.evidence.add(evidence.text);
      }
    }
  }

  return [...topics.values()].map(topic => {
    const conceptItem = CONCEPT_BY_ID.get(topic.id);
    const difficulty = Math.max(1, Math.min(5, Math.round(((conceptItem?.difficulty || 2) + Math.ceil((topic.formulaCount + topic.codeSignalCount) / Math.max(1, topic.frequency))) / 2)));
    const confidence = Math.round(Math.min(0.98, topic.confidenceTotal / Math.max(1, topic.frequency)) * 100) / 100;
    const masteryInfo = mastery[topic.id] || null;
    const review = reviewState(masteryInfo, now);
    const masteryScore = review ? clamp01(review.effective) : null;
    const masteryNeed = masteryScore == null ? 0.7 : 1 - masteryScore;
    const priorityScore = Math.round(
      topic.weightedScore * 10 * (0.72 + confidence * 0.35)
      + topic.formulaCount * 1.5
      + topic.codeSignalCount * 2
      + difficulty * 4
      + masteryNeed * 18
    );
    const prereqNames = topic.prereqIds.map(id => CONCEPT_BY_ID.get(id)?.name).filter(Boolean);

    return {
      id: topic.id,
      name: topic.name,
      discipline: topic.discipline,
      disciplineName: DISCIPLINES.find(item => item.id === topic.discipline)?.name || '通识/其他',
      chapter: topic.chapter,
      frequency: topic.frequency,
      priorityScore,
      confidence,
      difficulty,
      skills: [...topic.skills].slice(0, 6),
      evidence: [...topic.evidence].slice(0, 5),
      formulaCount: topic.formulaCount,
      codeSignalCount: topic.codeSignalCount,
      sources: [...topic.sources],
      questionIds: [...new Set(topic.questionIds)],
      prereqIds: topic.prereqIds,
      prereqNames,
      template: topic.template,
      masteryScore,
      masteryRaw: review?.raw ?? null,
      retention: review?.retention ?? null,
      halfLifeDays: review?.halfLifeDays ?? null,
      daysSince: review?.daysSince ?? null,
      intervalDays: review?.intervalDays ?? null,
      dueDate: review?.dueDate ?? null,
      daysToDue: review?.daysToDue ?? null,
      isDue: review ? review.isDue : true,
      overdueDays: review?.overdueDays ?? 0,
      masteryAttempts: masteryInfo?.attempts || 0,
      masteryStatus: masteryStatus(masteryInfo, masteryScore),
      estimatedMinutes: Math.min(55, Math.max(22, Math.ceil(topic.totalQuestionMinutes / Math.max(1, topic.questionIds.length)) + 12)),
      primaryType: [...topic.types.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || '综合题'
    };
  }).sort((a, b) => b.priorityScore - a.priorityScore || b.frequency - a.frequency).slice(0, 24);
}

function masteryStatus(record, score = null) {
  if (!record || !record.attempts) return '未诊断';
  const value = score == null ? clamp01(record.score) : score;
  if (value < 0.5) return '薄弱';
  if (value < 0.78) return '巩固中';
  return '稳定';
}

export function slugify(value) {
  const normalized = String(value).toLowerCase().trim().replace(/[^a-z0-9\u4e00-\u9fff]+/g, '-');
  return `topic-${normalized.replace(/^-|-$/g, '') || 'general'}`;
}

export function analyzeDocuments(documents, options = {}) {
  const subjectId = resolveSubjectPackId(documents, options);
  const questions = [];
  const segmentation = [];

  for (const doc of documents) {
    const result = splitQuestions(doc.text, doc.name, { subjectId });
    segmentation.push({ name: doc.name, ...result });
    questions.push(...result.questions);
  }

  questions.forEach((question, index) => {
    question.id = `q-${index + 1}`;
  });

  const subjectPack = getSubjectPack(subjectId);
  const analysis = {
    generatedAt: new Date().toISOString(),
    options: { ...options, subjectPack: subjectId || 'auto' },
    subjectPack: subjectPack ? { id: subjectPack.id, name: subjectPack.name } : { id: 'auto', name: '自动识别' },
    stats: {},
    confidence: summarizeConfidence(segmentation),
    documents: documents.map(doc => ({ name: doc.name, type: doc.type, size: doc.size, weight: sourceWeight(doc.name) })),
    questions,
    mastery: options.mastery || {},
    attempts: options.attempts || [],
    topics: [],
    plan: []
  };
  return rebuildDerived(analysis);
}

function resolveSubjectPackId(documents, options) {
  const explicit = options.subjectPack || 'auto';
  if (explicit !== 'auto' && getSubjectPack(explicit)) return explicit;
  return selectSubjectPackId({
    courseName: options.courseName || '',
    text: documents.map(doc => doc.text || '').join('\n').slice(0, 200_000)
  });
}

export function rebuildDerived(analysis, now = new Date()) {
  analysis.topics = buildTopicMap(analysis.questions, analysis.mastery || {}, now);
  analysis.plan = buildPlan(analysis.topics, analysis.questions, analysis.options || {}, analysis.mastery || {}, now);
  const discipline = detectDiscipline(analysis.questions, analysis.options?.courseName);
  analysis.discipline = discipline;
  const reviewCount = analysis.questions.filter(question => question.classificationStatus !== 'auto' && !question.overridden).length;
  const diagnosedCount = analysis.questions.filter(question => question.lastAttempt?.result).length;
  const masteryValues = analysis.topics.map(topic => topic.masteryScore).filter(value => value != null);

  const completed = analysis.completedTasks || {};
  const allTasks = analysis.plan.flatMap(day => day.tasks);
  const todayDay = analysis.plan.find(day => day.label === '今天') || analysis.plan[0] || null;
  const todayTasks = todayDay ? todayDay.tasks : [];
  const isDone = task => Boolean(completed[task.key]);

  analysis.stats = {
    ...analysis.stats,
    documentCount: analysis.documents.length,
    questionCount: analysis.questions.length,
    topicCount: analysis.topics.length,
    studyDays: analysis.plan.length,
    reviewCount,
    diagnosedCount,
    averageMastery: masteryValues.length ? Math.round(masteryValues.reduce((sum, value) => sum + value, 0) / masteryValues.length * 100) : null,
    discipline: discipline.name,
    totalMinutes: analysis.plan.reduce((sum, day) => sum + day.tasks.reduce((taskSum, task) => taskSum + task.minutes, 0), 0),
    planTaskCount: allTasks.length,
    planDoneCount: allTasks.filter(isDone).length,
    todayTaskCount: todayTasks.length,
    todayDoneCount: todayTasks.filter(isDone).length,
    todayMinutesLeft: todayTasks.filter(task => !isDone(task)).reduce((sum, task) => sum + task.minutes, 0),
    wrongCount: analysis.questions.filter(question => ['wrong', 'partial'].includes(question.lastAttempt?.result)).length
  };
  return analysis;
}

export function applyQuestionOverride(analysis, questionId, patch = {}) {
  const question = analysis.questions.find(item => item.id === questionId);
  if (!question) return analysis;

  if (patch.type && QUESTION_TYPES.includes(patch.type)) {
    question.type = patch.type;
    question.typeConfidence = 1;
  }

  if (patch.conceptIds) {
    const valid = [...new Set(patch.conceptIds)].filter(id => CONCEPT_BY_ID.has(id));
    question.conceptIds = valid;
    question.conceptNames = valid.map(id => CONCEPT_BY_ID.get(id).name);
    question.discipline = CONCEPT_BY_ID.get(valid[0])?.discipline || 'general';
    question.conceptConfidence = 1;
    question.classificationStatus = valid.length ? 'manual' : 'unknown';
    question.reviewReason = valid.length ? '人工已确认' : '人工暂未归类';
    question.prereqIds = [...new Set(valid.flatMap(id => CONCEPT_BY_ID.get(id)?.prereqs || []))];
    question.prereqNames = question.prereqIds.map(id => CONCEPT_BY_ID.get(id)?.name).filter(Boolean);
    question.topicTerms = [...new Set([...question.conceptNames, ...(question.topicTerms || [])])].slice(0, 12);
  }

  question.overridden = true;
  question.evidence = [{ kind: 'manual', text: '人工已校正分类' }, ...(question.evidence || []).filter(item => item.kind !== 'manual')];
  return rebuildDerived(analysis);
}

export function applyLLMClassifications(analysis, classifications = []) {
  for (const result of classifications) {
    const question = analysis.questions.find(item => item.id === result.id);
    if (!question) continue;
    if (result.type && QUESTION_TYPES.includes(result.type)) {
      question.type = result.type;
      question.typeConfidence = clamp01(result.confidence);
    }
    const validIds = [...new Set(Array.isArray(result.conceptIds) ? result.conceptIds : [])].filter(id => CONCEPT_BY_ID.has(id));
    if (validIds.length) {
      question.conceptIds = validIds;
      question.conceptNames = validIds.map(id => CONCEPT_BY_ID.get(id).name);
      question.discipline = CONCEPT_BY_ID.get(validIds[0])?.discipline || question.discipline;
      question.conceptConfidence = clamp01(result.confidence);
      question.classificationStatus = 'assisted';
      question.reviewReason = '大模型增强校正，仍建议抽查';
      question.prereqIds = [...new Set(validIds.flatMap(id => CONCEPT_BY_ID.get(id)?.prereqs || []))];
      question.prereqNames = question.prereqIds.map(id => CONCEPT_BY_ID.get(id)?.name).filter(Boolean);
      question.topicTerms = [...new Set([...question.conceptNames, ...(question.topicTerms || [])])].slice(0, 12);
    }
    question.evidence = [
      { kind: 'llm', text: `大模型置信度 ${Math.round(clamp01(result.confidence) * 100)}%` },
      ...(Array.isArray(result.evidence) ? result.evidence.slice(0, 4).map(text => ({ kind: 'llm', text: String(text).slice(0, 100) })) : []),
      ...(question.evidence || []).filter(item => item.kind !== 'llm')
    ].slice(0, 10);
    question.assistedBy = 'llm';
  }
  return rebuildDerived(analysis);
}

function clamp01(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) return 0.5;
  return Math.min(1, Math.max(0, number));
}

function summarizeConfidence(segmentation) {
  const questionCount = segmentation.reduce((sum, item) => sum + item.questions.length, 0);
  if (!questionCount) return { level: 'low', score: 0, text: '没有识别出题目，请确认文件内容或换用纯文本/Markdown 先测试。' };

  const splitScore = segmentation.reduce((sum, item) => {
    const value = item.confidence === 'medium' ? 0.68 : item.confidence === 'high' ? 0.9 : 0.35;
    return sum + value * item.questions.length;
  }, 0) / questionCount;
  const conceptScore = segmentation.reduce((sum, item) => sum + item.questions.reduce((qSum, q) => qSum + (q.conceptConfidence || 0), 0), 0) / questionCount;
  const reviewCount = segmentation.reduce((sum, item) => sum + item.questions.filter(q => q.classificationStatus !== 'auto').length, 0);
  const score = Math.round((splitScore * 0.42 + conceptScore * 0.58) * 100);

  if (score >= 72) return { level: 'high', score, text: `题目结构和知识点匹配较明确，整体可信度 ${score}%，仍有 ${reviewCount} 道题建议快速确认。` };
  if (score >= 45) return { level: 'medium', score, text: `已形成可用初稿，整体可信度 ${score}%；${reviewCount} 道题需要确认，人工确认后计划会更可靠。` };
  return { level: 'low', score, text: `题目结构不明显或知识点证据较少，整体可信度 ${score}%；当前计划仅作为初稿。` };
}

export function buildPlan(topics, questions, options = {}, mastery = {}, now = new Date()) {
  const examDate = options.examDate ? parseLocalDate(options.examDate) : null;
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);

  let dayCount = 3;
  if (examDate) {
    const daysUntilExam = Math.round((examDate - today) / 86_400_000);
    dayCount = Math.max(1, daysUntilExam);
  }

  const dailyCapacity = Math.max(30, Number(options.dailyMinutes || 120));
  const intensityFactor = options.intensity === 'deep' ? 1.15 : options.intensity === 'cram' ? 0.82 : 1;
  const capacity = Math.round(dailyCapacity * intensityFactor / 5) * 5;
  const days = Array.from({ length: dayCount }, (_, index) => createDay(today, index, capacity));

  let cursor = 0;
  const reviewedTopicIds = [];

  for (const topic of orderTopicsForLearning(topics)) {
    const masteryRecord = mastery[topic.id] || null;
    const masteryScore = topic.masteryScore ?? (masteryRecord ? clamp01(masteryRecord.score) : null);
    const action = masteryAction(topic, masteryRecord, questions);

    // 未到期且不薄弱的知识点推迟到到期日；最晚也要排在考前一天。
    const earliest = earliestDayIndex(topic, today, days.length);
    const deferred = earliest > cursor;
    const placedIndex = placeTask(days, Math.max(cursor, earliest), {
      key: `main::${topic.id}`,
      type: action.type,
      title: action.title,
      detail: action.detail,
      minutes: action.minutes,
      topicId: topic.id
    });
    // 被推迟的知识点不占用“尽快安排”的游标，避免把薄弱知识点挤到后面。
    if (!deferred) cursor = placedIndex;
    reviewedTopicIds.push(topic.id);

    if (masteryScore != null && masteryScore < 0.78) {
      placeTask(days, placedIndex, {
        key: `redo::${topic.id}`,
        type: '重做',
        title: `重做「${topic.name}」错题`,
        detail: `先不看答案重做：${referenceQuestions(topic, questions)}。重点检查前置：${topic.prereqNames.join('、') || '无'}`,
        minutes: Math.min(25, Math.max(12, Math.round(topic.estimatedMinutes * 0.45))),
        topicId: topic.id
      });
    } else if (reviewedTopicIds.length > 1 && placedIndex > 0) {
      const reviewIndex = Math.max(0, reviewedTopicIds.length - 3);
      placeTask(days, placedIndex, {
        key: `spaced::${topic.id}`,
        type: '回顾',
        title: `间隔回顾「${topics.find(item => item.id === reviewedTopicIds[reviewIndex])?.name || '前面的知识点'}」`,
        detail: '不看答案，先口述解题步骤，再回到原作业题核对遗漏。',
        minutes: Math.min(15, Math.round(capacity * 0.12)),
        topicId: reviewedTopicIds[reviewIndex]
      });
    }
  }

  for (const day of days) {
    const task = {
      key: `recall::${day.date}`,
      type: '回忆',
      title: '主动回忆与错题标记',
      detail: '遮住答案重写关键步骤，把卡壳原因记录为“概念、公式、审题、计算、步骤”五类之一。',
      minutes: Math.min(25, Math.max(10, Math.round(capacity * 0.14)))
    };
    day.tasks.push(task);
    day.available -= task.minutes;
  }

  const finalDay = days[days.length - 1];
  finalDay.tasks = finalDay.tasks.filter(task => task.type !== '回忆');
  for (const task of [
    { key: `mock::${finalDay.date}`, type: '模拟', title: '限时混合练习', detail: '从作业、练习题和往年题中抽题，按考试时间连续完成，中途不看答案。', minutes: Math.round(capacity * 0.42) },
    { key: `review::${finalDay.date}`, type: '复盘', title: '错题清零与考前小抄', detail: '只保留反复遗忘的公式、标准解题模板和易错条件，不重新通读教材。', minutes: Math.max(15, Math.round(capacity * 0.25)) }
  ]) {
    finalDay.tasks.push(task);
    finalDay.available -= task.minutes;
  }

  return days.map(day => ({
    date: day.date,
    label: day.label,
    totalMinutes: day.tasks.reduce((sum, task) => sum + task.minutes, 0),
    tasks: day.tasks
  }));
}

/**
 * 把任务放到从 startIndex 起第一个放得下的一天，返回所在天索引。
 * 最后一天永远放得下（宁可超载，也不丢任务）。
 */
function placeTask(days, startIndex, task) {
  let index = Math.min(Math.max(startIndex, 0), days.length - 1);
  while (index < days.length - 1 && days[index].available < task.minutes) index += 1;
  days[index].tasks.push(task);
  days[index].available -= task.minutes;
  return index;
}

/**
 * 间隔复习：知识点最早可以排在哪一天。
 * 未诊断、薄弱或已到期的立刻安排；未到期的推迟到到期日，但不晚于考前一天。
 */
function earliestDayIndex(topic, today, dayCount) {
  if (!topic.dueDate || topic.masteryStatus === '未诊断' || topic.masteryStatus === '薄弱') return 0;
  const due = parseLocalDate(topic.dueDate);
  const diff = Math.round((due - today) / 86_400_000);
  return Math.max(0, Math.min(dayCount - 1, diff));
}

function orderTopicsForLearning(topics) {
  const byId = new Map(topics.map(topic => [topic.id, topic]));
  const visited = new Set();
  const visiting = new Set();
  const ordered = [];

  const visit = topic => {
    if (!topic || visited.has(topic.id) || visiting.has(topic.id)) return;
    visiting.add(topic.id);
    const prereqs = (topic.prereqIds || [])
      .map(id => byId.get(id))
      .filter(Boolean)
      .sort((a, b) => b.priorityScore - a.priorityScore);
    for (const prereq of prereqs) visit(prereq);
    visiting.delete(topic.id);
    visited.add(topic.id);
    ordered.push(topic);
  };

  for (const topic of topics) visit(topic);
  return ordered;
}

function masteryAction(topic, record, questions) {
  const refs = referenceQuestions(topic, questions);
  const baseDetail = `${topic.chapter || topic.disciplineName} · ${topic.primaryType}；${topic.frequency} 道题。先练：${refs}。`;
  // 记忆保持率与下次复习时间来自遗忘曲线（见 forgetting.js）
  const reviewNote = topic.dueDate
    ? `记忆保持 ${Math.round((topic.retention ?? 1) * 100)}%，上次间隔 ${topic.intervalDays} 天，下次复习 ${topic.dueDate}。`
    : '';
  if (!record || !record.attempts) {
    return {
      type: '首诊',
      title: `首诊「${topic.name}」`,
      detail: `${baseDetail}先独立做代表题，完成后标记“答对 / 部分会 / 做错”，系统会据此重排计划。关键模板：${topic.template?.steps?.slice(0, 2).join('；') || topic.skills.slice(0, 2).join('、') || '整理标准步骤'}`,
      minutes: Math.min(35, Math.max(18, Math.round(topic.estimatedMinutes * 0.65)))
    };
  }
  const score = topic.masteryScore ?? record.score;
  if (score < 0.5) {
    return {
      type: '补弱',
      title: `补弱「${topic.name}」`,
      detail: `${baseDetail}先补前置：${topic.prereqNames.join('、') || '无'}，再按“${topic.template?.steps?.slice(0, 3).join(' → ') || topic.skills.slice(0, 3).join(' → ')}”重做。${reviewNote}`,
      minutes: Math.min(60, topic.estimatedMinutes + 12)
    };
  }
  if (score < 0.78) {
    return {
      type: '巩固',
      title: `巩固「${topic.name}」`,
      detail: `${baseDetail}只看易错点：${topic.template?.pitfalls?.slice(0, 2).join('；') || '整理关键公式和易错条件'}。${reviewNote}`,
      minutes: Math.max(18, Math.round(topic.estimatedMinutes * 0.7))
    };
  }
  return {
    type: '回顾',
    title: `快速回顾「${topic.name}」`,
    detail: `${baseDetail}用主动回忆复述模板，不再完整重做全部题。${reviewNote}`,
    minutes: Math.max(12, Math.round(topic.estimatedMinutes * 0.4))
  };
}

function createDay(today, index, capacity) {
  const date = new Date(today);
  date.setDate(today.getDate() + index);
  return { date: toLocalDateString(date), label: index === 0 ? '今天' : `第 ${index + 1} 天`, available: capacity, tasks: [] };
}

function referenceQuestions(topic, questions) {
  const refs = topic.questionIds.slice(0, 3).map(id => {
    const question = questions.find(item => item.id === id);
    return question ? `${question.sourceName} #${question.number}` : id;
  });
  return refs.join('、') || '相关题目';
}

export function toMarkdown(analysis) {
  const lines = [
    `# ${analysis.options.courseName || '课程'}复习计划`,
    '',
    `生成时间：${analysis.generatedAt}`,
    `课程包：${analysis.subjectPack?.name || '自动识别'}`,
    `学科判断：${analysis.discipline?.name || '未知'}`,
    `可信度：${analysis.confidence.text}`,
    '',
    '## 总览',
    '',
    `- 材料：${analysis.stats.documentCount} 份`,
    `- 题目：${analysis.stats.questionCount} 道`,
    `- 知识点：${analysis.stats.topicCount} 个`,
    `- 待确认分类：${analysis.stats.reviewCount} 道`,
    `- 已诊断题目：${analysis.stats.diagnosedCount} 道`,
    `- 计划：${analysis.stats.studyDays} 天`,
    '',
    '## 考点优先级',
    ''
  ];

  for (const topic of analysis.topics) {
    lines.push(`- **${topic.name}**（${topic.disciplineName}）：优先级 ${topic.priorityScore}，置信度 ${Math.round(topic.confidence * 100)}%，掌握度 ${topic.masteryScore == null ? '未诊断' : `${Math.round(topic.masteryScore * 100)}%`}，出现 ${topic.frequency} 次`);
    if (topic.prereqNames.length) lines.push(`  - 前置：${topic.prereqNames.join('、')}`);
    if (topic.template?.steps?.length) lines.push(`  - 模板：${topic.template.steps.join(' → ')}`);
    if (topic.evidence.length) lines.push(`  - 证据：${topic.evidence.join('；')}`);
  }

  lines.push('', '## 每日安排', '');
  for (const day of analysis.plan) {
    lines.push(`### ${day.label} · ${day.date}（${day.totalMinutes} 分钟）`);
    for (const task of day.tasks) lines.push(`- [${task.type}] ${task.title}（${task.minutes} 分钟）— ${task.detail}`);
    lines.push('');
  }

  lines.push('## 题目清单', '');
  for (const question of analysis.questions) {
    lines.push(`### ${question.sourceName} #${question.number} · ${question.type}`);
    lines.push(`知识点：${question.conceptNames.join('、') || '未归类'}；状态：${classificationStatusText(question.classificationStatus)}`);
    if (question.lastAttempt) lines.push(`最近作答：${question.lastAttempt.label}`);
    lines.push(question.text);
    lines.push('');
  }
  return lines.join('\n');
}

export function classificationStatusText(status) {
  return {
    auto: '自动确认',
    review: '待确认',
    unknown: '未识别',
    manual: '人工确认',
    assisted: '模型校正'
  }[status] || '待确认';
}
