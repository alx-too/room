import subjectPackData from '../data/subject-packs.json' with { type: 'json' };

const STORAGE_KEY = 'timai.subject-packs.v1';
const SEED = Array.isArray(subjectPackData?.subjects) ? subjectPackData.subjects : [];

function safeRegExp(source, flags) {
  try {
    return new RegExp(source, flags);
  } catch {
    return /(?!)/;
  }
}

function compileConcept(concept) {
  return {
    ...concept,
    signals: (concept.signals || []).map((item) => ({
      label: item.label,
      pattern: safeRegExp(item.source, item.flags),
      weight: Number(item.weight) || 0
    })),
    avoid: (concept.avoid || []).map((item) => ({
      label: item.label,
      pattern: safeRegExp(item.source, item.flags),
      penalty: Number(item.penalty) || 0
    }))
  };
}

function compileSubject(subject) {
  return {
    ...subject,
    concepts: (subject.concepts || []).map(compileConcept)
  };
}

function compileSubjects(subjects) {
  return subjects.map(compileSubject);
}

function readSavedRaw() {
  if (typeof localStorage === 'undefined') return null;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && Array.isArray(parsed.subjects) && parsed.subjects.length) return parsed.subjects;
  } catch (error) {
    console.warn('课程包自定义数据读取失败，已回退默认数据。', error);
  }
  return null;
}

const savedRaw = readSavedRaw();
const effectiveRaw = savedRaw || SEED;

export const SUBJECT_PACKS = compileSubjects(effectiveRaw);

export const SUBJECT_OPTIONS = [
  { id: 'auto', name: '自动识别' },
  ...SUBJECT_PACKS.map((pack) => ({ id: pack.id, name: pack.name }))
];

export const ALL_SUBJECT_CONCEPTS = SUBJECT_PACKS.flatMap((pack) => pack.concepts);

export const SUBJECT_PACK_BY_ID = new Map(SUBJECT_PACKS.map((pack) => [pack.id, pack]));

export function getSubjectPack(subjectId) {
  return SUBJECT_PACK_BY_ID.get(subjectId) || null;
}

export function selectSubjectPackId({ courseName = '', text = '' } = {}) {
  const normalizedCourse = String(courseName || '').toLowerCase();
  const normalizedText = String(text || '').toLowerCase();

  for (const pack of SUBJECT_PACKS) {
    if (pack.aliases.some((alias) => normalizedCourse.includes(String(alias).toLowerCase()))) {
      return pack.id;
    }
  }

  let best = { id: 'higher-math', score: 0 };
  for (const pack of SUBJECT_PACKS) {
    let score = 0;
    for (const alias of pack.aliases) {
      if (normalizedText.includes(String(alias).toLowerCase())) score += 2;
    }
    for (const item of pack.concepts) {
      for (const alias of item.aliases) {
        const value = String(alias).toLowerCase();
        if (value.length >= 2 && normalizedText.includes(value)) score += Math.min(1.2, value.length * 0.08);
      }
      for (const feature of item.signals) {
        if (feature.pattern.test(normalizedText)) score += feature.weight * 2;
      }
    }
    if (score > best.score) best = { id: pack.id, score };
  }
  return best.score >= 1.2 ? best.id : null;
}

// ---- 编辑器接口（读写原始数据，正则以 source/flags 字符串保存） ----

export function getSubjectPacksRaw() {
  return JSON.parse(JSON.stringify(effectiveRaw));
}

export function saveSubjectPacksRaw(rawSubjects) {
  if (typeof localStorage === 'undefined') throw new Error('当前环境不支持本地保存');
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, subjects: rawSubjects }));
}

export function resetSubjectPacksRaw() {
  if (typeof localStorage !== 'undefined') localStorage.removeItem(STORAGE_KEY);
}

export function hasSubjectPacksOverride() {
  return savedRaw !== null;
}
