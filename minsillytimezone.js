const TOOL_ID="sillyTimeZone",TOOL_NAME="sillyTimeZone",BAYER=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5],CLOUD_COLORS=["#76aac9","#a5d1e8","#d6effa","#fff"],F=Math.floor,hash=(t,e)=>{const s=Math.sin(t*127.1+e*311.7)*43758.5453;return s-F(s)},noise=(t,e)=>{const s=F(t),a=F(e),o=t-s,r=e-a,c=o*o*(3-2*o),l=r*r*(3-2*r),n=hash(s,a),i=hash(s+1,a),p=hash(s,a+1),u=hash(s+1,a+1);return n+(i-n)*c+(p-n)*l+(n-i-p+u)*c*l},blob=(t,e,s,a,o,r)=>Math.exp(-((t-s)**2/o+(e-a)**2/r));function cloudDensity(t,e,s){const a=.16*(1-s*.65),o=t+(noise(t*3+1.2,e*3+3.4)-.5)*.25,r=e+(noise(t*3+5.6,e*3+7.8)-.5)*.25,c=(o*.8-r*.6)*2.05+5.2,l=(o*.6+r*.8)*2.05+1.3,n=(c*.8-l*.6)*2.05+9.1,i=(c*.6+l*.8)*2.05+4.7,p=blob(t,e,3.51,13.48,.065,.26);let u=(noise(o,r)*.56+noise(c,l)*.28+noise(n,i)*a)/(.56+.28+a);return u-=.045*blob(t,e,4.46,21.65,.035,.18),u-=.03*blob(t,e,4.7,19.65,.03,.25),u<.6?u+(.6-u)*p:u}function makeCloudBackground(){const s=Object.assign(document.createElement("canvas"),{width:160,height:200}),a=s.getContext("2d"),o=new Float32Array(32e3),r=new Uint8Array(32e3),c=(n,i)=>{const p=i/200,u=1/(1.15-p*.78);return[(n/160-.5)*Math.min(u,2.08)*3.8+4.2,u*9.5+1.5,p,.545-p*.025]},l=(n,i)=>n<0||i<0||n>=160||i>=200||r[i*160+n];for(let n=0;n<200;n++)for(let i=0;i<160;i++){const p=n*160+i,[u,f,d,w]=c(i,n);r[p]=(o[p]=cloudDensity(u,f,d))>w}for(let n=0;n<200;n++)for(let i=0;i<160;i++){const p=n*160+i,[u,f,d,w]=c(i,n);let h=`rgb(${[112+112*d,188+67*d,232+23*d].map(Math.round)})`;if(r[p]&&l(i-1,n)+l(i+1,n)+l(i,n-1)+l(i,n+1)>1){const b=noise(u,f)-noise(u,f-(.06+.18*(1-d))),g=Math.min(.56+(b>0?b*1.1:b*2.6)+(o[p]-w)*.35-d*.28,.92-d*.52);h=CLOUD_COLORS[Math.max(0,Math.min(3,F((g+(BAYER[(n&3)*4+(i&3)]/16-.5)*.22)*4)))]}a.fillStyle=h,a.fillRect(i,n,1,1)}return s.toDataURL()}const fbtime="2000-01-01T08:00:00Z",LC=["en-US","en-GB","sv-SE","pt-BR","es-ES","fr-FR","de-DE","ru-RU","ja-JP","zh-CN"],DEF_LOC=LC[0],SETT=[["Sec per msg",15],["Chars",250],["Extra Sec",1]],root=ui_container[0],q=t=>root.querySelector(t),qa=t=>root.querySelectorAll(t),UN=[{label:"Years",sec:31536e3},{label:"Months",sec:2592e3},{label:"Days",sec:86400},{label:"Hours",sec:3600},{label:"Minutes",sec:60},{label:"Seconds",sec:1}];function safeNum(t,e){const s=Number(t);return isNaN(s)?e:s}const parseDate=t=>{const e=new Date(t||fbtime);return isNaN(e)?new Date(fbtime):e},toISO=t=>t.toISOString().replace(/\.\d{3}Z$/,"Z");function getSett(t){const e=Array.isArray(t.sett)?t.sett:[];return SETT.map(([,s],a)=>safeNum(e[a],s))}function formatTime(t,e){const s={timeZone:"UTC",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",second:"2-digit"};try{return t.toLocaleString(e,s)}catch{return t.toLocaleString(DEF_LOC,s)}}function secondsToUnit(t){const e=safeNum(t,0);if(e===0)return{val:0,unit:60};for(const s of UN)if(e%s.sec===0)return{val:e/s.sec,unit:s.sec};return{val:e,unit:1}}function getSTCtx(){return window.SillyTavern&&SillyTavern.getContext?SillyTavern.getContext():context}function readTimeData(){const e=getSTCtx()?.chatMetadata?.variables?.timeData;let s={};if(typeof e=="string")try{s=JSON.parse(e)||{}}catch{}else e&&typeof e=="object"&&(s={...e});return s}function saveTimeData(t){const e=getSTCtx();if(!e)return;e.chatMetadata||(e.chatMetadata={}),(!e.chatMetadata.variables||typeof e.chatMetadata.variables!="object")&&(e.chatMetadata.variables={});const s=e.chatMetadata.variables,a=typeof s.timeData=="string"||s.timeData===void 0,[o,r,c]=getSett(t),l=parseDate(t.start).getTime(),n=(e.chat||[]).reduce((f,d)=>{if(d.is_system||!d.mes)return f;const w=r>0?Math.floor(d.mes.length/r):0;return f+o+w*c},0),i=(Array.isArray(t.skip)?t.skip:[]).reduce((f,d)=>f+safeNum(d,0),0),p=new Date(l+(n+i)*1e3),u=t.start??fbtime;delete t.start,t.now=toISO(p),t.start=u,s.timeData=a?JSON.stringify(t):t,s.timeShow=formatTime(p,t.loc||DEF_LOC),typeof e.saveMetadata=="function"&&e.saveMetadata(),updateClock()}function updateClock(){const t=q(".wu-stz-clock");if(!t)return;const e=readTimeData(),s=parseDate(e.now||e.start),a=s.getUTCHours()%12,o=s.getUTCMinutes(),r=s.getUTCSeconds(),c=n=>`translateX(-50%) rotate(${n}deg)`;q(".wu-stz-hr").style.transform=c(30*a+o/2),q(".wu-stz-min").style.transform=c(6*o+r/10),q(".wu-stz-sec").style.transform=c(6*r);const l=formatTime(s,e.loc||DEF_LOC);t.title=l,q(".wu-stz-full").textContent=l}function skipRow(t){const{val:e,unit:s}=secondsToUnit(t),a=UN.map(o=>`<option value="${o.sec}" ${o.sec===s?"selected":""}>${o.label}</option>`).join("");return`<div class="wu-stz-row">
        <input type="number" class="wu-stz-skip-val" value="${e}">
        <select class="wu-stz-skip-unit">${a}</select>
        <button type="button" class="wu-stz-skip-del">✕</button>
    </div>`}function populateOptionsUI(){const t=readTimeData(),e=getSett(t);qa(".wu-stz-sett").forEach((o,r)=>o.value=e[r]),q(".wu-stz-opt-loc").value=t.loc||DEF_LOC;const s=parseDate(t.start),a=[s.getUTCFullYear(),s.getUTCMonth()+1,s.getUTCDate(),s.getUTCHours(),s.getUTCMinutes(),s.getUTCSeconds()];qa(".wu-stz-start").forEach((o,r)=>o.value=a[r]),q(".wu-stz-skip-list").innerHTML=(Array.isArray(t.skip)?t.skip:[]).map(skipRow).join("")}function saveFromOptionsUI(){const t=readTimeData();t.sett=Array.from(qa(".wu-stz-sett"),(n,i)=>safeNum(n.value,SETT[i][1])),t.loc=q(".wu-stz-opt-loc").value.trim()||DEF_LOC;const[e,s,a,o,r,c]=Array.from(qa(".wu-stz-start"),n=>safeNum(n.value,0)),l=new Date(Date.UTC(e,s-1,a,o,r,c));t.start=isNaN(l)?fbtime:toISO(l),t.skip=Array.from(qa(".wu-stz-skip-list .wu-stz-row"),n=>safeNum(n.querySelector(".wu-stz-skip-val").value,0)*safeNum(n.querySelector(".wu-stz-skip-unit").value,1)),saveTimeData(t)}function renderUI(){const e=`
        .wu-stz-viewer {
            background: #e0ffff url("${makeCloudBackground()}") center / cover no-repeat;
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
    `,s=Array.from({length:12},(c,l)=>`<span style="--i:${l+1}"><b>${l+1}</b></span>`).join(""),a=LC.map(c=>`<option value="${c}">${c}</option>`).join(""),o=SETT.map(([c])=>`<label>${c}<input type="number" class="wu-stz-sett"></label>`).join(""),r=["Year","Month","Day","Hour","Min","Sec"].map((c,l)=>`<label style="text-align:center;${l?"":"flex:1.5"}">${c}<input type="number" class="wu-stz-start"></label>`).join("");ui_container.html(`
        <style>${e}</style>
        <div class="wu-stz-viewer">
            <div class="wu-stz-clock">
                <div class="wu-stz-hand wu-stz-hr"></div>
                <div class="wu-stz-hand wu-stz-min"></div>
                <div class="wu-stz-hand wu-stz-sec"></div>
                ${s}
            </div>
            <div class="wu-stz-options">
                <div class="wu-stz-row wu-stz-head">
                    <b>Time Options</b>
                    <button type="button" class="wu-stz-back">← Back</button>
                </div>
                <div class="wu-stz-row">${o}</div>
                <div class="wu-stz-row" style="gap:3px">
                    <label style="flex:2.2">Locale<select class="wu-stz-opt-loc">${a}</select></label>
                    ${r}
                </div>
                <div class="wu-stz-row wu-stz-head">
                    <b>Timeskips</b>
                    <button type="button" class="wu-stz-skip-add">+ Add Timeskip</button>
                </div>
                <div class="wu-stz-skip-list"></div>
                <div class="wu-stz-full"></div>
            </div>
        </div>
    `),updateClock()}if(root.onclick=function(t){const e=o=>t.target.closest(o),s=q(".wu-stz-clock"),a=q(".wu-stz-options");if(e(".wu-stz-clock"))populateOptionsUI(),s.style.display="none",a.style.display="flex";else if(e(".wu-stz-back"))a.style.display="none",s.style.display="block",updateClock();else if(e(".wu-stz-skip-add")){const o=q(".wu-stz-skip-list");o.insertAdjacentHTML("beforeend",skipRow(60)),o.scrollTop=o.scrollHeight,saveFromOptionsUI()}else e(".wu-stz-skip-del")&&(e(".wu-stz-skip-del").closest(".wu-stz-row").remove(),saveFromOptionsUI())},root.oninput=saveFromOptionsUI,ui_container.css({border:"none","border-radius":"0"}),renderUI(),typeof tool.registerCleanup=="function"){const t=setInterval(updateClock,1e3);tool.registerCleanup(()=>clearInterval(t))}return{id:TOOL_ID,name:TOOL_NAME};

