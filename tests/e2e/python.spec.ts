import { test, expect, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { bootApp, loadScript, runAll, runConsole } from './helpers';

/** Switch to Python, accept the first-run download and wait for the real Pyodide engine. */
async function bootPython(page: Page) {
  await bootApp(page);
  await page.getByTestId('lang-switch-python').click();
  const firstRun = page.locator('[data-testid="first-run"][data-lang="python"]');
  const status = page.getByTestId('runtime-status');
  await expect(status).toHaveAttribute('data-lang', 'python');
  if (await firstRun.isVisible()) await page.getByTestId('first-run-start').click();
  await expect(status).toHaveAttribute('data-status', 'ready', { timeout: 240_000 });
}

test.describe.configure({ mode: 'serial' });

test.describe('Python mode (real Pyodide)', () => {
  test('switch, console semantics, script run with a plot, environment and data viewer', async ({ page }) => {
    test.setTimeout(420_000);
    await bootPython(page);
    expect(await page.evaluate(() => crossOriginIsolated)).toBe(true);
    await expect(page.getByTestId('runtime-status')).toHaveAttribute('title', /Pyodide 0\.29\.5 · Python 3\.13/);

    // Console: printed output plus the value of the last expression.
    const hello = await runConsole(page, 'x = 21; print("hello"); x * 2');
    await expect(hello).toHaveAttribute('data-status', 'done');
    await expect(hello.getByTestId('exec-output')).toHaveText(/hello\s*42/);

    // A shell command explains what to use instead of failing silently.
    const shell = await runConsole(page, '!ls');
    await expect(shell).toHaveAttribute('data-status', 'error');
    await expect(shell.getByTestId('exec-output')).toContainText('os.listdir()');

    // Week 3 published solution: pandas, numpy and a histogram.
    await loadScript(page, 'week3', readFileSync('tests/fixtures/py/week3.py', 'utf8'));
    const exec = await runAll(page);
    await expect(exec).toHaveAttribute('data-status', 'done');
    await expect(exec.getByTestId('exec-output')).toContainText('count');
    await expect(exec.locator('img')).toHaveCount(1);

    // Environment panel lists the DataFrame; the viewer pages it from Python.
    const df = page.locator('[data-testid="env-object"][data-name="df"]');
    await expect(df).toBeVisible();
    await expect(df).toContainText('100 × 6');
    await df.locator('button').nth(1).click();
    await expect(page.getByTestId('data-viewer')).toBeVisible();
    await expect(page.getByTestId('data-viewer')).toContainText('100 שורות × 6 עמודות');
    await page.getByTestId('df-filter').fill('female');
    await expect(page.getByTestId('df-row').first()).toContainText('female', { timeout: 20_000 });
    await page.getByTestId('df-close').click();

    // Files written by to_csv() appear in the Files panel.
    await page.getByTestId('side-tab-files').click();
    await expect(page.locator('[data-testid="vfs-file"][data-name="data.csv"]')).toBeVisible();
  });

  test('stop interrupts running Python code and keeps the session', async ({ page }) => {
    test.setTimeout(300_000);
    await bootPython(page);
    await runConsole(page, 'kept = 5');
    await page.getByTestId('console-input').fill('while True: pass');
    await page.getByTestId('console-input').press('Enter');
    await expect(page.getByTestId('runtime-status')).toHaveAttribute('data-status', 'busy');
    await page.getByTestId('stop-button').click();
    const exec = page.getByTestId('execution').last();
    await expect(exec).toHaveAttribute('data-status', /error|interrupted/, { timeout: 30_000 });
    await expect(exec.getByTestId('exec-output')).toContainText('KeyboardInterrupt');
    const after = await runConsole(page, 'kept + 1');
    await expect(after.getByTestId('exec-output')).toHaveText('6');
  });

  test('the command reference follows the language switch', async ({ page }) => {
    test.setTimeout(300_000);
    await bootPython(page);
    await page.evaluate(() => (globalThis as unknown as { __rpad: { setSetting: (k: string, v: boolean) => Promise<void> } }).__rpad.setSetting('showReference', true));
    const panel = page.getByTestId('reference-panel');
    await expect(panel).toHaveAttribute('data-lang', 'python');
    await page.getByTestId('reference-search').fill('regplot');
    await expect(panel).toContainText('sns.regplot()');
    await expect(panel.locator('a[href*="general-code-course-psy-tau/book.html#py5-5"]')).toHaveCount(0); // collapsed entry
    await panel.getByText('sns.regplot()').click();
    await expect(panel.locator('a[href="https://nitzanshahar.github.io/general-code-course-psy-tau/book.html#py5-5"]')).toBeVisible();

    // Back to R: the R reference and the R session are untouched.
    await page.getByTestId('lang-switch-r').click();
    await expect(page.getByTestId('runtime-status')).toHaveAttribute('data-lang', 'r');
    await expect(page.getByTestId('runtime-status')).toHaveAttribute('data-status', 'ready', { timeout: 120_000 });
    await expect(panel).toHaveAttribute('data-lang', 'r');
    await page.getByTestId('reference-search').fill('patchwork');
    await panel.getByText('patchwork / plot_annotation() / ggsave()').click();
    await expect(panel.locator('a[href="https://nitzanshahar.github.io/general-code-course-psy-tau/book.html#r6-8"]')).toBeVisible();
    const r = await runConsole(page, '1 + 1');
    await expect(r.getByTestId('exec-output')).toContainText('[1] 2');
  });
});
