/*
It is just an experiment!

Made with love by Kuki!
*/

const TOOL_ID = 'minecraft', TOOL_NAME = 'ST minecraft a1.1.2_01 mojang dont sue me';
if (typeof tool.registerCleanup !== 'function') return { id: TOOL_ID, name: TOOL_NAME };

function readParts() {
  const ctx = SillyTavern.getContext();
  const vars = ctx?.chatMetadata?.variables;
  if (!vars || (!ctx.chatId && !ctx.groupId)) return { ok: false, msg: 'UNAVAILABLE' };

  const groups = {}, bad = [];
  for (const key of Object.keys(vars)) {
    if (!/^minecraft_part_\d+$/.test(key)) continue;
    const raw = vars[key];
    const nl = typeof raw === 'string' ? raw.indexOf('\n') : -1;
    const h = nl > 0 ? raw.slice(0, nl).split('|') : [];
    const valid = h.length === 6 && h[0] === 'MCPART' && +h[3] >= 1 && +h[3] <= 999 &&
      +h[2] >= 1 && +h[2] <= +h[3] && raw.length - nl - 1 === +h[4];
    if (!valid) { bad.push(key); continue; }
    const g = groups[h[1]] || (groups[h[1]] = { total: +h[3], totalLen: +h[5], parts: {} });
    g.parts[+h[2]] = raw.slice(nl + 1);
  }

  for (const g of Object.values(groups)) {
    const list = [];
    for (let i = 1; i <= g.total; i++) list.push(g.parts[i]);
    if (list.every(p => typeof p === 'string') && list.reduce((n, p) => n + p.length, 0) === g.totalLen) {
      return { ok: true, join: () => list.join('') };
    }
  }

  const lines = Object.values(groups).map(g => {
    const have = Object.keys(g.parts).map(Number).sort((x, y) => x - y);
    const miss = [];
    for (let i = 1; i <= g.total; i++) if (!(i in g.parts)) miss.push(i);
    return '\nINSTALLED: ' + (have.join(', ') || '...') + ' \nMISSING: ' + (miss.join(', ') || '...');
  });

  return {
    ok: false,
    msg: lines.length
      ? 'INCOMPLETE' + lines.join('\n ')
      : 'NOT INSTALLED'
  };
}

const screen = document.createElement('div');
screen.style.cssText = 'position:relative;width:960px;max-width:100%;aspect-ratio:16/9;max-height:80vh;background:#000;overflow:hidden;';
const idle = document.createElement('div');
idle.style.cssText = 'position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:flex-start;gap:10px;padding:12px;box-sizing:border-box;color:#bbb;text-align:center;';
const status = document.createElement('div');
status.style.whiteSpace = 'pre-line';
idle.append(status);
screen.append(idle);

const runBtn = document.createElement('button');
runBtn.className = 'menu_button';
runBtn.textContent = 'Start';
runBtn.style.cssText = 'height:18px;min-height:0;margin:0 4px 0 auto;padding:0 6px;font-size:0.75em;line-height:1;border-radius:3px;flex-shrink:0;';
runBtn.addEventListener('mousedown', (e) => e.stopPropagation());

const wrapper = ui_container[0]?.closest('.wu_tool_injected_wrapper');
const popBtn = wrapper?.querySelector('.wu_popout_tool');
function placeRunBtn() {
  const modal = ui_container[0]?.closest('.wu_popup_window');
  if (modal) {
    const exitBtn = modal.querySelector('.wu_popup_exit');
    if (exitBtn && runBtn.nextSibling !== exitBtn) {
      exitBtn.before(runBtn);
      exitBtn.addEventListener('click', () => setTimeout(placeRunBtn, 0), { once: true });
    }
  } else if (popBtn && runBtn.nextSibling !== popBtn) {
    popBtn.before(runBtn);
  }
}
if (popBtn) popBtn.addEventListener('click', () => setTimeout(placeRunBtn, 0));
placeRunBtn();
setTimeout(placeRunBtn, 0);

let iframe = null;

function check() {
  try {
    const r = readParts();
      status.textContent = r.ok ? 'READY' : r.msg;
    return r;
  } catch (e) {
    console.error('ST MINE LAUNCHER:', e);
    status.textContent = 'ERROR READING VAR.';
    return { ok: false };
  }
}

function stop() {
  if (iframe) { iframe.remove(); iframe = null; }
  idle.style.display = 'flex';
  runBtn.textContent = 'Start';
}

function fail(msg) {
  stop();
  status.textContent = msg;
}

function inject() {
  try {
    const win = iframe && iframe.contentWindow;
    if (!win || win.location.href !== 'about:srcdoc' || win.__mcStarted) return;
    win.__mcStarted = true;
    const frame = win.document.getElementById('game_frame');
    const fitFrame = () => {
      const s = Math.min(1, win.innerWidth / 480, win.innerHeight / 270) || 1;
      frame.style.cssText = s < 1
        ? `width:${100 / s}%;height:${100 / s}%;transform:scale(${s});transform-origin:top left;`
        : 'width:100%;height:100%;';
    };
    fitFrame();
    win.addEventListener('resize', fitFrame);
    const r = readParts();
    if (!r.ok) { fail(r.msg); return; }
    win.eval(r.join());
    iframe.focus();
    win.focus();
    const doc = win.document;
    doc.addEventListener('mousedown', () => {
      win.focus();
      const canvas = doc.querySelector('canvas');
      if (canvas) {
        if (!canvas.hasAttribute('tabindex')) canvas.setAttribute('tabindex', '-1');
        canvas.focus();
      }
    }, true);
  } catch (e) {
    console.error('ST MINE LAUNCHER:', e);
    fail('COULDNT START LAUNCHER: ' + (e && e.message ? e.message : e));
  }
}

runBtn.onclick = (e) => {
  e.stopPropagation();
  if (iframe) {
    if (!confirm('SURE?')) return;
    stop();
    check();
    return;
  }
  if (!check().ok) return;
  if (!ui_container.is(':visible')) wrapper?.querySelector('.wu_tool_toggle')?.click();
  iframe = document.createElement('iframe');
  iframe.id = 'wu_mainu_frame';
  iframe.tabIndex = 0;
  iframe.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;border:0;background:#000;';
  iframe.setAttribute('allowfullscreen', '');
  iframe.addEventListener('load', inject);
  iframe.srcdoc = '<!doctype html><html><head><meta charset="utf-8"></head><body><div id="game_frame"></div></body></html>';
  screen.append(iframe);
  idle.style.display = 'none';
  runBtn.textContent = 'Stop';
};

screen.addEventListener('pointerenter', () => { if (!iframe) check(); });
tool.registerCleanup(() => {
  stop();
  runBtn.remove();
});
ui_container.append(screen);
check();
return { id: TOOL_ID, name: TOOL_NAME };

// =D