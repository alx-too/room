import assert from 'node:assert/strict';
import { test } from 'node:test';
import { analyzeDocuments, toLocalDateString } from '../public/js/analyzer.js';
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
} from '../public/js/storage.js';

const LEGACY_KEY = 'homework-review-planner:workspace:v1';
const INDEX_KEY = 'timai.workspaces.index.v2';
const ITEM_PREFIX = 'timai.workspace.v2.';

function createStorage({ failOn = null } = {}) {
  const map = new Map();
  return {
    get length() {
      return map.size;
    },
    key: index => [...map.keys()][index] ?? null,
    getItem: key => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => {
      if (failOn && key.startsWith(failOn)) {
        const error = new Error('quota');
        error.name = 'QuotaExceededError';
        throw error;
      }
      map.set(key, String(value));
    },
    removeItem: key => map.delete(key),
    _map: map
  };
}

function localDateIn(days) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return toLocalDateString(date);
}

function makeAnalysis(courseName) {
  const text = `1. 求极限 lim_{x→0} sin(x)/x。`;
  return analyzeDocuments(
    [{ name: `${courseName}.txt`, type: 'text/plain', size: text.length, text }],
    { courseName, subjectPack: 'higher-math', examDate: localDateIn(3), dailyMinutes: 90 }
  );
}

test('多门课程可以独立保存、切换和删除', () => {
  globalThis.localStorage = createStorage();

  const math = saveWorkspace({ analysis: makeAnalysis('高等数学'), filesMeta: [] });
  const physics = saveWorkspace({ analysis: makeAnalysis('大学物理'), filesMeta: [] });
  assert.equal(math.ok, true);
  assert.equal(physics.ok, true);
  assert.notEqual(math.id, physics.id);

  const items = listWorkspaces();
  assert.equal(items.length, 2);
  assert.deepEqual(items.map(item => item.name).sort(), ['大学物理', '高等数学']);

  // 保存后当前课程指向最新保存的一门
  assert.equal(getActiveWorkspaceId(), physics.id);

  setActiveWorkspaceId(math.id);
  assert.equal(loadWorkspace().analysis.options.courseName, '高等数学');
  assert.equal(loadWorkspace(physics.id).analysis.options.courseName, '大学物理');

  deleteWorkspace(math.id);
  assert.equal(listWorkspaces().length, 1);
  assert.equal(loadWorkspace(math.id), null);
  assert.equal(getActiveWorkspaceId(), physics.id);

  delete globalThis.localStorage;
});

test('重复保存同一门课不会新增课程条目', () => {
  globalThis.localStorage = createStorage();

  const first = saveWorkspace({ analysis: makeAnalysis('高等数学') });
  const second = saveWorkspace({ analysis: makeAnalysis('高等数学') }, first.id);
  assert.equal(second.ok, true);
  assert.equal(second.id, first.id);
  assert.equal(listWorkspaces().length, 1);

  delete globalThis.localStorage;
});

test('旧版单课程数据会自动迁移到多课程结构', () => {
  const storage = createStorage();
  globalThis.localStorage = storage;

  const analysis = makeAnalysis('线性代数');
  storage.setItem(LEGACY_KEY, JSON.stringify({
    version: 1,
    savedAt: new Date().toISOString(),
    analysis,
    documents: [{ name: 'legacy.txt', type: 'text/plain', size: 10, text: '很长很长的原文' }],
    filesMeta: [{ name: 'legacy.txt', size: 10, type: 'text/plain' }]
  }));

  const items = listWorkspaces();
  assert.equal(items.length, 1);
  assert.equal(items[0].name, '线性代数');

  const restored = loadWorkspace();
  assert.equal(restored.analysis.questions.length, 1);
  // 迁移后不再保留旧键，避免重复占用空间
  assert.equal(storage.getItem(LEGACY_KEY), null);
  // 原始文档全文不再重复保存
  assert.equal(restored.documents[0].text, undefined);

  delete globalThis.localStorage;
});

test('导出的备份可以导入为新课程，且不覆盖已有课程', () => {
  globalThis.localStorage = createStorage();

  const original = saveWorkspace({ analysis: makeAnalysis('概率统计') });
  const payload = exportWorkspacePayload(original.id);
  assert.equal(payload.app, 'timai');
  assert.equal(payload.name, '概率统计');

  const imported = importWorkspacePayload(JSON.stringify(payload));
  assert.equal(imported.ok, true);
  assert.notEqual(imported.id, original.id);
  assert.equal(listWorkspaces().length, 2);
  assert.equal(loadWorkspace(imported.id).analysis.options.courseName, '概率统计');
  assert.equal(loadWorkspace(original.id).analysis.options.courseName, '概率统计');

  delete globalThis.localStorage;
});

test('旧版导出的纯 analysis JSON 也能导入', () => {
  globalThis.localStorage = createStorage();

  const analysis = makeAnalysis('数据结构');
  const result = importWorkspacePayload(JSON.stringify(analysis));
  assert.equal(result.ok, true);
  assert.equal(loadWorkspace(result.id).analysis.options.courseName, '数据结构');

  const invalid = importWorkspacePayload('{ not json');
  assert.equal(invalid.ok, false);
  assert.equal(listWorkspaces().length, 1);

  delete globalThis.localStorage;
});

test('存储空间不足时保存失败，但不影响已有课程', () => {
  globalThis.localStorage = createStorage();

  const first = saveWorkspace({ analysis: makeAnalysis('高等数学') });
  assert.equal(first.ok, true);

  const failing = createStorage({ failOn: ITEM_PREFIX });
  // 复制已有数据到会失败的存储上
  for (const [key, value] of globalThis.localStorage._map) failing._map.set(key, value);
  globalThis.localStorage = failing;

  const second = saveWorkspace({ analysis: makeAnalysis('大学物理') });
  assert.equal(second.ok, false);
  assert.match(second.error, /空间不足/);
  assert.equal(listWorkspaces().length, 1);
  assert.equal(loadWorkspace(first.id).analysis.options.courseName, '高等数学');

  delete globalThis.localStorage;
});

test('容量估算可用于预警', () => {
  globalThis.localStorage = createStorage();
  saveWorkspace({ analysis: makeAnalysis('高等数学') });

  const usage = estimateStorageUsage();
  assert.ok(usage.bytes > 0);
  assert.ok(usage.percent >= 0 && usage.percent <= 100);
  assert.equal(typeof globalThis.localStorage.getItem(INDEX_KEY), 'string');

  delete globalThis.localStorage;
});
