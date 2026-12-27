// js/app.js
const { createApp, ref } = Vue;

const App = {
    setup() {
        const timeModule = window.useTime();
        const annivModule = window.useAnniversary();
        const settingsModule = window.useSettings();
        const tarotModule = window.useTarot(); // ✨ 召唤塔罗牌魔法模块

        const avatarInput = ref(null);
        const bgInput = ref(null);
        const annivBgInput = ref(null);
        const tarotInput = ref(null); // ✨ 新增塔罗牌相册引用

        const onAvatarUpload = (e) => settingsModule.handleFileUpload(e, (url) => settingsModule.userAvatar.value = url);
        const onBgUpload = (e) => settingsModule.handleFileUpload(e, (url) => settingsModule.phoneBg.value = url);
        const onAnnivBgUpload = (e) => settingsModule.handleFileUpload(e, (url) => annivModule.annivBg.value = url);

        return {
            ...timeModule,
            ...annivModule,
            ...settingsModule,
            ...tarotModule, // ✨ 将塔罗牌技能装备给小手机
            
            avatarInput, bgInput, annivBgInput, tarotInput,
            triggerAvatarUpload: () => avatarInput.value.click(),
            triggerBgUpload: () => bgInput.value.click(),
            triggerAnnivBgUpload: () => annivBgInput.value.click(),
            triggerTarotUpload: () => tarotInput.value.click(), // ✨ 新增触发多选上传
            onAvatarUpload, onBgUpload, onAnnivBgUpload
        };
    }
};

createApp(App).mount('#app');
