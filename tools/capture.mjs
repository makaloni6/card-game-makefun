// Drive desktop Chrome over the DevTools protocol (Node's own WebSocket, nothing to install) to
// play Lantern Ledger with real key presses and clicks, and to take its screenshots.
//
//   node tools/capture.mjs shots [outDir]   – the 4 screenshots from the ?shot= scenes
//   node tools/capture.mjs play  [outDir]   – play a ladder: lose once, win, take a reward, meet the next rival
//   node tools/capture.mjs ladder [outDir]  – on Casual, beat all three rivals and reach the champion screen
//
// It starts serve.ts on a free port, launches headless Chrome with sound muted, records console
// errors and every request that is not to that local server, and exits 1 if there were any.
import { spawn } from 'node:child_process';
import { mkdirSync, statSync, writeFileSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const mode = process.argv[2] ?? 'shots';
const outDir = resolve(process.argv[3] ?? join(root, mode === 'shots' ? 'screenshots' : 'out/play'));
const CHROME = process.env.CHROME_PATH ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const PORT = 8100 + Math.floor(Math.random() * 800);
const DEBUG_PORT = 9300 + Math.floor(Math.random() * 600);
const SHOTS = [
  { name: '1-table.jpg', query: '?shot=table' },
  { name: '2-title.jpg', query: '?shot=title' },
  { name: '3-victory.jpg', query: '?shot=victory' },
  { name: '4-defeat.jpg', query: '?shot=defeat' },
];
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

const children = [];
function cleanup() {
  for (const child of children) child.kill('SIGTERM');
}
process.on('exit', cleanup);

/** Start serve.ts and Chrome, and return a DevTools session on a fresh tab. */
async function launch() {
  children.push(spawn(process.execPath, [join(root, 'serve.ts'), '--port', String(PORT)], { stdio: 'ignore' }));
  const profile = join(root, '.capture-profile');
  rmSync(profile, { recursive: true, force: true });
  children.push(spawn(CHROME, [
    '--headless=new', `--remote-debugging-port=${DEBUG_PORT}`, `--user-data-dir=${profile}`, '--mute-audio',
    '--window-size=1280,800', '--hide-scrollbars', '--no-first-run', '--no-default-browser-check', 'about:blank',
  ], { stdio: 'ignore' }));
  let version = null;
  for (let attempt = 0; attempt < 60 && !version; attempt += 1) {
    await sleep(250);
    try {
      version = await (await fetch(`http://127.0.0.1:${DEBUG_PORT}/json/version`)).json();
    } catch { /* not up yet */ }
  }
  if (!version) throw new Error('Chrome did not start');
  const target = await (await fetch(`http://127.0.0.1:${DEBUG_PORT}/json/new?about:blank`, { method: 'PUT' })).json();
  return connect(target.webSocketDebuggerUrl);
}

/** A tiny DevTools client: send(method, params) and a log of problems seen. */
async function connect(url) {
  const socket = new WebSocket(url);
  await new Promise((done, fail) => { socket.onopen = done; socket.onerror = fail; });
  let nextId = 1;
  const pending = new Map();
  const problems = [];
  const requests = [];
  socket.onmessage = (message) => {
    const data = JSON.parse(message.data);
    if (data.id && pending.has(data.id)) {
      const { done, fail } = pending.get(data.id);
      pending.delete(data.id);
      if (data.error) fail(new Error(data.error.message));
      else done(data.result);
      return;
    }
    if (data.method === 'Runtime.exceptionThrown') problems.push(`exception: ${data.params.exceptionDetails.exception?.description ?? data.params.exceptionDetails.text}`);
    if (data.method === 'Runtime.consoleAPICalled' && (data.params.type === 'error' || data.params.type === 'warning')) {
      problems.push(`console.${data.params.type}: ${data.params.args.map((arg) => arg.value ?? arg.description).join(' ')}`);
    }
    if (data.method === 'Log.entryAdded' && data.params.entry.level === 'error') problems.push(`log: ${data.params.entry.text} ${data.params.entry.url ?? ''}`);
    if (data.method === 'Network.requestWillBeSent') requests.push(data.params.request.url);
  };
  const send = (method, params = {}) => new Promise((done, fail) => {
    const id = nextId++;
    const timer = setTimeout(() => { pending.delete(id); fail(new Error(`${method} timed out`)); }, 20000);
    pending.set(id, { done: (value) => { clearTimeout(timer); done(value); }, fail: (error) => { clearTimeout(timer); fail(error); } });
    if (process.env.CAPTURE_DEBUG) console.log(`→ ${method}`);
    socket.send(JSON.stringify({ id, method, params }));
  });
  await send('Runtime.enable');
  await send('Log.enable');
  await send('Network.enable');
  await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
  return { send, problems, requests, close: () => socket.close() };
}

async function navigate(session, query) {
  await session.send('Page.navigate', { url: `http://127.0.0.1:${PORT}/${query}` });
  await sleep(600);
}

/** Evaluate an expression in the page and return its value. */
async function evaluate(session, expression) {
  const result = await session.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description ?? 'evaluate failed');
  return result.result.value;
}

