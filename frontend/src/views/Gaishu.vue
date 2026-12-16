<script setup>
import { computed, onMounted, ref, watch } from 'vue';
import { api } from '../api.js';
import { store, tishi } from '../store.js';
import { duanHash, fuzhi, geshihuaShijian, xiangduiShijian } from '../utils.js';

const jiazaiZhong = ref(true);
const gaishu = ref(null);

async function jiazai() {
    jiazaiZhong.value = true;
    try {
        gaishu.value = await api.huoquGaishu();
        store.gaishu = gaishu.value;
    } catch (err) {
        tishi(err.message, 'cuowu');
    } finally {
        jiazaiZhong.value = false;
    }
}

onMounted(jiazai);
watch(() => store.shuaxinCiShu, jiazai);

const zhibiao = computed(() => gaishu.value?.zhibiao || {});
const jiedianLiebiao = computed(() => gaishu.value?.jiedianLiebiao || []);
const huanjieLiebiao = computed(() => (gaishu.value?.huanjieFenbu || []).filter((huanjie) => huanjie.shunxu < 99));
const jueseTongji = computed(() => gaishu.value?.jueseTongji || []);
const zuijinShijian = computed(() => gaishu.value?.zuijinShijian || []);

const huanjieZuiDa = computed(() => Math.max(1, ...huanjieLiebiao.value.map((x) => x.shuliang)));
const jueseZuiDa = computed(() => Math.max(1, ...jueseTongji.value.map((x) => x.shuliang)));

const zhibiaoKa = computed(() => [
    {
        biaoti: '在链商品',
        shuzi: zhibiao.value.shangpinShu ?? 0,
        danwei: '件',
        shuoming: `已通关 ${zhibiao.value.tongguanshu ?? 0} 件`,
        yanSe: '#0f4c81',
        tubiao: 'M3 7l9-4 9 4v10l-9 4-9-4V7zM3 7l9 4 9-4M12 21V11'
    },
    {
        biaoti: '链上凭证',
        shuzi: zhibiao.value.shangLianShijianShu ?? 0,
        danwei: '条',
        shuoming: '全部经 Ed25519 签名',
        yanSe: '#0e9f9f',
        tubiao: 'M9 12l2 2 4-4M12 3l7 4v5c0 4.4-3 7.9-7 9-4-1.1-7-4.6-7-9V7l7-4z'
    },
    {
        biaoti: '区块高度',
        shuzi: zhibiao.value.pingjunKuaiGao ?? 0,
        danwei: '块',
        shuoming: `全网共 ${zhibiao.value.quKuaiZongShu ?? 0} 块账本`,
        yanSe: '#7c5cbf',
        tubiao: 'M12 3l9 5-9 5-9-5 9-5zM3 13l9 5 9-5M3 17l9 5 9-5'
    },
    {
        biaoti: '单证存证',
        shuzi: zhibiao.value.yiCunzhengShu ?? 0,
        danwei: '份',
        shuoming: `共上传 ${zhibiao.value.danzhengShu ?? 0} 份单证`,
        yanSe: '#c98a12',
        tubiao: 'M6 3h8l4 4v14H6V3zM14 3v4h4'
    }
]);

function nodeZhuangtai(jiedian) {
    if (!jiedian.online) {
        return { lei: 'hong', wenben: '离线' };
    }
    if (!jiedian.valid) {
        return { lei: 'hong', wenben: '账本异常' };
    }
    return { lei: 'lv', wenben: '运行正常' };
}
</script>

