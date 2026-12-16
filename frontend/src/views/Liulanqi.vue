<script setup>
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { api } from '../api.js';
import { store, jueseBiao, tishi } from '../store.js';
import { duanHash, fuzhi, geshihuaShijian } from '../utils.js';

const route = useRoute();
const dangqianJuese = ref(route.query.juese || 'gongyingshang');
const jiazaiZhong = ref(false);
const kuaiLiebiao = ref([]);
const zhanKai = ref({});

const gaoLiangHash = ref(route.query.hash || '');

const jueseXuanXiang = computed(() => store.peizhi?.jueseLiebiao || []);

async function jiazai() {
    jiazaiZhong.value = true;
    try {
        const jieguo = await api.jiedianQukuai(dangqianJuese.value);
        kuaiLiebiao.value = [...jieguo.kuaiLiebiao].reverse();
        if (gaoLiangHash.value) {
            const mubiao = kuaiLiebiao.value.find((kuai) => kuai.hash === gaoLiangHash.value);
            if (mubiao) {
                zhanKai.value[mubiao.index] = true;
            }
        }
    } catch (err) {
        tishi(err.message, 'cuowu');
        kuaiLiebiao.value = [];
    } finally {
        jiazaiZhong.value = false;
    }
}

onMounted(jiazai);
watch(dangqianJuese, jiazai);
watch(() => store.shuaxinCiShu, jiazai);

const zuixinKuai = computed(() => kuaiLiebiao.value[0] || null);

function qiehuanJuese(juese) {
    dangqianJuese.value = juese;
}

function shiYewuKuai(kuai) {
    return kuai.data && typeof kuai.data === 'object' && kuai.data.suyuanMa;
}

function zhaiYao(kuai) {
    if (kuai.index === 0) return '创世区块 · 链的起点';
    if (!shiYewuKuai(kuai)) return typeof kuai.data === 'string' ? kuai.data : '普通数据区块';
    const shangpin = kuai.data.shangpinMingcheng || kuai.data.suyuanMa || '业务凭证';
    const huanjie = kuai.data.huanjieMingcheng || kuai.data.huanjie || '';
    return huanjie ? `${shangpin} · ${huanjie}` : shangpin;
}

function jueseMing(juese) {
    return jueseBiao.value[juese]?.mingcheng || juese || '未知角色';
}

function qieHuan(kuai) {
    zhanKai.value[kuai.index] = !zhanKai.value[kuai.index];
}
</script>