/** Save a JPEG of the page, lowering quality until it fits under 256 KiB. */
async function screenshot(session, path) {
  for (const quality of [88, 82, 76, 70, 62, 54]) {
    const { data } = await session.send('Page.captureScreenshot', { format: 'jpeg', quality, captureBeyondViewport: false });
    const bytes = Buffer.from(data, 'base64');
    if (bytes.length < 250 * 1024) {
      writeFileSync(path, bytes);
      return { quality, bytes: bytes.length };
    }
  }
  throw new Error(`screenshot ${path} will not fit 256 KiB`);
}

const KEYS = {
  Enter: { key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, text: '\r' },
  Escape: { key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 },
  ArrowRight: { key: 'ArrowRight', code: 'ArrowRight', windowsVirtualKeyCode: 39 },
};
/** Press a key the way a keyboard does (down, then up). */
async function press(session, key) {
  const spec = KEYS[key] ?? { key, code: /\d/.test(key) ? `Digit${key}` : `Key${key.toUpperCase()}`, windowsVirtualKeyCode: key.toUpperCase().charCodeAt(0), text: key };
  await session.send('Input.dispatchKeyEvent', { type: 'keyDown', ...spec });
  await session.send('Input.dispatchKeyEvent', { type: 'keyUp', ...spec, text: undefined });
  await sleep(120);
}

/** Click the centre of the element matching `selector` with the mouse. */
async function click(session, selector) {
  const box = await evaluate(session, `(() => { const r = document.querySelector(${JSON.stringify(selector)})?.getBoundingClientRect(); return r && { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`);
  if (!box) throw new Error(`nothing to click at ${selector}`);
  for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) {
    await session.send('Input.dispatchMouseEvent', { type, x: box.x, y: box.y, button: 'left', clickCount: 1 });
  }
  await sleep(150);
}

const state = (session) => evaluate(session, `(() => { const a = window.__ledger.app; const m = a.match; return { screen: a.screen, phase: m?.phase, turn: m?.turn, rival: m?.opponent.name, opponentIndex: m?.opponentIndex, busy: a.ui.busy, hand: m?.player.hand.length, life: m?.player.life, rivalLife: m?.enemy.life, winner: m?.result?.winner, deck: a.run?.deckIds.length }; })()`);

/** Wait until the page reports the condition. */
async function waitFor(session, test, label, timeout = 30000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    const current = await state(session);
    if (test(current)) return current;
    await sleep(200);
  }
  throw new Error(`timed out waiting for ${label}`);
}

/** Play the player's turn with keys: the autopilot (sharp or careless) picks, a digit selects, the same digit plays. */
async function playTurnWithKeys(session, style) {
  for (let step = 0; step < 8; step += 1) {
    const index = await evaluate(session, `import('./src/ai/autopilot.js').then(({ chooseAutopilotPlay }) => { const m = window.__ledger.app.match; if (m.phase !== 'player') return -1; const c = chooseAutopilotPlay(m, ${JSON.stringify(style)}); return c ? m.player.hand.indexOf(c) : -1; })`);
    if (index < 0) break;
    await press(session, String(index + 1));
    await press(session, String(index + 1));
    await sleep(500);
    const current = await state(session);
    if (current.phase !== 'player') return;
  }
}

async function playDuel(session, style, log, shotPrefix) {
  let shotTaken = false;
  for (let turn = 0; turn < 40; turn += 1) {
    const current = await waitFor(session, (s) => (s.phase === 'player' && !s.busy) || s.screen === 'result', 'player turn');
    if (current.screen === 'result') return current;
    await playTurnWithKeys(session, style);
    if (!shotTaken && current.turn >= 2) {
      await screenshot(session, join(outDir, `${shotPrefix}-table.jpg`));
      shotTaken = true;
    }
    const after = await state(session);
    if (after.phase === 'player') {
      if (turn % 2 === 0) await press(session, 'e');
      else await click(session, '.end-turn');
    }
    await sleep(300);
  }
  throw new Error('duel did not end');
}

async function runShots(session) {
  mkdirSync(outDir, { recursive: true });
  for (const shot of SHOTS) {
    await navigate(session, shot.query);
    await sleep(2600);
    const info = await screenshot(session, join(outDir, shot.name));
    console.log(`${shot.name}: ${info.bytes} bytes (q${info.quality})`);
  }
}

