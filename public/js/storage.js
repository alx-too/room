const STORAGE_KEY = 'homework-review-planner:workspace:v1';

export function saveWorkspace({ analysis, documents = [], filesMeta = [] }) {
  if (typeof localStorage === 'undefined') return { ok: false, error: '当前环境不支持本地存储。' };
  if (!analysis) return { ok: false, error: '没有可保存的分析结果。' };
  try {
    const payload = {
      version: 1,
      savedAt: new Date().toISOString(),
      analysis,
      documents,
      filesMeta
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    return { ok: true, savedAt: payload.savedAt };
  } catch (error) {
    return { ok: false, error: error?.message || '本地存储空间不足。' };
  }
}

export function loadWorkspace() {
  if (typeof localStorage === 'undefined') return null;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const payload = JSON.parse(raw);
    if (!payload?.analysis?.questions || !payload?.analysis?.options) return null;
    return payload;
  } catch {
    return null;
  }
}

export function clearWorkspace() {
  if (typeof localStorage === 'undefined') return;
  localStorage.removeItem(STORAGE_KEY);
}
