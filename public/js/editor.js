import { DISCIPLINES } from './analyzer.js';
import {
  getSubjectPacksRaw,
  saveSubjectPacksRaw,
  resetSubjectPacksRaw
} from './subject-packs.js';

const setupPanel = document.querySelector('.setup-panel');
const results = document.querySelector('#results');
const editor = document.querySelector('#courseEditor');

const els = {
  openButton: document.querySelector('#openEditorButton'),
  backButton: document.querySelector('#editorBackButton'),
  exportButton: document.querySelector('#editorExportButton'),
  importButton: document.querySelector('#editorImportButton'),
  importFile: document.querySelector('#editorImportFile'),
  resetButton: document.querySelector('#editorResetButton'),
  saveButton: document.querySelector('#editorSaveButton'),
  status: document.querySelector('#editorStatus'),

  subjectList: document.querySelector('#subjectList'),
  addSubjectButton: document.querySelector('#addSubjectButton'),
  subjectNameInput: document.querySelector('#subjectNameInput'),
  subjectAliasesInput: document.querySelector('#subjectAliasesInput'),

  conceptList: document.querySelector('#conceptList'),
  addConceptButton: document.querySelector('#addConceptButton'),
  conceptForm: document.querySelector('#conceptForm'),
  deleteConceptButton: document.querySelector('#deleteConceptButton'),
  conceptNameInput: document.querySelector('#conceptNameInput'),
  conceptDisciplineSelect: document.querySelector('#conceptDisciplineSelect'),
  conceptChapterInput: document.querySelector('#conceptChapterInput'),
  conceptDifficultyInput: document.querySelector('#conceptDifficultyInput'),
  conceptAliasesInput: document.querySelector('#conceptAliasesInput'),
  conceptSkillsInput: document.querySelector('#conceptSkillsInput'),
  conceptPrereqsInput: document.querySelector('#conceptPrereqsInput'),

  signalRows: document.querySelector('#signalRows'),
  addSignalButton: document.querySelector('#addSignalButton'),
  avoidRows: document.querySelector('#avoidRows'),
  addAvoidButton: document.querySelector('#addAvoidButton'),

  templateNameInput: document.querySelector('#templateNameInput'),
  templateStepsInput: document.querySelector('#templateStepsInput'),
  templatePitfallsInput: document.querySelector('#templatePitfallsInput'),
  saveConceptButton: document.querySelector('#saveConceptButton')
};

let subjects = [];
let currentSubjectId = null;
let currentConceptId = null;
let resultsWasVisible = false;

function setStatus(message, type = '') {
  els.status.textContent = message;
  els.status.className = `editor-status ${type}`.trim();
}

function findSubject(id) {
  return subjects.find((subject) => subject.id === id);
}

function findConcept(subject, id) {
  return subject?.concepts?.find((concept) => concept.id === id) || null;
}

function generateId(prefix) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function splitList(value) {
  return String(value || '')
    .split(/[\n,，、]/)
    .map((item) => item.trim())
    .filter(Boolean);
}

function defaultDiscipline(subjectId) {
  if (subjectId === 'linear-algebra') return 'linear-algebra';
  if (subjectId === 'probability') return 'probability';
  if (subjectId === 'higher-math') return 'math';
  return 'general';
}

function populateDisciplines() {
  els.conceptDisciplineSelect.innerHTML = '';
  for (const discipline of DISCIPLINES) {
    const option = document.createElement('option');
    option.value = discipline.id;
    option.textContent = discipline.name;
    els.conceptDisciplineSelect.appendChild(option);
  }
}

function renderSubjects() {
  els.subjectList.innerHTML = '';
  for (const subject of subjects) {
    const li = document.createElement('li');
    li.dataset.id = subject.id;
    if (subject.id === currentSubjectId) li.classList.add('active');
    li.addEventListener('click', () => selectSubject(subject.id));

    const body = document.createElement('div');
    const name = document.createElement('div');
    name.textContent = subject.name || '（未命名学科）';
    const meta = document.createElement('div');
    meta.className = 'concept-meta';
    meta.textContent = `${subject.concepts?.length || 0} 个知识点`;
    body.append(name, meta);

    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'button danger small';
    remove.textContent = '×';
    remove.title = '删除学科';
    remove.addEventListener('click', (event) => {
      event.stopPropagation();
      deleteSubject(subject.id);
    });

    li.append(body, remove);
    els.subjectList.appendChild(li);
  }
}

