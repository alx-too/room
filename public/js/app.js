import {
  analyzeDocuments,
  applyLLMClassifications,
  applyQuestionOverride,
  classificationStatusText,
  getConceptOptions,
  toMarkdown
} from './analyzer.js';
import { parseFile } from './file-parser.js';
import {
  ATTEMPT_RESULTS,
  masterySummary,
  recordQuestionAttempt,
  selectDiagnosticQuestions
} from './mastery.js';
import { clearWorkspace, loadWorkspace, saveWorkspace } from './storage.js';
import { SUBJECT_OPTIONS } from './subject-packs.js';
import { DEMO_SETS } from '../data/demo-subjects.js';

const state = {
  files: [],
  filesMeta: [],
  documents: [],
  analysis: null,
  localBaseline: null,
  isClassifying: false
};

const els = {
  dropzone: document.querySelector('#dropzone'),
  fileInput: document.querySelector('#fileInput'),
  fileList: document.querySelector('#fileList'),
  optionsForm: document.querySelector('#optionsForm'),
  courseName: document.querySelector('#courseName'),
  subjectPack: document.querySelector('#subjectPack'),
  examDate: document.querySelector('#examDate'),
  dailyMinutes: document.querySelector('#dailyMinutes'),
  intensity: document.querySelector('#intensity'),
  demoHigherMath: document.querySelector('#demoHigherMath'),
  demoLinearAlgebra: document.querySelector('#demoLinearAlgebra'),
  demoProbability: document.querySelector('#demoProbability'),
  demoPhysics: document.querySelector('#demoPhysics'),
  demoDiscreteMath: document.querySelector('#demoDiscreteMath'),
  demoDataStructures: document.querySelector('#demoDataStructures'),
  demoCircuitAnalysis: document.querySelector('#demoCircuitAnalysis'),
  demoOde: document.querySelector('#demoOde'),
  demoInorganicChemistry: document.querySelector('#demoInorganicChemistry'),
  demoAnalyticalChemistry: document.querySelector('#demoAnalyticalChemistry'),
  demoOrganicChemistry: document.querySelector('#demoOrganicChemistry'),
  demoPhysicalChemistry: document.querySelector('#demoPhysicalChemistry'),
  statusLine: document.querySelector('#statusLine'),
  results: document.querySelector('#results'),
  summaryCards: document.querySelector('#summaryCards'),
  diagnosticList: document.querySelector('#diagnosticList'),
  diagnosticStatus: document.querySelector('#diagnosticStatus'),
  llmBaseUrl: document.querySelector('#llmBaseUrl'),
  llmModel: document.querySelector('#llmModel'),
  llmClassifyButton: document.querySelector('#llmClassifyButton'),
  resetLocalButton: document.querySelector('#resetLocalButton'),
  llmStatus: document.querySelector('#llmStatus'),
  topicList: document.querySelector('#topicList'),
  questionList: document.querySelector('#questionList'),
  planList: document.querySelector('#planList'),
  exportMarkdown: document.querySelector('#exportMarkdown'),
  exportJson: document.querySelector('#exportJson'),
  printButton: document.querySelector('#printButton'),
  clearWorkspaceButton: document.querySelector('#clearWorkspaceButton')
};

init();

