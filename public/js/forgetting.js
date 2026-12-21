/**
 * 遗忘曲线与间隔复习。
 *
 * 模型刻意保持简单、可解释：
 * 1. 每个知识点有一个「记忆半衰期」。答对次数越多半衰期越长，做错会把它拉回基础值；
 * 2. 距离上次作答越久，保持率越低：保持率 = 0.5 ^ (经过天数 / 半衰期)；
 * 3. 有效掌握度 = 下限 + (原始掌握度 - 下限) × 保持率，且不会高于原始掌握度；
 *    也就是说学过的东西会慢慢变淡，但不会凭空归零，也不会因为放久了反而变好；
 * 4. 下次复习时间 = 上次作答日期 + 间隔，间隔由半衰期决定，做错则立即重做。
 */
import { addDays, dayDiff, elapsedDays, startOfLocalDay, toLocalDateString } from './date-utils.js';

export const DECAY_FLOOR = 0.35;
export const BASE_HALF_LIFE_DAYS = 2;
export const HALF_LIFE_STEP_DAYS = 2;
export const MAX_HALF_LIFE_DAYS = 21;

function clamp01(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) return 0;
  return Math.min(1, Math.max(0, number));
}

/** 记忆半衰期（天）。 */
export function computeHalfLifeDays(record) {
  const correct = Number(record?.correct) || 0;
  const partial = Number(record?.partial) || 0;
  const wrong = Number(record?.wrong) || 0;
  const strength = Math.max(0, correct + partial * 0.5 - wrong * 0.5);
  return Math.min(MAX_HALF_LIFE_DAYS, BASE_HALF_LIFE_DAYS + HALF_LIFE_STEP_DAYS * strength);
}

export function retention(days, halfLifeDays) {
  if (!(halfLifeDays > 0)) return 1;
  const value = Math.pow(0.5, Math.max(0, days) / halfLifeDays);
  return Math.min(1, Math.max(0, value));
}

/** 下一次复习间隔（天）。 */
export function nextIntervalDays(record) {
  if (record?.lastResult === 'wrong') return 0;
  const halfLife = computeHalfLifeDays(record);
  if (record?.lastResult === 'partial') return Math.max(1, Math.round(halfLife * 0.5));
  return Math.max(1, Math.round(halfLife));
}

/**
 * 计算某个知识点当前的记忆状态；未诊断返回 null。
 * @param record analysis.mastery[conceptId]
 * @param now   计算基准时间，便于测试
 */
export function reviewState(record, now = new Date()) {
  if (!record || !record.attempts) return null;

  const raw = clamp01(record.score);
  const last = record.lastAttemptAt ? new Date(record.lastAttemptAt) : null;
  const daysSince = last ? elapsedDays(last, now) : 0;
  const halfLifeDays = computeHalfLifeDays(record);
  const keep = retention(daysSince, halfLifeDays);
  const effective = raw > DECAY_FLOOR ? Math.min(raw, DECAY_FLOOR + (raw - DECAY_FLOOR) * keep) : raw;

  const intervalDays = nextIntervalDays(record);
  const dueAt = last ? addDays(startOfLocalDay(last), intervalDays) : null;
  const daysToDue = dueAt ? dayDiff(now, dueAt) : 0;

  return {
    raw,
    effective,
    retention: keep,
    halfLifeDays,
    daysSince,
    intervalDays,
    dueDate: dueAt ? toLocalDateString(dueAt) : null,
    daysToDue,
    isDue: daysToDue <= 0,
    overdueDays: Math.max(0, -daysToDue)
  };
}

/** 一句话描述，用于界面提示。 */
export function describeReview(state) {
  if (!state) return '尚未诊断';
  const keep = `记忆保持 ${Math.round(state.retention * 100)}%`;
  if (state.intervalDays === 0) return `${keep} · 需要立即重做`;
  if (state.isDue) {
    return state.overdueDays > 0 ? `${keep} · 已逾期 ${state.overdueDays} 天` : `${keep} · 今天到期`;
  }
  return `${keep} · ${state.daysToDue} 天后复习`;
}
