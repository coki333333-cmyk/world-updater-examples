const TOOL_ID="myrptools",TOOL_NAME="My RP tools";let activeCharId=null,activeMainTab="chars",activeGuideTab="main";const esc=t=>String(t??"").replace(/"/g,"&quot;"),getCtx=()=>window.SillyTavern?.getContext?.()||context,isChatValid=()=>{const t=getCtx();return!!(t&&(t.chatId||t.groupId)&&Array.isArray(t.chat)&&t.chat.length>0)},getUserName=()=>(getCtx()?.name1||"").trim(),getVariables=()=>{const t=getCtx();return!t||!t.chatId&&!t.groupId||!t.chatMetadata?{}:((!t.chatMetadata.variables||typeof t.chatMetadata.variables!="object")&&(t.chatMetadata.variables={}),t.chatMetadata.variables)},parseJson=(t,a={})=>{try{return JSON.parse(t||JSON.stringify(a))}catch{return a}},escTags=t=>String(t).replace(/</g,"&lt;").replace(/>/g,"&gt;"),stripItemArgs=(t,a)=>{for(const[u,p]of Object.entries(t))Array.isArray(p)&&!(t[u]=p.filter(l=>l!==a)).length&&delete t[u]},saveMeta=()=>{typeof context.saveMetadata=="function"&&context.saveMetadata()},getInv=()=>{const t=parseJson(getVariables().rpinv);return{by_char:t.by_char||{},by_item:t.by_item||{}}},getForm=(t,a,u)=>u[`${a}form`]||t.default||"normal",getBStats=(t,a,u)=>{const p={...t.bSTATS||{}},l=getForm(t,a,u);if(l!=="normal"&&t.forms?.[l]){const{color:w,...g}=t.forms[l];Object.assign(p,g)}return p},commit=()=>{renderUI(),saveMeta()},kvRow=(t="",a="")=>`
    <div class="wu-kv-row">
        <input type="text" class="wu-input wu-new-item-key" placeholder="Key" value="${esc(t)}">
        <input type="text" class="wu-input wu-new-item-val" placeholder="Value" value="${esc(a)}">
        <button class="wu-btn wu-remove-kv">X</button>
    </div>`,argRow=(t="")=>`
    <div class="wu-arg-row">
        <input type="text" class="wu-input wu-new-item-arg" placeholder="Custom Argument" value="${esc(t)}">
        <button class="wu-btn wu-remove-arg">X</button>
    </div>`,row=(t,a,u,p)=>`<div class="wu-stat-item wu-val-wrap">
        <div class="wu-stat-label">${a}</div>
        <input type="text" class="wu-input wu-val-input" ${t} data-raw="${esc(u)}" value="${esc(u)}" placeholder="${esc(p)}">
    </div>`,CU_ARGS={race:"race",sei:"sei",color:"color",mres:"mres",meaffinity:"meaffinity",maaffinity:"maaffinity",reg0:"reg0",reg1:"reg1",ctrl:"ctrl",auctrl:"au-ctrl",str:"str",sst:"sst",agi:"agi",spe:"spe",def:"def",mp:"mp",sta:"sta",minstr:"min-str",minsst:"min-sst",minspe:"min-spe"},CU_TEXT=["race","color","mres"],CU_DEFAULTS={race:"Human",sei:"",color:"",mres:"",meaffinity:"50",maaffinity:"0",reg0:"30",reg1:"0",ctrl:"100",auctrl:"100",str:"30",sst:"0",agi:"40",spe:"25",def:"35",mp:"0",sta:"400",minstr:"30",minsst:"0",minspe:"25"},toast=(t,a)=>window.toastr?.[t](a),copyText=async t=>{try{return await navigator.clipboard.writeText(t),!0}catch{return prompt("Clipboard access denied. Copy the text below:",t),!1}},parseCuArgs=t=>{const a={},u=[],p=[];let l="";return String(t??"").replace(/\{\{\s*\/\/|\}\}/g,"").split(/[,\n]+/).forEach(w=>{const g=w.trim().replace(/\s+/g," ");if(!g)return;const e=g.match(/^([\w-]+)[\s:=]+(.+)$/),s=e?e[1].toLowerCase().replace(/[^a-z0-9]/g,""):"",i=Object.hasOwn(CU_ARGS,s)?CU_ARGS[s]:null;if(!i){l==="mres"&&!/\d/.test(g)?(a.mres+=", "+g,u.push(g)):p.push(g);return}l=i;const n=e[2];let r=null;CU_TEXT.includes(i)?r=n:i==="sei"?/^[01]$/.test(n)&&(r=n):/^\d+(\.\d+)?%?$/.test(n)&&(r=parseFloat(n)),r===null?p.push(g):(a[i]=r,u.push(g))}),{vals:a,ok:u,bad:p}},readArgs=t=>{const a=parseCuArgs(t);return a.bad.length&&toast("warning",`Ignored (${a.bad.length}): ${escTags(a.bad.slice(0,5).join(" | "))}`),a.ok.length?a:(toast("error","No valid arguments found."),null)},cuVal=t=>(ui_container.find("#wu-cu-"+t).val()??"").toString().trim(),cuNum=t=>{const a=cuVal(t);return a===""||isNaN(Number(a))?void 0:Number(a)},setCu=(t,a)=>ui_container.find("#wu-cu-"+t).val(a),clamp=(t,a,u)=>Math.max(a,Math.min(u,t));function renderUI(){const t=getVariables(),a=`
        .wu-mrpt-viewer { background: #16161a; color: #d4d4d8; height: 500px; display: flex; flex-direction: column; font: 14px/1.4 system-ui, sans-serif; border-radius: 0; overflow: hidden; }
        .wu-main-tabs { display: flex; gap: 4px; padding: 6px; background: #101013; }
        .wu-main-tab-btn, #wu-refresh-btn { background: none; color: #888; border: 0; border-radius: 6px; padding: 6px 12px; cursor: pointer; }
        .wu-main-tab-btn:hover, #wu-refresh-btn:hover { color: #fff; }
        .wu-main-tab-btn.active { background: #25252b; color: #fff; }
        .wu-main-view { display: none; flex: 1; flex-direction: column; overflow: hidden; }
        .wu-main-view.active { display: flex; }
        .wu-mrpt-tabs { display: flex; overflow-x: auto; background: #101013; }
        .wu-mrpt-tab, .wu-guide-tab { padding: 6px 12px; cursor: pointer; color: #777; white-space: nowrap; }
        .wu-mrpt-tab.active, .wu-guide-tab.active { color: #fff; box-shadow: inset 0 -2px #7c8cff; }
        .wu-mrpt-contents { flex: 1; overflow-y: auto; padding: 14px; }
        .wu-mrpt-content, .wu-guide-content { display: none; }
        .wu-mrpt-content.active, .wu-guide-content.active { display: block; }
        .wu-item-creator { padding: 14px; overflow-y: auto; flex: 1;}
        .wu-h2 { margin: 0 0 10px; font-size: 1.3em; font-weight: 600; color: #fff; }
        .wu-h3 { margin: 14px 0 4px; font-size: .8em; font-weight: 600; color: #7c7c86; text-transform: uppercase; letter-spacing: .05em; }
        .wu-stat-item { display: flex; align-items: center; gap: 6px; margin: 2px 0; }
        span.wu-val-wrap { display: inline-flex; align-items: center; gap: 4px; }
        .wu-stat-label { color: #8a8a94; }
        .wu-stat-label::after { content: ":"; }
        .wu-inv-item { display: inline-block; margin-right: 12px; }
        .wu-inv-qty { color: #777; }
        .wu-val-input { field-sizing: content; width: auto !important; min-width: 1ch; max-width: 100%; padding: 1px 4px !important; }
        .wu-input { background: #1e1e24; color: #fff; border: 0; border-radius: 4px; padding: 5px 8px; margin: 2px; }
        .wu-btn { background: #25252b; color: #ddd; border: 0; border-radius: 4px; padding: 5px 10px; cursor: pointer; }
        .wu-btn:hover { background: #33333b; }
        .wu-wide { width: 100%; }
        .wu-danger { background: #3a2024; color: #f0a0a0; }
        .wu-pre { color: #bbb; font-size: .85em; background: #101013; border-radius: 6px; padding: 10px; overflow-x: auto; }
        fieldset.wu-fs { border: 0; margin: 0; padding: 0; min-width: 0; }
        .wu-btn:disabled, .wu-input:disabled { opacity: .4; pointer-events: none; }
        .wu-kukinotxt { padding: 4px 10px; background: #101013; color: #fff; font-size: .85em; display: flex; justify-content: space-between; }
    `,u=parseJson(t.charPrefixMap),p=u.__vals;for(const[m,o]of Object.entries(u))if(m.startsWith("_"))delete u[m];else if(o&&typeof o=="object"&&!Array.isArray(o)){const{v:f,...A}=o;u[m]=Object.assign({},...(f||[]).map(O=>p?.[O]),A)}const l=getInv();l.by_char={};for(const[m,o]of Object.entries(l.by_item))for(const[f,A]of Object.entries(o))A>0&&(l.by_char[f]||(l.by_char[f]={}),l.by_char[f][m]=!0);t.rpinv=JSON.stringify(l);const w=parseJson(t.rpitems),g=parseJson(t.rpinvargs);let e=Object.keys(w).map(m=>`<option value="${m}">${m}</option>`).join("");const s=Object.keys(u).map(m=>m.replace(/[^a-zA-Z0-9]/g,"_")),i=isChatValid(),n=getUserName(),r="__create_user__",b=!!(i&&n&&!u[n]);b&&s.push(r),activeCharId&&!s.includes(activeCharId)&&(activeCharId=null);let h=`<div class="wu-mrpt-tabs">
    `,x='<div class="wu-mrpt-contents">',k=!0;for(const[m,o]of Object.entries(u)){const f=o.prefix||"",A=m.replace(/[^a-zA-Z0-9]/g,"_"),O=c=>`data-type="map" data-char="${encodeURIComponent(m)}" data-key="${c}"`,v=c=>`data-type="var" data-key="${encodeURIComponent(f+c)}"`,T=(c,z)=>`data-type="${c}" data-prefix="${encodeURIComponent(f)}" data-key="${z}"`,I=(activeCharId?A===activeCharId:k)?"active":"";h+=`<div class="wu-mrpt-tab ${I}" data-target="${A}" title="${m}">${m}</div>`;const M=parseJson(t[f+"pSTATSjson"]),C=getBStats(o,f,t);let S=t[`${f}com`]||"0",E=t[`${f}aura`]||"None";const P=Object.keys(l.by_char[f]||{}),L=P.length?P.map(c=>`<span class="wu-inv-item">${c} <span class="wu-inv-qty">x${l.by_item[c][f]}</span></span>`).join(""):'<span style="color:#888; font-style: italic;">Inventory is empty.</span>',J=c=>M[c]||Math.round((C[c]||0)*(parseFloat(S)/100))||0,B=c=>M[c]!==void 0?M[c]:C[c]!==void 0?C[c]:"?";let G="";Array.isArray(o.cuvar)&&o.cuvar.forEach(c=>{const z=t[f+c]??"",q=c.charAt(0).toUpperCase()+c.slice(1).toLowerCase();G+=row(v(c),q,z,"Not set")}),x+=`
        <div class="wu-mrpt-content ${I}" data-content-id="${A}">
            <div style="float: right; display: flex; gap: 6px;">
                <button class="wu-btn wu-apply-char">Apply</button>
                <button class="wu-btn wu-reset-char">Reset</button>
            </div>
            <h2 class="wu-h2">
                ${m} <span class="wu-val-wrap" style="font-size: 0.6em; color: #aaa;">(<input type="text" class="wu-input wu-val-input" data-type="map" data-char="${encodeURIComponent(m)}" data-key="race" data-raw="${esc(o.race??"")}" value="${esc(o.race??"")}" placeholder="Unknown">)</span>
            </h2>
            
            ${row(O("meaffinity"),"Melee Affinity",o.meaffinity??"","?")}
            ${row(O("maaffinity"),"Magic Affinity",o.maaffinity??"","?")}
            <br>
            ${row(v("com"),"Power",S,"0")}
            ${row(v("aura"),"Active Aura",E,"None")}
            ${G}
            <br>
            ${["STR","SST","SPE"].map(c=>row(T("pstat",c),`Current ${c}`,M[c]??"",J(c))).join("")}
            <br>
            <h3 class="wu-h3">Base Stats</h3>
            ${["STR","SST","AGI","SPE","DEF","MP","STA"].map(c=>c==="STA"||c==="MP"?`
                <div class="wu-stat-item wu-val-wrap">
                    <div class="wu-stat-label">${c}</div>
                    <input type="text" class="wu-input wu-val-input" data-type="pstat" data-prefix="${encodeURIComponent(f)}" data-key="${c}" data-raw="${esc(M[c]??"")}" value="${esc(M[c]??"")}" placeholder="${esc(B(c))}">
                    <span style="color: #888; margin: 0 4px;">/</span>
                    <input type="text" class="wu-input wu-val-input" data-type="bstat" data-prefix="${encodeURIComponent(f)}" data-key="${c}" data-raw="${esc(C[c]??"")}" value="${esc(C[c]??"")}" placeholder="?">
                </div>
            `:row(T("bstat",c),c,C[c]??"","?")).join("")}

            <br>
            <button class="wu-btn wu-fix-stats wu-wide" data-prefix="${f}" data-race="${esc(o.race??"")}" data-color="${esc(o.color??"")}">Fix Attributes & Aura</button>

            <h3 class="wu-h3">Inventory</h3>
            <div>${L}</div>
            <div style="margin-top: 10px;">
                <select class="wu-input wu-item-select">${e||'<option value="">(Empty)</option>'}</select>
                <button class="wu-btn wu-give-item" data-prefix="${f}">Give</button>
                <button class="wu-btn wu-take-item" data-prefix="${f}">Remove</button>
            </div>
            <div style="margin-top: 20px;">
                <button class="wu-btn wu-delete-char wu-wide wu-danger" data-char="${encodeURIComponent(m)}">Delete Character</button>
            </div>
        </div>`,k=!1}if(b){const m=(activeCharId?activeCharId===r:k)?"active":"",o=(f,A,O="",v="number")=>`
            <div class="wu-stat-item">
                <div class="wu-stat-label">${A}</div>
                <input type="${v}" id="${f}" class="wu-input" placeholder="${esc(O)}" ${v==="number"?'min="0"':""}>
            </div>`;h+=`<div class="wu-mrpt-tab ${m}" data-target="${r}" title="Create ${esc(n)}">+ ${esc(n)}</div>`,x+=`
        <div class="wu-mrpt-content ${m}" data-content-id="${r}">
            <h2 class="wu-h2">Create ${esc(n)}</h2>

                <div style="margin-bottom: 14px;">
                    <div style="color: #8a8a94; margin-bottom: 4px;">Alternatively, use this and paste into your persona!</div>
                    <textarea id="wu-args-input" class="wu-input" rows="2" style="width: 100%; box-sizing: border-box; resize: vertical;" placeholder="str 100, sst 200"></textarea>
                    <button class="wu-btn" id="wu-args-copy">Copy</button>
                    <button class="wu-btn" id="wu-args-create">Create</button>
                </div>
            <h3 class="wu-h3">Profile</h3>
            ${o("wu-cu-race","Race","Human","text")}
            <div class="wu-stat-item">
                <div class="wu-stat-label">Gender</div>
                <select id="wu-cu-sei" class="wu-input">
                    <option value="">They/Their</option>
                    <option value="0">Male (He/Him)</option>
                    <option value="1">Female (She/Her)</option>
                </select>
            </div>
            ${o("wu-cu-color","Aura Color","works only with youkai","text")}
            ${o("wu-cu-mres","Magic Element Resistance","see guide","text")}

            <h3 class="wu-h3">Affinities &amp; Regeneration</h3>
            ${o("wu-cu-meaffinity","Melee Affinity (%)","50")}
            ${o("wu-cu-maaffinity","Magic Affinity (%)","50")}
            ${o("wu-cu-reg0","Stamina Regeneration","30")}
            ${o("wu-cu-reg1","Mana Regeneration","30")}

            <h3 class="wu-h3">Control</h3>
            ${o("wu-cu-ctrl","Power Control (0-100)","Optional")}
            ${o("wu-cu-au-ctrl","Aura Control (0-100)","Optional")}

            <h3 class="wu-h3">Base Stats</h3>
            ${o("wu-cu-str","Strength","30")}
            ${o("wu-cu-sst","Spiritual Strength","0")}
            ${o("wu-cu-agi","Agility","40")}
            ${o("wu-cu-spe","Speed","25")}
            ${o("wu-cu-def","Defense","35")}
            ${o("wu-cu-mp","Mana Points","0")}
            ${o("wu-cu-sta","Stamina","400")}

            <h3 class="wu-h3">Minimum Power Floor (Optional)</h3>
            ${o("wu-cu-min-str","Min Strength","Optional")}
            ${o("wu-cu-min-sst","Min Spiritual Strength","Optional")}
            ${o("wu-cu-min-spe","Min Speed","Optional")}

            <div style="margin-top: 16px;">
                <button class="wu-btn wu-wide" id="wu-create-user-btn">Create Character</button>
            </div>
        </div>`}k&&!b&&(h+='<div style="padding:15px;color:#888; text-align: center; font-style: italic;">No characters</div>',x+=`
        <div class="wu-mrpt-content active">
            not found
        </div>`),h+="</div>",x+="</div>";let _=`
        <div class="wu-item-creator">
            <h2 class="wu-h2">Items</h2>
            <fieldset class="wu-fs" ${i?"":"disabled"}>
                <div style="margin-bottom: 15px;">
                    <select id="wu-target-item-select" class="wu-input">
                        <option value="">(Select Item)</option>
                        ${e}
                    </select>
                    <button class="wu-btn" id="wu-load-item">Load</button>
                </div>
                
                <input type="text" id="wu-new-item-name" class="wu-input" placeholder="Name" style="width: 100%; box-sizing: border-box; margin-bottom: 10px;">
                
                <div id="wu-kv-container">${kvRow()}</div>
                
                <br>
                <button class="wu-btn" id="wu-add-kv-row">Add key</button>
                <br><br>
                <div id="wu-arg-container">${argRow()}</div>
                <br>
                <button class="wu-btn" id="wu-add-arg-row">Add argument</button>
                <br><br>
                <button class="wu-btn" id="wu-save-item">Save</button>
                <button class="wu-btn" id="wu-delete-item">Del</button>
            </fieldset>
            <h3 class="wu-h3">Existing items</h3>
            <pre class="wu-pre">${JSON.stringify(w,null,2)}</pre>
            <h3 class="wu-h3">Arguments</h3>
            <pre class="wu-pre">${JSON.stringify(g,null,2)}</pre>
        </div>`;const R=parseJson(t.battleData),U=parseJson(t.worldelements),N=parseJson(t.rp_attack_list,{melee:{},magic:{}});let j=`
        <div style="padding: 15px; display: flex; flex-direction: column; height: 100%; box-sizing: border-box; overflow: hidden;">
            <h2 class="wu-h2">All moves</h2>
            <div style="display: flex; gap: 15px; flex: 1; overflow: hidden;">
                
                <div style="flex: 1; overflow-y: auto; padding-right: 5px;">
                    <h3 class="wu-h3">Original magic</h3>
                    <div style="display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 20px;">
                        ${Object.keys(N.magic).map(m=>`<button class="wu-btn wu-atk-badge" data-type="magic" data-name="${m}" style="background: #2a3b4c;">${m}</button>`).join("")}
                    </div>
                    
                    <h3 class="wu-h3">Melee attacks</h3>
                    <div style="display: flex; flex-wrap: wrap; gap: 6px;">
                        ${Object.keys(N.melee).map(m=>`<button class="wu-btn wu-atk-badge" data-type="melee" data-name="${m}" style="background: #4c2a2a;">${m}</button>`).join("")}
                    </div>
                </div>
                
                <div style="flex: 1; background: #101013; border-radius: 6px; padding: 12px; overflow-y: auto;" id="wu-atk-details">
                </div>
                
            </div>
        </div>`,D=`
        <div style="padding: 15px; display: flex; flex-direction: column; height: 100%; box-sizing: border-box; overflow-y: auto;">
            <h2 class="wu-h2">Fight Data</h2>
            <button class="wu-btn wu-danger" id="wu-clear-fight" style="margin-bottom: 10px;">Clear All Fight Data</button>
            
            <h3 class="wu-h3">Active Battles (battleData)</h3>
            <pre class="wu-pre">${JSON.stringify(R,null,2)}</pre>
            
            <h3 class="wu-h3">World Elements (Shields/Chains)</h3>
            <pre class="wu-pre">${JSON.stringify(U,null,2)}</pre>
        </div>`;const d=m=>activeGuideTab===m?"active":"";let y=`
        <div class="wu-mrpt-tabs">
            <div class="wu-guide-tab ${d("main")}" data-guide="main">Main</div>
            <div class="wu-guide-tab ${d("attributes")}" data-guide="attributes">Attributes</div>
            <div class="wu-guide-tab ${d("elements")}" data-guide="elements">Elements</div>
            <div class="wu-guide-tab ${d("commands")}" data-guide="commands">Commands</div>
            <div class="wu-guide-tab ${d("items")}" data-guide="items">Items</div>
        </div>
        <div class="wu-mrpt-contents">
            <div class="wu-guide-content ${d("main")}" data-guide-content="main">
                <h2 class="wu-h2">Main</h2>
        <!-- start -->
                This tool makes creating characters and items easier!<br>Sorry if it&#x27;s a 
                bit buggy, there&#x27;re a lot to fix<br>All the prompt blocks are unminified, 
                so you can see the code<br>(This tool is made by the extension&#x27;s creator)
        <!-- end -->
            </div>
            <div class="wu-guide-content ${d("attributes")}" data-guide-content="attributes">
                <h2 class="wu-h2">Attributes</h2>
        <!-- start -->
                The attributes in my world don&#x27;t follow conventional RPG rules, so you&#x27;re 
                probably wondering why AGI is tied to SPE and why DEF is tied to STR. I&#x27;ll do my 
                best to explain how everything works.<br>
                <br>
                1. STR (Strength)<br>
                Represents a character&#x27;s physical strength, measured in kilograms. For example, 
                a character with 50 STR could theoretically lift 50 kg at most. This attribute is 
                scalable and can&#x27;t be higher than DEF<br>
                <br>
                2. SST (Spiritual Strength)<br>
                Measures a character&#x27;s magical power, also measured in kilograms. Just like STR, 
                a character with 50 SST could theoretically lift 50 kg with telekinesis. This attribute 
                is scalable and the character must have at least 1 MP, otherwise the value will always be 0.<br>
                <br>
                3. AGI (Agility)<br>
                Represents a character&#x27;s reaction time and reflexes. Different from SPE, AGI determines 
                how quickly a character can perceive and respond to an opponent&#x27;s movements, 
                especially when dodging. If the defender&#x27;s AGI is easily higher than the attacker&#x27;s 
                SPE, dodging their attacks should be extremely easy. This attribute can&#x27;t be lower than SPE.<br>
                <br>
                4. SPE (Speed)<br>
                Represents a character&#x27;s actual movement speed, determining how quickly they can move or 
                attack. If the attacker&#x27;s SPE is higher than the defender&#x27;s AGI, hitting an attack should be 
                easy peasy. This attribute is scalable and can&#x27;t be higher than AGI.<br>
                <br>
                5. DEF (Defense)<br>
                Represents a character&#x27;s resistance to damage. It reduces incoming damage before that damage is 
                applied to STA. This attribute can&#x27;t be lower than STR.<br>
                <br>
                6. MP (Mana Points or Mana Pressure)<br>
                Represents the amount of spiritual energy available for casting magic. Having low MP has no harmful 
                side effects. The only consequence is that the character may be unable to cast some demanding spells 
                until their MP naturally regenerates.<br>
                <br>
                7. STA (Stamina)<br>
                Represents a being&#x27;s life force, combining their physical, mental, and spiritual endurance. Every 
                being should have at least 100 STA. However, humans can theoretically have huge stamina, reaching 
                thousands of STA.
        <!-- end -->
            </div>
        <div class="wu-guide-content ${d("elements")}" data-guide-content="elements">
                <h2 class="wu-h2">Elements</h2>
        <!-- start -->
                1. Mana. Source of all elements.<br>
                <br>
                It multiplies attacks&#x27; mana usage by 1x.<br>
                <br>
                Element&#x27;s offensive is 1x, element&#x27;s defensive is 1x.<br>
                <br>
                There are no advantages or disadvantages to elements.<br>
                <br>
                All races can use it.<br>
                <br>
                2. Leaf. Nature type.<br>
                <br>
                It multiplies attacks&#x27; mana usage by 2x.<br>
                <br>
                Element&#x27;s offensive is 0.5x, element&#x27;s defensive is 0x.<br>
                <br>
                It has no advantages over elements, and its disadvantage is fire.<br>
                <br>
                The races that can use the element are humans, spirits and angels.<br>
                <br>
                3. Light. Raw energy type.<br>
                <br>
                It multiplies attacks&#x27; mana usage by 2x.<br>
                <br>
                Element&#x27;s offensive is 0x, element&#x27;s defensive is 0x.<br>
                <br>
                It has an advantage over dark energy, and its disadvantage is dark fire.<br>
                <br>
                The races that can use the element are humans, spirits and angels.<br>
                <br>
                4. Dark energy. Raw energy type.<br>
                <br>
                It multiplies attacks&#x27; mana usage by 2x.<br>
                <br>
                Element&#x27;s offensive is 1x, element&#x27;s defensive is 1x.<br>
                <br>
                It has no advantages over elements, and its disadvantages are divine fire and light.<br>
                <br>
                Only youkai can use this.<br>
                <br>
                5. Electricity. Energy type.<br>
                <br>
                It multiplies attacks&#x27; mana usage by 4x.<br>
                <br>
                Element&#x27;s offensive is 1.2x, element&#x27;s defensive is 0.5x.<br>
                <br>
                It has an advantage over salt water and wind, and its disadvantages are earth, crystal, rock and ice.<br>
                <br>
                All races can use it.<br>
                <br>
                6. Fire. Energy type.<br>
                <br>
                It multiplies attacks&#x27; mana usage by 5x.<br>
                <br>
                Element&#x27;s offensive is 1.4x, element&#x27;s defensive is 0.5x.<br>
                <br>
                It has an advantage over ice and leaf, and its disadvantages are fresh water, salt water, rock and earth.<br>
                <br>
                All races can use it.<br>
                <br>
                7. Wind. Air type.<br>
                <br>
                It multiplies attacks&#x27; mana usage by 2x.<br>
                <br>
                Element&#x27;s offensive is 0.5x, element&#x27;s defensive is 0.2x.<br>
                <br>
                It has an advantage over earth, and its disadvantages are ice, electricity and rock.<br>
                <br>
                8. Ice. Solid type.<br>
                <br>
                It multiplies attacks&#x27; mana usage by 4x.<br>
                <br>
                Element&#x27;s offensive is 1.2x, element&#x27;s defensive is 0.5x.<br>
                <br>
                It has an advantage over earth, wind, and its disadvantages are fire, electricity, rock and salt water.<br>
                <br>
                All races can use it.<br>
                <br>
                9. Crystal. Solid type.<br>
                <br>
                It multiplies attacks&#x27; mana usage by 4x.<br>
                <br>
                Element&#x27;s offensive is 1x, element&#x27;s defensive is 1.4x.<br>
                <br>
                It has an advantage over electricity, and its disadvantage is dark fire.<br>
                <br>
                10. Dark fire. Energy type.<br>
                <br>
                It multiplies attacks&#x27; mana usage by 8x.<br>
                <br>
                Element&#x27;s offensive is 1.7x, element&#x27;s defensive is 0.5x.<br>
                <br>
                It has an advantage over light and crystal, and its disadvantage is divine fire.<br>
                <br>
                Only demons can use this.<br>
                <br>
                11. Divine fire. Energy type.<br>
                <br>
                It multiplies attacks&#x27; mana usage by 5x.<br>
                <br>
                Element&#x27;s offensive is 2x, element&#x27;s defensive is 0.5x.<br>
                <br>
                It has an advantage over dark energy and dark fire, and has no disadvantages to elements.<br>
                <br>
                Only angels can use this.<br>
                <br>
                12. Fresh water. Liquid type.<br>
                <br>
                It multiplies attacks&#x27; mana usage by 2x.<br>
                <br>
                Element&#x27;s offensive is 0.5x, element&#x27;s defensive is 0.3x.<br>
                <br>
                It has an advantage over fire and earth, and its disadvantages is rock.<br>
                <br>
                All races can use it.<br>
                <br>
                13. Salt water. Liquid type.<br>
                <br>
                It multiplies attacks&#x27; mana usage by 3x.<br>
                <br>
                Element&#x27;s offensive is 0.6x, element&#x27;s defensive is 0.3x.<br>
                <br>
                It has an advantage over fire and ice, and its disadvantages is electricity.<br>
                <br>
                All races can use it.<br>
                <br>
                14. Rock. Solid type.<br>
                <br>
                It multiplies attacks&#x27; mana usage by 5x.<br>
                <br>
                Element&#x27;s offensive is 1.1x, element&#x27;s defensive is 1.3x.<br>
                <br>
                It has an advantage over wind and electricity, and its disadvantages are salt water, fresh water.<br>
                <br>
                All races can use it.<br>
                <br>
                15. Earth. Solid type.<br>
                <br>
                It multiplies attacks&#x27; mana usage by 2x.<br>
                <br>
                Element&#x27;s offensive is 1x, element&#x27;s defensive is 1.1x.<br>
                <br>
                It has an advantage over electricity and fire, and its disadvantages are salt water and fresh water.<br>
                <br>
                All races can use it.
        <!-- end -->
            </div>
            <div class="wu-guide-content ${d("commands")}" data-guide-content="commands">
                <h2 class="wu-h2">Commands</h2>
        <!-- start -->
                com<br>
                - Usage: &lt;com&gt;(value from 0 to 100)&lt;/com&gt;<br>
                <br>
                - Function: The &lt;com&gt;&lt;/com&gt; command increases the character&#x27;s power. A value of 0 
                means the character is idle and isn&#x27;t actively increasing their power, while 100 represents 
                their maximum power output. When a character isn&#x27;t actively revealing or using their power, 
                this value must be set to 0.<br>
                <br>
                au<br>
                - Usage: &lt;au&gt;(value from 0 to 100)&lt;/au&gt;<br>
                <br>
                - Function: The &lt;au&gt;&lt;/au&gt; command increases the character&#x27;s power and makes their 
                aura flare up. A value of 0 makes their aura dormant again. Lowering the value does not decrease 
                the character&#x27;s actual power.<br>
                <br>
                at<br>
                - Usage (basic): &lt;at&gt;(Attack name), (Target)&lt;/at&gt;<br>
                <br>
                - Function: The &lt;at&gt;&lt;/at&gt; command means attack. When a character wants to attack someone, 
                they must use this tag with arguments like attack name and target. It&#x27;s important to note that 
                magical attacks don&#x27;t use the same arguments as melee attacks. For example, if Kuki wants to 
                attack a character named BonBon, the message should look something like this: &lt;at&gt;Kick, BonBon
                &lt;/at&gt;; However magical attacks use &lt;ma&gt;&lt;/ma&gt;;<br>
                <br>
                Alternatively, a character can specify which body part they want to target: &lt;at&gt;Kick, Torso, 
                BonBon&lt;/at&gt;;<br>
                <br>
                They can also specify the number of attacks in a single message: &lt;at&gt;Kick, 3, Torso, BonBon&lt;/at&gt;<br>
                <br>
                ma<br>
                - Usage (most common format): &lt;ma&gt;[Element] + (Attack name), (Arguments), (Target)&lt;/ma&gt;<br>
                <br>
                - Function: The &lt;ma&gt;&lt;/ma&gt; command means magic. If a character has the ability to use magic, 
                they can use this command to attack or cast spells. However, not all magical abilities use the same 
                arguments. You can find the magical attacks and their arguments in the &quot;Attacks&quot; section.<br>
                <br>
                de<br>
                - Usage: &lt;de&gt;(Choice)&lt;/de&gt;<br>
                <br>
                - Function: The &lt;de&gt;&lt;/de&gt; command means defense. When a character is attacked, they can choose 
                the available defensive options. For example, if BonBon attacks Kuki and Kuki&#x27;s available choices are 
                only &quot;block&quot; or &quot;do nothing,&quot; his response must include &lt;de&gt;Block&lt;/de&gt; to block 
                the attack. The available defensive choices will be displayed in a message.<br>
                <br>
                ca<br>
                - Usage:<br>
                <br>
                  &lt;ca&gt;name (character&#x27;s name), race (character&#x27;s race), str (strength value), sst (spiritual 
                  strength value), spe (speed value), def (defense/resistance value), agi (agility value), mp (mana points 
                  value), sta (stamina value), meaffinity (melee affinity from 0 to 100), maaffinity (magic affinity from 0 
                  to 100)&lt;/ca&gt;<br>
                <br>
                - Function: The &lt;ca&gt;&lt;/ca&gt; command allows the AI to manually create a character using the provided 
                attributes.<br>
                <br>
                  Users can also create custom characters by supplying the appropriate arguments.<br>
                <br>
                  Example:<br>
                <br>
                  &lt;ca&gt;name Mighty-Hero, race human, str 200, spe 80, def 250, agi 120, sta 300, meaffinity 60&lt;/ca&gt;
        <!-- end -->
            </div>
            <div class="wu-guide-content ${d("items")}" data-guide-content="items">
                <h2 class="wu-h2">Items</h2>
        <!-- start -->
                (UNDER CONSTRUCTION, PLEASE BE PATIENT!)
                <br>
                 This section will give example of items, if you installed the profile instead of the tool, you don&#x27;t 
                 need to install the profile again, the tool will be updated independently.
                <br>
                (Nobody here)
        <!-- end -->
            </div>
        </div>`,F=`
        <style>${a}</style>
        <div class="wu-mrpt-viewer">
            <div class="wu-main-tabs">
                <button id="wu-refresh-btn" title="Refresh Data">&#x21bb;</button>
                <button class="wu-main-tab-btn" data-main="chars">Characters</button>
                <button class="wu-main-tab-btn" data-main="items">Items Maker</button>
                <button class="wu-main-tab-btn" data-main="fight">Fight</button>
                <button class="wu-main-tab-btn" data-main="attacks">Attacks</button>
                <button class="wu-main-tab-btn" data-main="guide">Guide</button>
            </div>
            <div id="main-view-chars" class="wu-main-view">${h}${x}</div>
            <div id="main-view-items" class="wu-main-view">${_}</div>
            <div id="main-view-fight" class="wu-main-view">${D}</div>
            <div id="main-view-attacks" class="wu-main-view">${j}</div>
            <div id="main-view-guide" class="wu-main-view">${y}</div>
            <div class="wu-kukinotxt">
                    <span>made with love kuki! early test</span>
                </div>
        </div>`;ui_container.html(F),ui_container.find(".wu-main-tab-btn, .wu-main-view").removeClass("active"),ui_container.find(`.wu-main-tab-btn[data-main="${activeMainTab}"]`).addClass("active"),ui_container.find(`#main-view-${activeMainTab}`).addClass("active"),b&&syncArgsFromForm()}ui_container[0].onclick=function(t){const a=getVariables(),u=e=>{const[s,i,n]=["rpitems","rpinv","rpinvargs"].map(r=>parseJson(a[r]));delete s[e],i.by_item&&delete i.by_item[e],stripItemArgs(n,e),Object.assign(a,{rpitems:JSON.stringify(s),rpinv:JSON.stringify(i),rpinvargs:JSON.stringify(n)})},p=t.target.closest(".wu-atk-badge");if(p){t.preventDefault();const e=p.getAttribute("data-name"),s=p.getAttribute("data-type"),i=parseJson(a.rp_attack_list,{melee:{},magic:{}})[s]?.[e]||{},n=(k,_)=>`<div><strong style="color:#aaa;">${k}:</strong> ${_}</div>`;let r,b,h,x="Example";if(s==="magic"&&i.isSpecial)r=n("Description",i.desc||"No description")+n("Tag Used","&lt;ma&gt;"),b=i.syntax||`<ma>${e}</ma>`,h=i.example||`<ma>${e}</ma>`;else if(s==="magic"){const k=i.forceElement?`<span style="color:#ff6666;">${i.forceElement}</span>`:i.defElement?`${i.defElement} (Default)`:"Requires Element prefix";r=n("Type",i.type)+n("Aliases",i.aliases?.length?i.aliases.join(", "):"None")+n("Element",k)+(i.desc?n("Description",i.desc):""),b=i.syntax||`<ma>${i.forceElement?"":"[element] "}${e}, ...</ma>`,h=i.example||"No example available (this spell has no args defined)"}else r=n("Type",i.type)+n("Intensity",`${i.intensity??1}x`),b=`<at>${e}, Amount, BodyPart, Target</at>`,h=`<at>${e}, 3, head, Enemy</at>`,x="Ex";ui_container.find("#wu-atk-details").html(`
            <h3 style="margin-top:0; color:#fff; text-transform: capitalize;">${e}</h3>
            <div style="margin-bottom: 10px; font-size: 0.95em;">${r}</div>
            <div style="background: #16161a; padding: 10px; border-radius: 6px; font-family: monospace; font-size: 0.9em; margin-bottom: 10px;">${escTags(b)}</div>
            <div style="font-size: 0.85em; color: #aaa;"><strong>${x}:</strong> ${escTags(h)}</div>
        `);return}if(t.target.closest("#wu-refresh-btn")){t.preventDefault(),renderUI();return}const l=(e,s,i,n)=>{ui_container.find(`${s}, ${i}`).removeClass("active"),$(e).addClass("active"),ui_container.find(n).addClass("active")},w=t.target.closest(".wu-mrpt-tab, .wu-guide-tab, .wu-main-tab-btn");if(w){t.preventDefault(),w.classList.contains("wu-mrpt-tab")?(activeCharId=w.getAttribute("data-target"),l(w,".wu-mrpt-tab",".wu-mrpt-content",`.wu-mrpt-content[data-content-id="${activeCharId}"]`)):w.classList.contains("wu-guide-tab")?(activeGuideTab=w.getAttribute("data-guide"),l(w,".wu-guide-tab",".wu-guide-content",`.wu-guide-content[data-guide-content="${activeGuideTab}"]`)):(activeMainTab=w.getAttribute("data-main"),l(w,".wu-main-tab-btn",".wu-main-view",`#main-view-${activeMainTab}`));return}if(t.target.classList.contains("wu-give-item")||t.target.classList.contains("wu-take-item")){const e=t.target.getAttribute("data-prefix"),s=$(t.target).siblings(".wu-item-select").val();if(!s)return;const i=getInv(),n=i.by_item[s]??={},r=(n[e]||0)+(t.target.classList.contains("wu-give-item")?1:-1);r>0?n[e]=r:delete n[e],Object.keys(n).length||delete i.by_item[s],delete a[`${e}inv`],a.rpinv=JSON.stringify(i),commit();return}const g=t.target.closest(".wu-remove-kv, .wu-remove-arg");if(g){t.preventDefault(),$(g).closest(".wu-kv-row, .wu-arg-row").remove();return}if(t.target.id==="wu-add-kv-row"||t.target.id==="wu-add-arg-row"){t.preventDefault();const e=t.target.id==="wu-add-kv-row";ui_container.find(e?"#wu-kv-container":"#wu-arg-container").append(e?kvRow():argRow());return}if(t.target.id==="wu-load-item"){const e=ui_container.find("#wu-target-item-select").val();if(!e)return;const i=parseJson(a.rpitems)[e];if(!i)return;ui_container.find("#wu-new-item-name").val(e),ui_container.find("#wu-kv-container").html(Object.entries(i).map(([n,r])=>kvRow(n,r)).join("")||kvRow()),ui_container.find("#wu-arg-container").html(Object.entries(parseJson(a.rpinvargs)).filter(([,n])=>Array.isArray(n)&&n.includes(e)).map(([n])=>argRow(n)).join("")||argRow());return}if(t.target.id==="wu-delete-item"){const e=ui_container.find("#wu-new-item-name").val().trim();if(!e)return;u(e),commit();return}if(t.target.id==="wu-save-item"){const e=ui_container.find("#wu-new-item-name").val().trim();if(!e)return;const s=parseJson(a.rpitems);s[e]={},ui_container.find(".wu-kv-row").each(function(){const n=$(this).find(".wu-new-item-key").val().trim(),r=$(this).find(".wu-new-item-val").val().trim();n&&(s[e][n]=r)}),a.rpitems=JSON.stringify(s);const i=parseJson(a.rpinvargs);stripItemArgs(i,e),ui_container.find(".wu-arg-row").each(function(){const n=$(this).find(".wu-new-item-arg").val().trim();n&&(Array.isArray(i[n])||(i[n]=[]),i[n].includes(e)||i[n].push(e))}),a.rpinvargs=JSON.stringify(i),commit();return}if(t.target.classList.contains("wu-apply-char")){t.preventDefault(),$(t.target).closest(".wu-mrpt-content").find(".wu-val-input").each(function(){const s=$(this);s.val().trim()!==(s.attr("data-raw")??"").trim()&&saveFieldValue(s,s.val())}),commit(),toast("success","Changes applied!");return}if(t.target.classList.contains("wu-reset-char")){t.preventDefault(),renderUI(),toast("info","Changes reset.");return}if(t.target.classList.contains("wu-fix-stats")){t.preventDefault();const e=t.target.getAttribute("data-prefix"),s=t.target.getAttribute("data-race")||"Human",i=t.target.getAttribute("data-color")||"";let n=parseJson(a.charPrefixMap),r=Object.values(n).find(S=>S.prefix===e)||{};const b=getBStats(r,e,a);let h=r.min||b,x=parseFloat(a[`${e}com`]);isNaN(x)&&(x=100);let k=parseFloat(a[`${e}au_val`]);isNaN(k)&&(k=x);const _=x/100,R=k/100,U=a[`${e}aura`]&&a[`${e}aura`]!=="None"&&a[`${e}aura`]!=="[]";let N=(parseFloat(b.STA)||0)*R,j="[]",D="None",d=i;if(!d){const S=s.toLowerCase(),E=parseFloat(b.STA)||0,P=parseFloat(b.MP)||0;S==="angel"?d="Gold":S==="demon"?d="Extremely black":S==="youkai"?d="Dark purple":S!=="spirit"&&P>=5e4?d="Strong purple":E>=2e5?d="Strong blue":E>=1e4?d="Light blue":d="White"}if(U&&x>0&&N>=500){let S=Math.floor(N/25);const E=[d];let P="",L="";if(S>200){E.push("200"),P="2m";const J=(N-5e3)/500,B=J*1e3;E.push(B.toFixed(0)),L=`; Intensity: ${J>=1?J.toFixed(1)+"kg":B.toFixed(0)+"g"}`}else E.push(String(S)),P=S>=100?`${(S/100).toFixed(2)}m`:`${S}cm`;j=JSON.stringify(E),D=`Color: ${d}; Size: ${P}${L}`}a[`${e}aura`]=j;const y=(S,E=10)=>isNaN(parseFloat(S))?E:parseFloat(S),F=h.STR!==void 0?h.STR:b.STR,m=h.SST!==void 0?h.SST:b.SST,o=h.SPE!==void 0?h.SPE:b.SPE,f=parseJson(a[`${e}pSTATSjson`]);let A=f.STA!==void 0?y(f.STA,y(b.STA)):y(b.STA),O=y(f.MP,y(b.MP,0)),v=A<100?Math.max(0,A)/100:1,T=Math.round(Math.max(y(F),Math.round(y(b.STR)*_))*v),I=Math.max(y(m,0),Math.round(y(b.SST,0)*_)),M=Math.round(Math.max(y(o),Math.round(y(b.SPE)*_))*v),C=Math.round(y(b.AGI)*v);a[`${e}pSTATSjson`]=JSON.stringify({STR:T,SST:I,SPE:M,AGI:C,MP:O,STA:A}),a[`${e}pSTATS`]=`- STR: ${T} kg
- SST: ${I} kg
- SPE: ${M} km/h
- Aura: ${D}`,commit(),toast("success",`${e} attributes and aura fixed!`);return}if(t.target.classList.contains("wu-delete-char")){const e=decodeURIComponent(t.target.getAttribute("data-char"));if(!confirm(`Are you sure you want to completely delete ${e} and their variables?`))return;const s=parseJson(a.charPrefixMap),i=s[e];if(i){const n=i.prefix||(Array.isArray(i)?i[0]:i);if(n){/^g\d+$/.test(n)&&(s.__del||(s.__del=[]),s.__del.includes(n)||s.__del.push(n));const b=getInv();delete b.by_char[n];for(const h of Object.keys(b.by_item))delete b.by_item[h][n],Object.keys(b.by_item[h]).length===0&&delete b.by_item[h];a.rpinv=JSON.stringify(b);for(const h of Object.keys(a))if(h.startsWith(n)){const x=h.substring(n.length);/^\d/.test(x)||delete a[h]}}delete s[e],a.charPrefixMap=JSON.stringify(s),saveMeta();const r=e.replace(/[^a-zA-Z0-9]/g,"_");activeCharId===r&&(activeCharId=null),renderUI()}return}if(t.target.id==="wu-clear-fight"){a.battleData="{}",a.worldelements="{}",a.battleStatus="";const e=parseJson(a.charPrefixMap);Object.entries(e).forEach(([s,i])=>{if(s.startsWith("_"))return;let n=i.prefix||(Array.isArray(i)?i[0]:i);if(typeof n!="string")return;const r=parseJson(a[`${n}condi`]);delete r.inShield,delete r.boundByID,delete r.activeChainsID,a[`${n}condi`]=JSON.stringify(r)}),commit();return}if(t.target.id==="wu-args-copy"){const e=readArgs(ui_container.find("#wu-args-input").val());e&&copyText(`{{// ${e.ok.join(", ")} }}`).then(s=>s&&toast("success","Copied!"));return}if(t.target.id==="wu-create-user-btn"||t.target.id==="wu-args-create"){t.preventDefault();const e=getUserName();if(!isChatValid()||!e)return;if(t.target.id==="wu-args-create"){const v=readArgs(ui_container.find("#wu-args-input").val());if(!v)return;for(const[T,I]of Object.entries(v.vals))setCu(T,I)}const s=parseJson(a.charPrefixMap);if(s[e]){toast("warning",`${e} already exists!`),renderUI();return}const i=(v,T)=>cuNum(v)??(CU_DEFAULTS[T]!==""&&CU_DEFAULTS[T]!==void 0?Number(CU_DEFAULTS[T]):void 0),n=(v,T,I)=>i(v,T)??I,r="prota1",b=cuVal("race")||CU_DEFAULTS.race||"Human",h=i("sei","sei"),x=cuVal("color")||CU_DEFAULTS.color||void 0,k=(cuVal("mres")||CU_DEFAULTS.mres||"").split(",").map(v=>v.trim()).filter(Boolean),_=clamp(n("meaffinity","meaffinity",50),0,100);let R=clamp(n("maaffinity","maaffinity",50),0,100);const U=Math.max(0,n("reg0","reg0",30));let N=i("reg1","reg1");const j=i("ctrl","ctrl"),D=i("au-ctrl","auctrl"),d={STR:Math.max(0,n("str","str",30)),SST:Math.max(0,n("sst","sst",0)),AGI:Math.max(0,n("agi","agi",40)),SPE:Math.max(0,n("spe","spe",25)),DEF:Math.max(0,n("def","def",35)),MP:Math.max(0,n("mp","mp",0)),STA:Math.max(100,n("sta","sta",400))};d.STR>d.DEF&&(d.STR=d.DEF),d.SPE>d.AGI&&(d.SPE=d.AGI);const y={};for(const[v,T,I]of[["STR","min-str","minstr"],["SST","min-sst","minsst"],["SPE","min-spe","minspe"]]){const M=i(T,I);M!==void 0&&(y[v]=Math.min(d[v],Math.max(0,M)))}d.MP===0&&(d.SST=0,R=0,N=void 0,delete y.SST),s[e]={prefix:r,...h!==void 0?{sei:h}:{},race:b,...x?{color:x}:{},meaffinity:_,reg0:U,maaffinity:R,...N!==void 0?{reg1:Math.max(0,N)}:{},...j!==void 0?{ctrl:clamp(j,0,100)}:{},...D!==void 0?{au_ctrl:clamp(D,0,100)}:{},...k.length?{mres:k}:{},...Object.keys(y).length?{min:y}:{},bSTATS:d};const{STR:F,SST:m,AGI:o,SPE:f,MP:A,STA:O}=d;a.charPrefixMap=JSON.stringify(s),a[`${r}condi`]="{}",Object.keys(y).length&&(a[`${r}com`]="100"),a[`${r}pSTATSjson`]=JSON.stringify({STR:F,SST:m,SPE:f,AGI:o,MP:A,STA:O}),a[`${r}pSTATS`]=`- STR: ${F} kg
- SST: ${m} kg
- SPE: ${f} km/h`,a[`${r}STATS`]=["STR","SST","AGI","SPE","DEF","MP","STA"].map(v=>`- ${v} ${d[v]}`).join(`
`)+`
- Melee Affinity: ${_}%
- Magic Affinity: ${R}%`,activeCharId=e.replace(/[^a-zA-Z0-9]/g,"_"),commit(),toast("success",`${e} created (prefix: ${r})!`);return}};const syncArgsFromForm=()=>{const t=Object.entries(CU_ARGS).map(([a,u])=>{const p=cuVal(u)||CU_DEFAULTS[a]||"";return p?`${a} ${p}`:""}).filter(Boolean);ui_container.find("#wu-args-input").val(t.join(", "))};ui_container[0].oninput=t=>{t.target.id?.startsWith("wu-cu-")&&syncArgsFromForm()},ui_container[0].onchange=function(t){if(!t.target.id?.startsWith("wu-cu-"))return;if(t.target.type==="number"){const g=t.target.id.slice(6),e=cuNum(g);if(e!==void 0){const s=["meaffinity","maaffinity","ctrl","au-ctrl"].includes(g)?clamp(e,0,100):Math.max(0,e);s!==e&&setCu(g,s)}}const a=cuNum("str"),u=cuNum("def");a!==void 0&&u!==void 0&&a>u&&setCu("str",u);const p=cuNum("spe"),l=cuNum("agi");p!==void 0&&l!==void 0&&p>l&&setCu("spe",l),(cuNum("sta")??100)<100&&setCu("sta",100),(cuNum("mp")??(CU_DEFAULTS.mp!==""?Number(CU_DEFAULTS.mp):1))<=0&&(t.target.id==="wu-cu-mp"&&setCu("mp",0),(t.target.id==="wu-cu-mp"||(cuNum("sst")??0)>0)&&setCu("sst",0),(t.target.id==="wu-cu-mp"||(cuNum("maaffinity")??0)>0)&&setCu("maaffinity",0),(t.target.id==="wu-cu-mp"||(cuNum("reg1")??0)>0)&&setCu("reg1",0),cuNum("min-sst")!==void 0&&setCu("min-sst",0)),syncArgsFromForm()};function saveFieldValue(t,a){const u=t.attr("data-type"),p=t.attr("data-key"),l=a.trim(),w=isNaN(Number(l))?l:Math.max(0,Number(l)),g=getVariables();if(u==="map"){const e=decodeURIComponent(t.attr("data-char")),s=parseJson(g.charPrefixMap);s[e]&&(Array.isArray(s[e].v)&&Array.isArray(s.__vals)&&(s[e].v=s[e].v.filter(i=>!(p in(s.__vals[i]||{}))),s[e].v.length||delete s[e].v),p==="race"?s[e].race=l:s[e][p]=l===""?void 0:w,g.charPrefixMap=JSON.stringify(s))}else if(u==="var"){const e=decodeURIComponent(p);g[e]=e.endsWith("com")&&l!==""&&!isNaN(Number(l))?String(clamp(Number(l),0,100)):l}else if(u==="pstat"){const s=decodeURIComponent(t.attr("data-prefix")||"")+"pSTATSjson";let i=parseJson(g[s]);l===""?delete i[p]:i[p]=w,g[s]=JSON.stringify(i)}else if(u==="bstat"){const e=decodeURIComponent(t.attr("data-prefix")||"");let s=parseJson(g.charPrefixMap),i=Object.values(s).find(n=>n.prefix===e);if(i){i.bSTATS||(i.bSTATS={});let n=i.bSTATS;const r=getForm(i,e,g);r!=="normal"&&i.forms?.[r]?.[p]!==void 0&&(n=i.forms[r]),l===""?delete n[p]:n[p]=w,g.charPrefixMap=JSON.stringify(s)}}saveMeta()}return ui_container.css({border:"none","border-radius":"0"}),renderUI(),{id:TOOL_ID,name:TOOL_NAME};

