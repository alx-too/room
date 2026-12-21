/**
 * 计划完成度与错题本。
 * 计划每次都会重排，所以「是否完成」不绑定日期，而是绑定任务 key（见 analyzer.js 的 buildPlan）。
 */
import { rebuildDerived } from './analyzer.js';

export const MISTAKE_TAGS = ['概念', '公式', '审题', '计算', '步骤'];

export function isTaskDone(analysis, key) {
  return Boolean(analysis?.completedTasks?.[key]);
}

export function setTaskCompleted(analysis, key, done) {
  if (!analysis || !key) return analysis;
  const completed = { ...(analysis.completedTasks || {}) };
  if (done) completed[key] = { at: new Date().toISOString() };
  else delete completed[key];
  analysis.completedTasks = completed;
  return rebuildDerived(analysis);
}

export function dayProgress(day, analysis) {
  const tasks = day?.tasks || [];
  const completed = analysis?.completedTasks || {};
  const doneTasks = tasks.filter(task => completed[task.key]);
  const leftTasks = tasks.filter(task => !completed[task.key]);
  return {
    total: tasks.length,
    done: doneTasks.length,
    minutesLeft: leftTasks.reduce((sum, task) => sum + (task.minutes || 0), 0)
  };
}

/** 错题本：最近一次作答为「做错」或「部分会」的题目。 */
export function selectWrongQuestions(analysis, limit = 100) {
  const questions = analysis?.questions || [];
  const attempts = analysis?.attempts || [];
  const tags = analysis?.mistakeTags || {};

  const items = questions
    .filter(question => ['wrong', 'partial'].includes(question.lastAttempt?.result))
    .map(question => {
      const history = attempts.filter(attempt => attempt.questionId === question.id);
      return {
        id: question.id,
        sourceName: question.sourceName,
        number: question.number,
        text: question.text,
        conceptNames: question.conceptNames || [],
        lastResult: question.lastAttempt.result,
        lastLabel: question.lastAttempt.label,
        lastAt: question.lastAttempt.at,
        wrongCount: history.filter(attempt => attempt.result === 'wrong').length,
        attemptCount: history.length,
        mistakeTag: tags[question.id] || ''
      };
    })
    .sort((a, b) => {
      if (a.lastResult !== b.lastResult) return a.lastResult === 'wrong' ? -1 : 1;
      if (a.wrongCount !== b.wrongCount) return b.wrongCount - a.wrongCount;
      return String(b.lastAt || '').localeCompare(String(a.lastAt || ''));
    });

  return items.slice(0, limit);
}

export function wrongSummary(analysis) {
  const items = selectWrongQuestions(analysis, Number.MAX_SAFE_INTEGER);
  const byTag = {};
  for (const item of items) {
    const tag = item.mistakeTag || '未标记';
    byTag[tag] = (byTag[tag] || 0) + 1;
  }
  return {
    total: items.length,
    wrong: items.filter(item => item.lastResult === 'wrong').length,
    partial: items.filter(item => item.lastResult === 'partial').length,
    byTag
  };
}

export function setMistakeTag(analysis, questionId, tag) {
  if (!analysis || !questionId) return analysis;
  const tags = { ...(analysis.mistakeTags || {}) };
  if (tag) tags[questionId] = tag;
  else delete tags[questionId];
  analysis.mistakeTags = tags;
  return analysis;
}
