const soundTool = {
    id: "wu.sound-engine",
    name: "Sound Player",
    version: "0.0.0",
    author: "kukizincabecadeberinje",
    styles: `
        .wu-sp-volume-container { position: relative; cursor: pointer; }
        .wu-sp-volume-popup {
            position: absolute;
            bottom: 25px;
            left: -10px;
            background: #c0c0c0 !important;
            border: 2px solid !important;
            border-color: #ffffff #808080 #808080 #ffffff !important;
            padding: 5px !important;
            display: none;
            width: 30px !important;
            height: 100px !important;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            box-shadow: 2px 2px 0 0 #000 !important;
            z-index: 1000;
        }
        .wu-sp-volume-popup.active { display: flex; }

        .wu-sp-slider {
            -webkit-appearance: none;
            appearance: none;
            width: 80px !important;
            height: 4px !important;
            background: #808080 !important;
            outline: none;
            transform: rotate(-90deg);
            cursor: pointer;
            margin: 0 !important;
        }

        .wu-sp-slider::-webkit-slider-thumb {
            -webkit-appearance: none;
            appearance: none;
            width: 12px;
            height: 18px;
            background: #c0c0c0;
            border: 2px solid;
            border-color: #ffffff #808080 #808080 #ffffff;
            box-shadow: 1px 1px 0 0 #000;
            cursor: pointer;
        }

        .wu-sp-slider::-moz-range-thumb {
            width: 12px;
            height: 18px;
            background: #c0c0c0;
            border: 2px solid;
            border-color: #ffffff #808080 #808080 #ffffff;
            box-shadow: 1px 1px 0 0 #000;
            border-radius: 0;
            cursor: pointer;
        }
        .wu-sp-card {
            background: #c0c0c0 !important; 
            border: 2px solid !important; 
            border-color: #ffffff #808080 #808080 #ffffff !important;
            padding: 2px !important; 
            font-family: 'MS Sans Serif', Tahoma, sans-serif !important; 
            color: #000 !important;
            box-shadow: 1px 1px 0 0 #000 !important; 
            width: 100% !important; 
            box-sizing: border-box !important;
            text-align: left !important;
        }
        .wu-sp-title {
            background: linear-gradient(90deg, #000080, #1084d0) !important; 
            color: white !important;
            padding: 3px 5px !important; 
            display: flex !important; 
            align-items: center !important; 
            justify-content: space-between !important;
            font-weight: bold !important; 
            font-size: 11px !important; 
            margin-bottom: 4px !important;
        }
        .wu_modal_Sound_Player .wu_popup_window > .wu_uni_title {
            display: none !important;
        }

        .wu-sp-body { 
            padding: 10px !important; 
            border: 1px solid #808080 !important; 
            margin: 2px !important; 
            background: #c0c0c0 !important;
        }
        .wu-sp-path-container {
            display: block !important;
            background: #fff !important;
            border: 2px solid !important;
            border-color: #808080 #ffffff #ffffff #808080 !important;
            padding: 4px !important;
            font-family: monospace !important;
            font-size: 11px !important;
            margin-bottom: 10px !important;
            /* Wrap text naturally */
            word-break: break-all !important;
            white-space: normal !important;
            color: #666 !important;
        }
        .wu-sp-path-input {
            display: inline !important;
            border: none !important;
            outline: none !important;
            background: transparent !important; 
            color: #000 !important;
            font-family: monospace !important;
            font-size: 11px !important;
            padding: 0 !important;
            margin: 0 !important;
            width: 120px !important;
        }
        .wu-sp-fieldset { 
            border: 2px solid !important; 
            border-color: #ffffff #808080 #808080 #ffffff !important; 
            padding: 10px !important; 
            margin-top: 10px !important; 
            display: block !important;
        }
        .wu-sp-legend { 
            font-size: 11px !important; 
            padding: 0 5px !important; 
            color: #000 !important;
            background: #c0c0c0 !important;
        }
        .wu-sp-footer { font-size: 10px !important; padding: 4px !important; color: #444 !important; }
        
        .wu-sp-how2-text { 
            font-family: monospace !important;
            font-size: 12px !important; 
            color: #0000ee !important; 
            background: transparent !important; 
            border: none !important; 
            outline: none !important; 
            padding: 0 !important;
            margin: 0 !important;
            box-shadow: none !important;
            display: inline !important;
        }
        .wu-sp-how2-nav { 
            display: flex; 
            align-items: center; 
            justify-content: space-between; 
            gap: 5px; 
            margin-top: 5px;
        }
        .wu-sp-nav-btn {
            background: #c0c0c0 !important;
            border: 2px solid !important;
            border-color: #ffffff #808080 #808080 #ffffff !important;
            color: #000 !important;
            cursor: pointer;
            padding: 2px 5px !important;
            font-size: 9px !important;
            display: flex;
            align-items: center;
            justify-content: center;
        }
        .wu-sp-nav-btn:active {
            border-color: #808080 #ffffff #ffffff #808080 !important;
        }
        #wu-sp-how2-display {
            flex-grow: 1;
            text-align: center;
            min-height: 1.2em;
        }
        .wu-sp-exit-btn {
            display: none; 
            background: #c0c0c0 !important;
            border: 2px solid !important;
            border-color: #ffffff #808080 #808080 #ffffff !important;
            color: #000 !important;
            font-weight: bold;
            font-family: 'MS Sans Serif', Tahoma, sans-serif !important;
            cursor: pointer;
            padding: 0 4px !important;
            font-size: 10px !important;
            line-height: 12px;
        }
        .wu-sp-exit-btn:active {
            border-color: #808080 #ffffff #ffffff #808080 !important;
        }
        .wu_modal_Sound_Player .wu-sp-exit-btn {
            display: block !important; 
        }

    `,

    init: function() {
        tool.wu_sp_active = tool.wu_sp_active || {};
        tool.playSound = function(soundName, volume = null) {
            const slider = document.getElementById('wu-sp-volume-slider');
            const finalVolume = volume !== null ? volume : (slider ? parseFloat(slider.value) : 0.5);
            const inputEl = document.getElementById('wu-sp-folder-path');
            let subPath = inputEl ? inputEl.value : 'sounds';
            if (subPath && !subPath.endsWith('/')) {
                subPath += '/';
            }
            let soundPath = `${ext_path}${subPath}${soundName}`;

            soundPath = soundPath.replace(/([^:])\/\/+/g, "$1/");
            if (tool.wu_sp_active[soundName]) {
                tool.wu_sp_active[soundName].pause();
            }
            const audio = new Audio(soundPath);
            audio.volume = finalVolume;
            
            audio.play().catch(err => {
                console.error("Sound Player Error:", err);
                if (window.toastr) window.toastr.warning(`File not found: ${soundPath}`);
            });
            tool.wu_sp_active[soundName] = audio;
            audio.onended = () => delete tool.wu_sp_active[soundName];
            return audio;
        };
        tool.loopSound = function(soundName, volume = null) {
            const slider = document.getElementById('wu-sp-volume-slider');
            const finalVolume = volume !== null ? volume : (slider ? parseFloat(slider.value) : 0.5);
            const inputEl = document.getElementById('wu-sp-folder-path');
            let subPath = inputEl ? inputEl.value : 'sounds';
            if (subPath && !subPath.endsWith('/')) {
                subPath += '/';
            }
            let soundPath = `${ext_path}${subPath}${soundName}`;
            soundPath = soundPath.replace(/([^:])\/\/+/g, "$1/");
            if (tool.wu_sp_active[soundName]) {
                tool.wu_sp_active[soundName].pause();
            }
            const audio = new Audio(soundPath);
            audio.volume = finalVolume;
            audio.loop = true; // This enables the looping
            
            audio.play().catch(err => {
                console.error("Loop Error:", err);
            });
            tool.wu_sp_active[soundName] = audio;
            return audio;
        };
        tool.stopSound = function(target) {
            let audio = target;
            if (typeof target === 'string') {
                audio = tool.wu_sp_active[target];
            }
            if (audio && audio instanceof Audio) {
                audio.pause();
                audio.currentTime = 0;
                for (const name in tool.wu_sp_active) {
                    if (tool.wu_sp_active[name] === audio) {
                        delete tool.wu_sp_active[name];
                        break;
                    }
                }
                
                return "[Sound Stopped]";
            }
        };
        tool.stopAll = function() {
            for (const key in tool.wu_sp_active) {
                const audio = tool.wu_sp_active[key];
                audio.pause();
                audio.currentTime = 0;
            }
            tool.wu_sp_active = {};
            return "[All Sounds Stopped]";
        };

        let styleTag = document.getElementById('wu-sp-def-theme');
        if (styleTag) styleTag.remove();
        
        styleTag = document.createElement("style");
        styleTag.id = "wu-sp-def-theme";
        styleTag.innerText = this.styles;
        document.head.appendChild(styleTag);
        ui_container.empty(); 
        ui_container.append(`
            <div class="wu-sp-card">
                <div class="wu-sp-title wu_uni_title">
                    <div style="display: flex; align-items: center; gap: 4px;">
                        <div class="wu-sp-volume-container" id="wu-sp-volume-toggle">
                            <i class="fa-solid fa-volume-high" style="font-size: 10px;"></i>
                            <div class="wu-sp-volume-popup" id="wu-sp-volume-popup">
                                <input type="range" id="wu-sp-volume-slider" class="wu-sp-slider" min="0" max="1" step="0.05" value="0.5">
                            </div>
                        </div>
                        <span>Small sound player</span>
                    </div>
                    <!-- This button triggers your main script's close logic! -->
                    <button class="wu_popup_exit wu-sp-exit-btn">X</button>
                </div>

                <div class="wu-sp-body">
                    <div style="font-size: 12px; margin-bottom: 10px; color: #000;">
                        Drop your audio file inside the directory:
                    </div>

                    <div class="wu-sp-path-container">
                        <span>${ext_path}</span><input type="text" id="wu-sp-folder-path" class="wu-sp-path-input" value="sounds">
                    </div>

                    <fieldset class="wu-sp-fieldset">
                        <legend class="wu-sp-legend">How2 use</legend>
                        <div class="wu-sp-how2-nav">
                            <button class="wu-sp-nav-btn" id="wu-sp-how2-prev"><i class="fa-solid fa-chevron-left"></i></button>
                            <span class="wu-sp-how2-text" id="wu-sp-how2-display">await tool.playSound('file.mp3');</span>
                            <button class="wu-sp-nav-btn" id="wu-sp-how2-next"><i class="fa-solid fa-chevron-right"></i></button>
                        </div>
                    </fieldset>
                </div>
                <div class="wu-sp-footer">Made with love by kuki!</div>
            </div>
        `);
    const pathInput = ui_container.find('#wu-sp-folder-path')[0];
        if (pathInput) {
            const updateWidth = () => {
                pathInput.style.width = Math.max(1, pathInput.value.length) + "ch";
            };
            pathInput.addEventListener('input', updateWidth);
            updateWidth();
        }
        const volToggle = ui_container.find('#wu-sp-volume-toggle')[0];
        const volPopup = ui_container.find('#wu-sp-volume-popup')[0];
        const volSlider = ui_container.find('#wu-sp-volume-slider')[0];

        if (volToggle && volPopup && volSlider) {

            volToggle.addEventListener('mousedown', (e) => e.stopPropagation());
            
            volToggle.addEventListener('click', (e) => {
                if (e.target === volSlider) return;
                volPopup.classList.toggle('active');
                e.stopPropagation();
            });

            document.addEventListener('click', () => volPopup.classList.remove('active'));
            volPopup.addEventListener('click', (e) => e.stopPropagation());
        }
        volSlider.addEventListener('input', (e) => {
            const newVol = parseFloat(e.target.value);
            for (const key in tool.wu_sp_active) {
                tool.wu_sp_active[key].volume = newVol;
            }
        });
        const how2Messages = [
            "await tool.playSound('pikmin.mp3');",
            "tool.stopSound('pikmin.mp3');",
            "tool.loopSound('pikmin.mp3');",
            "tool.stopSound(loop);",
            "tool.stopAll();"
        ];
        let currentHow2Index = 0;

        const display = ui_container.find('#wu-sp-how2-display')[0];
        const prevBtn = ui_container.find('#wu-sp-how2-prev')[0];
        const nextBtn = ui_container.find('#wu-sp-how2-next')[0];

        if (display && prevBtn && nextBtn) {
            const updateDisplay = () => {
                display.innerText = how2Messages[currentHow2Index];
            };

            prevBtn.addEventListener('click', () => {
                currentHow2Index = (currentHow2Index - 1 + how2Messages.length) % how2Messages.length;
                updateDisplay();
            });

            nextBtn.addEventListener('click', () => {
                currentHow2Index = (currentHow2Index + 1) % how2Messages.length;
                updateDisplay();
            });
        }
    }
};

soundTool.init();
return soundTool;