function init() {
  populateSubjectOptions();
  const nextWeek = new Date();
  nextWeek.setDate(nextWeek.getDate() + 7);
  els.examDate.value = nextWeek.toISOString().slice(0, 10);
  els.examDate.min = new Date().toISOString().slice(0, 10);

  els.fileInput.addEventListener('change', () => addFiles(els.fileInput.files));
  els.dropzone.addEventListener('dragover', event => {
    event.preventDefault();
    els.dropzone.classList.add('dragover');
  });
  els.dropzone.addEventListener('dragleave', () => els.dropzone.classList.remove('dragover'));
  els.dropzone.addEventListener('drop', event => {
    event.preventDefault();
    els.dropzone.classList.remove('dragover');
    addFiles(event.data.files);
  });

  els.optionsForm.addEventListener('submit', handleAnalyze);
  els.demoHigherMath.addEventListener('click', () => loadDemo('higher-math'));
  els.demoLinearAlgebra.addEventListener('click', () => loadDemo('linear-algebra'));
  els.demoProbability.addEventListener('click', () => loadDemo('probability'));
  els.demoPhysics.addEventListener('click', () => loadDemo('physics'));
  els.demoDiscreteMath.addEventListener('click', () => loadDemo('discrete-math'));
els.demoDataStructures.addEventListener('click', () => loadDemo('data-structures'));
els.demoCircuitAnalysis.addEventListener('click', () => loadDemo('circuit-analysis'));
els.demoOde.addEventListener('click', () => loadDemo('ode'));
els.demoInorganicChemistry.addEventListener('click', () => loadDemo('inorganic-chemistry'));
els.demoAnalyticalChemistry.addEventListener('click', () => loadDemo('analytical-chemistry'));
els.demoOrganicChemistry.addEventListener('click', () => loadDemo('organic-chemistry'));
els.demoPhysicalChemistry.addEventListener('click', () => loadDemo('physical-chemistry'));
  els.llmClassifyButton.addEventListener('click', handleLLMClassify);
  els.resetLocalButton.addEventListener('click', resetLocalAnalysis);
  els.clearWorkspaceButton.addEventListener('click', resetWorkspace);
  els.exportMarkdown.addEventListener('click', () => {
    if (!state.analysis) return;
    downloadText(`${safeFileName(els.courseName.value)}-复习计划.md`, toMarkdown(state.analysis), 'text/markdown');
  });
  els.exportJson.addEventListener('click', () => {
    if (!state.analysis) return;
    downloadText(`${safeFileName(els.courseName.value)}-复习分析.json`, JSON.stringify(state.analysis, null, 2), 'application/json');
  });
  els.printButton.addEventListener('click', () => window.print());

  restoreWorkspace();
}

function populateSubjectOptions() {
  els.subjectPack.innerHTML = '';
  for (const option of SUBJECT_OPTIONS) {
    const element = document.createElement('option');
    element.value = option.id;
    element.textContent = option.name;
    els.subjectPack.appendChild(element);
  }
}

function restoreWorkspace() {
  const saved = loadWorkspace();
  if (!saved) return;
  state.documents = saved.documents || [];
  state.filesMeta = saved.filesMeta || [];
  state.analysis = saved.analysis;
  state.localBaseline = structuredClone(saved.analysis);

  const options = saved.analysis.options || {};
  els.courseName.value = options.courseName || els.courseName.value;
  els.subjectPack.value = options.subjectPack || 'auto';
  els.examDate.value = options.examDate || els.examDate.value;
  els.dailyMinutes.value = options.dailyMinutes || els.dailyMinutes.value;
  els.intensity.value = options.intensity || els.intensity.value;

  renderFileList();
  renderAnalysis(state.analysis);
  els.results.classList.remove('hidden');
  setStatus(`已恢复上次工作区（保存于 ${formatDateTime(saved.savedAt)}）。`, 'success');
}

function persistWorkspace(showWarning = false) {
  if (!state.analysis) return;
  const result = saveWorkspace({
    analysis: state.analysis,
    documents: state.documents,
    filesMeta: state.files.length
      ? state.files.map(file => ({ name: file.name, size: file.size, type: file.type || '未知类型' }))
      : state.filesMeta
  });
  if (!result.ok && showWarning) setStatus(`本地保存失败：${result.error}`, 'error');
}

function resetWorkspace() {
  const confirmed = window.confirm('确定清空本地保存的题目、掌握度和复习计划吗？此操作不会影响原始文件。');
  if (!confirmed) return;
  clearWorkspace();
  window.location.reload();
}

async function addFiles(fileList) {
  for (const file of fileList) {
    if (!state.files.some(item => item.name === file.name && item.size === file.size)) {
      state.files.push(file);
    }
  }
  clearAnalysis();
  renderFileList();
}

function removeFile(index) {
  state.files.splice(index, 1);
  clearAnalysis();
  renderFileList();
}

function clearAnalysis() {
  state.documents = [];
  state.analysis = null;
  state.localBaseline = null;
  state.filesMeta = [];
  clearWorkspace();
  els.results.classList.add('hidden');
}

