import { rebuildDerived } from './analyzer.js';
import { toLocalDateString } from './date-utils.js';
import { reviewState } from './forgetting.js';

export const ATTEMPT_RESULTS = {
  correct: { label: '答对', score: 1, tone: 'green' },
  partial: { label: '部分会', score: 0.55, tone: 'amber' },
  wrong: { label: '做错', score: 0, tone: 'red' }
};

export function recordQuestionAttempt(analysis, questionId, result, now = new Date()) {
  const question = analysis.questions?.find(item => item.id === questionId);
  const outcome = ATTEMPT_RESULTS[result];
  if (!question || !outcome) return analysis;

  const nowIso = now.toISOString();
  const today = toLocalDateString(now);

  // 同一题同一天重复标记相同结果不重复计分，避免反复点击把掌握度刷高。
  const duplicate = (analysis.attempts || []).some(attempt =>
    attempt.questionId === questionId
    && attempt.result === result
    && toLocalDateString(new Date(attempt.at)) === today
  );
  analysis.lastAttemptDuplicate = duplicate;
  if (duplicate) return rebuildDerived(analysis, now);

  const attempt = {
    id: `attempt-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    questionId,
    result,
    label: outcome.label,
    score: outcome.score,
    at: nowIso,
    conceptIds: [...(question.conceptIds || [])]
  };

  analysis.attempts = [...(analysis.attempts || []), attempt].slice(-1000);
  analysis.mastery = analysis.mastery || {};
  question.lastAttempt = attempt;

  const conceptIds = attempt.conceptIds.length ? attempt.conceptIds : ['general'];
  for (const conceptId of conceptIds) {
    const previous = analysis.mastery[conceptId] || {
      score: 0.35,
      attempts: 0,
      correct: 0,
      partial: 0,
      wrong: 0,
      firstAttemptAt: nowIso
    };
    const score = Math.round((previous.score * 0.65 + outcome.score * 0.35) * 100) / 100;
    analysis.mastery[conceptId] = {
      ...previous,
      score,
      attempts: previous.attempts + 1,
      correct: previous.correct + (result === 'correct' ? 1 : 0),
      partial: previous.partial + (result === 'partial' ? 1 : 0),
      wrong: previous.wrong + (result === 'wrong' ? 1 : 0),
      lastAttemptAt: nowIso,
      lastResult: result
    };
  }

  return rebuildDerived(analysis, now);
}

export function selectDiagnosticQuestions(analysis, limit = 8) {
  if (!analysis?.topics?.length || !analysis?.questions?.length) return [];
  const selected = [];
  const seenQuestions = new Set();

  for (const topic of analysis.topics) {
    const candidates = (topic.questionIds || [])
      .map(id => analysis.questions.find(question => question.id === id))
      .filter(Boolean)
      .sort((a, b) => {
        const aAttempted = a.lastAttempt ? 1 : 0;
        const bAttempted = b.lastAttempt ? 1 : 0;
        return aAttempted - bAttempted || a.estimatedMinutes - b.estimatedMinutes;
      });
    const question = candidates.find(item => !seenQuestions.has(item.id));
    if (!question) continue;
    seenQuestions.add(question.id);
    selected.push({
      id: question.id,
      topicId: topic.id,
      topicName: topic.name,
      masteryStatus: topic.masteryStatus,
      masteryScore: topic.masteryScore,
      sourceName: question.sourceName,
      number: question.number,
      text: question.text,
      candidateNames: question.conceptNames || [],
      lastAttempt: question.lastAttempt || null
    });
    if (selected.length >= limit) break;
  }
  return selected;
}

/** 掌握度汇总：使用考虑遗忘衰减后的有效掌握度。 */
export function masterySummary(analysis, now = new Date()) {
  const records = Object.values(analysis?.mastery || {});
  if (!records.length) return { diagnosed: 0, average: null, weak: 0, stable: 0, due: 0 };
  const states = records.map(record => reviewState(record, now)).filter(Boolean);
  if (!states.length) return { diagnosed: 0, average: null, weak: 0, stable: 0, due: 0 };

  const average = states.reduce((sum, state) => sum + state.effective, 0) / states.length;
  return {
    diagnosed: records.reduce((sum, record) => sum + Number(record.attempts || 0), 0),
    average: Math.round(average * 100),
    weak: states.filter(state => state.effective < 0.5).length,
    stable: states.filter(state => state.effective >= 0.78).length,
    due: states.filter(state => state.isDue).length
  };
}
