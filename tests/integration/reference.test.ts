import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startR, text } from './helpers';
import type { WebRService } from '@/runtime/webr-service';
import { COURSE_REFERENCE, searchReference } from '@/course/reference';
import { detectPackages } from '@/runtime/packages';

/**
 * Every example in the R command reference must run without errors in the
 * real engine. Node has no canvas device, so plots go to a png device and
 * plot examples must write a non-empty image.
 */
let r: WebRService;
const WD = '/home/web_user/projects/reference';
const PNG = `${WD}/ref_plot.png`;

/** Week of each unit as published on the course site (book.html, data-w), checked 2026-12-20. */
const SITE_WEEKS: Record<string, number> = {
  'r1-1': 2, 'r1-2': 2, 'r1-3': 2, 'r2-1': 2, 'r2-2': 2, 'r2-3': 2, 'r2-4': 4, 'r2-5': 4,
  'r3-1': 2, 'r3-2': 2, 'r3-3': 3, 'r3-4': 2, 'r3-5': 3, 'r3-6': 3, 'r3-7': 6, 'r3-8': 5, 'r3-9': 6, 'r3-10': 6, 'r3-11': 6,
  'r4-1': 2, 'r4-2': 2, 'r4-3': 3, 'r4-4': 4, 'r4-5': 3, 'r4-6': 5, 'r4-7': 4, 'r4-8': 4, 'r4-9': 4, 'r4-10': 5,
  'r5-1': 3, 'r5-2': 3, 'r5-3': 3, 'r6-1': 3, 'r6-2': 4, 'r6-3': 4, 'r6-4': 5, 'r6-5': 7, 'r6-6': 7, 'r6-7': 7, 'r6-8': 7,
  'r7-1': 5, 'r7-2': 8, 'r7-3': 8, 'r7-4': 8, 'r8-1': 6, 'r8-2': 6, 'r9-1': 6, 'r9-2': 6,
  'code4-2': 2, 'code4-8': 4, 'code5-2': 2,
};

const entries = COURSE_REFERENCE.flatMap((t) => t.entries.map((e) => ({ topic: t.id, e })));
const PLOT_CALL = /\b(hist|plot|boxplot|ggplot|ggscatter)\s*\(|^(p1|figure)\b/m;

beforeAll(async () => {
  r = await startR();
  await r.setwd(WD);
}, 300_000);
afterAll(() => r.close());

describe('R reference examples', () => {
  it.each(entries.map(({ topic, e }) => [`${topic} · ${e.fn}`, e] as const))(
    '%s runs without errors',
    async (_name, e) => {
      for (const pkg of detectPackages(e.example)) {
        if (!(await r.isPackageInstalled(pkg))) expect((await r.installPackage(pkg)).ok, pkg).toBe(true);
      }
      if (await r.fileExists(PNG)) await r.deleteFile(PNG);
      await r.run(`png("${PNG}", width = 700, height = 450)`, { captureGraphics: false });
      const res = await r.run(e.example, { captureGraphics: false });
      await r.run('invisible(graphics.off())', { captureGraphics: false });
      const errors = res.output.filter((c) => c.kind === 'error');
      expect(text(errors), text(res.output)).toBe('');
      expect(res.errored).toBe(false);
      if (PLOT_CALL.test(e.example)) {
        expect(await r.fileExists(PNG), 'expected a plot').toBe(true);
        expect((await r.readFile(PNG)).length).toBeGreaterThan(1000);
      }
    },
    300_000,
  );

  it('backs the notes with real R behaviour', async () => {
    // filter(age != NA) keeps nothing; !is.na(age) is the correct filter.
    const na = await r.evalStrings('local({ library(dplyr); d <- data.frame(age = c(20, NA, 31)); as.character(c(nrow(filter(d, age != NA)), nrow(filter(d, !is.na(age))))) })');
    expect(na).toEqual(['0', '2']);
    // sample() without replacement cannot exceed the vector length.
    const s = await r.run('sample(c(10, 100), size = 10, replace = FALSE)', { captureGraphics: false });
    expect(s.errored).toBe(true);
    expect(text(s.output)).toContain('cannot take a sample larger than the population');
    // With one predictor the standardised slope equals Pearson's r.
    const z = await r.evalString('local({ set.seed(2); x <- rnorm(50); y <- x + rnorm(50); as.character(isTRUE(all.equal(unname(coef(lm(scale(y) ~ scale(x)))[2]), cor(x, y)))) })');
    expect(z).toBe('TRUE');
    // The debugging example returns 2000, not 6.
    const dbg = entries.find(({ e }) => e.fn === 'debugging')!.e.example;
    expect(text((await r.run(dbg, { captureGraphics: false })).output)).toContain('[1] 2000');
  }, 120_000);
});

describe('R reference structure', () => {
  it('links every entry to the new course site with the site\'s own week', () => {
    for (const { e } of entries) {
      expect(e.link).toMatch(/^(book\.html#(r|code)\d+-\d+|week-\d\.html|commands\.html)$/);
      expect(e.he.length).toBeGreaterThan(0);
      expect(e.en.length).toBeGreaterThan(0);
      const anchor = /^book\.html#(.+)$/.exec(e.link)?.[1];
      if (anchor) {
        expect(SITE_WEEKS[anchor], anchor).toBeDefined();
        expect(e.week, `${e.fn} (${anchor})`).toBe(SITE_WEEKS[anchor]);
        expect(anchor.replace(/^r/, '').replace(/^code/, 'code ').replace('-', '.')).toBe(e.unit);
      }
      const week = /^week-(\d)\.html$/.exec(e.link)?.[1];
      if (week) expect(e.week).toBe(Number(week));
      if (e.link === 'commands.html') expect(e.week).toBeUndefined();
    }
  });

  it('searches by function name and description', () => {
    expect(searchReference('filter').map((e) => e.fn)).toContain('filter() / select() / arrange()');
    expect(searchReference('patchwork').length).toBeGreaterThan(0);
    expect(searchReference('').length).toBe(entries.length);
  });
});
