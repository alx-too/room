const LEGACY_KEY = 'homework-review-planner:workspace:v1';
const INDEX_KEY = 'timai.workspaces.index.v2';
const ITEM_PREFIX = 'timai.workspace.v2.';
const MAX_WORKSPACES = 60;

function hasStorage() {
  return typeof localStorage !== 'undefined' && localStorage !== null;
}

function emptyIndex() {
  return { version: 2, activeId: null, items: [] };
}

function readRaw(key) {
  if (!hasStorage()) return null;
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function readJSON(key) {
  const raw = readRaw(key);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function writeJSON(key, value) {
  if (!hasStorage()) return { ok: false, error: '当前环境不支持本地存储。' };
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return { ok: true };
  } catch (error) {
    return { ok: false, error: describeStorageError(error) };
  }
}

function removeKey(key) {
  if (!hasStorage()) return;
  try {
    localStorage.removeItem(key);
  } catch {
    /* 忽略：删除失败不影响后续流程 */
  }
}

function describeStorageError(error) {
  const name = error?.name || '';
  const code = error?.code;
  if (name === 'QuotaExceededError' || code === 22 || code === 1014 || name === 'NS_ERROR_DOM_QUOTA_REACHED') {
    return '本地存储空间不足，请先导出备份或删除不再需要的课程。';
  }
  return error?.message || '本地保存失败。';
}

function isValidAnalysis(analysis) {
  return Boolean(analysis && Array.isArray(analysis.questions) && analysis.options);
}

function summarize(analysis) {
  const options = analysis?.options || {};
  const stats = analysis?.stats || {};
  return {
    name: String(options.courseName || '未命名课程').slice(0, 60),
    examDate: options.examDate || '',
    subjectPack: analysis?.subjectPack?.name || '自动识别',
    questionCount: Number(stats.questionCount ?? analysis?.questions?.length ?? 0) || 0,
    averageMastery: stats.averageMastery ?? null
  };
}

function createId() {
  const random = Math.random().toString(36).slice(2, 8);
  return `ws-${Date.now().toString(36)}-${random}`;
}

function normalizeIndex(raw) {
  if (!raw || !Array.isArray(raw.items)) return null;
  const items = raw.items.filter(item => item && typeof item.id === 'string');
  const activeId = items.some(item => item.id === raw.activeId) ? raw.activeId : (items[0]?.id ?? null);
  return { version: 2, activeId, items };
}

/** 读取索引；首次访问时把 v1 单课程数据迁移到 v2 多课程结构。 */
function ensureIndex() {
  const existing = normalizeIndex(readJSON(INDEX_KEY));
  if (existing) return existing;

  const index = emptyIndex();
  const legacy = readJSON(LEGACY_KEY);
  if (isValidAnalysis(legacy?.analysis)) {
    const id = createId();
    const payload = buildPayload(id, {
      analysis: legacy.analysis,
      documents: legacy.documents || [],
      filesMeta: legacy.filesMeta || []
    }, legacy.savedAt);
    const written = writeJSON(ITEM_PREFIX + id, payload);
    if (written.ok) {
      index.items.push({ id, savedAt: payload.savedAt, ...summarize(legacy.analysis) });
      index.activeId = id;
      removeKey(LEGACY_KEY);
    }
  }
  writeJSON(INDEX_KEY, index);
  return index;
}

function saveIndex(index) {
  return writeJSON(INDEX_KEY, index);
}

function buildPayload(id, { analysis, documents = [], filesMeta = [] }, savedAt = null) {
  return {
    app: 'timai',
    version: 2,
    id,
    savedAt: savedAt || new Date().toISOString(),
    analysis,
    // 只保留文件元信息：原文已在 analysis.questions 里，重复保存会白白占用存储空间。
    documents: (documents || []).map(doc => ({
      name: doc?.name || '',
      type: doc?.type || '',
      size: Number(doc?.size) || 0
    })),
    filesMeta: filesMeta || []
  };
}

function upsertIndexItem(index, id, payload) {
  const summary = { id, savedAt: payload.savedAt, ...summarize(payload.analysis) };
  const position = index.items.findIndex(item => item.id === id);
  if (position >= 0) index.items[position] = summary;
  else index.items.push(summary);
  return summary;
}

export function listWorkspaces() {
  const index = ensureIndex();
  return index.items.slice().sort((a, b) => String(b.savedAt || '').localeCompare(String(a.savedAt || '')));
}

export function getActiveWorkspaceId() {
  return ensureIndex().activeId;
}

export function setActiveWorkspaceId(id) {
  const index = ensureIndex();
  if (!index.items.some(item => item.id === id)) return { ok: false, error: '课程不存在。' };
  index.activeId = id;
  return saveIndex(index);
}

export function loadWorkspace(id = null) {
  const index = ensureIndex();
  const targetId = id || index.activeId;
  if (!targetId) return null;
  const payload = readJSON(ITEM_PREFIX + targetId);
  if (!payload || !isValidAnalysis(payload.analysis)) return null;
  return { ...payload, id: targetId };
}

export function saveWorkspace({ analysis, documents = [], filesMeta = [] } = {}, id = null) {
  if (!isValidAnalysis(analysis)) return { ok: false, error: '没有可保存的分析结果。' };

  const index = ensureIndex();
  const known = id && index.items.some(item => item.id === id);
  const targetId = known ? id : (id || createId());
  const isNew = !known;

  if (isNew && index.items.length >= MAX_WORKSPACES) {
    return { ok: false, error: `最多同时保存 ${MAX_WORKSPACES} 门课程，请先删除不再需要的课程。` };
  }

  const payload = buildPayload(targetId, { analysis, documents, filesMeta });
  const written = writeJSON(ITEM_PREFIX + targetId, payload);
  if (!written.ok) return { ok: false, error: written.error, quota: true };

  upsertIndexItem(index, targetId, payload);
  index.activeId = targetId;
  const saved = saveIndex(index);
  if (!saved.ok) {
    if (isNew) removeKey(ITEM_PREFIX + targetId);
    return { ok: false, error: saved.error, quota: true };
  }

  return { ok: true, id: targetId, savedAt: payload.savedAt };
}

export function deleteWorkspace(id = null) {
  const index = ensureIndex();
  const targetId = id || index.activeId;
  if (!targetId) return { ok: true, id: null, activeId: null };

  index.items = index.items.filter(item => item.id !== targetId);
  if (index.activeId === targetId) index.activeId = index.items[0]?.id ?? null;
  removeKey(ITEM_PREFIX + targetId);
  if (!index.items.length) removeKey(LEGACY_KEY);
  saveIndex(index);
  return { ok: true, id: targetId, activeId: index.activeId };
}

/** 清空当前课程（保留旧调用方式）。 */
export function clearWorkspace(id = null) {
  return deleteWorkspace(id);
}

/** 导出可再导入的完整备份对象。 */
export function exportWorkspacePayload(id = null) {
  const payload = loadWorkspace(id);
  if (!payload) return null;
  return {
    app: 'timai',
    version: 2,
    exportedAt: new Date().toISOString(),
    name: summarize(payload.analysis).name,
    analysis: payload.analysis,
    documents: payload.documents || [],
    filesMeta: payload.filesMeta || []
  };
}

/**
 * 导入备份：接受「备份文件」或旧版「导出 JSON」（只有 analysis）两种结构。
 * 始终生成新的课程 ID，不会覆盖已有课程。
 */
export function importWorkspacePayload(input) {
  let raw = input;
  if (typeof input === 'string') {
    try {
      raw = JSON.parse(input);
    } catch {
      return { ok: false, error: '不是有效的 JSON 文件。' };
    }
  }

  const analysis = isValidAnalysis(raw?.analysis) ? raw.analysis : (isValidAnalysis(raw) ? raw : null);
  if (!analysis) return { ok: false, error: '文件中没有找到可用的复习分析数据。' };

  return saveWorkspace({
    analysis,
    documents: raw?.documents || [],
    filesMeta: raw?.filesMeta || []
  });
}

/** 估算已占用的本地存储（字节），用于容量预警。 */
export function estimateStorageUsage() {
  if (!hasStorage() || typeof localStorage.length !== 'number') return { bytes: 0, percent: null };
  let bytes = 0;
  try {
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i);
      if (!key) continue;
      bytes += key.length * 2;
      bytes += (localStorage.getItem(key) || '').length * 2;
    }
  } catch {
    return { bytes: 0, percent: null };
  }
  const limit = 5 * 1024 * 1024;
  return { bytes, percent: Math.min(100, Math.round((bytes / limit) * 100)) };
}