async function runPlay(session, log) {
  mkdirSync(outDir, { recursive: true });
  await navigate(session, '');
  await evaluate(session, 'localStorage.clear(), true');
  await navigate(session, '');
  await screenshot(session, join(outDir, '00-title.jpg'));
  await press(session, 'h');
  await screenshot(session, join(outDir, '01-help.jpg'));
  await press(session, 'Escape');
  await press(session, 'Enter');
  let current = await waitFor(session, (s) => s.screen === 'table', 'table');
  log(`started: vs ${current.rival}, hand ${current.hand}`);
  // 1) A careless duel: never guards, should lose and reach the defeat screen.
  current = await playDuel(session, 'careless', log, '02-careless');
  log(`careless duel ended: winner ${current.winner}, turn ${current.turn}, life ${current.life} vs ${current.rivalLife}`);
  if (current.winner !== 'enemy') throw new Error('expected the careless duel to be lost');
  await sleep(1500);
  await screenshot(session, join(outDir, '03-defeat.jpg'));
  await press(session, 'Enter');
  current = await waitFor(session, (s) => s.screen === 'table' && s.turn === 1, 'rematch');
  log(`rematch started vs ${current.rival}`);
  // 2) Sharp duels until a win (each loss uses the rematch button).
  for (let attempt = 0; attempt < 6; attempt += 1) {
    current = await playDuel(session, 'sharp', log, `04-sharp-${attempt}`);
    log(`sharp duel ${attempt + 1}: winner ${current.winner}, turn ${current.turn}, life ${current.life} vs ${current.rivalLife}`);
    await sleep(1500);
    if (current.winner === 'player') break;
    await click(session, '[data-action="retry"]');
    await waitFor(session, (s) => s.screen === 'table' && s.turn === 1, 'rematch');
  }
  if (current.winner !== 'player') throw new Error('never won');
  await screenshot(session, join(outDir, '05-victory.jpg'));
  await press(session, '2');
  await press(session, 'Enter');
  current = await waitFor(session, (s) => s.screen === 'table' && s.opponentIndex === 1, 'next rival');
  log(`next rival: ${current.rival}, deck now ${current.deck} cards`);
  await sleep(900);
  await screenshot(session, join(outDir, '06-next-rival.jpg'));
  // 3) Back to the title with the saved progress.
  await navigate(session, '');
  await screenshot(session, join(outDir, '07-title-progress.jpg'));
  const saved = await evaluate(session, 'localStorage.getItem("lantern-ledger/v1")');
  log(`saved progress: ${saved}`);
}

/** Climb the whole ladder on Casual: beat all three rivals (rematching after a loss) and reach the champion screen. */
async function runLadder(session, log) {
  mkdirSync(outDir, { recursive: true });
  await navigate(session, '');
  await evaluate(session, 'localStorage.clear(), true');
  await navigate(session, '');
  await click(session, '[data-key="casual"]');
  await press(session, 'Enter');
  for (let rival = 0; rival < 3; rival += 1) {
    let current = await waitFor(session, (s) => s.screen === 'table' && s.opponentIndex === rival, `rival ${rival + 1}`);
    log(`rival ${rival + 1}: ${current.rival}`);
    for (let attempt = 0; attempt < 10; attempt += 1) {
      current = await playDuel(session, 'sharp', log, `ladder-${rival}-${attempt}`);
      log(`  duel ${attempt + 1}: winner ${current.winner}, turn ${current.turn}, life ${current.life} vs ${current.rivalLife}`);
      await sleep(1500);
      if (current.winner === 'player') break;
      await press(session, 'Enter');
      await waitFor(session, (s) => s.screen === 'table' && s.turn === 1, 'rematch');
    }
    if (current.winner !== 'player') throw new Error(`could not beat rival ${rival + 1}`);
    await screenshot(session, join(outDir, `ladder-${rival}-won.jpg`));
    if (rival < 2) {
      await press(session, '1');
      await press(session, 'Enter');
    }
  }
  const champion = await evaluate(session, 'document.querySelector(".result-word")?.textContent');
  log(`final screen says: ${champion}`);
  await press(session, 'Enter');
  await waitFor(session, (s) => s.screen === 'title', 'title after the ladder');
  await sleep(800);
  await screenshot(session, join(outDir, 'ladder-title-after.jpg'));
  log(`saved progress: ${await evaluate(session, 'localStorage.getItem("lantern-ledger/v1")')}`);
}

const session = await launch();
const lines = [];
const log = (line) => { lines.push(line); console.log(line); };
try {
  if (mode === 'play') await runPlay(session, log);
  else if (mode === 'ladder') await runLadder(session, log);
  else await runShots(session);
} finally {
  const foreign = session.requests.filter((url) => !url.startsWith(`http://127.0.0.1:${PORT}/`) && !url.startsWith('data:'));
  console.log(`requests: ${session.requests.length} total, ${foreign.length} not to the local server${foreign.length ? `: ${foreign.join(', ')}` : ''}`);
  console.log(`console errors/warnings and exceptions: ${session.problems.length}${session.problems.length ? `\n  ${session.problems.join('\n  ')}` : ''}`);
  session.close();
  cleanup();
  if (foreign.length || session.problems.length) process.exitCode = 1;
}
if (mode === 'shots') {
  for (const shot of SHOTS) {
    const size = statSync(join(outDir, shot.name)).size;
    if (size > 256 * 1024) { console.log(`${shot.name} is over 256 KiB`); process.exitCode = 1; }
  }
}
process.exit();