function selectSubject(id) {
  currentSubjectId = id;
  currentConceptId = null;
  renderSubjects();
  renderSubjectMeta();
  renderConcepts();
  hideConceptForm();
}

function renderSubjectMeta() {
  const subject = findSubject(currentSubjectId);
  els.subjectNameInput.value = subject?.name || '';
  els.subjectAliasesInput.value = (subject?.aliases || []).join(', ');
}

function persistSubjectMeta() {
  const subject = findSubject(currentSubjectId);
  if (!subject) return;
  subject.name = els.subjectNameInput.value.trim();
  subject.aliases = splitList(els.subjectAliasesInput.value);
  renderSubjects();
}

function renderConcepts() {
  els.conceptList.innerHTML = '';
  const subject = findSubject(currentSubjectId);
  for (const concept of subject?.concepts || []) {
    const li = document.createElement('li');
    li.dataset.id = concept.id;
    if (concept.id === currentConceptId) li.classList.add('active');

    const name = document.createElement('div');
    name.textContent = concept.name || '（未命名知识点）';
    const meta = document.createElement('div');
    meta.className = 'concept-meta';
    meta.textContent = [concept.chapter, concept.difficulty ? `难度 ${concept.difficulty}` : '']
      .filter(Boolean)
      .join(' · ');

    li.append(name, meta);
    li.addEventListener('click', () => selectConcept(concept.id));
    els.conceptList.appendChild(li);
  }
}

function selectConcept(id) {
  currentConceptId = id;
  renderConcepts();
  renderConceptForm();
  els.conceptForm.classList.remove('hidden');
}

function hideConceptForm() {
  currentConceptId = null;
  els.conceptForm.classList.add('hidden');
}

function renderConceptForm() {
  const subject = findSubject(currentSubjectId);
  const concept = findConcept(subject, currentConceptId);
  if (!concept) return;

  els.conceptNameInput.value = concept.name || '';
  els.conceptDisciplineSelect.value = concept.discipline || 'general';
  els.conceptChapterInput.value = concept.chapter || '';
  els.conceptDifficultyInput.value = concept.difficulty ?? 3;
  els.conceptAliasesInput.value = (concept.aliases || []).join('\n');
  els.conceptSkillsInput.value = (concept.skills || []).join('\n');
  els.conceptPrereqsInput.value = (concept.prereqs || []).join('\n');
  els.templateNameInput.value = concept.template?.name || '';
  els.templateStepsInput.value = (concept.template?.steps || []).join('\n');
  els.templatePitfallsInput.value = (concept.template?.pitfalls || []).join('\n');

  renderRuleRows(els.signalRows, concept.signals || [], 'weight');
  renderRuleRows(els.avoidRows, concept.avoid || [], 'penalty');
}

function renderRuleRows(container, rules, key) {
  container.innerHTML = '';
  for (const rule of rules) {
    container.appendChild(buildRuleRow(rule, key));
  }
}

function buildRuleRow(rule, key) {
  const row = document.createElement('div');
  row.className = 'rule-row';

  const labelInput = document.createElement('input');
  labelInput.type = 'text';
  labelInput.placeholder = '名称';
  labelInput.value = rule.label || '';

  const patternInput = document.createElement('input');
  patternInput.type = 'text';
  patternInput.placeholder = '正则表达式';
  patternInput.value = rule.source || '';

  const scoreInput = document.createElement('input');
  scoreInput.type = 'number';
  scoreInput.step = '0.05';
  scoreInput.placeholder = key === 'weight' ? '权重' : '扣分';
  scoreInput.value = rule[key] ?? 0;

  const removeButton = document.createElement('button');
  removeButton.type = 'button';
  removeButton.className = 'button secondary small';
  removeButton.textContent = '×';
  removeButton.title = '删除此规则';
  removeButton.addEventListener('click', () => row.remove());

  row.append(labelInput, patternInput, scoreInput, removeButton);
  return row;
}