function renderFileList() {
  els.fileList.replaceChildren();
  if (state.files.length) {
    state.files.forEach((file, index) => {
      const row = document.createElement('li');
      row.className = 'file-item';

      const info = document.createElement('div');
      const name = document.createElement('strong');
      name.textContent = file.name;
      const meta = document.createElement('span');
      meta.textContent = `${formatBytes(file.size)} · ${file.type || '未知类型'}`;
      info.append(name, meta);

      const remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'button secondary';
      remove.textContent = '移除';
      remove.addEventListener('click', () => removeFile(index));

      row.append(info, remove);
      els.fileList.appendChild(row);
    });
    return;
  }

  for (const file of state.filesMeta) {
    const row = document.createElement('li');
    row.className = 'file-item restored';
    const info = document.createElement('div');
    const name = document.createElement('strong');
    name.textContent = file.name;
    const meta = document.createElement('span');
    meta.textContent = `${formatBytes(file.size || 0)} · 已从本地工作区恢复`;
    info.append(name, meta);
    const badge = document.createElement('span');
    badge.className = 'pill green';
    badge.textContent = '已保存';
    row.append(info, badge);
    els.fileList.appendChild(row);
  }
}

async function handleAnalyze(event) {
  event.preventDefault();
  await runAnalysis();
}

async function runAnalysis() {
  setStatus('正在解析文件，请稍候…');

  try {
    if (!state.files.length) throw new Error('请先上传至少一份作业、练习题或课程资料。');

    state.documents = [];
    for (const file of state.files) {
      setStatus(`正在解析：${file.name}`);
      state.documents.push(await parseFile(file));
    }

    const options = readOptions();
    setStatus('正在使用本地课程包识别题目、知识点和前置关系…');
    state.analysis = analyzeDocuments(state.documents, options);
    state.localBaseline = structuredClone(state.analysis);
    renderAnalysis(state.analysis);
    els.results.classList.remove('hidden');
    setStatus(`已生成 ${state.analysis.stats.studyDays} 天复习计划。${state.analysis.confidence.text}`, 'success');
    persistWorkspace(true);
    els.results.scrollIntoView({ behavior: 'smooth', block: 'start' });
  } catch (error) {
    setStatus(error.message || String(error), 'error');
  }
}

function readOptions() {
  return {
    courseName: els.courseName.value.trim() || '我的课程',
    subjectPack: els.subjectPack.value || 'auto',
    examDate: els.examDate.value,
    dailyMinutes: Number(els.dailyMinutes.value),
    intensity: els.intensity.value
  };
}

async function handleLLMClassify() {
  if (!state.analysis || state.isClassifying) return;

  state.isClassifying = true;
  els.llmClassifyButton.disabled = true;
  setLLMStatus('正在调用本地 Qwen3，首次推理可能需要几十秒…');

  try {
    const response = await fetch('/api/llm/classify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        provider: {
          baseUrl: els.llmBaseUrl.value.trim(),
          model: els.llmModel.value.trim()
        },
        questions: state.analysis.questions.map(question => ({
          id: question.id,
          text: question.text
        }))
      })
    });

    const payload = await response.json();
    if (!response.ok) throw new Error(payload.error || '模型调用失败。');
    if (!Array.isArray(payload.classifications) || !payload.classifications.length) {
      throw new Error('模型没有返回可用分类。');
    }

    state.analysis = applyLLMClassifications(state.analysis, payload.classifications);
    renderAnalysis(state.analysis);
    persistWorkspace();
    setLLMStatus(`Qwen3 已校正 ${payload.classifications.length} 道题，请抽查证据和知识点。`, 'success');
  } catch (error) {
    setLLMStatus(error.message || String(error), 'error');
  } finally {
    state.isClassifying = false;
    els.llmClassifyButton.disabled = false;
  }
}

function resetLocalAnalysis() {
  if (!state.localBaseline) return;
  state.analysis = structuredClone(state.localBaseline);
  renderAnalysis(state.analysis);
  persistWorkspace();
  setLLMStatus('已恢复未调用大模型前的本地规则初判。', 'success');
}

function renderAnalysis(analysis) {
  renderStats(analysis);
  renderDiagnostics(analysis);
  renderTopics(analysis.topics);
  renderQuestions(analysis.questions, analysis.options?.subjectPack);
  renderPlan(analysis.plan);
}