<template>
    <div>
        <div class="liuLanLan">
            <div class="qieHuan">
                <button
                    v-for="juese in jueseXuanXiang"
                    :key="juese.juese"
                    class="qieHuan-xiang"
                    :class="{ huo: dangqianJuese === juese.juese }"
                    @click="qiehuanJuese(juese.juese)"
                >
                    <span class="qieHuan-dian" :style="{ background: juese.yanSe }"></span>
                    {{ juese.mingcheng }}
                </button>
            </div>
            <div class="liuLanShu">
                <div><span>区块总数</span><b>{{ kuaiLiebiao.length }}</b></div>
                <div><span>最新高度</span><b>#{{ zuixinKuai?.index ?? '—' }}</b></div>
                <div><span>难度</span><b>3 个前导 0</b></div>
                <div class="liuLanHash">
                    <span>最新区块哈希</span>
                    <span class="hash" style="font-size: 11px" @click="fuzhi(zuixinKuai?.hash, tishi)">{{ duanHash(zuixinKuai?.hash, 10) }}</span>
                </div>
            </div>
        </div>

        <div v-if="jiazaiZhong" class="ka kong" style="margin-top: 16px">正在读取账本…</div>
        <div v-else-if="kuaiLiebiao.length === 0" class="ka kong" style="margin-top: 16px">该节点暂无区块数据</div>

        <div v-else class="kuaiLie" style="margin-top: 16px">
            <div
                v-for="kuai in kuaiLiebiao"
                :key="kuai.hash"
                class="kuai"
                :class="{ gaoLiang: kuai.hash === gaoLiangHash }"
            >
                <div class="kuai-tou" @click="qieHuan(kuai)">
                    <div class="kuai-hao">
                        <span>#</span>{{ kuai.index }}
                    </div>
                    <div class="kuai-zhu">
                        <div class="kuai-zhaiYao">{{ zhaiYao(kuai) }}</div>
                        <div class="kuai-ci">
                            <span class="hash" style="font-size: 11.5px">{{ duanHash(kuai.hash, 14) }}</span>
                            <span class="kuai-shi">{{ geshihuaShijian(kuai.timestamp, true) }}</span>
                        </div>
                    </div>
                    <div class="kuai-you">
                        <span v-if="shiYewuKuai(kuai)" class="biaoqian lan">{{ jueseMing(kuai.data.caozuoJuese) }}</span>
                        <span class="kuai-zhan">{{ zhanKai[kuai.index] ? '收起' : '详情' }}</span>
                    </div>
                </div>

                <div v-if="zhanKai[kuai.index]" class="kuai-nei">
                    <div class="kuai-ziDuan">
                        <span>区块哈希</span>
                        <span class="hash" @click="fuzhi(kuai.hash, tishi)">{{ kuai.hash }}</span>
                    </div>
                    <div class="kuai-ziDuan">
                        <span>前块哈希</span>
                        <span class="hash" @click="fuzhi(kuai.previousHash, tishi)">{{ kuai.previousHash }}</span>
                    </div>
                    <div class="kuai-ziDuan">
                        <span>时间戳</span>
                        <b>{{ geshihuaShijian(kuai.timestamp) }}（{{ kuai.timestamp }}）</b>
                    </div>
                    <div class="kuai-ziDuan">
                        <span>随机数 nonce</span>
                        <b>{{ kuai.nonce }}</b>
                    </div>

                    <template v-if="shiYewuKuai(kuai)">
                        <div class="yeWuKa">
                            <div class="yeWu-ding">
                                <strong>{{ kuai.data.shangpinMingcheng }}</strong>
                                <span class="biaoqian qing">{{ kuai.data.huanjieMingcheng }}</span>
                                <span class="biaoqian">{{ jueseMing(kuai.data.caozuoJuese) }}</span>
                            </div>
                            <div class="yeWu-hang"><span>溯源码</span><b>{{ kuai.data.suyuanMa }}</b></div>
                            <div class="yeWu-hang"><span>发生地点</span><b>{{ kuai.data.didian }}</b></div>
                            <div class="yeWu-hang"><span>事件编号</span><b>{{ kuai.data.shijianBianhao }}</b></div>
                            <div v-if="kuai.data.danzhengMingcheng" class="yeWu-hang"><span>关联单证</span><b>{{ kuai.data.danzhengMingcheng }}</b></div>
                            <div v-if="kuai.data.beizhu" class="yeWu-hang"><span>备注</span><b>{{ kuai.data.beizhu }}</b></div>
                        </div>
                    </template>

                    <details class="yuanShi">
                        <summary>原始区块 JSON</summary>
                        <pre>{{ JSON.stringify(kuai, null, 2) }}</pre>
                    </details>
                </div>
            </div>
        </div>
    </div>
</template>

<style scoped>
.liuLanLan {
    background: #fff;
    border: 1px solid var(--line);
    border-radius: var(--radius);
    box-shadow: var(--shadow-sm);
    padding: 13px 16px;
}

.qieHuan {
    display: flex;
    gap: 6px;
    margin-bottom: 13px;
    flex-wrap: wrap;
}

.qieHuan-xiang {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    height: 30px;
    padding: 0 13px;
    border-radius: 8px;
    border: 1px solid var(--line);
    background: #fff;
    color: var(--ink-2);
    font-size: 12.5px;
    cursor: pointer;
    font-family: inherit;
    transition: all 0.16s ease;
}

