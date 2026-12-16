<script setup>
import { computed, onMounted, onUnmounted, ref } from 'vue';
import { useRoute } from 'vue-router';
import { store, jiazaiPeizhi, jiazaiGaishu } from './store.js';
import { geshihuaShijian } from './utils.js';

const route = useRoute();

const daohang = [
    {
        fenzu: '运行监控',
        xiang: [
            { lujing: '/gaishu', mingcheng: '系统总览', tubiao: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z' },
            { lujing: '/suyuan', mingcheng: '溯源查询', tubiao: 'M11 19a8 8 0 100-16 8 8 0 000 16zM21 21l-4.3-4.3' },
            { lujing: '/liulanqi', mingcheng: '区块链浏览器', tubiao: 'M12 3l9 5-9 5-9-5 9-5zM3 13l9 5 9-5M3 17l9 5 9-5' }
        ]
    },
    {
        fenzu: '业务操作',
        xiang: [
            { lujing: '/shangpin', mingcheng: '商品管理', tubiao: 'M3 7l9-4 9 4v10l-9 4-9-4V7zM3 7l9 4 9-4M12 21V11' },
            { lujing: '/shanglian', mingcheng: '凭证上链', tubiao: 'M12 5v14M5 12h14' },
            { lujing: '/danzheng', mingcheng: '单证存证', tubiao: 'M6 3h8l4 4v14H6V3zM14 3v4h4' }
        ]
    },
    {
        fenzu: '联盟治理',
        xiang: [{ lujing: '/jiedian', mingcheng: '节点监控', tubiao: 'M4 4h16v6H4V4zM4 14h16v6H4v-6zM8 7h.01M8 17h.01' }]
    }
];

const xianzai = ref(geshihuaShijian(Date.now()));
let shizhong = null;

onMounted(async () => {
    await jiazaiPeizhi().catch(() => {});
    await jiazaiGaishu().catch(() => {});
    shizhong = setInterval(() => {
        xianzai.value = geshihuaShijian(Date.now());
    }, 15000);
});

onUnmounted(() => {
    if (shizhong) {
        clearInterval(shizhong);
    }
});

const zaixianShu = computed(() => store.gaishu?.zhibiao?.zaixianJiedianShu ?? 0);
const jiedianZongShu = computed(() => store.gaishu?.zhibiao?.jiedianZongShu ?? 3);
const quanwangTongyi = computed(() => store.gaishu?.zhibiao?.quanzhengTongyi ?? false);
const lianmengZhuangtai = computed(() => {
    if (zaixianShu.value < jiedianZongShu.value) {
        return { lei: 'huang', wenben: `节点 ${zaixianShu.value}/${jiedianZongShu.value} 在线` };
    }
    if (!quanwangTongyi.value) {
        return { lei: 'hong', wenben: '账本存在分歧' };
    }
    return { lei: 'lv', wenben: `联盟链 ${zaixianShu.value}/${jiedianZongShu.value} 节点在线` };
});

function shuaxin() {
    store.shuaxinCiShu += 1;
}
</script>

<template>
    <div class="yiBu">
        <aside class="ceBianLan">
            <div class="pinpai">
                <div class="pinpai-biaozhi">
                    <svg viewBox="0 0 24 24" fill="none" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
                        <path d="M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3z" />
                        <path d="M12 8.2l4.2 2.4v4.8L12 17.8l-4.2-2.4v-4.8L12 8.2z" />
                    </svg>
                </div>
                <div class="pinpai-wenzi">
                    <strong>自贸溯源链</strong>
                    <span>FTP Trace Chain</span>
                </div>
            </div>

            <nav class="daohang">
                <template v-for="zu in daohang" :key="zu.fenzu">
                    <div class="daohang-fenZu">{{ zu.fenzu }}</div>
                    <router-link
                        v-for="xiang in zu.xiang"
                        :key="xiang.lujing"
                        :to="xiang.lujing"
                        class="daohang-xiang"
                        :class="{ youXuan: route.path === xiang.lujing }"
                    >
                        <svg viewBox="0 0 24 24">
                            <path :d="xiang.tubiao" />
                        </svg>
                        {{ xiang.mingcheng }}
                    </router-link>
                </template>
            </nav>

            <div class="ceBianLan-di">
                <div class="hang">
                    <span>联盟成员</span>
                    <span style="color: #cfe1f1">{{ store.peizhi?.lianmeng?.chengyuan?.length || 3 }} 家机构</span>
                </div>
                <div class="hang">
                    <span>共识机制</span>
                    <span style="color: #9ec6e4">PoW + 最长链</span>
                </div>
                <div class="hang">
                    <span>账本高度</span>
                    <span style="color: #9ec6e4">#{{ store.gaishu?.zhibiao?.pingjunKuaiGao ?? 0 }}</span>
                </div>
            </div>
        </aside>

        <div class="zhuQu">
            <header class="dingLan">
                <div>
                    <h1>{{ route.meta.biaoti }}</h1>
                    <p>{{ route.meta.fubiaoti }}</p>
                </div>
                <div class="dingLan-you">
                    <span class="biaoqian" :class="lianmengZhuangtai.lei">
                        <span class="dian"></span>{{ lianmengZhuangtai.wenben }}
                    </span>
                    <span class="biaoqian" style="background: #f6f9fd">{{ xianzai }}</span>
                    <button class="anNiu qian" @click="shuaxin">
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">
                            <path d="M21 12a9 9 0 11-3.2-6.9M21 4v5h-5" />
                        </svg>
                        刷新
                    </button>
                </div>
            </header>

            <main class="neiRong">
                <router-view v-slot="{ Component }">
                    <transition name="yeMian" mode="out-in">
                        <component :is="Component" />
                    </transition>
                </router-view>
            </main>
        </div>

        <div class="tiShiCeng">
            <div v-for="xiang in store.tishiLiebiao" :key="xiang.id" class="tiShi" :class="xiang.leixing">
                {{ xiang.wenben }}
            </div>
        </div>
    </div>
</template>

<style>
.yeMian-enter-active,
.yeMian-leave-active {
    transition: opacity 0.18s ease, transform 0.18s ease;
}
.yeMian-enter-from {
    opacity: 0;
    transform: translateY(6px);
}
.yeMian-leave-to {
    opacity: 0;
}
</style>
