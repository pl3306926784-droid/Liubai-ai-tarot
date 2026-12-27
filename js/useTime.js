window.useTime = function() {
    const { ref, onMounted, onUnmounted } = Vue;
    const currentTime = ref('00:00');
    const currentDate = ref('');
    
    let timer = null;
    const updateTime = () => {
        const now = new Date();
        currentTime.value = `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`;
        const days = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];
        currentDate.value = `${now.getMonth() + 1}月${now.getDate()}日 ${days[now.getDay()]}`;
    };

    onMounted(() => {
        updateTime();
        timer = setInterval(updateTime, 1000);
    });

    onUnmounted(() => clearInterval(timer));

    return { currentTime, currentDate };
};