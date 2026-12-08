const canvasTool = {
    id: "wu.og-page-styl",
    name: "Page stylizer",
    version: "0.0.0",
    author: "kukichiyyyyan",
    styles: `
        .wu-cc-card {
            background: #fffaf0 !important;
            border: 3px solid #ffccd5 !important;
            border-radius: 16px !important;
            padding: 4px !important;
            font-family: 'Nunito', 'Segoe UI', sans-serif !important;
            color: #5d4037 !important;
            box-shadow: 0 8px 20px rgba(255, 182, 193, 0.3) !important;
            width: 100% !important;
            box-sizing: border-box !important;
        }

        .wu-cc-title {
            background: repeating-linear-gradient(
                -45deg,
                #ffb3c1,
                #ffb3c1 12px,
                #ffffff 12px,
                #ffffff 24px
            ) !important;
            border-radius: 12px 12px 4px 4px !important;
            color: #000 !important;
            padding: 8px 12px !important;
            display: flex !important;
            align-items: center !important;
            justify-content: space-between !important;
            font-weight: bold !important;
            font-size: 15px !important;
            text-shadow: 1px 1px 0px #ffffff, -1px -1px 0px #ffffff !important;
            border-bottom: 2px solid #ffccd5 !important;
        }

        .wu_modal_Cute_Canvas .wu_popup_window > .wu_uni_title {
            display: none !important;
        }

        .wu-cc-body {
            padding: 12px !important;
            background: #fffefb !important;
            border-radius: 8px !important;
            border: 2px solid #ffe5ec !important;
            margin: 4px !important;
        }

        .wu-cc-path-container {
            display: flex !important;
            flex-wrap: nowrap !important;
            align-items: center !important;
            background: #fff5f6 !important;
            border: 2px solid #ffb3c1 !important;
            border-radius: 12px !important;
            padding: 8px 12px !important;
            margin-bottom: 12px !important;
            box-shadow: inset 1px 1px 3px rgba(255,182,193,0.2) !important;
            overflow: hidden !important;
            white-space: nowrap !important;
            gap: 4px !important;
        }

        .wu-cc-path-prefix {
            color: #ff4d6d !important;
            font-family: monospace !important;
            font-size: 11px !important;
            line-height: 1.2 !important;
            font-weight: bold !important;
            display: inline-block !important;
            padding: 0 !important;
            margin: 0 !important;
            vertical-align: middle !important;
            white-space: nowrap !important;
            overflow: hidden !important;
            text-overflow: ellipsis !important;
            flex-shrink: 1 !important;
        }

        .wu-cc-path-input {
            border: none !important;
            outline: none !important;
            background: transparent !important;
            color: #ff4d6d !important;
            font-family: monospace !important;
            font-size: 11px !important;
            font-weight: bold !important;
            width: auto !important;
            padding: 0 !important;
            margin: 0 !important;
            line-height: 1.2 !important;
            display: inline-block !important;
            vertical-align: middle !important;
            box-sizing: border-box !important;
            height: auto !important;
            flex-shrink: 0 !important;
        }

        .wu-cc-tabs {
            display: flex !important;
            gap: 6px !important;
            margin-bottom: 10px !important;
        }

        .wu-cc-tab-btn {
            background: #ffe5ec !important;
            border: 2px solid #ffccd5 !important;
            color: #ff4d6d !important;
            border-radius: 12px !important;
            padding: 4px 12px !important;
            font-size: 11px !important;
            font-weight: bold !important;
            cursor: pointer !important;
            transition: all 0.2s ease !important;
        }

        .wu-cc-tab-btn.active {
            background: #ffb3c1 !important;
            color: white !important;
            border-color: #ff85a1 !important;
            box-shadow: 0 2px 5px rgba(255, 77, 109, 0.2) !important;
        }

        .wu-cc-editor-area {
            display: none;
            width: 100% !important;
            height: 150px !important;
            background: #faf8f5 !important;
            border: 2px solid #ffccd5 !important;
            border-radius: 12px !important;
            padding: 8px !important;
            font-family: monospace !important;
            font-size: 15px !important;
            color: #5d4037 !important;
            resize: none !important;
            outline: none !important;
            box-sizing: border-box !important;
            overflow-y: auto !important;
        }

        .wu-cc-editor-area:focus {
            border-color: #ff85a1 !important;
            background: #ffffff !important;
        }

        .wu-cc-editor-area::placeholder {
            color: #b09085 !important;
            opacity: 1 !important;
        }

        .wu-cc-bubble-btn {
            background: linear-gradient(135deg, #ffccd5, #ffb3c1) !important;
            border: none !important;
            border-radius: 20px !important;
            color: white !important;
            padding: 6px 14px !important;
            font-size: 11px !important;
            font-weight: bold !important;
            cursor: pointer !important;
            box-shadow: 0 3px 6px rgba(255, 77, 109, 0.2) !important;
            text-shadow: 1px 1px 0 rgba(0,0,0,0.1) !important;
        }

        .wu-cc-bubble-btn:hover {
            background: linear-gradient(135deg, #ffb3c1, #ff85a1) !important;
            transform: translateY(-1px) !important;
        }

        .wu-cc-bubble-btn:active {
            transform: translateY(1px) !important;
            box-shadow: 0 1px 2px rgba(255, 77, 109, 0.2) !important;
        }

        .wu-cc-footer {
            font-size: 9px !important;
            padding: 4px !important;
            color: #ff85a1 !important;
            text-align: center !important;
            font-weight: bold !important;
        }

        .wu-cc-exit-btn {
            display: none;
            background: #fff0f3 !important;
            border: 2px solid #ffccd5 !important;
            border-radius: 50% !important;
            color: #ff4d6d !important;
            font-weight: bold !important;
            cursor: pointer !important;
            width: 20px !important;
            height: 20px !important;
            line-height: 14px !important;
            text-align: center !important;
            font-size: 10px !important;
            padding: 0 !important;
        }

        .wu_modal_Page_stylizer .wu_popup_window > .wu_uni_title {
            display: none !important;
        }
        .wu_modal_Page_stylizer .wu-cc-exit-btn {
            display: block !important;
        }
        #wu-cc-global-container {
            position: absolute;
            top: 0;
            left: 0;
            width: 100%;
            pointer-events: none;
            z-index: 9999;
        }

        #wu-cc-global-container * {
            pointer-events: auto;
        }
    `,

    init: function() {
        const activeProfile = settings.profiles[settings.active_profile];
        if (!activeProfile.canvas_tool_data) {
            activeProfile.canvas_tool_data = {
                html: "",
                css: "",
                folder: "assets"
            };
        }
        const myData = activeProfile.canvas_tool_data;

        let styleTag = document.getElementById('wu-cc-pastel-theme');
        if (styleTag) styleTag.remove();

        styleTag = document.createElement("style");
        styleTag.id = "wu-cc-pastel-theme";
        styleTag.innerText = this.styles;
        document.head.appendChild(styleTag);

        ui_container.empty();
        ui_container.append(`
            <div class="wu-cc-card">
                <div class="wu-cc-title wu_uni_title">
                    <div style="display: flex; align-items: center; gap: 6px;">
                        <span>シPage stylizerツ</span>
                    </div>
                    <button class="wu_popup_exit wu-cc-exit-btn">X</button>
                </div>

                <div class="wu-cc-body">

                    <div style="font-size: 14px; margin-bottom: 6px; color: #7d5a50; font-weight: bold;">
                        Put your custom pics in:</div>
                    <div class="wu-cc-path-container">
                        <span class="wu-cc-path-prefix">${ext_path}</span>
                        <input type="text" id="wu-cc-folder-path" class="wu-cc-path-input" value="${myData.folder}">
                    </div>

                    <div class="wu-cc-tabs">
                        <button class="wu-cc-tab-btn" data-target="html">Edit HTML</button>
                        <button class="wu-cc-tab-btn" data-target="css">Edit CSS</button>
                    </div>

                    <textarea id="wu-cc-html-editor" class="wu-cc-editor-area" placeholder="Write custom HTML...">${myData.html}</textarea>
                    <textarea id="wu-cc-css-editor" class="wu-cc-editor-area" placeholder="Write custom CSS...">${myData.css}</textarea>
                    
                    <div style="margin-top: 10px; display: flex; justify-content: flex-end;">
                        <button class="wu-cc-bubble-btn" id="wu-cc-copy-path-btn">
                            <i class="fa-solid fa-copy"></i> Copy Folder Path
                        </button>
                    </div>
                </div>
            </div>
        `);

        const pathInput = ui_container.find('#wu-cc-folder-path')[0];
        const htmlEditor = ui_container.find('#wu-cc-html-editor')[0];
        const cssEditor = ui_container.find('#wu-cc-css-editor')[0];
        const copyPathBtn = ui_container.find('#wu-cc-copy-path-btn')[0];

        const compileCanvas = () => {
            const htmlVal = htmlEditor.value;
            const cssVal = cssEditor.value;

            myData.html = htmlVal;
            myData.css = cssVal;
            saveSettings();

            let subPath = myData.folder || 'assets';
            if (subPath && !subPath.endsWith('/')) {
                subPath += '/';
            }
            const fullAssetPath = `${ext_path}${subPath}`.replace(/([^:])\/\/+/g, "$1/");

            const srcRegex = /(src=["'])(?!(?:https?:\/\/|data:|\/|#|{{path}}))(.*?)(["'])/g;
            let renderedHtml = htmlVal.replaceAll('{{path}}', fullAssetPath);
            renderedHtml = renderedHtml.replace(srcRegex, (match, p1, p2, p3) => {
                if (p2.startsWith(fullAssetPath)) return match;
                return `${p1}${fullAssetPath}${p2}${p3}`;
            });

            const urlRegex = /(url\(["']?)(?!(?:https?:\/\/|data:|\/|{{path}}))(.*?)(["']?\))/g;
            let renderedCss = cssVal.replaceAll('{{path}}', fullAssetPath);
            renderedCss = renderedCss.replace(urlRegex, (match, p1, p2, p3) => {
                if (p2.startsWith(fullAssetPath)) return match;
                return `${p1}${fullAssetPath}${p2}${p3}`;
            });

            let globalStyle = document.getElementById('wu-cc-global-style');
            if (!globalStyle) {
                globalStyle = document.createElement('style');
                globalStyle.id = 'wu-cc-global-style';
                document.head.appendChild(globalStyle);
            }
            globalStyle.textContent = renderedCss;

            let globalContainer = document.getElementById('wu-cc-global-container');
            if (!globalContainer) {
                globalContainer = document.createElement('div');
                globalContainer.id = 'wu-cc-global-container';
                document.body.appendChild(globalContainer);
            }
            globalContainer.innerHTML = renderedHtml;
        };

        if (pathInput) {
            const updateWidth = () => {
                pathInput.style.width = Math.max(2, pathInput.value.length) + "ch";
                myData.folder = pathInput.value;
                saveSettings();
                
                compileCanvas();
            };
            pathInput.addEventListener('input', updateWidth);
            updateWidth();
        }

        htmlEditor.addEventListener('input', compileCanvas);
        cssEditor.addEventListener('input', compileCanvas);

        copyPathBtn.addEventListener('click', async () => {
            let subPath = pathInput ? pathInput.value : 'assets';
            if (subPath && !subPath.endsWith('/')) {
                subPath += '/';
            }
            const fullPath = `${ext_path}${subPath}`.replace(/([^:])\/\/+/g, "$1/");
            
            await navigator.clipboard.writeText(fullPath);
            if (window.toastr) window.toastr.success(`Copied to clipboard: ${fullPath}`);
        });

        const tabs = ui_container.find('.wu-cc-tab-btn');
        tabs.on('click', function() {
            tabs.removeClass('active');
            $(this).addClass('active');

            const target = $(this).attr('data-target');

            if (target === 'html') {
                $(htmlEditor).show().trigger('input');
                $(cssEditor).hide();
            } else if (target === 'css') {
                $(htmlEditor).hide();
                $(cssEditor).show().trigger('input');
            }
        });

        tool.onUnload = function() {
            const globalStyle = document.getElementById('wu-cc-global-style');
            if (globalStyle) globalStyle.remove();
            
            const globalContainer = document.getElementById('wu-cc-global-container');
            if (globalContainer) globalContainer.remove();

            const styleTag = document.getElementById('wu-cc-pastel-theme');
            if (styleTag) styleTag.remove();
        };

        compileCanvas();
    }
};

/*
すずめのきょおーーだい〜が電線で
大きくなったらなになる〜〜〜？
おおおおきくなったらタカになるうう
大きくなったらペンギンにいい
チュン々々々々々々々々々々々々々々々
だけど大きくなっても〜〜〜
すずめはすずめチュン々
*/
canvasTool.init();
return canvasTool;
