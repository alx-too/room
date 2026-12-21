import {
  analyzeDocuments,
  applyLLMClassifications,
  applyQuestionOverride,
  classificationStatusText,
  getConceptOptions,
  toLocalDateString,
  toMarkdown
} from './analyzer.js';
import { parseFile } from './file-parser.js';
import {
  ATTEMPT_RESULTS,
  masterySummary,
  recordQuestionAttempt,
  selectDiagnosticQuestions
} from './mastery.js';
import {
  MISTAKE_TAGS,
  dayProgress,
  isTaskDone,
  selectWrongQuestions,
  setMistakeTag,
  setTaskCompleted,
  wrongSummary
} from './progress.js';
import {
  deleteWorkspace,
  estimateStorageUsage,
  exportWorkspacePayload,
  getActiveWorkspaceId,
  importWorkspacePayload,
  listWorkspaces,
  loadWorkspace,
  saveWorkspace,
  setActiveWorkspaceId
} from './storage.js';
import { SUBJECT_OPTIONS } from './subject-packs.js';
import { DEMO_SETS } from '../data/demo-subjects.js';

const state = {
  files: [],
  filesMeta: [],
  documents: [],
  analysis: null,
  localBaseline: null,
  isClassifying: false,
  workspaceId: null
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
  clearWorkspaceButton: document.querySelector('#clearWorkspaceButton'),
  workspaceSelect: document.querySelector('#workspaceSelect'),
  newWorkspaceButton: document.querySelector('#newWorkspaceButton'),
  importWorkspaceButton: document.querySelector('#importWorkspaceButton'),
  exportWorkspaceButton: document.querySelector('#exportWorkspaceButton'),
  workspaceImportFile: document.querySelector('#workspaceImportFile'),
  wrongBookList: document.querySelector('#wrongBookList'),
  wrongBookStatus: document.querySelector('#wrongBookStatus'),
  planTodayOnly: document.querySelector('#planTodayOnly')
};

init();

function init() {
  populateSubjectOptions();
  resetFormDefaults();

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
  els.clearWorkspaceButton.addEventListener('click', deleteCurrentWorkspace);
  els.exportMarkdown.addEventListener('click', () => {
    if (!state.analysis) return;
    downloadText(`${safeFileName(els.courseName.value)}-复习计划.md`, toMarkdown(state.analysis), 'text/markdown');
  });
  els.exportJson.addEventListener('click', () => {
    if (!state.analysis) return;
    downloadText(`${safeFileName(els.courseName.value)}-复习分析.json`, JSON.stringify(state.analysis, null, 2), 'application/json');
  });
  els.printButton.addEventListener('click', () => window.print());

  els.workspaceSelect.addEventListener('change', handleWorkspaceSwitch);
  els.newWorkspaceButton.addEventListener('click', () => {
    if (state.analysis) persistWorkspace(true);
    startNewWorkspace();
    setStatus('已新建空白课程，导入材料后生成复习计划。', 'success');
  });
  els.importWorkspaceButton.addEventListener('click', () => els.workspaceImportFile.click());
  els.workspaceImportFile.addEventListener('change', handleWorkspaceImport);
  els.exportWorkspaceButton.addEventListener('click', handleWorkspaceExport);
  els.planTodayOnly?.addEventListener('change', () => {
    if (state.analysis) renderPlan(state.analysis);
  });

  renderWorkspaceBar();
  restoreWorkspace();
}

