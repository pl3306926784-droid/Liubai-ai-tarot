// js/useTarot.js
window.useTarot = function() {
    const { ref, watch, toRaw } = Vue; // ✨ 召唤 watch 和 toRaw 魔法

    const isTarotOpen = ref(false);
    const tarotImages = ref([]); 
    const cards = ref([]);       
    const selectedCards = ref([]); 
    const isShuffling = ref(false);

    // ✨ [读取记忆] 打开网页时，去硬盘里唤醒上次存的塔罗牌
    localforage.getItem('my_tarot_cards').then((savedCards) => {
        if (savedCards && savedCards.length > 0) {
            tarotImages.value = savedCards;
            console.log('✅ 成功从本地唤醒 78 张塔罗牌！');
        }
    });

    // ✨ [保存记忆] 只要 tarotImages 改变，就自动存进硬盘
    watch(tarotImages, (newVal) => {
        localforage.setItem('my_tarot_cards', toRaw(newVal)).then(() => {
            console.log('💾 塔罗牌已安全存入本地数据库！');
        });
    }, { deep: true });

    const shuffleAndSpread = () => {
                if (isShuffling.value) return;
            const board = document.querySelector('.tarot-board');
        if (board) board.scrollTop = 0;
        cards.value = Array.from({length: 78}, (_, i) => ({ 
            id: i, 
            imageIndex: i, 
            isFlipped: false,
            isReversed: Math.random() > 0.5 
        }));
        selectedCards.value = [];
        isShuffling.value = true;
        
        setTimeout(() => {
            const indices = Array.from({length: 78}, (_, i) => i);
            for (let i = indices.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                [indices[i], indices[j]] = [indices[j], indices[i]];
            }
            cards.value.forEach((c, i) => {
                c.imageIndex = indices[i];
                c.isReversed = Math.random() > 0.5; 
            });
            isShuffling.value = false;
        }, 1500); 
    };

    const openTarot = () => { isTarotOpen.value = true; shuffleAndSpread(); };
    const closeTarot = () => { isTarotOpen.value = false; };
        const startReading = () => {
        const picked = selectedCards.value.map(c => ({ index: c.imageIndex, reversed: c.isReversed }));
        window.TarotReading.open(picked);
    };

        const flipCard = (card) => {
        if (isShuffling.value) return;
        if (card.isFlipped) {
            card.isFlipped = false;
            selectedCards.value = selectedCards.value.filter(c => c.id !== card.id);
            return;
        }
        card.isFlipped = true;
        selectedCards.value.push(card);
    };

    const handleTarotUpload = (event) => {
        const files = Array.from(event.target.files).slice(0, 78);
        if (files.length === 0) return;
        
        let loaded = 0;
        const tempImages = []; // 先放在临时盒子里，防止频繁触发保存
        
        files.forEach((file, index) => {
            const reader = new FileReader();
            reader.onload = (e) => {
                tempImages[index] = e.target.result;
                loaded++;
                if (loaded === files.length) {
                    tarotImages.value = tempImages.filter(img => img); // 一次性赋值并触发保存
                    alert(`✅ 魔法注入！成功导入 ${loaded} 张塔罗牌面并已永久保存！\n(哪怕刷新网页也不会丢啦~ 🍓)`);
                }
            };
            reader.readAsDataURL(file);
        });
        event.target.value = ''; 
    };

        const getCardImage = (index) => './images/' + index + '.jpeg';

    return {
        isTarotOpen, cards, selectedCards, isShuffling,
        shuffleAndSpread, startReading, openTarot, closeTarot, flipCard, handleTarotUpload, getCardImage
    };
};