<template>
    <div class="gaishu">
        <!-- 联盟链概览横幅 -->
        <section class="hengFu">
            <div class="hengFu-zuo">
                <div class="hengFu-biaoqian">联盟链 · 三业务方三节点</div>
                <h2>{{ gaishu?.lianmeng?.mingcheng || '海南自贸港跨境商品溯源存证联盟链' }}</h2>
                <p>
                    供应商、保税物流仓、海关各自运行一个节点，共同维护一份不可篡改的跨境商品流转账本。
                    每一环节由责任方私钥签名，链端以公钥白名单验签，任意单点篡改都会被联盟交叉校验发现。
                </p>
                <div class="hengFu-juese">
                    <span v-for="juese in jueseTongji" :key="juese.juese" class="juese-dian">
                        <i :style="{ background: juese.yanSe }"></i>{{ juese.mingcheng }}
                    </span>
                </div>
            </div>
            <div class="hengFu-you">
                <div class="hengFu-shuzi">
                    <strong>{{ zhibiao.shangpinShu ?? 0 }}</strong>
                    <span>在链商品</span>
                </div>
                <div class="hengFu-shuzi">
                    <strong>{{ zhibiao.shangLianShijianShu ?? 0 }}</strong>
                    <span>溯源凭证</span>
                </div>
                <div class="hengFu-shuzi">
                    <strong>#{{ zhibiao.pingjunKuaiGao ?? 0 }}</strong>
                    <span>账本高度</span>
                </div>
                <div class="hengFu-shuzi">
                    <strong>{{ zhibiao.zaixianJiedianShu ?? 0 }}/{{ zhibiao.jiedianZongShu ?? 3 }}</strong>
                    <span>节点在线</span>
                </div>
            </div>
        </section>

        <!-- 指标卡 -->
        <div class="wangGe hang4" style="margin-top: 16px">
            <div v-for="ka in zhibiaoKa" :key="ka.biaoti" class="ka zhiBiaoKa">
                <div class="zhiBiao-tu" :style="{ background: ka.yanSe + '14', color: ka.yanSe }">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
                        <path :d="ka.tubiao" />
                    </svg>
                </div>
                <div>
                    <div class="zhiBiao-biaoti">{{ ka.biaoti }}</div>
                    <div class="zhiBiao-shuzi">{{ ka.shuzi }}<em>{{ ka.danwei }}</em></div>
                    <div class="zhiBiao-shuoming">{{ ka.shuoming }}</div>
                </div>
            </div>
        </div>

        <!-- 三节点状态 -->
        <div class="wangGe hang3" style="margin-top: 16px">
            <div v-for="jiedian in jiedianLiebiao" :key="jiedian.juese" class="ka jiedianKa">
                <div class="jiedianKa-ding" :style="{ background: jiedian.yanSe + '12' }">
                    <div class="jiedianKa-ling" :style="{ background: jiedian.yanSe }"></div>
                    <div>
                        <strong>{{ jiedian.mingcheng }}</strong>
                        <span>{{ jiedian.jiedianId || '—' }}</span>
                    </div>
                    <span class="biaoqian" :class="nodeZhuangtai(jiedian).lei">
                        <span class="dian"></span>{{ nodeZhuangtai(jiedian).wenben }}
                    </span>
                </div>
                <div class="jiedianKa-nei">
                    <div class="jiedianKa-hang">
                        <span>所属机构</span><b>{{ jiedian.qiye || '—' }}</b>
                    </div>
                    <div class="jiedianKa-hang">
                        <span>区块高度</span><b>#{{ jiedian.blockCount }}</b>
                    </div>
                    <div class="jiedianKa-hang">
                        <span>邻居节点</span><b>{{ jiedian.peerCount }} 个</b>
                    </div>
                    <div class="jiedianKa-hang">
                        <span>最新哈希</span>
                        <span class="hash" style="font-size: 11px" @click="fuzhi(jiedian.latestHash, tishi)">{{ duanHash(jiedian.latestHash, 8) }}</span>
                    </div>
                </div>
            </div>
        </div>

        <!-- 环节分布 + 业务方贡献 -->
        <div class="liangLan" style="margin-top: 16px">
            <div class="ka">
                <div class="ka-biaoti">
                    <h2>六个流转环节</h2>
                    <span class="fu">按链上凭证数量统计</span>
                </div>
                <div class="ka-nei">
                    <div class="liuCheng">
                        <div v-for="(huanjie, suoyin) in huanjieLiebiao" :key="huanjie.bianma" class="liuCheng-jie">
                            <div class="liuCheng-yuan" :class="{ youShuju: huanjie.shuliang > 0 }">
                                {{ suoyin + 1 }}
                            </div>
                            <div class="liuCheng-ming">{{ huanjie.mingcheng }}</div>
                            <div class="liuCheng-shu">{{ huanjie.shuliang }} 条</div>
                            <div class="liuCheng-tiao">
                                <i :style="{ width: (huanjie.shuliang / huanjieZuiDa) * 100 + '%' }"></i>
                            </div>
                            <div v-if="suoyin < huanjieLiebiao.length - 1" class="liuCheng-xian"></div>
                        </div>
                    </div>
                    <p class="liuCheng-shuoMing">
                        凭证只能由责任方签发：供应商负责出厂与起运，物流负责到港与入库，海关负责查验与放行。
                        链端会按白名单核对「角色—环节」授权，越权签发直接拒绝。
                    </p>
                </div>
            </div>

            <div class="ka">
                <div class="ka-biaoti">
                    <h2>业务方上链贡献</h2>
                    <span class="fu">签名凭证数</span>
                </div>
                <div class="ka-nei">
                    <div v-for="juese in jueseTongji" :key="juese.juese" class="gongXian">
                        <div class="gongXian-ding">
                            <span><i :style="{ background: juese.yanSe }"></i>{{ juese.mingcheng }}</span>
                            <b>{{ juese.shuliang }}</b>
                        </div>
                        <div class="gongXian-tiao">
                            <i :style="{ width: (juese.shuliang / jueseZuiDa) * 100 + '%', background: juese.yanSe }"></i>
                        </div>
                    </div>
                    <div class="gongXian-zhu">
                        每条凭证都用该机构 Ed25519 私钥签名，链端持有对应公钥，伪造身份无法通过验签。
                    </div>
                </div>
            </div>
        </div>

        <!-- 最近上链动态 -->
        <div class="ka" style="margin-top: 16px">
            <div class="ka-biaoti">
                <h2>最近上链动态</h2>
                <router-link to="/liulanqi" class="anNiu qian">进入区块链浏览器</router-link>
            </div>
            <div v-if="jiazaiZhong" class="kong">正在读取链上数据…</div>
            <div v-else-if="zuijinShijian.length === 0" class="kong">
                <div>联盟链上还没有业务凭证</div>
                <div style="font-size: 12px; margin-top: 4px">可以先去「商品管理」建档，再到「凭证上链」录入第一个环节</div>
            </div>
            <table v-else class="biao">
                <thead>
                    <tr>
                        <th style="width: 150px">时间</th>
                        <th>商品</th>
                        <th>环节</th>
                        <th>操作方</th>
                        <th>发生地点</th>
                        <th style="width: 110px">区块</th>
                    </tr>
                </thead>
                <tbody>
                    <tr v-for="shijian in zuijinShijian" :key="shijian.shijianBianhao">
                        <td style="color: var(--ink-3)">{{ xiangduiShijian(shijian.shijianchuo) }}</td>
                        <td>
                            <div style="font-weight: 550">{{ shijian.shangpinMingcheng }}</div>
                            <div style="font-size: 11.5px; color: var(--ink-3)">{{ shijian.suyuanMa }}</div>
                        </td>
                        <td><span class="biaoqian lan">{{ shijian.huanjieMingcheng }}</span></td>
                        <td>{{ shijian.jueseMingcheng }}</td>
                        <td style="color: var(--ink-2)">{{ shijian.didian }}</td>
                        <td>
                            <router-link :to="`/liulanqi?hash=${shijian.qukuaiHash}`" class="hash">#{{ shijian.qukuaiIndex }}</router-link>
                        </td>
                    </tr>
                </tbody>
            </table>
        </div>
    </div>
