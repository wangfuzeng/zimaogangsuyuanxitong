import { reactive, computed } from 'vue';
import { api } from './api.js';

/**
 * 全局状态：配置、总览数据、全局提示
 * 页面之间共享，避免每个页面重复拉取角色/环节配置
 */
export const store = reactive({
    peizhi: null,
    gaishu: null,
    peizhiJiazaiZhong: false,
    gaishuJiazaiZhong: false,
    tishiLiebiao: [],
    shuaxinCiShu: 0
});

export const jueseBiao = computed(() => {
    const biao = {};
    (store.peizhi?.jueseLiebiao || []).forEach((juese) => {
        biao[juese.juese] = juese;
    });
    return biao;
});

export const huanjieBiao = computed(() => {
    const biao = {};
    (store.peizhi?.huanjieLiebiao || []).forEach((huanjie) => {
        biao[huanjie.bianma] = huanjie;
    });
    return biao;
});

export async function jiazaiPeizhi() {
    if (store.peizhi) {
        return store.peizhi;
    }
    store.peizhiJiazaiZhong = true;
    try {
        store.peizhi = await api.huoquPeizhi();
        return store.peizhi;
    } finally {
        store.peizhiJiazaiZhong = false;
    }
}

export async function jiazaiGaishu() {
    store.gaishuJiazaiZhong = true;
    try {
        store.gaishu = await api.huoquGaishu();
        return store.gaishu;
    } finally {
        store.gaishuJiazaiZhong = false;
    }
}

/**
 * 全局轻提示（右上角浮层）
 */
export function tishi(wenben, leixing = 'chenggong') {
    const id = Date.now() + Math.random();
    store.tishiLiebiao.push({ id, wenben, leixing });
    setTimeout(() => {
        const suoyin = store.tishiLiebiao.findIndex((xiang) => xiang.id === id);
        if (suoyin >= 0) {
            store.tishiLiebiao.splice(suoyin, 1);
        }
    }, 3600);
}