function renderStats(analysis) {
  const values = [
    ['课程包', analysis.subjectPack?.name || '自动识别', ''],
    ['导入材料', analysis.stats.documentCount, '份'],
    ['识别题目', analysis.stats.questionCount, '道'],
    ['标准知识点', analysis.stats.topicCount, '个'],
    ['待确认分类', analysis.stats.reviewCount, '道'],
    ['平均掌握度', analysis.stats.averageMastery == null ? '未诊断' : analysis.stats.averageMastery, analysis.stats.averageMastery == null ? '' : '%'],
    ['复习天数', analysis.stats.studyDays, '天']
  ];

  els.summaryCards.replaceChildren();
  for (const [label, value, unit] of values) {
    const card = document.createElement('div');
    card.className = 'stat-card';
    const name = document.createElement('span');
    name.textContent = label;
    const strong = document.createElement('strong');
    strong.textContent = `${value}${unit}`;
    card.append(name, strong);
    els.summaryCards.appendChild(card);
  }
}

function renderDiagnostics(analysis) {
  const items = selectDiagnosticQuestions(analysis, 8);
  const summary = masterySummary(analysis);
  els.diagnosticList.replaceChildren();

  if (!items.length) {
    els.diagnosticStatus.textContent = '暂无可诊断题目。';
    return;
  }

  els.diagnosticStatus.textContent = summary.diagnosed
    ? `已记录 ${summary.diagnosed} 次诊断，平均掌握度 ${summary.average}%，薄弱知识点 ${summary.weak} 个。`
    : '先对每个知识点的代表题标记一次作答结果，计划会立即根据掌握度重排。';

  for (const item of items) {
    const row = document.createElement('article');
    row.className = 'diagnostic-item';

    const header = document.createElement('div');
    header.className = 'diagnostic-header';
    const title = document.createElement('strong');
    title.textContent = `${item.sourceName} #${item.number}`;
    const meta = document.createElement('span');
    meta.textContent = item.masteryScore == null
      ? `${item.topicName} · 未诊断`
      : `${item.topicName} · 掌握度 ${Math.round(item.masteryScore * 100)}%`;
    header.append(title, meta);

    const text = document.createElement('p');
    text.className = 'diagnostic-text';
    text.textContent = item.text;

    const actions = createAttemptButtons(item.id, item.lastAttempt?.result);
    row.append(header, text, actions);
    els.diagnosticList.appendChild(row);
  }
}

function createAttemptButtons(questionId, activeResult = null) {
  const actions = document.createElement('div');
  actions.className = 'attempt-actions';
  for (const [result, outcome] of Object.entries(ATTEMPT_RESULTS)) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = `attempt-button ${outcome.tone}${activeResult === result ? ' active' : ''}`;
    button.textContent = outcome.label;
    button.addEventListener('click', () => {
      state.analysis = recordQuestionAttempt(state.analysis, questionId, result);
      renderAnalysis(state.analysis);
      persistWorkspace(true);
      setStatus(`已记录「${outcome.label}」，掌握度和复习计划已更新。`, 'success');
    });
    actions.appendChild(button);
  }
  return actions;
}

function renderTopics(topics) {
  els.topicList.replaceChildren();

  for (const topic of topics) {
    const row = document.createElement('section');
    row.className = 'topic-row';

    const titleRow = document.createElement('div');
    titleRow.className = 'topic-title-row';
    const title = document.createElement('h4');
    title.textContent = topic.chapter ? `${topic.chapter} · ${topic.name}` : topic.name;
    const score = document.createElement('span');
    score.textContent = `优先级 ${topic.priorityScore}`;
    titleRow.append(title, score);

    const meta = document.createElement('div');
    meta.className = 'topic-meta';
    addPill(meta, topic.disciplineName, 'blue');
    addPill(meta, `${topic.frequency} 道题`, 'orange');
    addPill(meta, `置信度 ${Math.round(topic.confidence * 100)}%`, topic.confidence >= 0.75 ? 'green' : 'gray');
    addPill(meta, `难度 ${topic.difficulty}/5`, 'gray');
    addPill(meta, topic.masteryStatus, topic.masteryStatus === '稳定' ? 'green' : topic.masteryStatus === '薄弱' ? 'red' : 'amber');
    if (topic.masteryScore != null) addPill(meta, `掌握度 ${Math.round(topic.masteryScore * 100)}%`, 'purple');

    const skills = document.createElement('p');
    skills.className = 'skill-line';
    skills.textContent = `解题模板：${topic.template?.steps?.join(' → ') || topic.skills.join('、') || '暂未提取，建议人工补充'}`;

    const prereq = document.createElement('p');
    prereq.className = 'prereq-line';
    prereq.textContent = topic.prereqNames.length
      ? `前置知识：${topic.prereqNames.join('、')}`
      : '前置知识：无';

    const pitfalls = document.createElement('p');
    pitfalls.className = 'pitfall-line';
    pitfalls.textContent = topic.template?.pitfalls?.length
      ? `易错点：${topic.template.pitfalls.slice(0, 2).join('；')}`
      : '易错点：暂无，建议在作答后补充。';

    const evidence = document.createElement('p');
    evidence.className = 'evidence-line';
    evidence.textContent = topic.evidence.length
      ? `证据：${topic.evidence.join('；')}`
      : '证据：暂无强证据，请人工确认。';

    row.append(titleRow, meta, skills, prereq, pitfalls, evidence);
    els.topicList.appendChild(row);
  }
}

