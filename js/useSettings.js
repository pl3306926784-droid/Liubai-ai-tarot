window.useSettings = function() {
    const { ref, computed, watch } = Vue; 
    
    const activePage = ref('desktop'); 
    const userName = ref('小星 ✨'); 
    const userAvatar = ref('https://picsum.photos/id/1025/200/200'); 
    const phoneBg = ref(''); 
    
    const customFontFamily = ref('');
    const customFontUrl = ref(''); 
    
    // ✨ [读取记忆]
    localforage.getItem('my_phone_settings').then((data) => {
        if (data) {
            if (data.userName) userName.value = data.userName;
            if (data.userAvatar) userAvatar.value = data.userAvatar;
            if (data.phoneBg) phoneBg.value = data.phoneBg;
            
            if (data.customFontFamily) {
                customFontFamily.value = data.customFontFamily;
                customFontUrl.value = data.customFontUrl || '';
                
                if (customFontUrl.value) {
                    let linkTag = document.createElement('link');
                    linkTag.id = 'custom-font-link';
                    linkTag.rel = 'stylesheet';
                    linkTag.href = customFontUrl.value;
                    document.head.appendChild(linkTag);
                }
                let styleTag = document.createElement('style');
                styleTag.id = 'custom-font-root';
                styleTag.innerHTML = `
                    :root { --app-font: ${data.customFontFamily} !important; }
                    * { font-family: ${data.customFontFamily} !important; }
                `;
                document.head.appendChild(styleTag);
            }
        }
    }).catch(err => {
        console.warn("读取设置失败，可能是浏览器拦截了本地存储:", err);
    });

    // ✨ [保存记忆]
    watch([userName, userAvatar, phoneBg, customFontFamily, customFontUrl], () => {
        localforage.setItem('my_phone_settings', {
            userName: userName.value,
            userAvatar: userAvatar.value,
            phoneBg: phoneBg.value,
            customFontFamily: customFontFamily.value,
            customFontUrl: customFontUrl.value
        }).catch(err => {
            console.warn("保存设置失败，可能是浏览器拦截了本地存储:", err);
        });
    }, { deep: true });

    const isSettingsOpen = computed(() => activePage.value === 'settings-menu' || activePage.value === 'profile-settings');
    const isProfileOpen = computed(() => activePage.value === 'profile-settings');

    const openPage = (page) => activePage.value = page;
    const goBack = () => {
        if (activePage.value === 'profile-settings') activePage.value = 'settings-menu';
        else activePage.value = 'desktop';
    };

    const editName = () => {
        const newName = prompt("🍓 请输入新的可爱昵称：", userName.value);
        if (newName && newName.trim()) userName.value = newName;
    };

    const editFont = () => {
        const cssText = prompt("🎀 请粘贴你的字体代码：\n(包含 @import 和 font-family)");
        if (!cssText) return;

        let fontUrl = '';
        const urlMatch = cssText.match(/url\s*\(\s*['"]?([^'")]+)['"]?\s*\)/i);
        if (urlMatch) fontUrl = urlMatch[1];

        let fontName = '';
        const fontMatch = cssText.match(/font-family\s*:\s*([^;}\n]+)/i);
        if (fontMatch) fontName = fontMatch[1].trim(); 
        else { alert("⚠️ 哎呀，没认出 font-family 的名字，请确认复制完整哦~"); return; }

        if (fontUrl) {
            let linkTag = document.getElementById('custom-font-link');
            if (!linkTag) {
                linkTag = document.createElement('link');
                linkTag.id = 'custom-font-link';
                linkTag.rel = 'stylesheet';
                document.head.appendChild(linkTag);
            }
            linkTag.href = fontUrl; 
        }

        let styleTag = document.getElementById('custom-font-root');
        if (!styleTag) {
            styleTag = document.createElement('style');
            styleTag.id = 'custom-font-root';
            document.head.appendChild(styleTag);
        }
        styleTag.innerHTML = `
            :root { --app-font: ${fontName} !important; }
            * { font-family: ${fontName} !important; }
        `;
        
        customFontUrl.value = fontUrl;
        customFontFamily.value = fontName;

        alert(`✅ 魔法生效！已强制加载字体并永久保存：[${fontName}]`);
    };

    const handleFileUpload = (event, callback) => {
        const file = event.target.files[0];
        if (file) {
            const reader = new FileReader();
            reader.onload = (e) => callback(e.target.result);
            reader.readAsDataURL(file);
        }
        event.target.value = ''; 
    };

    // ✨ 恢复出厂设置：清掉小手机自己存的所有数据
    // 注意：只删小手机的 key，不用 localStorage.clear()，因为 127.0.0.1:5500 上你别的项目也共用同一个 localStorage
    const LOCAL_KEYS = ['aiConfig_v1', 'tarotHistory_v1', 'chatChars_v2', 'chatMsgs_v2', 'homeGridLayout_v1', 'homeGridLayout_v2'];
    const resetAllData = () => {
        const isConfirm = confirm("⚠️ 确定要清除所有数据吗？\n塔罗解读记录、聊天记录、角色设置、你填的 AI 接口都会消失，恢复到刚打开时的样子。");
        if (isConfirm) {
            try { LOCAL_KEYS.forEach(k => localStorage.removeItem(k)); } catch (e) {}
            localforage.clear().then(() => {
                alert("✨ 已清空，小手机即将重启...");
                window.location.reload();
            }).catch(function(err) {
                console.log("清理失败:", err);
                alert("哎呀，清理失败啦，可能是浏览器拦截了操作~");
            });
        }
    };

    // ✨ 确保所有的变量和方法都在这里被 return 出去
    return { 
        activePage, isSettingsOpen, isProfileOpen, openPage, goBack, 
        userName, userAvatar, phoneBg, editName, handleFileUpload,
        customFontFamily, editFont, 
        resetAllData // 这里必须有！
    };
};