</template>

<style scoped>
.hengFu {
    position: relative;
    border-radius: 16px;
    padding: 24px 26px;
    background: linear-gradient(120deg, #0a2540 0%, #0e3d63 48%, #0c6b6b 100%);
    color: #eaf4fc;
    display: flex;
    gap: 26px;
    align-items: center;
    overflow: hidden;
    box-shadow: 0 14px 34px rgba(10, 37, 64, 0.24);
}

.hengFu::before {
    content: '';
    position: absolute;
    width: 380px;
    height: 380px;
    right: -80px;
    top: -180px;
    background: radial-gradient(circle, rgba(42, 209, 195, 0.28), transparent 65%);
}

.hengFu::after {
    content: '';
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
    height: 2px;
    background: linear-gradient(90deg, transparent, #d9a13b, transparent);
    opacity: 0.75;
}

.hengFu-zuo {
    flex: 1;
    min-width: 0;
    position: relative;
    z-index: 1;
}

.hengFu-biaoqian {
    display: inline-block;
    font-size: 11px;
    letter-spacing: 1.2px;
    padding: 2px 9px;
    border-radius: 99px;
    background: rgba(42, 209, 195, 0.16);
    color: #6fe3d8;
    border: 1px solid rgba(42, 209, 195, 0.3);
    margin-bottom: 10px;
}

.hengFu-zuo h2 {
    margin: 0 0 8px;
    font-size: 21px;
    letter-spacing: 0.4px;
    font-weight: 650;
}

.hengFu-zuo p {
    margin: 0;
    font-size: 12.8px;
    line-height: 1.75;
    color: #a9c8e0;
    max-width: 720px;
}

.hengFu-juese {
    display: flex;
    gap: 16px;
    margin-top: 14px;
}

.juese-dian {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-size: 12px;
    color: #c3dbee;
}

.juese-dian i {
    width: 6px;
    height: 6px;
    border-radius: 50%;
}

.hengFu-you {
    display: flex;
    gap: 22px;
    padding-left: 26px;
    border-left: 1px solid rgba(255, 255, 255, 0.12);
    position: relative;
    z-index: 1;
}

.hengFu-shuzi {
    text-align: center;
    min-width: 62px;
}

.hengFu-shuzi strong {
    display: block;
    font-size: 24px;
    font-weight: 650;
    letter-spacing: -0.5px;
    color: #fff;
    font-variant-numeric: tabular-nums;
}

.hengFu-shuzi span {
    font-size: 11.5px;
    color: #8fb4d0;
}

.zhiBiaoKa {
    display: flex;
    gap: 13px;
    align-items: center;
    padding: 16px 17px;
}

.zhiBiao-tu {
    width: 42px;
    height: 42px;
    border-radius: 11px;
    display: grid;
    place-items: center;
    flex: 0 0 42px;
}

.zhiBiao-tu svg {
    width: 21px;
    height: 21px;
}

.zhiBiao-biaoti {
    font-size: 12px;
    color: var(--ink-3);
}

.zhiBiao-shuzi {
    font-size: 24px;
    font-weight: 650;
    letter-spacing: -0.4px;
    line-height: 1.15;
    font-variant-numeric: tabular-nums;
}

.zhiBiao-shuzi em {
    font-style: normal;
    font-size: 12px;
    font-weight: 500;
    color: var(--ink-3);
    margin-left: 3px;
}

.zhiBiao-shuoming {
    font-size: 11.5px;
    color: var(--ink-3);
}

.jiedianKa {
    overflow: hidden;
}

.jiedianKa-ding {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 13px 15px;
}

.jiedianKa-ling {
    width: 9px;
    height: 9px;
    border-radius: 3px;
}

.jiedianKa-ding > div:nth-child(2) {
    flex: 1;
    min-width: 0;
}

.jiedianKa-ding strong {
    display: block;
    font-size: 13.5px;
}

.jiedianKa-ding span {
    font-size: 11px;
    color: var(--ink-3);
}

.jiedianKa-nei {
    padding: 4px 15px 14px;
}

.jiedianKa-hang {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    padding: 5px 0;
    font-size: 12.5px;
    border-bottom: 1px dashed var(--line-2);
}

.jiedianKa-hang:last-child {
    border-bottom: none;
}

.jiedianKa-hang span:first-child {
    color: var(--ink-3);
    flex: 0 0 auto;
}

.jiedianKa-hang b {
    font-weight: 550;
    text-align: right;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.liangLan {
    display: grid;
    grid-template-columns: 1.75fr 1fr;
    gap: 16px;
}

.liuCheng {
    display: flex;
    align-items: flex-start;
    gap: 4px;
    padding: 6px 0 4px;
}

.liuCheng-jie {
    flex: 1;
    text-align: center;
    position: relative;
    min-width: 0;
}

.liuCheng-yuan {
    width: 30px;
    height: 30px;
    border-radius: 50%;
    margin: 0 auto 7px;
    display: grid;
    place-items: center;
    font-size: 12.5px;
    font-weight: 600;
    color: #9fb4c6;
    background: #f2f6fa;
    border: 1px solid var(--line);
    position: relative;
    z-index: 2;
}

.liuCheng-yuan.youShuju {
    color: #fff;
    background: linear-gradient(135deg, #16b3a8, #0f4c81);
    border-color: transparent;
    box-shadow: 0 5px 14px rgba(14, 100, 130, 0.22);
}

.liuCheng-ming {
    font-size: 12.5px;
    font-weight: 550;
    white-space: nowrap;
}

.liuCheng-shu {
    font-size: 11.5px;
    color: var(--ink-3);
    margin-bottom: 6px;
}

.liuCheng-tiao {
    height: 4px;
    border-radius: 99px;
    background: #eef3f9;
    margin: 0 8px;
    overflow: hidden;
}

.liuCheng-tiao i {
    display: block;
    height: 100%;
    border-radius: 99px;
    background: linear-gradient(90deg, #2ad1c3, #0f4c81);
    transition: width 0.6s ease;
}

.liuCheng-xian {
    position: absolute;
    top: 15px;
    left: 60%;
    width: 80%;
    height: 1px;
    border-top: 1px dashed #d5e2ef;
    z-index: 1;
}

.liuCheng-shuoMing {
    font-size: 12px;
    color: var(--ink-3);
    line-height: 1.7;
    margin: 14px 0 0;
    padding-top: 12px;
    border-top: 1px dashed var(--line);
}

.gongXian {
    margin-bottom: 13px;
}

.gongXian-ding {
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 12.5px;
    margin-bottom: 5px;
}

.gongXian-ding span {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    color: var(--ink-2);
}

.gongXian-ding i {
    width: 7px;
    height: 7px;
    border-radius: 2px;
}

.gongXian-ding b {
    font-variant-numeric: tabular-nums;
}

.gongXian-tiao {
    height: 7px;
    background: #f2f6fa;
    border-radius: 99px;
    overflow: hidden;
}

.gongXian-tiao i {
    display: block;
    height: 100%;
    border-radius: 99px;
    transition: width 0.6s ease;
    opacity: 0.85;
}

.gongXian-zhu {
    font-size: 11.8px;
    color: var(--ink-3);
    line-height: 1.7;
    margin-top: 14px;
    padding-top: 12px;
    border-top: 1px dashed var(--line);
}

@media (max-width: 1080px) {
    .liangLan {
        grid-template-columns: 1fr;
    }
    .hengFu {
        flex-direction: column;
        align-items: flex-start;
    }
    .hengFu-you {
        padding-left: 0;
        border-left: none;
        border-top: 1px solid rgba(255, 255, 255, 0.12);
        padding-top: 14px;
        width: 100%;
        justify-content: space-around;
    }
}
</style>
