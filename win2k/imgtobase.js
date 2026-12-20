/*
this is just an experiment!
made with <3 by kuki
*/

const TOOL_ID = 'win2k_img';
const TOOL_NAME = 'WINDOWS 2000';
const VAR_NAME = 'vt_CFA540A';

if (typeof tool.registerCleanup !== 'function') return { id: TOOL_ID, name: TOOL_NAME };

const ctx = () => SillyTavern.getContext();
const notify = (type, msg) => window.toastr?.[type]?.(msg);
const fmtMB = (n) => (n / 1048576).toFixed(1) + ' MB';

const chatVars = (c) => {
  if (!c.chatMetadata) c.chatMetadata = {};
  if (!c.chatMetadata.variables || typeof c.chatMetadata.variables !== 'object') {
    c.chatMetadata.variables = {};
  }
  return c.chatMetadata.variables;
};

const ALPHA = (() => {
  const a = [];
  for (let c = 33; c <= 126; c++) if (c !== 34 && c !== 60 && c !== 92) a.push(c);
  return Uint8Array.from(a);
})();

const CHUNK = 1 << 22;

const makeEncoder = () => {
  const dec = new TextDecoder();
  const parts = [];
  let buf = new Uint8Array(CHUNK);
  let p = 0, b = 0, n = 0;

  const flush = () => {
    if (p) {
      parts.push(dec.decode(buf.subarray(0, p)));
      p = 0;
    }
  };

  return {
    push(bytes) {
      for (let i = 0; i < bytes.length; i++) {
        b |= bytes[i] << n;
        n += 8;
        if (n > 13) {
          let v = b & 8191;
          if (v > 88) {
            b >>>= 13;
            n -= 13;
          } else {
            v = b & 16383;
            b >>>= 14;
            n -= 14;
          }
          buf[p++] = ALPHA[v % 91];
          buf[p++] = ALPHA[(v / 91) | 0];
          if (p >= CHUNK - 2) flush();
        }
      }
    },
    finish() {
      if (n) {
        buf[p++] = ALPHA[b % 91];
        if (n > 7 || b > 90) buf[p++] = ALPHA[(b / 91) | 0];
      }
      flush();
      return parts;
    }
  };
};

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
    t[i] = c >>> 0;
  }
  return t;
})();

const crcUpdate = (crc, bytes) => {
  for (let i = 0; i < bytes.length; i++) crc = CRC_TABLE[(crc ^ bytes[i]) & 255] ^ (crc >>> 8);
  return crc;
};

const $ui = $('<div style="display:flex;flex-direction:column;gap:6px;padding:6px;"></div>');
const $status = $('<div></div>');
const $progress = $('<div style="opacity:.8;"></div>');
const $row = $('<div style="display:flex;gap:6px;flex-wrap:wrap;"></div>');
const $import = $('<div class="menu_button">IMPORT IMG</div>');
const $cancel = $('<div class="menu_button" style="display:none;">Cancel</div>');
const $remove = $('<div class="menu_button">REMOVE IMG</div>');
const $file = $('<input type="file" accept=".img,.gz,.bin" style="display:none;">');

$row.append($import, $cancel, $remove);
$ui.append($status, $progress, $row, $file);
ui_container.append($ui);

let busy = false;
let cancelled = false;

const readInfo = () => {
  const v = chatVars(ctx())[VAR_NAME];
  if (v === undefined) return null;
  const m = Array.isArray(v) && typeof v[0] === 'string' && v[0].match(/^W2KIMG\|(\d+)\|(\d+)\|([0-9a-f]{8})$/);
  if (!m) return { invalid: true };
  return { gz: Number(m[1]), raw: Number(m[2]), crc: m[3], chars: v.slice(1).reduce((s, x) => s + x.length, 0) };
};

const refreshStatus = () => {
  const info = readInfo();
  if (!info) $status.text(`NO IMAGE STORED IN ${VAR_NAME}`);
  else if (info.invalid) $status.text(`${VAR_NAME} HAS NO VALID OS DATA`);
};

