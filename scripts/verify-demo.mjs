import { DEMO_SETS } from '../public/data/demo-subjects.js';
import { analyzeDocuments, classificationStatusText } from '../public/js/analyzer.js';

let pass = 0;
let fail = 0;
let topPass = 0;

for (const set of DEMO_SETS) {
  const documents = [{ name: set.fileName, size: 0, type: 'text/plain', text: set.text }];
  const analysis = analyzeDocuments(documents, {
    courseName: set.courseName,
    subjectPack: set.id,
    examDate: '2026-12-15',
    dailyMinutes: 120,
    intensity: 'balanced'
  });

  console.log(`\n=== ${set.name}（${analysis.questions.length} 道题）===`);
  for (const question of analysis.questions) {
    const expected = set.expected.find(item => item.number === question.number);
    const topHit = expected && question.conceptIds[0] === expected.concept;
    const anyHit = expected && question.conceptIds.includes(expected.concept);
    const ok = anyHit;
    if (ok) pass += 1; else fail += 1;
    if (topHit) topPass += 1;

    console.log(
      `#${question.number} 预期=${expected?.concept ?? '-'} 命中Top=${topHit ? '是' : '否'} 命中任一=${anyHit ? '是' : '否'}` +
      ` 实际=[${question.conceptNames.join(', ')}] 置信=${Math.round((question.conceptConfidence || 0) * 100)}% 状态=${classificationStatusText(question.classificationStatus)}`
    );
  }
}

console.log(`\n汇总：命中 ${pass} / ${pass + fail}，其中首选命中 ${topPass} / ${pass + fail}`);
if (fail) process.exitCode = 1;