function renderQuestions(questions, subjectId = 'auto') {
  els.questionList.replaceChildren();
  const conceptOptions = getConceptOptions(subjectId === 'auto' ? null : subjectId);

  for (const question of questions) {
    const card = document.createElement('article');
    card.className = 'question-card';

    const header = document.createElement('div');
    header.className = 'question-header';
    const title = document.createElement('h4');
    title.textContent = `${question.sourceName} #${question.number}`;

    const typeLabel = document.createElement('label');
    typeLabel.className = 'inline-control';
    const typeText = document.createElement('span');
    typeText.textContent = '题型';
    const typeSelect = document.createElement('select');
    typeSelect.setAttribute('aria-label', `第 ${question.number} 题题型`);
    for (const type of ['选择题', '填空题', '证明题', '编程题', '简答题', '计算题', '分析题', '综合题']) {
      const option = document.createElement('option');
      option.value = type;
      option.textContent = type;
      option.selected = type === question.type;
      typeSelect.appendChild(option);
    }
    typeSelect.addEventListener('change', () => {
      state.analysis = applyQuestionOverride(state.analysis, question.id, { type: typeSelect.value });
      renderAnalysis(state.analysis);
      persistWorkspace();
    });
    typeLabel.append(typeText, typeSelect);
    header.append(title, typeLabel);

    const tags = document.createElement('div');
    tags.className = 'tag-row';
    const statusText = classificationStatusText(question.classificationStatus);
    addPill(tags, statusText, question.classificationStatus === 'auto' || question.classificationStatus === 'manual' ? 'green' : question.classificationStatus === 'unknown' ? 'red' : 'amber');
    addPill(tags, `置信 ${Math.round((question.conceptConfidence || 0) * 100)}%`, question.conceptConfidence >= 0.75 ? 'green' : 'gray');
    addPill(tags, `约 ${question.estimatedMinutes} 分钟`, 'orange');
    addPill(tags, `公式 ${question.formulaCount}`, 'gray');
    if (question.overridden) addPill(tags, '人工校正', 'blue');
    if (question.assistedBy === 'llm') addPill(tags, 'Qwen3', 'purple');
    if (question.lastAttempt) addPill(tags, `最近：${question.lastAttempt.label}`, question.lastAttempt.result === 'correct' ? 'green' : question.lastAttempt.result === 'partial' ? 'amber' : 'red');

    const candidates = document.createElement('div');
    candidates.className = 'candidate-row';
    for (const candidate of question.candidates?.slice(0, 4) || []) {
      addPill(candidates, `${candidate.name} ${Math.round(candidate.score * 100)}%`, candidate.id === question.conceptIds[0] ? 'blue' : 'gray');
    }

    const reason = document.createElement('p');
    reason.className = 'review-reason';
    reason.textContent = `分类状态：${statusText}；${question.reviewReason || '暂无说明'}`;

    const editor = document.createElement('details');
    editor.className = 'concept-editor';
    const summary = document.createElement('summary');
    summary.textContent = `校正知识点（当前：${question.conceptNames.join('、') || '未归类'}）`;
    const checkboxGrid = document.createElement('div');
    checkboxGrid.className = 'checkbox-grid';

    for (const concept of conceptOptions) {
      const label = document.createElement('label');
      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.value = concept.id;
      checkbox.checked = question.conceptIds.includes(concept.id);
      checkbox.addEventListener('change', () => {
        const selected = [...card.querySelectorAll('.checkbox-grid input:checked')].map(input => input.value);
        state.analysis = applyQuestionOverride(state.analysis, question.id, { conceptIds: selected });
        renderAnalysis(state.analysis);
        persistWorkspace();
      });
      const text = document.createElement('span');
      text.textContent = concept.name;
      label.append(checkbox, text);
      checkboxGrid.appendChild(label);
    }
    editor.append(summary, checkboxGrid);

    const evidenceTitle = document.createElement('p');
    evidenceTitle.className = 'evidence-title';
    evidenceTitle.textContent = '判断依据';
    const evidenceList = document.createElement('ul');
    evidenceList.className = 'evidence-list';
    const evidenceItems = question.evidence?.length ? question.evidence : [{ text: '暂无证据' }];
    for (const item of evidenceItems.slice(0, 6)) {
      const li = document.createElement('li');
      li.textContent = item.text;
      evidenceList.appendChild(li);
    }

    const template = document.createElement('p');
    template.className = 'template-line';
    template.textContent = question.archetypeSteps?.length
      ? `${question.archetype}：${question.archetypeSteps.join(' → ')}`
      : '解题模板：待补充';

    const body = document.createElement('p');
    body.className = 'question-body';
    body.textContent = question.text;

    card.append(header, tags, candidates, reason, editor, evidenceTitle, evidenceList, template, body, createAttemptButtons(question.id, question.lastAttempt?.result));
    els.questionList.appendChild(card);
  }
}