// ---------- import ----------
const importImage = async (file) => {
  const startCtx = ctx();
  const chatKey = startCtx.chatId || startCtx.groupId;
  if (!chatKey) {
    notify('error', '?CHAT  ERROR');
    return;
  }

  const isGz = file.name.toLowerCase().endsWith('.gz');
  let rawLen = file.size;

  if (isGz) {
    const head = new Uint8Array(await file.slice(0, 2).arrayBuffer());
    if (head[0] !== 0x1f || head[1] !== 0x8b) {
      notify('error', '?INVALID FILE  ERROR');
      return;
    }
    rawLen = new DataView(await file.slice(-4).arrayBuffer()).getUint32(0, true);
  } else if (typeof CompressionStream === 'undefined') {
    notify('error', '?COMPRESSIONSTREAM  ERROR');
    return;
  }

  busy = true;
  cancelled = false;
  $cancel.show();

  let readBytes = 0;
  let lastUi = 0;
  let sizeInfo = '';
  const label = isGz ? 'Encoding' : 'Compressing + encoding';

  try {
    const counted = file.stream().pipeThrough(new TransformStream({
      transform(chunk, controller) {
        readBytes += chunk.byteLength;
        controller.enqueue(chunk);
      }
    }));
    const gzStream = isGz ? counted : counted.pipeThrough(new CompressionStream('gzip'));
    const reader = gzStream.getReader();

    const enc = makeEncoder();
    let crc = 0xFFFFFFFF;
    let gzLen = 0;

    while (true) {
      if (cancelled) {
        await reader.cancel();
        throw new Error('BREAK');
      }
      const { done, value } = await reader.read();
      if (done) break;
      gzLen += value.length;
      crc = crcUpdate(crc, value);
      enc.push(value);

      const now = performance.now();
      if (now - lastUi > 250) {
        lastUi = now;
        const pct = Math.min(100, (readBytes / file.size) * 100).toFixed(1);
        $progress.text(`${label}: ${fmtMB(readBytes)} / ${fmtMB(file.size)} (${pct}%)`);
      }
    }

    if (isGz && gzLen !== file.size) throw new Error('GZIP SIZE MISMATCH.');

    $progress.text('SAVING');
    const parts = enc.finish();
    const crcHex = ((crc ^ 0xFFFFFFFF) >>> 0).toString(16).padStart(8, '0');
    const payload = [`W2KIMG|${gzLen}|${rawLen}|${crcHex}`, ...parts];
    sizeInfo = ` (gzip ${fmtMB(gzLen)}, ${parts.length} chunks)`;
    const c = ctx();
    if ((c.chatId || c.groupId) !== chatKey) throw new Error('CHAT CHANGED WHILE IMPORTING');

    const vars = chatVars(c);
    const prev = vars[VAR_NAME];
    vars[VAR_NAME] = payload;
    try {
      await c.saveMetadata();
    } catch (e) {
      if (prev === undefined) delete vars[VAR_NAME];
      else vars[VAR_NAME] = prev;
      throw e;
    }

    notify('success', `IMG SAVED ${fmtMB(gzLen)}`);
  } catch (e) {
    if (cancelled) notify('error', '?BREAK ERROR.');
    else {
      console.error('WIN2K IMPORT:', e, sizeInfo);
      notify('error', `?IMPORT ${e.message}${sizeInfo}  ERROR`);
    }
  } finally {
    busy = false;
    cancelled = false;
    $cancel.hide();
    $progress.text(sizeInfo);
    refreshStatus();
  }
};

$import.on('click', () => {
  if (!busy) $file.val('').trigger('click');
});

$file.on('change', async (e) => {
  const file = e.target.files?.[0];
  $file.val('');
  if (file && !busy) await importImage(file);
});

$cancel.on('click', () => {
  if (busy) cancelled = true;
});

$remove.on('click', async () => {
  if (busy) return;
  const c = ctx();
  const vars = chatVars(c);
  if (vars[VAR_NAME] === undefined) {
    notify('error', '?NULL IMAGE  ERROR');
    return;
  }
  if (!confirm('CONFIRM TO DELETE IMG')) return;
  delete vars[VAR_NAME];
  try {
    await c.saveMetadata();
    notify('success', 'OK');
  } catch (e) {
    notify('error', `?SAVE ${e.message} ERROR`);
  }
  refreshStatus();
});

tool.registerCleanup(() => {
  cancelled = true;
  $file.remove();
});

refreshStatus();

return { id: TOOL_ID, name: TOOL_NAME };