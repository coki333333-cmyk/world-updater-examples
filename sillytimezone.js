const TOOL_ID = "sillyTimeZone";
const TOOL_NAME = "sillyTimeZone";
//start1
const BAYER=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5],
      CLOUD_COLORS=["#76aac9","#a5d1e8","#d6effa","#fff"],
      F=Math.floor;

const hash=(x,y)=>{const n=Math.sin(x*127.1+y*311.7)*43758.5453;return n-F(n)};

const noise=(x,y)=>{
    const ix=F(x),iy=F(y),fx=x-ix,fy=y-iy,ux=fx*fx*(3-2*fx),uy=fy*fy*(3-2*fy),
          a=hash(ix,iy),b=hash(ix+1,iy),c=hash(ix,iy+1),d=hash(ix+1,iy+1);
    return a+(b-a)*ux+(c-a)*uy+(a-b-c+d)*ux*uy;
};

const blob=(u,v,a,b,c,e)=>Math.exp(-((u-a)**2/c+(v-b)**2/e));

function cloudDensity(u,v,t){
    const w3=.16*(1-t*.65),
          wu=u+(noise(u*3+1.2,v*3+3.4)-.5)*.25,
          wv=v+(noise(u*3+5.6,v*3+7.8)-.5)*.25,
          u2=(wu*.8-wv*.6)*2.05+5.2,v2=(wu*.6+wv*.8)*2.05+1.3,
          u3=(u2*.8-v2*.6)*2.05+9.1,v3=(u2*.6+v2*.8)*2.05+4.7,
          h=blob(u,v,3.51,13.48,.065,.26);
    let d=(noise(wu,wv)*.56+noise(u2,v2)*.28+noise(u3,v3)*w3)/(.56+.28+w3);
    d-=.045*blob(u,v,4.46,21.65,.035,.18);
    d-=.03*blob(u,v,4.7,19.65,.03,.25);
    return d<.6?d+(.6-d)*h:d;
}

function makeCloudBackground(){
    const W=160,H=200,
          canvas=Object.assign(document.createElement('canvas'),{width:W,height:H}),
          ctx=canvas.getContext('2d'),
          D=new Float32Array(W*H),M=new Uint8Array(W*H),
          at=(x,y)=>{const t=y/H,z=1/(1.15-t*.78);return[((x/W)-.5)*Math.min(z,2.08)*3.8+4.2,z*9.5+1.5,t,.545-t*.025]},
          nb=(x,y)=>x<0||y<0||x>=W||y>=H||M[y*W+x];

    for(let y=0;y<H;y++)for(let x=0;x<W;x++){
        const i=y*W+x,[u,v,t,th]=at(x,y);
        M[i]=(D[i]=cloudDensity(u,v,t))>th;
    }

    for(let y=0;y<H;y++)for(let x=0;x<W;x++){
        const i=y*W+x,[u,v,t,th]=at(x,y);
        let c=`rgb(${[112+112*t,188+67*t,232+23*t].map(Math.round)})`;
        if(M[i]&&nb(x-1,y)+nb(x+1,y)+nb(x,y-1)+nb(x,y+1)>1){
            const s=noise(u,v)-noise(u,v-(.06+.18*(1-t))),
                  sh=Math.min(.56+(s>0?s*1.1:s*2.6)+(D[i]-th)*.35-t*.28,.92-t*.52);
            c=CLOUD_COLORS[Math.max(0,Math.min(3,F((sh+(BAYER[(y&3)*4+(x&3)]/16-.5)*.22)*4)))];
        }
        ctx.fillStyle=c;
        ctx.fillRect(x,y,1,1);
    }
    return canvas.toDataURL();
}

//end1

const fbtime = '2000-01-01T08:00:00Z'; // fallback time
 // LC = locales
const LC = [
    'en-US',
    'en-GB',
    'sv-SE',
    'pt-BR', // im here!
    'es-ES',
    'fr-FR',
    'de-DE',
    'ru-RU',
    'ja-JP',
    'zh-CN'
];

const DEF_LOC = LC[0];
const SETT = [
    ['Sec per msg', 15],
    ['Chars', 250],
    ['Extra Sec', 1]
];

const root = ui_container[0];
const q = s => root.querySelector(s);
const qa = s => root.querySelectorAll(s);