function renderPlan(plan) {
  els.planList.replaceChildren();

  for (const day of plan) {
    const card = document.createElement('div');
    card.className = 'day-card';

    const header = document.createElement('div');
    header.className = 'day-title';
    const title = document.createElement('strong');
    title.textContent = `${day.label} · ${formatDate(day.date)}`;
    const minutes = document.createElement('span');
    minutes.textContent = `${day.totalMinutes} 分钟`;
    header.append(title, minutes);

    const list = document.createElement('ul');
    list.className = 'task-list';
    for (const task of day.tasks) {
      const item = document.createElement('li');
      item.className = 'task';

      const type = document.createElement('span');
      type.className = 'task-type';
      type.textContent = task.type;

      const content = document.createElement('div');
      const name = document.createElement('b');
      name.textContent = task.title;
      const detail = document.createElement('small');
      detail.textContent = task.detail;
      content.append(name, detail);

      const duration = document.createElement('span');
      duration.className = 'minutes';
      duration.textContent = `${task.minutes} 分钟`;

      item.append(type, content, duration);
      list.appendChild(item);
    }

    card.append(header, list);
    els.planList.appendChild(card);
  }
}

function addPill(parent, text, variant = '') {
  const pill = document.createElement('span');
  pill.className = `pill ${variant}`.trim();
  pill.textContent = text;
  parent.appendChild(pill);
}

async function loadDemo(subjectId) {
  const demo = DEMO_SETS.find(item => item.id === subjectId);
  if (!demo) return;

  const file = new File([demo.text], demo.fileName, { type: 'text/plain' });
  els.courseName.value = demo.courseName;
  els.subjectPack.value = demo.id;
  state.files = [file];
  state.filesMeta = [];
  clearAnalysis();
  renderFileList();
  setStatus(`已载入「${demo.name}」示例练习（${demo.expected.length} 道题），正在生成复习计划…`, 'success');
  await runAnalysis();
}

function setStatus(message, type = '') {
  els.statusLine.textContent = message;
  els.statusLine.className = `status-line ${type}`.trim();
}

function setLLMStatus(message, type = '') {
  els.llmStatus.textContent = message;
  els.llmStatus.className = `status-line ${type}`.trim();
}

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  const units = ['KB', 'MB', 'GB'];
  let value = bytes;
  let unitIndex = -1;
  do {
    value /= 1024;
    unitIndex += 1;
  } while (value >= 1024 && unitIndex < units.length - 1);
  return `${value.toFixed(1)} ${units[unitIndex]}`;
}

function formatDate(value) {
  return new Intl.DateTimeFormat('zh-CN', { month: 'long', day: 'numeric', weekday: 'short' }).format(new Date(`${value}T00:00:00`));
}

function formatDateTime(value) {
  if (!value) return '未知时间';
  return new Intl.DateTimeFormat('zh-CN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(value));
}

function safeFileName(value) {
  return String(value).replace(/[\\/:*?"<>|]/g, '_') || '复习计划';
}

function downloadText(fileName, content, type) {
  const blob = new Blob([content], { type: `${type};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
