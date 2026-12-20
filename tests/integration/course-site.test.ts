import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { startR, text } from './helpers';
import type { WebRService } from '@/runtime/webr-service';
import { courseTemplate } from '@/course/template';

/**
 * Published R solutions of the current course site (weeks 2-6,
 * tests/fixtures/r) executed in order in one session, the way students run
 * them: week 4 reads the data.csv written in week 3, week 5 the
 * data_updated.csv written in week 4. Plots go to a png device (Node has no
 * canvas device).
 */
let r: WebRService;
const WD = '/home/web_user/projects/course-site';
const fixture = (n: number) => readFileSync(`tests/fixtures/r/week${n}.R`, 'utf8');

async function runWeek(n: number) {
  await r.run(`png("${WD}/week${n}_%02d.png", width = 700, height = 450)`, { captureGraphics: false });
  const res = await r.run(fixture(n), { captureGraphics: false });
  await r.run('invisible(graphics.off())', { captureGraphics: false });
  const out = text(res.output);
  expect(res.errored, out).toBe(false);
  expect(res.output.filter((c) => c.kind === 'error')).toEqual([]);
  return out;
}

async function plotCount(n: number): Promise<number> {
  return (await r.listFiles()).filter((f) => f.name.startsWith(`week${n}_`) && f.name.endsWith('.png') && f.size > 1000).length;
}

beforeAll(async () => {
  r = await startR();
  await r.setwd(WD);
  for (const pkg of ['dplyr', 'ggplot2']) expect((await r.installPackage(pkg)).ok).toBe(true);
}, 300_000);
afterAll(() => r.close());

describe('published R solutions (current course site)', () => {
  it('template: runs as is and writes data.csv', async () => {
    const res = await r.run(courseTemplate({ week: 2, student: 'Dana Levi', studentId: '123456789' }), { captureGraphics: false });
    expect(res.errored, text(res.output)).toBe(false);
    expect(text(res.output)).toMatch(/subj\s+gender\s+age\s+depression/);
    expect(await r.fileExists(`${WD}/data.csv`)).toBe(true);
  });

  it('week 2: six subjects saved as CSV', async () => {
    const out = await runWeek(2);
    expect(out).toContain('  subj gender age depression');
    expect(out).toContain('1    1   male  15          0');
    const csv = new TextDecoder().decode(await r.readFile(`${WD}/data.csv`)).split('\n');
    expect(csv[0]).toBe('"subj","gender","age","depression"');
    expect(csv[1]).toBe('1,"male",15,0');
  });

  it('week 3: simulated data, descriptive statistics and a histogram', async () => {
    const out = await runWeek(3);
    expect(out).toMatch(/subject\s+age\s+gender\s+iq/);
    const checks = await r.evalStrings(`vapply(list(nrow(df), ncol(df), min(df$age) >= 15, max(df$age) <= 40,
      all(df$depression %in% c(0, 1)), all(df$anxiety >= 0 & df$anxiety <= 100)), as.character, "")`);
    expect(checks).toEqual(['100', '6', 'TRUE', 'TRUE', 'TRUE', 'TRUE']);
    expect(await plotCount(3)).toBe(1);
  });

  it('week 4: reads last week\'s data.csv, edits it, dplyr and a ggplot2 boxplot', async () => {
    const out = await runWeek(4);
    expect(out).toContain('[1] 98  5');
    expect(out).toContain('[1] "female" "male"');
    expect(out).toContain('[1] 20');
    const checks = await r.evalStrings(`vapply(list(nrow(df), "depression" %in% names(df), is.logical(df$IQ_group),
      class(df$gender), all(df_girls_high_iq$gender == "female"), all(df_girls_high_iq$IQ_group)), as.character, "")`);
    expect(checks).toEqual(['98', 'FALSE', 'TRUE', 'factor', 'TRUE', 'TRUE']);
    expect(await r.fileExists(`${WD}/data_updated.csv`)).toBe(true);
    expect(await plotCount(4)).toBe(1);
  });

  it('week 5: missing values, regression, correlation and a scatter plot', async () => {
    const out = await runWeek(5);
    expect(out).toContain('[1] 5\n');
    expect(out).toContain('[1] 2\n');
    expect(out).toMatch(/\(Intercept\)\s+age/);
    const checks = await r.evalStrings(`vapply(list(sum(is.na(df$age)), sum(is.na(df$iq)), nrow(df_clean) >= 91,
      anyNA(df_clean$age), anyNA(df_clean$iq)), as.character, "")`);
    expect(checks).toEqual(['5', '2', 'TRUE', 'FALSE', 'FALSE']);
    expect(await plotCount(5)).toBe(1);
  });

  it('week 6: matrix, loop with if/else, ifelse and a function', async () => {
    const out = await runWeek(6);
    expect(out).toMatch(/x1\s+x2/);
    const checks = await r.evalStrings(`vapply(list(nrow(m), ncol(m), m[4, 2], length(row_max),
      all(row_max == pmax(m[, 1], m[, 2])), all(group == ifelse(x1 > 50, "high", "low")),
      count_above(x2, 50) == sum(x2 > 50)), as.character, "")`);
    expect(checks).toEqual(['15', '2', '100', '15', 'TRUE', 'TRUE', 'TRUE']);
  });
});
