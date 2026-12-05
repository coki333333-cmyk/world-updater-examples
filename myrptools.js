const TOOL_ID = "myrptools";
const TOOL_NAME = "My RP tools";
let activeCharId = null;
let activeMainTab = 'chars';
let activeGuideTab = 'main';
const esc = (v) => String(v ?? '').replace(/"/g, '&quot;');
const getCtx = () => window.SillyTavern?.getContext?.() || context;
const isChatValid = () => { const c = getCtx(); return Boolean(c && (c.chatId || c.groupId) && Array.isArray(c.chat) && c.chat.length > 0); };
const getUserName = () => (getCtx()?.name1 || '').trim();
const getVariables = () => {
    const ctx = getCtx();
    if (!ctx || (!ctx.chatId && !ctx.groupId) || !ctx.chatMetadata) return {};
    if (!ctx.chatMetadata.variables || typeof ctx.chatMetadata.variables !== 'object') {
        ctx.chatMetadata.variables = {};
    }
    return ctx.chatMetadata.variables;
};

const parseJson = (s, fb = {}) => { try { return JSON.parse(s || JSON.stringify(fb)); } catch { return fb; } };
const escTags = (s) => String(s).replace(/</g, '&lt;').replace(/>/g, '&gt;');
const stripItemArgs = (args, name) => {
    for (const [k, arr] of Object.entries(args)) {
        if (Array.isArray(arr) && !(args[k] = arr.filter(i => i !== name)).length) delete args[k];
    }
};
const saveMeta = () => { if (typeof context.saveMetadata === 'function') context.saveMetadata(); };

const getInv = () => {
    const inv = parseJson(getVariables()['rpinv']);
    return { by_char: inv.by_char || {}, by_item: inv.by_item || {} };
};

const getForm = (data, prefix, vars) => vars[`${prefix}form`] || data.default || 'normal';

const getBStats = (data, prefix, vars) => {
    const bStats = { ...(data.bSTATS || {}) };
    const form = getForm(data, prefix, vars);
    if (form !== 'normal' && data.forms?.[form]) {
        const { color, ...formStats } = data.forms[form];
        Object.assign(bStats, formStats);
    }
    return bStats;
};

const commit = () => { renderUI(); saveMeta(); };

const kvRow = (k = '', v = '') => `
    <div class="wu-kv-row">
        <input type="text" class="wu-input wu-new-item-key" placeholder="Key" value="${esc(k)}">
        <input type="text" class="wu-input wu-new-item-val" placeholder="Value" value="${esc(v)}">
        <button class="wu-btn wu-remove-kv">X</button>
    </div>`;

const argRow = (a = '') => `
    <div class="wu-arg-row">
        <input type="text" class="wu-input wu-new-item-arg" placeholder="Custom Argument" value="${esc(a)}">
        <button class="wu-btn wu-remove-arg">X</button>
    </div>`;

const row = (attrs, label, raw, fallback) =>
    `<div class="wu-stat-item wu-val-wrap">
        <div class="wu-stat-label">${label}</div>
        <input type="text" class="wu-input wu-val-input" ${attrs} data-raw="${esc(raw)}" value="${esc(raw)}" placeholder="${esc(fallback)}">
    </div>`;

const CU_ARGS = { // "Cu" KKKKKKKKKKKKKKKKKK vtnc claude
    race: 'race', sei: 'sei', color: 'color', mres: 'mres',
    meaffinity: 'meaffinity', maaffinity: 'maaffinity', reg0: 'reg0', reg1: 'reg1',
    ctrl: 'ctrl', auctrl: 'au-ctrl',
    str: 'str', sst: 'sst', agi: 'agi', spe: 'spe', def: 'def', mp: 'mp', sta: 'sta',
    minstr: 'min-str', minsst: 'min-sst', minspe: 'min-spe'
};
const CU_TEXT = ['race', 'color', 'mres'];

const CU_DEFAULTS = {
    race: 'Human', sei: '', color: '', mres: '',
    meaffinity: '50', maaffinity: '0', reg0: '30', reg1: '0',
    ctrl: '100', auctrl: '100',
    str: '30', sst: '0', agi: '40', spe: '25', def: '35', mp: '0', sta: '400',
    minstr: '30', minsst: '0', minspe: '25'
};

const toast = (type, msg) => window.toastr?.[type](msg);
const copyText = async (t) => {
    try { await navigator.clipboard.writeText(t); return true; }
    catch { prompt('Clipboard access denied. Copy the text below:', t); return false; }
};

const parseCuArgs = (text) => {
    const vals = {}, ok = [], bad = [];
    let last = '';
    String(text ?? '').replace(/\{\{\s*\/\/|\}\}/g, '').split(/[,\n]+/).forEach(raw => {
        const chunk = raw.trim().replace(/\s+/g, ' ');
        if (!chunk) return;
        const m = chunk.match(/^([\w-]+)[\s:=]+(.+)$/);
        const key = m ? m[1].toLowerCase().replace(/[^a-z0-9]/g, '') : '';
        const id = Object.hasOwn(CU_ARGS, key) ? CU_ARGS[key] : null;
        if (!id) {
            if (last === 'mres' && !/\d/.test(chunk)) { vals.mres += ', ' + chunk; ok.push(chunk); }
            else bad.push(chunk);
            return;
        }
        last = id;
        const v = m[2];
        let val = null;
        if (CU_TEXT.includes(id)) val = v;
        else if (id === 'sei') { if (/^[01]$/.test(v)) val = v; }
        else if (/^\d+(\.\d+)?%?$/.test(v)) val = parseFloat(v);
        if (val === null) bad.push(chunk);
        else { vals[id] = val; ok.push(chunk); }
    });
    return { vals, ok, bad };
};

const readArgs = (text) => {
    const r = parseCuArgs(text);
    if (r.bad.length) toast('warning', `Ignored (${r.bad.length}): ${escTags(r.bad.slice(0, 5).join(' | '))}`);
    if (!r.ok.length) { toast('error', 'No valid arguments found.'); return null; }
    return r;
};

const cuVal = (id) => (ui_container.find('#wu-cu-' + id).val() ?? '').toString().trim();
const cuNum = (id) => { const v = cuVal(id); return (v === '' || isNaN(Number(v))) ? undefined : Number(v); };
const setCu = (id, v) => ui_container.find('#wu-cu-' + id).val(v);
const clamp = (n, min, max) => Math.max(min, Math.min(max, n));

function renderUI() {
    const variables = getVariables();

    const css = `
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
    `;

    const charPrefixMap = parseJson(variables['charPrefixMap']);
    const sharedVals = charPrefixMap.__vals;
    for (const [k, c] of Object.entries(charPrefixMap)) {
        if (k.startsWith('_')) delete charPrefixMap[k];
        else if (c && typeof c === 'object' && !Array.isArray(c)) {
            const { v, ...own } = c;
            charPrefixMap[k] = Object.assign({}, ...(v || []).map(i => sharedVals?.[i]), own);
        }
    }
    // Load and self-heal rpinv
        const rpinv = getInv();
        rpinv.by_char = {}; 
        for (const [iName, holders] of Object.entries(rpinv.by_item)) {
            for (const [pref, qty] of Object.entries(holders)) {
                if (qty > 0) {
                    if (!rpinv.by_char[pref]) rpinv.by_char[pref] = {};
                    rpinv.by_char[pref][iName] = true;
                }
            }
        }
        variables['rpinv'] = JSON.stringify(rpinv); // Save healed state

    const rpitems = parseJson(variables['rpitems']);
    const rpinvargs = parseJson(variables['rpinvargs']);
    let itemOptions = Object.keys(rpitems).map(i => `<option value="${i}">${i}</option>`).join('');
    const validIds = Object.keys(charPrefixMap).map(n => n.replace(/[^a-zA-Z0-9]/g, '_'));
    const isValidChat = isChatValid();
    const userName = getUserName();
    const CREATE_USER_TAB_ID = '__create_user__';
    const needsUserCreate = Boolean(isValidChat && userName && !charPrefixMap[userName]);
    if (needsUserCreate) validIds.push(CREATE_USER_TAB_ID);
    if (activeCharId && !validIds.includes(activeCharId)) activeCharId = null;
    let tabsHtml = `<div class="wu-mrpt-tabs">
    `;

    let contentHtml = `<div class="wu-mrpt-contents">`;

    let isFirst = true;

    for (const [charName, data] of Object.entries(charPrefixMap)) {
        const prefix = data.prefix || "";
        const safeId = charName.replace(/[^a-zA-Z0-9]/g, '_');
        const mapAttr = (key) => `data-type="map" data-char="${encodeURIComponent(charName)}" data-key="${key}"`;
        const varAttr = (k) => `data-type="var" data-key="${encodeURIComponent(prefix + k)}"`;
        const statAttr = (type, key) => `data-type="${type}" data-prefix="${encodeURIComponent(prefix)}" data-key="${key}"`;
        const activeClass = (activeCharId ? safeId === activeCharId : isFirst) ? "active" : "";
        
        tabsHtml += `<div class="wu-mrpt-tab ${activeClass}" data-target="${safeId}" title="${charName}">${charName}</div>`;
        const pStatsJson = parseJson(variables[prefix + 'pSTATSjson']);
        const bStats = getBStats(data, prefix, variables);
        
        let com = variables[`${prefix}com`] || "0";
        let aura = variables[`${prefix}aura`] || "None";
        
        const invKeys = Object.keys(rpinv.by_char[prefix] || {});
        const invHtml = invKeys.length
            ? invKeys.map(k => `<span class="wu-inv-item">${k} <span class="wu-inv-qty">x${rpinv.by_item[k][prefix]}</span></span>`).join('')
            : '<span style="color:#888; font-style: italic;">Inventory is empty.</span>';

        const curStat = (k) => pStatsJson[k] || Math.round((bStats[k] || 0) * (parseFloat(com) / 100)) || 0;
        const curPool = (k) => pStatsJson[k] !== undefined ? pStatsJson[k] : (bStats[k] !== undefined ? bStats[k] : '?');

        let customVarsHtml = "";
        if (Array.isArray(data.cuvar)) {
            data.cuvar.forEach(suffix => {
                const rawVal = variables[prefix + suffix] ?? "";
                const label = suffix.charAt(0).toUpperCase() + suffix.slice(1).toLowerCase();
                customVarsHtml += row(varAttr(suffix), label, rawVal, "Not set");
            });
        }

        contentHtml += `
        <div class="wu-mrpt-content ${activeClass}" data-content-id="${safeId}">
            <div style="float: right; display: flex; gap: 6px;">
                <button class="wu-btn wu-apply-char">Apply</button>
                <button class="wu-btn wu-reset-char">Reset</button>
            </div>
            <h2 class="wu-h2">
                ${charName} <span class="wu-val-wrap" style="font-size: 0.6em; color: #aaa;">(<input type="text" class="wu-input wu-val-input" data-type="map" data-char="${encodeURIComponent(charName)}" data-key="race" data-raw="${esc(data.race ?? '')}" value="${esc(data.race ?? '')}" placeholder="Unknown">)</span>
            </h2>
            
            ${row(mapAttr('meaffinity'), 'Melee Affinity', data.meaffinity ?? '', '?')}
            ${row(mapAttr('maaffinity'), 'Magic Affinity', data.maaffinity ?? '', '?')}
            <br>
            ${row(varAttr('com'), 'Power', com, '0')}
            ${row(varAttr('aura'), 'Active Aura', aura, 'None')}
            ${customVarsHtml}
            <br>
            ${['STR', 'SST', 'SPE'].map(k => row(statAttr('pstat', k), `Current ${k}`, pStatsJson[k] ?? '', curStat(k))).join('')}
            <br>
            <h3 class="wu-h3">Base Stats</h3>
            ${['STR', 'SST', 'AGI', 'SPE', 'DEF', 'MP', 'STA'].map(statKey => (statKey === 'STA' || statKey === 'MP') ? `
                <div class="wu-stat-item wu-val-wrap">
                    <div class="wu-stat-label">${statKey}</div>
                    <input type="text" class="wu-input wu-val-input" data-type="pstat" data-prefix="${encodeURIComponent(prefix)}" data-key="${statKey}" data-raw="${esc(pStatsJson[statKey] ?? '')}" value="${esc(pStatsJson[statKey] ?? '')}" placeholder="${esc(curPool(statKey))}">
                    <span style="color: #888; margin: 0 4px;">/</span>
                    <input type="text" class="wu-input wu-val-input" data-type="bstat" data-prefix="${encodeURIComponent(prefix)}" data-key="${statKey}" data-raw="${esc(bStats[statKey] ?? '')}" value="${esc(bStats[statKey] ?? '')}" placeholder="?">
                </div>
            ` : row(statAttr('bstat', statKey), statKey, bStats[statKey] ?? '', '?')).join('')}

            <br>
            <button class="wu-btn wu-fix-stats wu-wide" data-prefix="${prefix}" data-race="${esc(data.race ?? '')}" data-color="${esc(data.color ?? '')}">Fix Attributes & Aura</button>

            <h3 class="wu-h3">Inventory</h3>
            <div>${invHtml}</div>
            <div style="margin-top: 10px;">
                <select class="wu-input wu-item-select">${itemOptions || '<option value="">(Empty)</option>'}</select>
                <button class="wu-btn wu-give-item" data-prefix="${prefix}">Give</button>
                <button class="wu-btn wu-take-item" data-prefix="${prefix}">Remove</button>
            </div>
            <div style="margin-top: 20px;">
                <button class="wu-btn wu-delete-char wu-wide wu-danger" data-char="${encodeURIComponent(charName)}">Delete Character</button>
            </div>
        </div>`;
        isFirst = false;
    }

    if (needsUserCreate) {
        const createActive = (activeCharId ? activeCharId === CREATE_USER_TAB_ID : isFirst) ? "active" : "";
        const cuRow = (id, label, placeholder = '', type = 'number') => `
            <div class="wu-stat-item">
                <div class="wu-stat-label">${label}</div>
                <input type="${type}" id="${id}" class="wu-input" placeholder="${esc(placeholder)}" ${type === 'number' ? 'min="0"' : ''}>
            </div>`;

        tabsHtml += `<div class="wu-mrpt-tab ${createActive}" data-target="${CREATE_USER_TAB_ID}" title="Create ${esc(userName)}">+ ${esc(userName)}</div>`;
        contentHtml += `
        <div class="wu-mrpt-content ${createActive}" data-content-id="${CREATE_USER_TAB_ID}">
            <h2 class="wu-h2">Create ${esc(userName)}</h2>

                <div style="margin-bottom: 14px;">
                    <div style="color: #8a8a94; margin-bottom: 4px;">Alternatively, use this and paste into your persona!</div>
                    <textarea id="wu-args-input" class="wu-input" rows="2" style="width: 100%; box-sizing: border-box; resize: vertical;" placeholder="str 100, sst 200"></textarea>
                    <button class="wu-btn" id="wu-args-copy">Copy</button>
                    <button class="wu-btn" id="wu-args-create">Create</button>
                </div>
            <h3 class="wu-h3">Profile</h3>
            ${cuRow('wu-cu-race', 'Race', 'Human', 'text')}
            <div class="wu-stat-item">
                <div class="wu-stat-label">Gender</div>
                <select id="wu-cu-sei" class="wu-input">
                    <option value="">They/Their</option>
                    <option value="0">Male (He/Him)</option>
                    <option value="1">Female (She/Her)</option>
                </select>
            </div>
            ${cuRow('wu-cu-color', 'Aura Color', 'works only with youkai', 'text')}
            ${cuRow('wu-cu-mres', 'Magic Element Resistance', 'see guide', 'text')}

            <h3 class="wu-h3">Affinities &amp; Regeneration</h3>
            ${cuRow('wu-cu-meaffinity', 'Melee Affinity (%)', '50')}
            ${cuRow('wu-cu-maaffinity', 'Magic Affinity (%)', '50')}
            ${cuRow('wu-cu-reg0', 'Stamina Regeneration', '30')}
            ${cuRow('wu-cu-reg1', 'Mana Regeneration', '30')}

            <h3 class="wu-h3">Control</h3>
            ${cuRow('wu-cu-ctrl', 'Power Control (0-100)', 'Optional')}
            ${cuRow('wu-cu-au-ctrl', 'Aura Control (0-100)', 'Optional')}

            <h3 class="wu-h3">Base Stats</h3>
            ${cuRow('wu-cu-str', 'Strength', '30')}
            ${cuRow('wu-cu-sst', 'Spiritual Strength', '0')}
            ${cuRow('wu-cu-agi', 'Agility', '40')}
            ${cuRow('wu-cu-spe', 'Speed', '25')}
            ${cuRow('wu-cu-def', 'Defense', '35')}
            ${cuRow('wu-cu-mp', 'Mana Points', '0')}
            ${cuRow('wu-cu-sta', 'Stamina', '400')}

            <h3 class="wu-h3">Minimum Power Floor (Optional)</h3>
            ${cuRow('wu-cu-min-str', 'Min Strength', 'Optional')}
            ${cuRow('wu-cu-min-sst', 'Min Spiritual Strength', 'Optional')}
            ${cuRow('wu-cu-min-spe', 'Min Speed', 'Optional')}

            <div style="margin-top: 16px;">
                <button class="wu-btn wu-wide" id="wu-create-user-btn">Create Character</button>
            </div>
        </div>`;
    }

    if (isFirst && !needsUserCreate) {
        tabsHtml += `<div style="padding:15px;color:#888; text-align: center; font-style: italic;">No characters</div>`;
        contentHtml += `
        <div class="wu-mrpt-content active">
            not found
        </div>`;
    }

    tabsHtml += `</div>`;
    contentHtml += `</div>`;
    
    let itemsUi = `
        <div class="wu-item-creator">
            <h2 class="wu-h2">Items</h2>
            <fieldset class="wu-fs" ${isValidChat ? '' : 'disabled'}>
                <div style="margin-bottom: 15px;">
                    <select id="wu-target-item-select" class="wu-input">
                        <option value="">(Select Item)</option>
                        ${itemOptions}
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
            <pre class="wu-pre">${JSON.stringify(rpitems, null, 2)}</pre>
            <h3 class="wu-h3">Arguments</h3>
            <pre class="wu-pre">${JSON.stringify(rpinvargs, null, 2)}</pre>
        </div>`;

    const battleData = parseJson(variables['battleData']);
    const worldElements = parseJson(variables['worldelements']);
    const attackList = parseJson(variables['rp_attack_list'], { melee: {}, magic: {} });
    
    let attacksUi = `
        <div style="padding: 15px; display: flex; flex-direction: column; height: 100%; box-sizing: border-box; overflow: hidden;">
            <h2 class="wu-h2">All moves</h2>
            <div style="display: flex; gap: 15px; flex: 1; overflow: hidden;">
                
                <div style="flex: 1; overflow-y: auto; padding-right: 5px;">
                    <h3 class="wu-h3">Original magic</h3>
                    <div style="display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 20px;">
                        ${ Object.keys(attackList.magic).map(a => `<button class="wu-btn wu-atk-badge" data-type="magic" data-name="${a}" style="background: #2a3b4c;">${a}</button>`).join('')}
                    </div>
                    
                    <h3 class="wu-h3">Melee attacks</h3>
                    <div style="display: flex; flex-wrap: wrap; gap: 6px;">
                        ${ Object.keys(attackList.melee).map(a => `<button class="wu-btn wu-atk-badge" data-type="melee" data-name="${a}" style="background: #4c2a2a;">${a}</button>`).join('')}
                    </div>
                </div>
                
                <div style="flex: 1; background: #101013; border-radius: 6px; padding: 12px; overflow-y: auto;" id="wu-atk-details">
                </div>
                
            </div>
        </div>`;

    let fightUi = `
        <div style="padding: 15px; display: flex; flex-direction: column; height: 100%; box-sizing: border-box; overflow-y: auto;">
            <h2 class="wu-h2">Fight Data</h2>
            <button class="wu-btn wu-danger" id="wu-clear-fight" style="margin-bottom: 10px;">Clear All Fight Data</button>
            
            <h3 class="wu-h3">Active Battles (battleData)</h3>
            <pre class="wu-pre">${JSON.stringify(battleData, null, 2)}</pre>
            
            <h3 class="wu-h3">World Elements (Shields/Chains)</h3>
            <pre class="wu-pre">${JSON.stringify(worldElements, null, 2)}</pre>
        </div>`;

// explanation
    const gActive = (id) => activeGuideTab === id ? 'active' : '';
    let guideUi = `
        <div class="wu-mrpt-tabs">
            <div class="wu-guide-tab ${gActive('main')}" data-guide="main">Main</div>
            <div class="wu-guide-tab ${gActive('attributes')}" data-guide="attributes">Attributes</div>
            <div class="wu-guide-tab ${gActive('elements')}" data-guide="elements">Elements</div>
            <div class="wu-guide-tab ${gActive('commands')}" data-guide="commands">Commands</div>
            <div class="wu-guide-tab ${gActive('items')}" data-guide="items">Items</div>
        </div>
        <div class="wu-mrpt-contents">
            <div class="wu-guide-content ${gActive('main')}" data-guide-content="main">
                <h2 class="wu-h2">Main</h2>
        <!-- start -->
                This tool makes creating characters and items easier!<br>Sorry if it&#x27;s a 
                bit buggy, there&#x27;re a lot to fix<br>All the prompt blocks are unminified, 
                so you can see the code<br>(This tool is made by the extension&#x27;s creator)
        <!-- end -->
            </div>
            <div class="wu-guide-content ${gActive('attributes')}" data-guide-content="attributes">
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
        <div class="wu-guide-content ${gActive('elements')}" data-guide-content="elements">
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
            <div class="wu-guide-content ${gActive('commands')}" data-guide-content="commands">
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
            <div class="wu-guide-content ${gActive('items')}" data-guide-content="items">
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
        </div>`;

    let finalHtml = `
        <style>${css}</style>
        <div class="wu-mrpt-viewer">
            <div class="wu-main-tabs">
                <button id="wu-refresh-btn" title="Refresh Data">&#x21bb;</button>
                <button class="wu-main-tab-btn" data-main="chars">Characters</button>
                <button class="wu-main-tab-btn" data-main="items">Items Maker</button>
                <button class="wu-main-tab-btn" data-main="fight">Fight</button>
                <button class="wu-main-tab-btn" data-main="attacks">Attacks</button>
                <button class="wu-main-tab-btn" data-main="guide">Guide</button>
            </div>
            <div id="main-view-chars" class="wu-main-view">${tabsHtml}${contentHtml}</div>
            <div id="main-view-items" class="wu-main-view">${itemsUi}</div>
            <div id="main-view-fight" class="wu-main-view">${fightUi}</div>
            <div id="main-view-attacks" class="wu-main-view">${attacksUi}</div>
            <div id="main-view-guide" class="wu-main-view">${guideUi}</div>
            <div class="wu-kukinotxt">
                    <span>made with love kuki! early test</span>
                </div>
        </div>`;

    ui_container.html(finalHtml);
    ui_container.find('.wu-main-tab-btn, .wu-main-view').removeClass('active');
    ui_container.find(`.wu-main-tab-btn[data-main="${activeMainTab}"]`).addClass('active');
    ui_container.find(`#main-view-${activeMainTab}`).addClass('active');
    if (needsUserCreate) syncArgsFromForm();
}

ui_container[0].onclick = function(e) {
    const vars = getVariables();
    const delItem = (target) => {
        const [rpitems, rpinv, rpinvargs] = ['rpitems', 'rpinv', 'rpinvargs'].map(k => parseJson(vars[k]));
        delete rpitems[target];
        if (rpinv.by_item) delete rpinv.by_item[target];
        stripItemArgs(rpinvargs, target);
        Object.assign(vars, { rpitems: JSON.stringify(rpitems), rpinv: JSON.stringify(rpinv), rpinvargs: JSON.stringify(rpinvargs) });
    };
    const atkBadge = e.target.closest('.wu-atk-badge');
    if (atkBadge) {
        e.preventDefault();
        const aName = atkBadge.getAttribute('data-name');
        const aType = atkBadge.getAttribute('data-type');
        const data = parseJson(vars['rp_attack_list'], { melee: {}, magic: {} })[aType]?.[aName] || {};
        const line = (k, v) => `<div><strong style="color:#aaa;">${k}:</strong> ${v}</div>`;
        let info, syntax, ex, exLabel = 'Example';

        if (aType === 'magic' && data.isSpecial) {
            info = line('Description', data.desc || 'No description') + line('Tag Used', '&lt;ma&gt;');
            syntax = data.syntax || `<ma>${aName}</ma>`;
            ex = data.example || `<ma>${aName}</ma>`;
        } else if (aType === 'magic') {
            const elReq = data.forceElement ? `<span style="color:#ff6666;">${data.forceElement}</span>` : (data.defElement ? `${data.defElement} (Default)` : 'Requires Element prefix');
            info = line('Type', data.type) + line('Aliases', data.aliases?.length ? data.aliases.join(', ') : 'None') + line('Element', elReq) + (data.desc ? line('Description', data.desc) : '');
            syntax = data.syntax || `<ma>${data.forceElement ? '' : '[element] '}${aName}, ...</ma>`;
            ex = data.example || 'No example available (this spell has no args defined)';
        } else {
            info = line('Type', data.type) + line('Intensity', `${data.intensity ?? 1.0}x`);
            syntax = `<at>${aName}, Amount, BodyPart, Target</at>`;
            ex = `<at>${aName}, 3, head, Enemy</at>`;
            exLabel = 'Ex';
        }

        ui_container.find('#wu-atk-details').html(`
            <h3 style="margin-top:0; color:#fff; text-transform: capitalize;">${aName}</h3>
            <div style="margin-bottom: 10px; font-size: 0.95em;">${info}</div>
            <div style="background: #16161a; padding: 10px; border-radius: 6px; font-family: monospace; font-size: 0.9em; margin-bottom: 10px;">${escTags(syntax)}</div>
            <div style="font-size: 0.85em; color: #aaa;"><strong>${exLabel}:</strong> ${escTags(ex)}</div>
        `);
        return;
    }
    if (e.target.closest('#wu-refresh-btn')) {
        e.preventDefault();
        renderUI();
        return;
    }

    const switchTab = (btn, tabSel, paneSel, targetSel) => {
        ui_container.find(`${tabSel}, ${paneSel}`).removeClass('active');
        $(btn).addClass('active');
        ui_container.find(targetSel).addClass('active');
    };
    const tab = e.target.closest('.wu-mrpt-tab, .wu-guide-tab, .wu-main-tab-btn');
    if (tab) {
        e.preventDefault();
        if (tab.classList.contains('wu-mrpt-tab')) { activeCharId = tab.getAttribute('data-target'); switchTab(tab, '.wu-mrpt-tab', '.wu-mrpt-content', `.wu-mrpt-content[data-content-id="${activeCharId}"]`); }
        else if (tab.classList.contains('wu-guide-tab')) { activeGuideTab = tab.getAttribute('data-guide'); switchTab(tab, '.wu-guide-tab', '.wu-guide-content', `.wu-guide-content[data-guide-content="${activeGuideTab}"]`); }
        else { activeMainTab = tab.getAttribute('data-main'); switchTab(tab, '.wu-main-tab-btn', '.wu-main-view', `#main-view-${activeMainTab}`); }
        return;
    }

    // Give or Remove Items
    if (e.target.classList.contains('wu-give-item') || e.target.classList.contains('wu-take-item')) {
        const prefix = e.target.getAttribute('data-prefix');
        const selectedItem = $(e.target).siblings('.wu-item-select').val();
        if (!selectedItem) return;

        const rpinv = getInv();
        const holders = rpinv.by_item[selectedItem] ??= {};
        const qty = (holders[prefix] || 0) + (e.target.classList.contains('wu-give-item') ? 1 : -1);
        if (qty > 0) holders[prefix] = qty; else delete holders[prefix];
        if (!Object.keys(holders).length) delete rpinv.by_item[selectedItem];

        delete vars[`${prefix}inv`];
        vars['rpinv'] = JSON.stringify(rpinv);
        commit();
        return;
    }
    
    // Allow removing individual key-value rows
    const removeRow = e.target.closest('.wu-remove-kv, .wu-remove-arg');
    if (removeRow) { e.preventDefault(); $(removeRow).closest('.wu-kv-row, .wu-arg-row').remove(); return; }
    if (e.target.id === 'wu-add-kv-row' || e.target.id === 'wu-add-arg-row') {
        e.preventDefault();
        const isKv = e.target.id === 'wu-add-kv-row';
        ui_container.find(isKv ? '#wu-kv-container' : '#wu-arg-container').append(isKv ? kvRow() : argRow());
        return;
    }

    if (e.target.id === 'wu-load-item') {
        const target = ui_container.find('#wu-target-item-select').val();
        if (!target) return;
        const globals = parseJson(vars['rpitems']);
        const itemObj = globals[target];
        if (!itemObj) return;

        ui_container.find('#wu-new-item-name').val(target);
        ui_container.find('#wu-kv-container').html(Object.entries(itemObj).map(([k, v]) => kvRow(k, v)).join('') || kvRow());
        ui_container.find('#wu-arg-container').html(Object.entries(parseJson(vars['rpinvargs'])).filter(([, items]) => Array.isArray(items) && items.includes(target)).map(([a]) => argRow(a)).join('') || argRow());
        return;
    }

    if (e.target.id === 'wu-delete-item') {
        const target = ui_container.find('#wu-new-item-name').val().trim();
        if (!target) return;
        delItem(target);
        commit();
        return;
    }

    if (e.target.id === 'wu-save-item') {
        const iName = ui_container.find('#wu-new-item-name').val().trim();
        if (!iName) return;
        
        const globals = parseJson(vars['rpitems']);
        
        // Completely overwrite the item to ensure removed keys disappear
        globals[iName] = {}; 
        
        ui_container.find('.wu-kv-row').each(function() {
            const iKey = $(this).find('.wu-new-item-key').val().trim();
            const iVal = $(this).find('.wu-new-item-val').val().trim();
            
            if (iKey) {
                globals[iName][iKey] = iVal;
            }
        });
        
        vars['rpitems'] = JSON.stringify(globals);
        const rpinvargs = parseJson(vars['rpinvargs']);
        stripItemArgs(rpinvargs, iName);

        ui_container.find('.wu-arg-row').each(function() {
            const iArg = $(this).find('.wu-new-item-arg').val().trim();
            if (iArg) {
                if (!Array.isArray(rpinvargs[iArg])) rpinvargs[iArg] = [];
                if (!rpinvargs[iArg].includes(iName)) {
                    rpinvargs[iArg].push(iName);
                }
            }
        });

        vars['rpinvargs'] = JSON.stringify(rpinvargs);
        commit();
        return;
    }


    if (e.target.classList.contains('wu-apply-char')) {
        e.preventDefault();
        const $content = $(e.target).closest('.wu-mrpt-content');
        $content.find('.wu-val-input').each(function() {
            const $inp = $(this);
            if ($inp.val().trim() !== ($inp.attr('data-raw') ?? '').trim()) {
                saveFieldValue($inp, $inp.val());
            }
        });
        commit();
        toast('success', 'Changes applied!');
        return;
    }

    if (e.target.classList.contains('wu-reset-char')) {
        e.preventDefault();
        renderUI();
        toast('info', 'Changes reset.');
        return;
    }

    if (e.target.classList.contains('wu-fix-stats')) {
        e.preventDefault();
        const prefix = e.target.getAttribute('data-prefix');
        const race = e.target.getAttribute('data-race') || 'Human';
        const color = e.target.getAttribute('data-color') || '';

        let charMap = parseJson(vars['charPrefixMap']);
        let charData = Object.values(charMap).find(c => c.prefix === prefix) || {};
        const bStats = getBStats(charData, prefix, vars);
        let minStats = charData.min || bStats;
        
        let comValue = parseFloat(vars[`${prefix}com`]);
        if (isNaN(comValue)) comValue = 100;
        let auValue = parseFloat(vars[`${prefix}au_val`]);
        if (isNaN(auValue)) auValue = comValue;

        const percentage = comValue / 100;
        const auPercentage = auValue / 100;
        const isAuraActive = vars[`${prefix}aura`] && vars[`${prefix}aura`] !== 'None' && vars[`${prefix}aura`] !== '[]';
        
        let activeSTA = (parseFloat(bStats.STA) || 0) * auPercentage;
        let expectedAura = '[]';
        let auraText = 'None';
        let finalAuraColor = color;

        if (!finalAuraColor) {
            const r = race.toLowerCase();
            const staVal = parseFloat(bStats.STA) || 0;
            const mpVal = parseFloat(bStats.MP) || 0;

            if (r === "angel") finalAuraColor = "Gold";
            else if (r === "demon") finalAuraColor = "Extremely black";
            else if (r === "youkai") finalAuraColor = "Dark purple";
            else {
                if (r !== "spirit" && mpVal >= 50000) finalAuraColor = "Strong purple";
                else if (staVal >= 200000) finalAuraColor = "Strong blue";
                else if (staVal >= 10000) finalAuraColor = "Light blue";
                else finalAuraColor = "White";
            }
        }

        if (isAuraActive && comValue > 0 && activeSTA >= 500) {
            let sizeCm = Math.floor(activeSTA / 25);
            const auraArr = [finalAuraColor];
            let sizeStr = "";
            let weightStr = "";
            if (sizeCm > 200) {
                auraArr.push("200");
                sizeStr = "2m";
                const weightKg = (activeSTA - 5000) / 500;
                const weightG = weightKg * 1000;
                auraArr.push(weightG.toFixed(0));
                weightStr = `; Intensity: ${weightKg >= 1 ? weightKg.toFixed(1) + 'kg' : weightG.toFixed(0) + 'g'}`;
            } else {
                auraArr.push(String(sizeCm));
                sizeStr = sizeCm >= 100 ? `${(sizeCm / 100).toFixed(2)}m` : `${sizeCm}cm`;
            }
            expectedAura = JSON.stringify(auraArr);
            auraText = `Color: ${finalAuraColor}; Size: ${sizeStr}${weightStr}`;
        }
        vars[`${prefix}aura`] = expectedAura;

        const getStat = (val, fallback = 10) => !isNaN(parseFloat(val)) ? parseFloat(val) : fallback;
        
        const minSTR = minStats.STR !== undefined ? minStats.STR : bStats.STR;
        const minSST = minStats.SST !== undefined ? minStats.SST : bStats.SST;
        const minSPE = minStats.SPE !== undefined ? minStats.SPE : bStats.SPE;

        const currentPStats = parseJson(vars[`${prefix}pSTATSjson`]);
        let currentSTA = currentPStats.STA !== undefined ? getStat(currentPStats.STA, getStat(bStats.STA)) : getStat(bStats.STA);
        let currentMP = getStat(currentPStats.MP, getStat(bStats.MP, 0));
        let staPercentage = currentSTA < 100 ? Math.max(0, currentSTA) / 100 : 1;

        let expectedSTR = Math.round(Math.max(getStat(minSTR), Math.round(getStat(bStats.STR) * percentage)) * staPercentage);
        let expectedSST = Math.max(getStat(minSST, 0), Math.round(getStat(bStats.SST, 0) * percentage));
        let expectedSPE = Math.round(Math.max(getStat(minSPE), Math.round(getStat(bStats.SPE) * percentage)) * staPercentage);
        let expectedAGI = Math.round(getStat(bStats.AGI) * staPercentage);

        vars[`${prefix}pSTATSjson`] = JSON.stringify({ STR: expectedSTR, SST: expectedSST, SPE: expectedSPE, AGI: expectedAGI, MP: currentMP, STA: currentSTA });
        vars[`${prefix}pSTATS`] = `- STR: ${expectedSTR} kg\n- SST: ${expectedSST} kg\n- SPE: ${expectedSPE} km/h\n- Aura: ${auraText}`;
        
        commit();
        toast('success', `${prefix} attributes and aura fixed!`);
        return;
    }

    if (e.target.classList.contains('wu-delete-char')) {
        const charName = decodeURIComponent(e.target.getAttribute('data-char'));
        if (!confirm(`Are you sure you want to completely delete ${charName} and their variables?`)) return;

        const charMap = parseJson(vars['charPrefixMap']);
        
        const charData = charMap[charName];
        if (charData) {
            const prefix = charData.prefix || (Array.isArray(charData) ? charData[0] : charData);
            if (prefix) {
                if (/^g\d+$/.test(prefix)) {
                    if (!charMap.__del) charMap.__del = [];
                    if (!charMap.__del.includes(prefix)) charMap.__del.push(prefix);
                }
                // Remove character from the dual-index inventory
                const rpinv = getInv();
                
                delete rpinv.by_char[prefix];
                for (const iName of Object.keys(rpinv.by_item)) {
                    delete rpinv.by_item[iName][prefix];
                    if (Object.keys(rpinv.by_item[iName]).length === 0) delete rpinv.by_item[iName];
                }
                vars['rpinv'] = JSON.stringify(rpinv);

                for (const key of Object.keys(vars)) {
                    if (key.startsWith(prefix)) {
                        const remainder = key.substring(prefix.length);
                        if (!/^\d/.test(remainder)) {
                            delete vars[key];
                        }
                    }
                }
            }
            delete charMap[charName];
            vars['charPrefixMap'] = JSON.stringify(charMap);
            saveMeta();
            
            const safeId = charName.replace(/[^a-zA-Z0-9]/g, '_');
            if (activeCharId === safeId) activeCharId = null;
            
            renderUI();
        }
        return;
    }

    if (e.target.id === 'wu-clear-fight') {
            vars['battleData'] = "{}";
            vars['worldelements'] = "{}";
            vars['battleStatus'] = "";

            const charMap = parseJson(vars['charPrefixMap']);

            Object.entries(charMap).forEach(([k, c]) => {
                if (k.startsWith('_')) return;
                let pf = c.prefix || (Array.isArray(c) ? c[0] : c);
                if (typeof pf !== 'string') return;
                const condi = parseJson(vars[`${pf}condi`]);
                
                delete condi.inShield;
                delete condi.boundByID;
                delete condi.activeChainsID;
                
                vars[`${pf}condi`] = JSON.stringify(condi);
            });

        commit();
        return;
    }

    if (e.target.id === 'wu-args-copy') {
        const r = readArgs(ui_container.find('#wu-args-input').val());
        if (r) copyText(`{{// ${r.ok.join(', ')} }}`).then(done => done && toast('success', 'Copied!'));
        return;
    }

    if (e.target.id === 'wu-create-user-btn' || e.target.id === 'wu-args-create') {
        e.preventDefault();
        const userName = getUserName();
        if (!isChatValid() || !userName) return;
        if (e.target.id === 'wu-args-create') {
            const r = readArgs(ui_container.find('#wu-args-input').val());
            if (!r) return;
            for (const [id, v] of Object.entries(r.vals)) setCu(id, v);
        }

        const charMap = parseJson(vars['charPrefixMap']);
        if (charMap[userName]) {
            toast('warning', `${userName} already exists!`);
            renderUI();
            return;
        }
        const optOr = (id, k) => cuNum(id) ?? (CU_DEFAULTS[k] !== '' && CU_DEFAULTS[k] !== undefined ? Number(CU_DEFAULTS[k]) : undefined);
        const numOr = (id, k, fb) => optOr(id, k) ?? fb;
        const prefix = 'prota1';
        const race = cuVal('race') || CU_DEFAULTS.race || 'Human';
        const sei = optOr('sei', 'sei');
        const color = (cuVal('color') || CU_DEFAULTS.color) || undefined;
        const mres = (cuVal('mres') || CU_DEFAULTS.mres || '').split(',').map(s => s.trim()).filter(Boolean);
        const meaffinity = clamp(numOr('meaffinity', 'meaffinity', 50), 0, 100);
        let maaffinity = clamp(numOr('maaffinity', 'maaffinity', 50), 0, 100);
        const reg0 = Math.max(0, numOr('reg0', 'reg0', 30));
        let reg1 = optOr('reg1', 'reg1');
        const ctrlRaw = optOr('ctrl', 'ctrl');
        const auCtrlRaw = optOr('au-ctrl', 'auctrl');

        const bSTATS = {
            STR: Math.max(0, numOr('str', 'str', 30)), SST: Math.max(0, numOr('sst', 'sst', 0)),
            AGI: Math.max(0, numOr('agi', 'agi', 40)), SPE: Math.max(0, numOr('spe', 'spe', 25)),
            DEF: Math.max(0, numOr('def', 'def', 35)), MP:  Math.max(0, numOr('mp', 'mp', 0)),
            STA: Math.max(100, numOr('sta', 'sta', 400))
        };
        if (bSTATS.STR > bSTATS.DEF) bSTATS.STR = bSTATS.DEF;
        if (bSTATS.SPE > bSTATS.AGI) bSTATS.SPE = bSTATS.AGI;

        const minObj = {};
        for (const [k, id, defKey] of [['STR', 'min-str', 'minstr'], ['SST', 'min-sst', 'minsst'], ['SPE', 'min-spe', 'minspe']]) {
            const v = optOr(id, defKey);
            if (v !== undefined) minObj[k] = Math.min(bSTATS[k], Math.max(0, v));
        }
        if (bSTATS.MP === 0) { bSTATS.SST = 0; maaffinity = 0; reg1 = undefined; delete minObj.SST; }

        charMap[userName] = {
            prefix, ...(sei !== undefined ? { sei } : {}), race, ...(color ? { color } : {}),
            meaffinity, reg0, maaffinity,
            ...(reg1 !== undefined ? { reg1: Math.max(0, reg1) } : {}),
            ...(ctrlRaw !== undefined ? { ctrl: clamp(ctrlRaw, 0, 100) } : {}),
            ...(auCtrlRaw !== undefined ? { au_ctrl: clamp(auCtrlRaw, 0, 100) } : {}),
            ...(mres.length ? { mres } : {}),
            ...(Object.keys(minObj).length ? { min: minObj } : {}),
            bSTATS
        };

        const { STR, SST, AGI, SPE, MP, STA } = bSTATS;
        vars['charPrefixMap'] = JSON.stringify(charMap);
        vars[`${prefix}condi`] = '{}';
        if (Object.keys(minObj).length) vars[`${prefix}com`] = '100';
        vars[`${prefix}pSTATSjson`] = JSON.stringify({ STR, SST, SPE, AGI, MP, STA });
        vars[`${prefix}pSTATS`] = `- STR: ${STR} kg\n- SST: ${SST} kg\n- SPE: ${SPE} km/h`;
        vars[`${prefix}STATS`] = ['STR', 'SST', 'AGI', 'SPE', 'DEF', 'MP', 'STA'].map(k => `- ${k} ${bSTATS[k]}`).join('\n')
            + `\n- Melee Affinity: ${meaffinity}%\n- Magic Affinity: ${maaffinity}%`;
        activeCharId = userName.replace(/[^a-zA-Z0-9]/g, '_');
        commit();
        toast('success', `${userName} created (prefix: ${prefix})!`);
        return;
    }
};

const syncArgsFromForm = () => {
    const parts = Object.entries(CU_ARGS).map(([k, id]) => { const v = cuVal(id) || CU_DEFAULTS[k] || ''; return v ? `${k} ${v}` : ''; }).filter(Boolean);
    ui_container.find('#wu-args-input').val(parts.join(', '));
};

ui_container[0].oninput = (e) => { if (e.target.id?.startsWith('wu-cu-')) syncArgsFromForm(); };

ui_container[0].onchange = function(e) {
    if (!e.target.id?.startsWith('wu-cu-')) return;
    if (e.target.type === 'number') {
        const key = e.target.id.slice(6), cur = cuNum(key);
        if (cur !== undefined) {
            const c = ['meaffinity', 'maaffinity', 'ctrl', 'au-ctrl'].includes(key) ? clamp(cur, 0, 100) : Math.max(0, cur);
            if (c !== cur) setCu(key, c);
        }
    }
    const str = cuNum('str'), def = cuNum('def');
    if (str !== undefined && def !== undefined && str > def) setCu('str', def);
    const spe = cuNum('spe'), agi = cuNum('agi');
    if (spe !== undefined && agi !== undefined && spe > agi) setCu('spe', agi);
    if ((cuNum('sta') ?? 100) < 100) setCu('sta', 100);
    const effMp = cuNum('mp') ?? (CU_DEFAULTS.mp !== '' ? Number(CU_DEFAULTS.mp) : 1);
    if (effMp <= 0) {
        if (e.target.id === 'wu-cu-mp') setCu('mp', 0);
        if (e.target.id === 'wu-cu-mp' || (cuNum('sst') ?? 0) > 0) setCu('sst', 0);
        if (e.target.id === 'wu-cu-mp' || (cuNum('maaffinity') ?? 0) > 0) setCu('maaffinity', 0);
        if (e.target.id === 'wu-cu-mp' || (cuNum('reg1') ?? 0) > 0) setCu('reg1', 0);
        if (cuNum('min-sst') !== undefined) setCu('min-sst', 0);
    }
    syncArgsFromForm();
};

function saveFieldValue($check, rawValue) {
    const type = $check.attr('data-type');
    const key = $check.attr('data-key');
    const newVal = rawValue.trim();
    const num = isNaN(Number(newVal)) ? newVal : Math.max(0, Number(newVal));
    const vars = getVariables();

    if (type === 'map') {
        const charName = decodeURIComponent($check.attr('data-char'));
        const map = parseJson(vars['charPrefixMap']);
        if (map[charName]) {
            if (Array.isArray(map[charName].v) && Array.isArray(map.__vals)) {
                map[charName].v = map[charName].v.filter(i => !(key in (map.__vals[i] || {})));
                if (!map[charName].v.length) delete map[charName].v;
            }
            if (key === 'race') {
                map[charName].race = newVal;
            } else {
                map[charName][key] = newVal === '' ? undefined : num;
            }
            vars['charPrefixMap'] = JSON.stringify(map);
        }
    } else if (type === 'var') {
        const varKey = decodeURIComponent(key);
        vars[varKey] = varKey.endsWith('com') && newVal !== '' && !isNaN(Number(newVal))
            ? String(clamp(Number(newVal), 0, 100))
            : newVal;
    } else if (type === 'pstat') {
        const prefix = decodeURIComponent($check.attr('data-prefix') || '');
        const varName = prefix + 'pSTATSjson';
        let statsObj = parseJson(vars[varName]);
        if (newVal === '') delete statsObj[key];
        else statsObj[key] = num;
        vars[varName] = JSON.stringify(statsObj);
    } else if (type === 'bstat') {
        const prefix = decodeURIComponent($check.attr('data-prefix') || '');
        let map = parseJson(vars['charPrefixMap']);
        let charData = Object.values(map).find(c => c.prefix === prefix);
        if (charData) {
            if (!charData.bSTATS) charData.bSTATS = {};
            let targetStats = charData.bSTATS;
            const activeForm = getForm(charData, prefix, vars);
            if (activeForm !== 'normal' && charData.forms?.[activeForm]?.[key] !== undefined) {
                targetStats = charData.forms[activeForm];
            }
            if (newVal === '') delete targetStats[key];
            else targetStats[key] = num;
            vars['charPrefixMap'] = JSON.stringify(map);
        }
    }
    saveMeta();
}
ui_container.css({ border: 'none', 'border-radius': '0' });
renderUI();

return {
    id: TOOL_ID,
    name: TOOL_NAME
};