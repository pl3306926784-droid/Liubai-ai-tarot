window.useAnniversary = function() {
    const { ref, computed, watch } = Vue; // ✨ 召唤 watch 魔法
    
    // 默认数据：可爱的默认背景图和名称
    const annivTitle = ref('相遇纪念日 💕');
    const annivDate = ref('2023-11-29'); 
    const annivBg = ref('https://picsum.photos/id/1062/400/400');
    
    // ✨ [读取记忆] 网页启动时，去硬盘找上次存的纪念日数据
    localforage.getItem('my_anniversary_settings').then((data) => {
        if (data) {
            if (data.annivTitle) annivTitle.value = data.annivTitle;
            if (data.annivDate) annivDate.value = data.annivDate;
            if (data.annivBg) annivBg.value = data.annivBg;
        }
    });

    // ✨ [保存记忆] 只要标题、日期、背景图有任何变动，立刻偷偷存进本地数据库
    watch([annivTitle, annivDate, annivBg], () => {
        localforage.setItem('my_anniversary_settings', {
            annivTitle: annivTitle.value,
            annivDate: annivDate.value,
            annivBg: annivBg.value
        }).then(() => {
            console.log('💾 纪念日数据已安全存入本地数据库！');
        });
    }, { deep: true });

    // 计算天数
    const annivDays = computed(() => {
        if (!annivDate.value) return 0;
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const target = new Date(annivDate.value);
        target.setHours(0, 0, 0, 0);
        const diffTime = today.getTime() - target.getTime();
        return Math.floor(diffTime / (1000 * 60 * 60 * 24));
    });

    // 点击文字修改纪念日名称
    const editTitle = () => {
        const newTitle = prompt("✨ 请输入新的纪念日名称：", annivTitle.value);
        if (newTitle && newTitle.trim()) {
            annivTitle.value = newTitle;
        }
    };

    return { annivTitle, annivDate, annivDays, annivBg, editTitle };
};