const UN = [
    { label: 'Years', sec: 31536000 },
    { label: 'Months', sec: 2592000 },
    { label: 'Days', sec: 86400 },
    { label: 'Hours', sec: 3600 },
    { label: 'Minutes', sec: 60 },
    { label: 'Seconds', sec: 1 }
];

function safeNum(val, defaultVal) {
    const num = Number(val);
    return isNaN(num) ? defaultVal : num;
}

const parseDate = v => { const d = new Date(v || fbtime); return isNaN(d) ? new Date(fbtime) : d; };
const toISO = d => d.toISOString().replace(/\.\d{3}Z$/, 'Z');

function getSett(data) {
    const s = Array.isArray(data.sett) ? data.sett : [];
    return SETT.map(([, def], i) => safeNum(s[i], def));
}

function formatTime(date, loc) {
    const opts = {
        timeZone: 'UTC',
        year: 'numeric', month: '2-digit', day: '2-digit',
        hour: '2-digit', minute: '2-digit', second: '2-digit'
    };
    try {
        return date.toLocaleString(loc, opts);
    } catch (e) {
        return date.toLocaleString(DEF_LOC, opts);
    }
}

function secondsToUnit(totalSec) {
    const s = safeNum(totalSec, 0);
    if (s === 0) return { val: 0, unit: 60 };
    for (const u of UN) {
        if (s % u.sec === 0) return { val: s / u.sec, unit: u.sec };
    }
    return { val: s, unit: 1 };
}

function getSTCtx() {
    return (window.SillyTavern && SillyTavern.getContext) ? SillyTavern.getContext() : context;
}

function readTimeData() {
    const ctx = getSTCtx();
    const raw = ctx?.chatMetadata?.variables?.timeData;
    let data = {};
    if (typeof raw === 'string') {
        try { data = JSON.parse(raw) || {}; } catch (e) {}
    } else if (raw && typeof raw === 'object') {
        data = { ...raw };
    }
    return data;
}

function saveTimeData(data) {
    const ctx = getSTCtx();
    if (!ctx) return;
    if (!ctx.chatMetadata) ctx.chatMetadata = {};
    if (!ctx.chatMetadata.variables || typeof ctx.chatMetadata.variables !== 'object') {
        ctx.chatMetadata.variables = {};
    }

    const vars = ctx.chatMetadata.variables;
    const wasString = typeof vars.timeData === 'string' || vars.timeData === undefined;
    const [secPerMsg, charsPerChunk, extraSec] = getSett(data);

    const startMs = parseDate(data.start).getTime();

    const messageSeconds = (ctx.chat || []).reduce((sum, msg) => {
        if (msg.is_system || !msg.mes) return sum;
        const chunks = charsPerChunk > 0 ? Math.floor(msg.mes.length / charsPerChunk) : 0;
        return sum + secPerMsg + chunks * extraSec;
    }, 0);

    const skipSeconds = (Array.isArray(data.skip) ? data.skip : [])
        .reduce((sum, v) => sum + safeNum(v, 0), 0);

    const nowDate = new Date(startMs + (messageSeconds + skipSeconds) * 1000);

    const startVal = data.start ?? fbtime;
    delete data.start;
    data.now = toISO(nowDate);
    data.start = startVal;

    vars.timeData = wasString ? JSON.stringify(data) : data;
    vars.timeShow = formatTime(nowDate, data.loc || DEF_LOC);

    if (typeof ctx.saveMetadata === 'function') ctx.saveMetadata();
    updateClock();
}

function updateClock() {
    const clock = q('.wu-stz-clock');
    if (!clock) return;

    const data = readTimeData();
    const date = parseDate(data.now || data.start);

    const hh = date.getUTCHours() % 12;
    const mm = date.getUTCMinutes();
    const ss = date.getUTCSeconds();
    const rotate = deg => `translateX(-50%) rotate(${deg}deg)`;

    q('.wu-stz-hr').style.transform = rotate(30 * hh + mm / 2);
    q('.wu-stz-min').style.transform = rotate(6 * mm + ss / 10);
    q('.wu-stz-sec').style.transform = rotate(6 * ss);

    const text = formatTime(date, data.loc || DEF_LOC);
    clock.title = text;
    q('.wu-stz-full').textContent = text;
}

