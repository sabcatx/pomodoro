import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { _electron as electron } from 'playwright-core';

const executablePath = process.env.POMODORO_EXE || undefined;
const userData = fs.mkdtempSync(path.join(os.tmpdir(), 'pomodoro-e2e-'));

console.log(`[e2e] userData: ${userData}`);
if (executablePath) console.log(`[e2e] testing packaged exe: ${executablePath}`);

async function launch() {
  const args = executablePath ? [] : ['.'];
  return electron.launch({
    executablePath,
    args,
    env: { ...process.env, POMODORO_USER_DATA: userData },
  });
}

async function run() {
  let app = await launch();
  try {
    const win = await app.firstWindow();
    await win.waitForSelector('[data-testid="timer-clock"]', { timeout: 15000 });

    // 1. Native window properties: non-minimizable, no minimize button in UI
    const initialNative = await app.evaluate(({ BrowserWindow }) => {
      const w = BrowserWindow.getAllWindows()[0];
      return {
        minimizable: w.isMinimizable(),
        alwaysOnTop: w.isAlwaysOnTop(),
        minimized: w.isMinimized(),
      };
    });
    assert.equal(initialNative.minimizable, false, 'Window must be non-minimizable');
    assert.equal(initialNative.minimized, false, 'Window must start visible');
    const minBtnCount = await win.locator('button[aria-label*="minimize" i]').count();
    assert.equal(minBtnCount, 0, 'Must not render a minimize button');
    console.log('[e2e] PASS: non-minimizable native config & no minimize button');

    // 2. Always-on-top toggle via pin button
    await win.click('[data-testid="pin-button"]');
    await win.waitForTimeout(250);
    const aotOn = await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].isAlwaysOnTop());
    assert.equal(aotOn, true, 'Always on Top should be enabled after clicking pin');

    // 3. Minimize guard: programmatic minimize should be restored
    const afterMinimize = await app.evaluate(async ({ BrowserWindow }) => {
      const w = BrowserWindow.getAllWindows()[0];
      w.minimize();
      await new Promise((r) => setTimeout(r, 300));
      return w.isMinimized();
    });
    assert.equal(afterMinimize, false, 'Minimize guard must restore the window');
    console.log('[e2e] PASS: always-on-top toggle & minimize guard');

    // 4. Timer start/pause/mode switch
    const beforeClock = await win.textContent('[data-testid="timer-clock"]');
    await win.click('[data-testid="timer-toggle"]');
    await win.waitForTimeout(1300);
    const runningClock = await win.textContent('[data-testid="timer-clock"]');
    assert.notEqual(runningClock, beforeClock, 'Timer should count down');
    await win.click('[data-testid="timer-toggle"]');
    console.log(`[e2e] PASS: timer countdown (${beforeClock} -> ${runningClock})`);

    // 5. Tasks CRUD
    await win.fill('[data-testid="task-input"]', 'Finish Pomodoro E2E');
    await win.click('[data-testid="task-add"]');
    await win.waitForSelector('[data-testid="task-item"]');
    const counts = await win.textContent('[data-testid="task-counts"]');
    assert.match(counts ?? '', /1 left/);
    console.log('[e2e] PASS: task creation');

    // 6. Close button exits the application cleanly (not minimize/hide)
    const exitPromise = new Promise((resolve) => app.process().once('exit', (code) => resolve(code)));
    await win.click('[data-testid="close-button"]');
    const exitCode = await Promise.race([
      exitPromise,
      new Promise((_, reject) => setTimeout(() => reject(new Error('App did not exit on close')), 8000)),
    ]);
    console.log(`[e2e] PASS: close terminated process (code ${exitCode})`);
  } finally {
    try {
      await app.close();
    } catch {
      /* already exited */
    }
  }

  // 7. Persistence across restart: Always on Top & Task should still be there
  app = await launch();
  try {
    const win = await app.firstWindow();
    await win.waitForSelector('[data-testid="task-item"]', { timeout: 15000 });
    const aotAfter = await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].isAlwaysOnTop());
    assert.equal(aotAfter, true, 'Always on Top setting must persist across restart');
    const taskText = await win.locator('[data-testid="task-item"]').first().textContent();
    assert.match(taskText ?? '', /Finish Pomodoro E2E/, 'Task must persist across restart');
    console.log('[e2e] PASS: state persisted across restart');
  } finally {
    await app.close();
    fs.rmSync(userData, { recursive: true, force: true });
  }
}

run().catch((err) => {
  console.error('[e2e] FAILED:', err);
  process.exit(1);
});