function readRuleRows(container, key) {
  const rules = [];
  for (const row of container.querySelectorAll('.rule-row')) {
    const inputs = row.querySelectorAll('input');
    const label = inputs[0].value.trim();
    const source = inputs[1].value.trim();
    const score = Number(inputs[2].value) || 0;
    if (!source) continue;
    rules.push({ label: label || '', source, flags: 'i', [key]: score });
  }
  return rules;
}

function readConceptForm(existing) {
  return {
    ...existing,
    name: els.conceptNameInput.value.trim(),
    discipline: els.conceptDisciplineSelect.value,
    chapter: els.conceptChapterInput.value.trim(),
    difficulty: Number(els.conceptDifficultyInput.value) || 3,
    aliases: splitList(els.conceptAliasesInput.value),
    skills: splitList(els.conceptSkillsInput.value),
    prereqs: splitList(els.conceptPrereqsInput.value),
    signals: readRuleRows(els.signalRows, 'weight'),
    avoid: readRuleRows(els.avoidRows, 'penalty'),
    template: {
      name: els.templateNameInput.value.trim(),
      steps: splitList(els.templateStepsInput.value),
      pitfalls: splitList(els.templatePitfallsInput.value)
    }
  };
}

function saveConcept() {
  const subject = findSubject(currentSubjectId);
  const existing = findConcept(subject, currentConceptId);
  if (!subject || !existing) return;

  if (!els.conceptNameInput.value.trim()) {
    setStatus('知识点名称不能为空。', 'error');
    return;
  }

  const updated = readConceptForm(existing);
  const index = subject.concepts.findIndex((concept) => concept.id === existing.id);
  subject.concepts[index] = updated;
  renderConcepts();
  setStatus('知识点已暂存，记得点“保存并刷新”落盘。', 'success');
}

function addConcept() {
  const subject = findSubject(currentSubjectId);
  if (!subject) {
    setStatus('请先选择或新增一个学科。', 'error');
    return;
  }

  const concept = {
    id: generateId('concept'),
    name: '新知识点',
    discipline: subject.concepts?.[0]?.discipline || defaultDiscipline(subject.id),
    aliases: [],
    chapter: '',
    skills: [],
    difficulty: 3,
    prereqs: [],
    signals: [],
    avoid: [],
    template: { name: '', steps: [], pitfalls: [] }
  };

  subject.concepts = subject.concepts || [];
  subject.concepts.push(concept);
  currentConceptId = concept.id;
  renderConcepts();
  renderConceptForm();
  els.conceptForm.classList.remove('hidden');
  setStatus('已新增知识点，请填写详情。');
}

function deleteConcept() {
  const subject = findSubject(currentSubjectId);
  if (!subject || !currentConceptId) return;
  const name = findConcept(subject, currentConceptId)?.name || '';
  if (!window.confirm(`确定删除知识点「${name}」吗？`)) return;

  subject.concepts = subject.concepts.filter((concept) => concept.id !== currentConceptId);
  currentConceptId = null;
  renderConcepts();
  hideConceptForm();
  setStatus('已删除知识点。');
}

function addSubject() {
  const subject = {
    id: generateId('subject'),
    name: '新学科',
    aliases: [],
    concepts: []
  };
  subjects.push(subject);
  currentSubjectId = subject.id;
  currentConceptId = null;
  renderSubjects();
  renderSubjectMeta();
  renderConcepts();
  hideConceptForm();
  setStatus('已新增学科，请填写名称和别名。');
}

function deleteSubject(id) {
  const subject = findSubject(id);
  if (!subject) return;
  if (!window.confirm(`确定删除学科「${subject.name}」及其全部知识点吗？`)) return;

  subjects = subjects.filter((item) => item.id !== id);
  if (currentSubjectId === id) currentSubjectId = subjects[0]?.id || null;
  currentConceptId = null;
  renderSubjects();
  if (currentSubjectId) {
    renderSubjectMeta();
    renderConcepts();
  }
  hideConceptForm();
  setStatus('已删除学科。');
}