function skipRow(sec) {
    const { val, unit } = secondsToUnit(sec);
    const opts = UN.map(u => `<option value="${u.sec}" ${u.sec === unit ? 'selected' : ''}>${u.label}</option>`).join('');
    return `<div class="wu-stz-row">
        <input type="number" class="wu-stz-skip-val" value="${val}">
        <select class="wu-stz-skip-unit">${opts}</select>
        <button type="button" class="wu-stz-skip-del">✕</button>
    </div>`;
}

function populateOptionsUI() {
    const data = readTimeData();
    const sett = getSett(data);

    qa('.wu-stz-sett').forEach((el, i) => el.value = sett[i]);
    q('.wu-stz-opt-loc').value = data.loc || DEF_LOC;
    const d = parseDate(data.start);
    const parts = [d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate(), d.getUTCHours(), d.getUTCMinutes(), d.getUTCSeconds()];
    qa('.wu-stz-start').forEach((el, i) => el.value = parts[i]);
    $(q('.wu-stz-skip-list')).html((Array.isArray(data.skip) ? data.skip : []).map(skipRow).join('')); // i accidentaly was using innerhtml
}

function saveFromOptionsUI() {
    const data = readTimeData();

    data.sett = Array.from(qa('.wu-stz-sett'), (el, i) => safeNum(el.value, SETT[i][1]));
    data.loc = q('.wu-stz-opt-loc').value.trim() || DEF_LOC;
    const [Y, M, D, h, m, s] = Array.from(qa('.wu-stz-start'), el => safeNum(el.value, 0));
    const startD = new Date(Date.UTC(Y, M - 1, D, h, m, s));
    data.start = isNaN(startD) ? fbtime : toISO(startD);
    data.skip = Array.from(qa('.wu-stz-skip-list .wu-stz-row'), row =>
        safeNum(row.querySelector('.wu-stz-skip-val').value, 0) *
        safeNum(row.querySelector('.wu-stz-skip-unit').value, 1)
    );

    saveTimeData(data);
}