.qieHuan-xiang:hover {
    border-color: #c8dcee;
}

.qieHuan-xiang.huo {
    background: var(--brand-bg);
    border-color: #cfe2f5;
    color: var(--brand);
    font-weight: 550;
}

.qieHuan-dian {
    width: 7px;
    height: 7px;
    border-radius: 2px;
}

.liuLanShu {
    display: flex;
    gap: 26px;
    align-items: center;
    flex-wrap: wrap;
    padding-top: 12px;
    border-top: 1px dashed var(--line);
}

.liuLanShu span {
    display: block;
    font-size: 11.5px;
    color: var(--ink-3);
}

.liuLanShu b {
    font-size: 15px;
    font-variant-numeric: tabular-nums;
}

.liuLanHash {
    margin-left: auto;
}

.kuaiLie {
    display: flex;
    flex-direction: column;
    gap: 9px;
}

.kuai {
    background: #fff;
    border: 1px solid var(--line);
    border-radius: 12px;
    box-shadow: var(--shadow-sm);
    overflow: hidden;
    transition: all 0.16s ease;
}

.kuai:hover {
    border-color: #d3e3f2;
}

.kuai.gaoLiang {
    border-color: #8fc6bd;
    box-shadow: 0 0 0 3px rgba(14, 159, 159, 0.12);
}

.kuai-tou {
    display: flex;
    align-items: center;
    gap: 14px;
    padding: 12px 16px;
    cursor: pointer;
}

.kuai-hao {
    font-family: Consolas, monospace;
    font-size: 15px;
    font-weight: 600;
    color: var(--brand);
    min-width: 58px;
    flex: 0 0 auto;
}

.kuai-hao span {
    font-size: 11px;
    color: var(--ink-3);
    margin-right: 1px;
}

.kuai-zhu {
    flex: 1;
    min-width: 0;
}

.kuai-zhaiYao {
    font-size: 13px;
    font-weight: 550;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.kuai-ci {
    display: flex;
    align-items: center;
    gap: 10px;
    margin-top: 3px;
}

.kuai-shi {
    font-size: 11.5px;
    color: var(--ink-3);
}

.kuai-you {
    display: flex;
    align-items: center;
    gap: 9px;
}

.kuai-zhan {
    font-size: 12px;
    color: var(--brand);
}

.kuai-nei {
    padding: 4px 16px 15px;
    border-top: 1px dashed var(--line-2);
    background: #fbfdff;
}

.kuai-ziDuan {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 5px 0;
    font-size: 12px;
}

.kuai-ziDuan > span:first-child {
    color: var(--ink-3);
    flex: 0 0 92px;
}

.kuai-ziDuan b {
    font-weight: 550;
    font-family: Consolas, monospace;
    font-size: 11.8px;
}

.yeWuKa {
    margin-top: 9px;
    background: #fff;
    border: 1px solid var(--line-2);
    border-radius: 10px;
    padding: 11px 13px;
}

.yeWu-ding {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-bottom: 6px;
    flex-wrap: wrap;
}

.yeWu-ding strong {
    font-size: 13px;
}

.yeWu-hang {
    display: flex;
    gap: 10px;
    font-size: 12px;
    padding: 3px 0;
}

.yeWu-hang span {
    color: var(--ink-3);
    flex: 0 0 66px;
}

.yuanShi {
    margin-top: 9px;
}

.yuanShi summary {
    font-size: 12px;
    color: var(--brand);
    cursor: pointer;
    outline: none;
}

.yuanShi pre {
    margin: 8px 0 0;
    background: #0e2438;
    color: #b9e4d3;
    border-radius: 9px;
    padding: 11px 13px;
    font-size: 11px;
    line-height: 1.65;
    overflow-x: auto;
    max-height: 320px;
    font-family: Consolas, monospace;
}
</style>