function validateSubjects(list) {
  const subjectIds = new Set();
  for (const subject of list) {
    if (!subject.name?.trim()) return '存在未命名的学科。';
    if (subjectIds.has(subject.id)) return `学科 ID 重复：${subject.id}`;
    subjectIds.add(subject.id);

    const conceptIds = new Set();
    for (const concept of subject.concepts || []) {
      if (!concept.name?.trim()) return `学科「${subject.name}」中存在未命名的知识点。`;
      if (conceptIds.has(concept.id)) return `学科「${subject.name}」中知识点 ID 重复：${concept.id}`;
      conceptIds.add(concept.id);

      for (const rule of [...(concept.signals || []), ...(concept.avoid || [])]) {
        try {
          new RegExp(rule.source, rule.flags);
        } catch {
          return `知识点「${concept.name}」的正则无效：${rule.source}`;
        }
      }
    }
  }
  return null;
}

function saveAll() {
  const error = validateSubjects(subjects);
  if (error) {
    setStatus(error, 'error');
    return;
  }
  try {
    saveSubjectPacksRaw(subjects);
    setStatus('已保存，正在刷新…', 'success');
    setTimeout(() => window.location.reload(), 500);
  } catch (err) {
    setStatus(`保存失败：${err.message}`, 'error');
  }
}

function resetAll() {
  if (!window.confirm('恢复默认课程包将丢弃所有自定义修改，确定吗？')) return;
  resetSubjectPacksRaw();
  setStatus('已恢复默认，正在刷新…', 'success');
  setTimeout(() => window.location.reload(), 500);
}

function exportJson() {
  const blob = new Blob([JSON.stringify({ version: 1, subjects }, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = '题脉课程包.json';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

function importJson() {
  els.importFile.click();
}

function handleImportFile(event) {
  const file = event.target.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(reader.result);
      const list = Array.isArray(parsed?.subjects) ? parsed.subjects : null;
      if (!list) throw new Error('JSON 缺少 subjects 数组');
      const error = validateSubjects(list);
      if (error) throw new Error(error);

      subjects = list;
      currentSubjectId = subjects[0]?.id || null;
      currentConceptId = null;
      renderSubjects();
      if (currentSubjectId) {
        renderSubjectMeta();
        renderConcepts();
      }
      hideConceptForm();
      setStatus('已导入，检查无误后点“保存并刷新”生效。', 'success');
    } catch (err) {
      setStatus(`导入失败：${err.message}`, 'error');
    }
  };
  reader.readAsText(file, 'utf8');
  event.target.value = '';
}

function openEditor() {
  resultsWasVisible = !results.classList.contains('hidden');
  results.classList.add('hidden');
  setupPanel.classList.add('hidden');
  editor.classList.remove('hidden');

  subjects = getSubjectPacksRaw();
  currentSubjectId = subjects[0]?.id || null;
  currentConceptId = null;
  renderSubjects();
  if (currentSubjectId) {
    renderSubjectMeta();
    renderConcepts();
  }
  hideConceptForm();
  setStatus('');
  window.scrollTo(0, 0);
}

function closeEditor() {
  editor.classList.add('hidden');
  setupPanel.classList.remove('hidden');
  if (resultsWasVisible) results.classList.remove('hidden');
}

function init() {
  populateDisciplines();
  els.openButton.addEventListener('click', openEditor);
  els.backButton.addEventListener('click', closeEditor);
  els.addSubjectButton.addEventListener('click', addSubject);
  els.addConceptButton.addEventListener('click', addConcept);
  els.deleteConceptButton.addEventListener('click', deleteConcept);
  els.saveConceptButton.addEventListener('click', saveConcept);
  els.addSignalButton.addEventListener('click', () => {
    els.signalRows.appendChild(buildRuleRow({ label: '', source: '', flags: 'i', weight: 0 }, 'weight'));
  });
  els.addAvoidButton.addEventListener('click', () => {
    els.avoidRows.appendChild(buildRuleRow({ label: '', source: '', flags: 'i', penalty: 0 }, 'penalty'));
  });
  els.saveButton.addEventListener('click', saveAll);
  els.resetButton.addEventListener('click', resetAll);
  els.exportButton.addEventListener('click', exportJson);
  els.importButton.addEventListener('click', importJson);
  els.importFile.addEventListener('change', handleImportFile);
  els.subjectNameInput.addEventListener('input', persistSubjectMeta);
  els.subjectAliasesInput.addEventListener('input', persistSubjectMeta);
}

init();