function resetFormDefaults() {
  const today = new Date();
  const nextWeek = new Date(today);
  nextWeek.setDate(today.getDate() + 7);
  els.courseName.value = '我的课程';
  els.subjectPack.value = 'auto';
  els.examDate.min = toLocalDateString(today);
  els.examDate.value = toLocalDateString(nextWeek);
  els.dailyMinutes.value = '120';
  els.intensity.value = 'balanced';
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

function renderWorkspaceBar() {
  if (!els.workspaceSelect) return;
  const items = listWorkspaces();
  els.workspaceSelect.replaceChildren();

  if (!items.length) {
    const empty = document.createElement('option');
    empty.value = '';
    empty.textContent = '暂无已保存课程';
    empty.disabled = true;
    empty.selected = true;
    els.workspaceSelect.appendChild(empty);
    els.workspaceSelect.disabled = true;
    return;
  }

  els.workspaceSelect.disabled = false;
  for (const item of items) {
    const option = document.createElement('option');
    option.value = item.id;
    const mastery = item.averageMastery == null ? '未诊断' : `掌握度 ${item.averageMastery}%`;
    option.textContent = `${item.name} · ${item.questionCount} 题 · ${mastery}`;
    option.selected = item.id === state.workspaceId;
    els.workspaceSelect.appendChild(option);
  }
}

function applyWorkspace(saved, message = '') {
  state.workspaceId = saved.id || null;
  state.files = [];
  state.filesMeta = saved.filesMeta || [];
  state.documents = [];
  state.analysis = saved.analysis;
  state.localBaseline = structuredClone(saved.analysis);
  els.fileInput.value = '';

  const options = saved.analysis.options || {};
  resetFormDefaults();
  els.courseName.value = options.courseName || els.courseName.value;
  els.subjectPack.value = options.subjectPack || 'auto';
  els.examDate.value = options.examDate || els.examDate.value;
  els.dailyMinutes.value = options.dailyMinutes || els.dailyMinutes.value;
  els.intensity.value = options.intensity || els.intensity.value;

  renderFileList();
  renderAnalysis(state.analysis);
  els.results.classList.remove('hidden');
  renderWorkspaceBar();
  setStatus(message || `已恢复课程「${options.courseName || '未命名课程'}」（保存于 ${formatDateTime(saved.savedAt)}）。`, 'success');
}

function restoreWorkspace() {
  const activeId = getActiveWorkspaceId();
  const saved = activeId ? loadWorkspace(activeId) : null;
  if (!saved) {
    renderWorkspaceBar();
    return;
  }
  applyWorkspace(saved);
}

function startNewWorkspace() {
  state.workspaceId = null;
  state.files = [];
  state.filesMeta = [];
  state.documents = [];
  state.analysis = null;
  state.localBaseline = null;
  els.fileInput.value = '';
  resetFormDefaults();
  renderFileList();
  els.results.classList.add('hidden');
  renderWorkspaceBar();
}

function handleWorkspaceSwitch() {
  const targetId = els.workspaceSelect.value;
  if (!targetId || targetId === state.workspaceId) return;

  // 切换前先把当前课程落盘，避免未保存的修改丢失。
  if (state.analysis) persistWorkspace(true);

  const saved = loadWorkspace(targetId);
  if (!saved) {
    setStatus('该课程数据已损坏或被删除。', 'error');
    renderWorkspaceBar();
    return;
  }
  setActiveWorkspaceId(targetId);
  applyWorkspace(saved);
}

function deleteCurrentWorkspace() {
  if (!state.workspaceId) {
    startNewWorkspace();
    setStatus('当前课程还没有保存的内容，无需删除。', 'success');
    return;
  }

  const name = els.courseName.value.trim() || '当前课程';
  const confirmed = window.confirm(`确定删除课程「${name}」的题目、掌握度和复习计划吗？此操作不可恢复，建议先导出备份。原始文件不受影响。`);
  if (!confirmed) return;

  deleteWorkspace(state.workspaceId);

  const remaining = listWorkspaces();
  if (remaining.length) {
    setActiveWorkspaceId(remaining[0].id);
    const next = loadWorkspace(remaining[0].id);
    if (next) {
      applyWorkspace(next, `已删除「${name}」，已切换到「${remaining[0].name}」。`);
      return;
    }
  }
  startNewWorkspace();
  setStatus(`已删除「${name}」，当前没有已保存的课程。`, 'success');
}

function handleWorkspaceExport() {
  if (state.analysis && !state.workspaceId) persistWorkspace(true);
  if (!state.workspaceId) {
    setStatus('当前课程还没有保存的内容，请先生成复习计划。', 'error');
    return;
  }
  const payload = exportWorkspacePayload(state.workspaceId);
  if (!payload) {
    setStatus('当前没有可导出的课程，请先生成复习计划。', 'error');
    return;
  }
  downloadText(`${safeFileName(payload.name)}-题脉备份.json`, JSON.stringify(payload, null, 2), 'application/json');
  setStatus(`已导出「${payload.name}」备份，可在其他电脑或重装后导入。`, 'success');
}

async function handleWorkspaceImport() {
  const file = els.workspaceImportFile.files?.[0];
  if (!file) return;
  try {
    const text = await file.text();
    const result = importWorkspacePayload(text);
    if (!result.ok) throw new Error(result.error);
    const saved = loadWorkspace(result.id);
    if (!saved) throw new Error('导入后读取失败，请重试。');
    applyWorkspace(saved, `已导入课程「${saved.analysis.options?.courseName || '未命名课程'}」。`);
  } catch (error) {
    setStatus(`导入失败：${error.message || String(error)}`, 'error');
  } finally {
    els.workspaceImportFile.value = '';
  }
}

function persistWorkspace(showWarning = false) {
  if (!state.analysis) return;
  const result = saveWorkspace({
    analysis: state.analysis,
    documents: state.documents,
    filesMeta: state.files.length
      ? state.files.map(file => ({ name: file.name, size: file.size, type: file.type || '未知类型' }))
      : state.filesMeta
  }, state.workspaceId);

  if (result.ok) {
    state.workspaceId = result.id;
    renderWorkspaceBar();
    const usage = estimateStorageUsage();
    if (showWarning && usage.percent != null && usage.percent >= 85) {
      setStatus(`本地存储已用约 ${usage.percent}%，建议导出备份并删除不再需要的课程。`, 'error');
    }
    return;
  }

  if (showWarning) setStatus(`本地保存失败：${result.error}`, 'error');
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

/** 只清空内存中的分析结果；已保存的课程数据不会被删除。 */
function clearAnalysis() {
  state.documents = [];
  state.analysis = null;
  state.localBaseline = null;
  state.filesMeta = [];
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
  renderWrongBook(analysis);
  renderTopics(analysis.topics);
  renderQuestions(analysis.questions, analysis.options?.subjectPack);
  renderPlan(analysis);
}

function renderStats(analysis) {
  const stats = analysis.stats || {};
  const values = [
    ['课程包', analysis.subjectPack?.name || '自动识别', ''],
    ['导入材料', stats.documentCount, '份'],
    ['识别题目', stats.questionCount, '道'],
    ['标准知识点', stats.topicCount, '个'],
    ['待确认分类', stats.reviewCount, '道'],
    ['平均掌握度', stats.averageMastery == null ? '未诊断' : stats.averageMastery, stats.averageMastery == null ? '' : '%'],
    ['复习天数', stats.studyDays, '天'],
    ['今日进度', `${stats.todayDoneCount ?? 0}/${stats.todayTaskCount ?? 0}`, '项'],
    ['错题本', stats.wrongCount ?? 0, '道']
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
    ? `已记录 ${summary.diagnosed} 次诊断，平均掌握度 ${summary.average}%，薄弱知识点 ${summary.weak} 个，到期需复习 ${summary.due} 个。`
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
      if (state.analysis.lastAttemptDuplicate) {
        setStatus(`今天已经记录过「${outcome.label}」，重复标记不计分；掌握度和复习计划未变。`, 'success');
        return;
      }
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
    if (topic.retention != null) {
      addPill(meta, `记忆保持 ${Math.round(topic.retention * 100)}%`, topic.retention >= 0.8 ? 'green' : topic.retention >= 0.6 ? 'amber' : 'red');
      const dueText = topic.intervalDays === 0
        ? '需立即重做'
        : topic.isDue
          ? (topic.overdueDays > 0 ? `已逾期 ${topic.overdueDays} 天` : '今天到期')
          : `${topic.daysToDue} 天后复习（${topic.dueDate}）`;
      addPill(meta, `下次复习：${dueText}`, topic.isDue ? 'red' : 'indigo');
      addPill(meta, `间隔 ${topic.intervalDays} 天`, 'gray');
    }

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

function renderWrongBook(analysis) {
  if (!els.wrongBookList) return;
  const items = selectWrongQuestions(analysis);
  const summary = wrongSummary(analysis);
  els.wrongBookList.replaceChildren();

  if (!items.length) {
    els.wrongBookStatus.textContent = '目前没有错题。在「快速诊断」或题目清单里标记「做错 / 部分会」的题目会自动进入这里。';
    return;
  }

  const tagText = Object.entries(summary.byTag)
    .map(([tag, count]) => `${tag} ${count}`)
    .join(' · ');
  els.wrongBookStatus.textContent = `共 ${summary.total} 道待重做（做错 ${summary.wrong} · 部分会 ${summary.partial}）。重做后标记结果，答对即移出错题本。错因分布：${tagText}`;

  for (const item of items) {
    const row = document.createElement('article');
    row.className = 'diagnostic-item wrongbook-item';

    const header = document.createElement('div');
    header.className = 'diagnostic-header';
    const title = document.createElement('strong');
    title.textContent = `${item.sourceName} #${item.number}`;
    const meta = document.createElement('span');
    meta.textContent = `${item.conceptNames.join('、') || '未归类'} · 最近：${item.lastLabel} · 累计做错 ${item.wrongCount} 次`;
    header.append(title, meta);

    const text = document.createElement('p');
    text.className = 'diagnostic-text';
    text.textContent = item.text;

    const tagLabel = document.createElement('label');
    tagLabel.className = 'inline-control';
    const tagText2 = document.createElement('span');
    tagText2.textContent = '错因';
    const tagSelect = document.createElement('select');
    tagSelect.setAttribute('aria-label', `第 ${item.number} 题错因`);
    for (const tag of ['', ...MISTAKE_TAGS]) {
      const option = document.createElement('option');
      option.value = tag;
      option.textContent = tag || '未标记';
      option.selected = tag === item.mistakeTag;
      tagSelect.appendChild(option);
    }
    tagSelect.addEventListener('change', () => {
      setMistakeTag(state.analysis, item.id, tagSelect.value);
      persistWorkspace(true);
      renderWrongBook(state.analysis);
    });
    tagLabel.append(tagText2, tagSelect);

    const actions = createAttemptButtons(item.id, item.lastResult);
    const footer = document.createElement('div');
    footer.className = 'wrongbook-footer';
    footer.append(tagLabel, actions);

    row.append(header, text, footer);
    els.wrongBookList.appendChild(row);
  }
}

function renderPlan(analysis) {
  const plan = analysis?.plan || [];
  const onlyToday = Boolean(els.planTodayOnly?.checked);
  els.planList.replaceChildren();

  const days = onlyToday ? plan.filter(day => day.label === '今天') : plan;
  if (!days.length) {
    const empty = document.createElement('p');
    empty.className = 'status-line';
    empty.textContent = '今天没有安排任务。';
    els.planList.appendChild(empty);
    return;
  }

  for (const day of days) {
    const card = document.createElement('div');
    card.className = `day-card${day.label === '今天' ? ' today' : ''}`;

    const progress = dayProgress(day, analysis);
    const header = document.createElement('div');
    header.className = 'day-title';
    const title = document.createElement('strong');
    title.textContent = `${day.label} · ${formatDate(day.date)}`;
    const minutes = document.createElement('span');
    minutes.textContent = progress.done
      ? `已完成 ${progress.done}/${progress.total} · 剩余 ${progress.minutesLeft} 分钟`
      : `${day.totalMinutes} 分钟`;
    header.append(title, minutes);

    const list = document.createElement('ul');
    list.className = 'task-list';
    for (const task of day.tasks) {
      const item = document.createElement('li');
      item.className = `task${isTaskDone(analysis, task.key) ? ' done' : ''}`;

      const check = document.createElement('input');
      check.type = 'checkbox';
      check.className = 'task-check';
      check.checked = isTaskDone(analysis, task.key);
      check.setAttribute('aria-label', `完成任务：${task.title}`);
      check.addEventListener('change', () => {
        setTaskCompleted(state.analysis, task.key, check.checked);
        persistWorkspace(true);
        renderStats(state.analysis);
        renderPlan(state.analysis);
        setStatus(check.checked ? `已完成「${task.title}」，进度已保存。` : `已取消完成「${task.title}」。`, 'success');
      });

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

      item.append(check, type, content, duration);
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