function renderUI() {
    const bgUrl = makeCloudBackground();

    const css = `
        .wu-stz-viewer {
            background: #e0ffff url("${bgUrl}") center / cover no-repeat;
            image-rendering: pixelated;
            height: 500px;
            width: 420px;
            max-width: 100%;
            margin: 0 auto;
            display: flex;
            align-items: center;
            justify-content: center;
            font-family: monospace;
            color: #2b4356;
        }
        .wu-stz-clock, .wu-stz-options {
            background: rgba(255, 255, 255, 0.9);
            border: 3px solid #2b4356;
            box-sizing: border-box;
        }
        .wu-stz-clock {
            cursor: pointer;
            position: relative;
            width: 260px;
            height: 260px;
            border-radius: 50%;
        }
        .wu-stz-clock::after {
            content: '';
            position: absolute;
            top: 50%; left: 50%;
            width: 6px; height: 6px;
            background: #2b4356;
            transform: translate(-50%, -50%);
            z-index: 3;
        }
        .wu-stz-clock span {
            position: absolute;
            inset: 10px;
            text-align: center;
            transform: rotate(calc(30deg * var(--i)));
        }
        .wu-stz-clock b {
            display: inline-block;
            transform: rotate(calc(-30deg * var(--i)));
            font-size: 18px;
        }
        .wu-stz-hand {
            position: absolute;
            bottom: 50%; left: 50%;
            transform-origin: bottom center;
        }
        .wu-stz-hr { width: 5px; height: 25%; background: #2b4356; }
        .wu-stz-min { width: 4px; height: 34%; background: #487696; }
        .wu-stz-sec { width: 2px; height: 38%; background: #d94e4e; }
        .wu-stz-options {
            display: none;
            flex-direction: column;
            gap: 8px;
            width: 90%;
            box-shadow: 0 0 0 2px #d6effa, 0 0 0 4px #2b4356;
            height: 460px;
            padding: 12px;
            font-size: 12px;
        }
        .wu-stz-row { display: flex; gap: 6px; align-items: center; }
        .wu-stz-head { justify-content: space-between; }
        .wu-stz-skip-list { flex: 1; overflow-y: auto; display: flex; flex-direction: column; gap: 6px; }
        .wu-stz-full { text-align: center; font-size: 14px; font-weight: bold; padding-top: 8px; border-top: 2px solid #2b4356; }
        .wu-stz-options label { flex: 1; display: flex; flex-direction: column; gap: 2px; margin: 0; align-self: stretch; }
        .wu-stz-options label > * { flex: 1; }
        .wu-stz-start { flex: 1; min-width: 0; text-align: center; padding: 4px 1px !important; -moz-appearance: textfield; }
        .wu-stz-start::-webkit-inner-spin-button, .wu-stz-start::-webkit-outer-spin-button { -webkit-appearance: none; margin: 0; }
        .wu-stz-options input, .wu-stz-options select {
            background: #fff;
            color: #2b4356;
            border: 2px solid #2b4356;
            padding: 4px;
            font-family: inherit;
            width: 100%;
            margin: 0;
            box-sizing: border-box;
            border-radius: 0;
        }
        .wu-stz-options button {
            background: #d6effa;
            color: #2b4356;
            border: 2px solid #2b4356;
            padding: 4px 8px;
            font-family: inherit;
            font-weight: bold;
            cursor: pointer;
        }
    `;

    const numbers = Array.from({ length: 12 }, (_, i) => `<span style="--i:${i + 1}"><b>${i + 1}</b></span>`).join('');
    const LCconst = LC.map(l => `<option value="${l}">${l}</option>`).join('');
    const settInputs = SETT.map(([label]) => `<label>${label}<input type="number" class="wu-stz-sett"></label>`).join('');
    const startInputs = ['Year', 'Month', 'Day', 'Hour', 'Min', 'Sec'].map((p, i) => `<label style="text-align:center;${i ? '' : 'flex:1.5'}">${p}<input type="number" class="wu-stz-start"></label>`).join('');
    ui_container.html(`
        <style>${css}</style>
        <div class="wu-stz-viewer">
            <div class="wu-stz-clock">
                <div class="wu-stz-hand wu-stz-hr"></div>
                <div class="wu-stz-hand wu-stz-min"></div>
                <div class="wu-stz-hand wu-stz-sec"></div>
                ${numbers}
            </div>
            <div class="wu-stz-options">
                <div class="wu-stz-row wu-stz-head">
                    <b>Time Options</b>
                    <button type="button" class="wu-stz-back">← Back</button>
                </div>
                <div class="wu-stz-row">${settInputs}</div>
                <div class="wu-stz-row" style="gap:3px">
                    <label style="flex:2.2">Locale<select class="wu-stz-opt-loc">${LCconst}</select></label>
                    ${startInputs}
                </div>
                <div class="wu-stz-row wu-stz-head">
                    <b>Timeskips</b>
                    <button type="button" class="wu-stz-skip-add">+ Add Timeskip</button>
                </div>
                <div class="wu-stz-skip-list"></div>
                <div class="wu-stz-full"></div>
            </div>
        </div>
    `);

    updateClock();
}

root.onclick = function(e) {
    const hit = s => e.target.closest(s);
    const clock = q('.wu-stz-clock');
    const opts = q('.wu-stz-options');

    if (hit('.wu-stz-clock')) {
        populateOptionsUI();
        clock.style.display = 'none';
        opts.style.display = 'flex';
    } else if (hit('.wu-stz-back')) {
        opts.style.display = 'none';
        clock.style.display = 'block';
        updateClock();
    } else if (hit('.wu-stz-skip-add')) {
        const list = q('.wu-stz-skip-list');
        list.insertAdjacentHTML('beforeend', skipRow(60));
        list.scrollTop = list.scrollHeight;
        saveFromOptionsUI();
    } else if (hit('.wu-stz-skip-del')) {
        hit('.wu-stz-skip-del').closest('.wu-stz-row').remove();
        saveFromOptionsUI();
    }
};

root.oninput = saveFromOptionsUI;

ui_container.css({ border: 'none', 'border-radius': '0' });
renderUI();

if (typeof tool.registerCleanup === 'function') {
    const timer = setInterval(updateClock, 1000);
    tool.registerCleanup(() => clearInterval(timer));
}

return {
    id: TOOL_ID,
    name: TOOL_NAME
};