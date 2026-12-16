<script setup>
import { computed, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { api } from '../api.js';
import { store, tishi } from '../store.js';
import { duanHash, fuzhi, geshihuaShijian } from '../utils.js';

const router = useRouter();
const jiazaiZhong = ref(true);
const jiedianLiebiao = ref([]);
const lianmeng = ref(null);
const jiaoyanZhong = ref(false);
const jiaoyanJieguo = ref(null);
const cuangaiZhong = ref(false);
const cuangaiJieguo = ref(null);
const tongbuZhong = ref({});

async function jiazai() {
    jiazaiZhong.value = true;
    try {
        const jieguo = await api.jiedianLiebiao();
        jiedianLiebiao.value = jieguo.jiedianLiebiao;
        lianmeng.value = jieguo.lianmeng;
        store.gaishu = store.gaishu || {};
    } catch (err) {
        tishi(err.message, 'cuowu');
    } finally {
        jiazaiZhong.value = false;
    }
}

onMounted(async () => {
    await jiazai();
    quanwangJiaoyan();
});
watch(() => store.shuaxinCiShu, jiazai);

async function quanwangJiaoyan() {
    jiaoyanZhong.value = true;
    try {
        jiaoyanJieguo.value = await api.quanwangJiaoyan();
        tishi(jiaoyanJieguo.value.quanzhengTongyi ? '三节点账本一致，校验通过' : '检测到账本异常', jiaoyanJieguo.value.quanzhengTongyi ? 'chenggong' : 'jinggao');
    } catch (err) {
        tishi(err.message, 'cuowu');
    } finally {
        jiaoyanZhong.value = false;
    }
}

async function moniCuangai() {
    cuangaiZhong.value = true;
    try {
        cuangaiJieguo.value = await api.moniCuangai('wuliu');
        tishi('已完成篡改模拟：整链校验立即失败', 'jinggao');
    } catch (err) {
        tishi(err.message, 'cuowu');
    } finally {
        cuangaiZhong.value = false;
    }
}

async function tongbu(juese) {
    tongbuZhong.value[juese] = true;
    try {
        const jieguo = await api.jiedianTongbu(juese);
        tishi(jieguo.message || '已发送同步请求');
        setTimeout(jiazai, 1200);
    } catch (err) {
        tishi(err.message, 'cuowu');
    } finally {
        tongbuZhong.value[juese] = false;
    }
}

const onlineShu = computed(() => jiedianLiebiao.value.filter((x) => x.online).length);
</script>

<template>
    <div>
        <div class="huoDongLan">
            <div class="huoDong-shuo">
                <strong>{{ onlineShu }}/{{ jiedianLiebiao.length || 3 }} 个节点在线</strong>
                <span>联盟链采用 P2P 全互联组网，任一节点出块后广播全网，账本以最长链为共识</span>
            </div>
            <div class="huoDong-anniu">
                <button class="anNiu" :disabled="jiaoyanZhong" @click="quanwangJiaoyan">
                    <span v-if="jiaoyanZhong" class="jiaZai lan"></span>
                    {{ jiaoyanZhong ? '校验中' : '全网交叉校验' }}
                </button>
                <button class="anNiu wei" :disabled="cuangaiZhong" @click="moniCuangai">
                    {{ cuangaiZhong ? '模拟中…' : '模拟篡改账本' }}
                </button>
            </div>
        </div>

        <div v-if="jiazaiZhong" class="ka kong" style="margin-top: 16px">正在探测节点…</div>

        <div v-else class="wangGe hang3" style="margin-top: 16px">
            <div v-for="jiedian in jiedianLiebiao" :key="jiedian.juese" class="ka jieDianKa">
                <div class="jieDian-tou" :style="{ '--zhuSe': jiedian.yanSe }">
                    <div class="jieDian-biaozhi" :style="{ background: jiedian.yanSe }">
                        <svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round">
                            <path d="M4 5h16v5H4zM4 14h16v5H4zM8 7.5h.01M8 16.5h.01" />
                        </svg>
                    </div>
                    <div class="jieDian-ming">
                        <strong>{{ jiedian.mingcheng }}</strong>
                        <span>{{ jiedian.jiedianId || '—' }}</span>
                    </div>
                    <span class="biaoqian" :class="jiedian.online ? (jiedian.valid ? 'lv' : 'hong') : 'hong'">
                        <span class="dian"></span>
                        {{ jiedian.online ? (jiedian.valid ? '正常' : '异常') : '离线' }}
                    </span>
                </div>
                <div class="jieDian-nei">
                    <div class="jieDian-hang"><span>所属机构</span><b>{{ jiedian.qiye }}</b></div>
                    <div class="jieDian-hang"><span>区块高度</span><b>#{{ jiedian.blockCount ?? '—' }}</b></div>
                    <div class="jieDian-hang"><span>邻居节点</span><b>{{ jiedian.peerCount ?? '—' }} 个</b></div>
                    <div class="jieDian-hang"><span>P2P / API 端口</span><b>{{ jiedian.p2pPort || jiedian.p2pDuankou }} / {{ jiedian.apiPort || '—' }}</b></div>
                    <div class="jieDian-hang"><span>难度要求</span><b>{{ jiedian.difficulty ?? 3 }} 个前导 0</b></div>
                    <div class="jieDian-hang">
                        <span>最新哈希</span>
                        <span class="hash" style="font-size: 11px" @click="fuzhi(jiedian.latestHash, tishi)">{{ duanHash(jiedian.latestHash, 8) }}</span>
                    </div>
                </div>
                <div class="jieDian-di">
                    <button class="anNiu qian" @click="router.push({ path: '/liulanqi', query: { juese: jiedian.juese } })">查看账本</button>
                    <button class="anNiu qian" :disabled="tongbuZhong[jiedian.juese] || !jiedian.online" @click="tongbu(jiedian.juese)">
                        {{ tongbuZhong[jiedian.juese] ? '同步中' : '触发同步' }}
                    </button>
                </div>
            </div>
        </div>

        <div class="wangGe hang2" style="margin-top: 16px; align-items: start">
            <!-- 交叉校验结果 -->
            <div class="ka">
                <div class="ka-biaoti">
                    <h2>交叉校验结果</h2>
                    <span v-if="jiaoyanJieguo" class="biaoqian" :class="jiaoyanJieguo.quanzhengTongyi ? 'lv' : 'hong'">
                        {{ jiaoyanJieguo.quanzhengTongyi ? '全网一致' : '存在异常' }}
                    </span>
                </div>
                <div class="ka-nei">
                    <div v-if="!jiaoyanJieguo" class="kong" style="padding: 26px 0">
                        点击「全网交叉校验」，三个节点将各自独立复算整条账本的哈希链
                    </div>
                    <template v-else>
                        <div v-for="jiedian in jiaoyanJieguo.jiedianJieguo" :key="jiedian.juese" class="jiaoYanHang">
                            <span class="jiaoYanDian" :style="{ background: jiedian.valid ? '#0e9f6e' : '#dc2626' }"></span>
                            <div class="jiaoYanZhu">
                                <strong>{{ jiedian.mingcheng }}</strong>
                                <span>{{ jiedian.reason }}</span>
                            </div>
                            <span class="biaoqian" :class="jiedian.valid ? 'lv' : 'hong'">{{ jiedian.valid ? '通过' : '失败' }}</span>
                        </div>
                        <div class="jiaoYanShuo">校验时间：{{ geshihuaShijian(jiaoyanJieguo.shijianchuo) }}</div>
                    </template>
                </div>
            </div>

            <!-- 篡改演示 -->
            <div class="ka">
                <div class="ka-biaoti">
                    <h2>篡改检测演示</h2>
                    <span class="fu">不改动真实账本，仅在副本上演示</span>
                </div>
                <div class="ka-nei">
                    <div v-if="!cuangaiJieguo" class="kong" style="padding: 22px 0">
                        <div>系统会改动物流节点账本中的一条溯源记录，再复算整链</div>
                        <button class="anNiu wei" style="margin-top: 12px" :disabled="cuangaiZhong" @click="moniCuangai">
                            {{ cuangaiZhong ? '模拟中…' : '立即演示篡改' }}
                        </button>
                    </div>
                    <template v-else>
                        <div class="cuangaiBian">篡改对象：区块 #{{ cuangaiJieguo.mubiao.index }} · {{ cuangaiJieguo.mubiao.huanjieMingcheng }}</div>
                        <div class="duiBi">
                            <div class="duiBi-kuai zhengChang">
                                <div class="duiBi-biao">篡改前</div>
                                <div class="duiBi-nei">{{ cuangaiJieguo.mubiao.yuanshiDidian }}</div>
                                <div class="duiBi-jie">校验通过 · 账本完整</div>
                            </div>
                            <div class="duiBi-kuai yiChang">
                                <div class="duiBi-biao">篡改后</div>
                                <div class="duiBi-nei">{{ cuangaiJieguo.mubiao.cuangaiHouDidian }}</div>
                                <div class="duiBi-jie">区块 #{{ cuangaiJieguo.cuangaiHou.invalidIndex }} 校验失败</div>
                            </div>
                        </div>
                        <div class="jingBao">{{ cuangaiJieguo.cuangaiHou.reason }}</div>
                        <div class="cuangaiShuo">{{ cuangaiJieguo.shuoming }}</div>
                    </template>
                </div>
            </div>
        </div>

        <!-- 联盟成员 -->
        <div class="ka" style="margin-top: 16px">
            <div class="ka-biaoti">
                <h2>联盟成员</h2>
                <span class="fu">{{ lianmeng?.mingcheng }}</span>
            </div>
            <table class="biao">
                <thead>
                    <tr>
                        <th>节点身份</th>
                        <th>业务角色</th>
                        <th>所属机构</th>
                        <th>P2P 端口</th>
                        <th>业务 API</th>
                        <th>联盟状态</th>
                    </tr>
                </thead>
                <tbody>
                    <tr v-for="chengyuan in store.peizhi?.lianmeng?.chengyuan || []" :key="chengyuan.jiedianId">
                        <td style="font-weight: 550">{{ chengyuan.jiedianId }}</td>
                        <td>{{ chengyuan.mingcheng }}</td>
                        <td style="color: var(--ink-2)">{{ chengyuan.qiye }}</td>
                        <td><span class="hash">{{ chengyuan.p2pDuankou }}</span></td>
                        <td><span class="hash">127.0.0.1:{{ chengyuan.apiDuankou }}</span></td>
                        <td><span class="biaoqian lv"><span class="dian"></span>已授权</span></td>
                    </tr>
                </tbody>
            </table>
        </div>
    </div>
</template>

<style scoped>
.huoDongLan {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    background: #fff;
    border: 1px solid var(--line);
    border-radius: var(--radius);
    padding: 14px 18px;
    box-shadow: var(--shadow-sm);
}

.huoDong-shuo strong {
    display: block;
    font-size: 14px;
}

.huoDong-shuo span {
    font-size: 11.8px;
    color: var(--ink-3);
}

.huoDong-anniu {
    display: flex;
    gap: 8px;
}

.jieDianKa {
    overflow: hidden;
    display: flex;
    flex-direction: column;
}

.jieDian-tou {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 14px 16px;
    background: linear-gradient(100deg, #f7fbff, #fbfdff);
    border-bottom: 1px solid var(--line-2);
    position: relative;
}

.jieDian-tou::after {
    content: '';
    position: absolute;
    left: 0;
    top: 0;
    width: 3px;
    height: 100%;
    background: var(--zhuSe);
}

.jieDian-biaozhi {
    width: 34px;
    height: 34px;
    border-radius: 10px;
    display: grid;
    place-items: center;
    flex: 0 0 34px;
    opacity: 0.92;
}

.jieDian-biaozhi svg {
    width: 17px;
    height: 17px;
}

.jieDian-ming {
    flex: 1;
    min-width: 0;
}

.jieDian-ming strong {
    display: block;
    font-size: 13.5px;
}

.jieDian-ming span {
    font-size: 11px;
    color: var(--ink-3);
}

.jieDian-nei {
    padding: 8px 16px 6px;
    flex: 1;
}

.jieDian-hang {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    padding: 6px 0;
    font-size: 12.5px;
    border-bottom: 1px dashed var(--line-2);
}

.jieDian-hang:last-child {
    border-bottom: none;
}

.jieDian-hang span:first-child {
    color: var(--ink-3);
    white-space: nowrap;
}

.jieDian-hang b {
    font-weight: 550;
    text-align: right;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.jieDian-di {
    display: flex;
    gap: 7px;
    padding: 10px 16px 14px;
}

.jiaoYanHang {
    display: flex;
    align-items: flex-start;
    gap: 10px;
    padding: 9px 0;
    border-bottom: 1px dashed var(--line-2);
}

.jiaoYanHang:last-of-type {
    border-bottom: none;
}

.jiaoYanDian {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    margin-top: 6px;
    flex: 0 0 8px;
}

.jiaoYanZhu {
    flex: 1;
    min-width: 0;
}

.jiaoYanZhu strong {
    display: block;
    font-size: 12.8px;
}

.jiaoYanZhu span {
    display: block;
    font-size: 11.5px;
    color: var(--ink-3);
    line-height: 1.6;
}

.jiaoYanShuo {
    font-size: 11.5px;
    color: var(--ink-3);
    margin-top: 10px;
    padding-top: 9px;
    border-top: 1px dashed var(--line);
}

.cuangaiBian {
    font-size: 12px;
    color: var(--ink-2);
    margin-bottom: 9px;
}

.duiBi {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 10px;
}

.duiBi-kuai {
    border-radius: 10px;
    padding: 10px 12px;
    border: 1px solid var(--line);
}

.duiBi-kuai.zhengChang {
    background: #f6fdf9;
    border-color: #d5eddf;
}

.duiBi-kuai.yiChang {
    background: #fff7f7;
    border-color: #f7d9d9;
}

.duiBi-biao {
    font-size: 11px;
    color: var(--ink-3);
    margin-bottom: 5px;
}

.duiBi-nei {
    font-size: 12.5px;
    line-height: 1.5;
    word-break: break-all;
    min-height: 38px;
}

.duiBi-jie {
    font-size: 11.5px;
    margin-top: 6px;
    font-weight: 550;
}

.zhengChang .duiBi-jie {
    color: #0b7a55;
}

.yiChang .duiBi-jie {
    color: #b91c1c;
}

.jingBao {
    margin-top: 10px;
    background: var(--bad-bg);
    border: 1px solid #f7d4d4;
    color: #b91c1c;
    border-radius: 8px;
    padding: 8px 11px;
    font-size: 12px;
}

.cuangaiShuo {
    margin-top: 9px;
    font-size: 11.5px;
    color: var(--ink-3);
    line-height: 1.7;
}
</style>
