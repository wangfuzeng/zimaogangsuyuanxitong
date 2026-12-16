<script setup>
import { computed, onMounted, reactive, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { api } from '../api.js';
import { store, jueseBiao, tishi } from '../store.js';
import { duanHash, fuzhi, geshihuaShijian } from '../utils.js';

const route = useRoute();
const router = useRouter();

const jiazaiZhong = ref(true);
const shangpinLiebiao = ref([]);
const tiJiaoZhong = ref(false);
const jieguo = ref(null);
const cuowu = ref('');
const xiangqing = ref(null);
const xiangqingZhong = ref(false);

const biaodan = reactive({
    suyuanMa: '',
    juese: 'gongyingshang',
    huanjie: '',
    didian: '',
    beizhu: ''
});

const jueseLiebiao = computed(() => store.peizhi?.jueseLiebiao || []);
const huanjieQuanBu = computed(() => store.peizhi?.huanjieLiebiao || []);

// 当前商品已完成的环节
const yiwancheng = computed(() => {
    if (!xiangqing.value) return new Set();
    return new Set(
        xiangqing.value.shijianLiebiao.filter((e) => e.huanjie !== 'danzheng_cunzheng').map((e) => e.huanjie)
    );
});

// 某角色当前可办理的环节（按授权 + 顺序过滤）
const keXuanHuanjie = computed(() => {
    return huanjieQuanBu.value
        .filter((huanjie) => huanjie.bianma !== 'danzheng_cunzheng')
        .filter((huanjie) => huanjie.juese === '*' || huanjie.juese === biaodan.juese)
        .map((huanjie) => {
            const qianzhi = huanjieQuanBu.value.filter(
                (q) => q.shunxu < huanjie.shunxu && q.shunxu < 99 && !yiwancheng.value.has(q.bianma)
            );
            return {
                ...huanjie,
                keYong: qianzhi.length === 0,
                yiWancheng: yiwancheng.value.has(huanjie.bianma),
                queshili: qianzhi.map((q) => q.mingcheng)
            };
        });
});

const dangqianShangpin = computed(() => shangpinLiebiao.value.find((x) => x.suyuanMa === biaodan.suyuanMa) || null);

async function jiazaiShangpin() {
    jiazaiZhong.value = true;
    try {
        const jieguoList = await api.shangpinLiebiao();
        shangpinLiebiao.value = jieguoList.shangpinLiebiao;
        if (!biaodan.suyuanMa && shangpinLiebiao.value.length) {
            biaodan.suyuanMa = route.query.ma || shangpinLiebiao.value[0].suyuanMa;
        }
    } catch (err) {
        tishi(err.message, 'cuowu');
    } finally {
        jiazaiZhong.value = false;
    }
}

async function jiazaiXiangqing() {
    if (!biaodan.suyuanMa) {
        xiangqing.value = null;
        return;
    }
    xiangqingZhong.value = true;
    try {
        const jieguoXiang = await api.suyuanXiangqing(biaodan.suyuanMa);
        xiangqing.value = jieguoXiang;
        // 自动定位下一步建议环节：优先后端推荐的下一环节，其次按角色授权与前置条件挑选
        const xiayige = jieguoXiang.jindu.xiayigeHuanjie;
        if (xiayige) {
            biaodan.juese = jueseBiao.value[xiayige.juese] ? xiayige.juese : biaodan.juese;
        }
        const yiwanchengJi = new Set(jieguoXiang.shijianLiebiao.map((shijian) => shijian.huanjie));
        const jueseHuanjie = huanjieQuanBu.value.filter(
            (huanjie) => huanjie.shunxu < 99 && (huanjie.juese === '*' || huanjie.juese === biaodan.juese)
        );
        const keyongHuanjie = jueseHuanjie.filter((huanjie) =>
            jueseHuanjie
                .filter((qianzhi) => qianzhi.shunxu < huanjie.shunxu)
                .every((qianzhi) => yiwanchengJi.has(qianzhi.bianma))
        );
        const morenHuanjie = xiayige?.bianma || keyongHuanjie[0]?.bianma || jueseHuanjie[0]?.bianma || '';
        biaodan.huanjie = morenHuanjie;
        biaodan.didian = chuliDidianMoren(morenHuanjie);
    } catch (err) {
        xiangqing.value = null;
    } finally {
        xiangqingZhong.value = false;
    }
}

function chuliDidianMoren(huanjieBianma) {
    const moren = {
        chuchang_beian: '境外生产工厂',
        zhuangchuan_qiyun: '起运港码头',
        daogang_ruqu: '海口洋浦港',
        baoshui_ruku: '海口综保区保税仓 A 区',
        haiguan_chayan: '海口综保区查验场',
        haiguan_fangxing: '海口综保区海关窗口'
    };
    return moren[huanjieBianma] || '';
}

onMounted(async () => {
    await jiazaiShangpin();
    await jiazaiXiangqing();
});

watch(() => biaodan.suyuanMa, jiazaiXiangqing);
watch(() => store.shuaxinCiShu, jiazaiShangpin);

watch(
    () => biaodan.juese,
    () => {
        const keyong = keXuanHuanjie.value.filter((h) => h.keYong);
        if (!keXuanHuanjie.value.find((h) => h.bianma === biaodan.huanjie && h.keYong)) {
            biaodan.huanjie = keyong[0]?.bianma || '';
            biaodan.didian = chuliDidianMoren(biaodan.huanjie);
        }
    }
);

watch(
    () => biaodan.huanjie,
    (bianma) => {
        if (bianma) {
            biaodan.didian = chuliDidianMoren(bianma);
        }
    }
);

async function tijiao() {
    cuowu.value = '';
    jieguo.value = null;
    if (!biaodan.suyuanMa) {
        cuowu.value = '请先选择商品';
        return;
    }
    if (!biaodan.huanjie) {
        cuowu.value = '请选择要办理的流转环节';
        return;
    }
    if (!biaodan.didian.trim()) {
        cuowu.value = '请填写操作发生地点';
        return;
    }
    tiJiaoZhong.value = true;
    try {
        jieguo.value = await api.shangLian({ ...biaodan });
        tishi(`凭证已上链，区块 #${jieguo.value.qukuai.index}`);
        await jiazaiShangpin();
        await jiazaiXiangqing();
    } catch (err) {
        cuowu.value = err.message;
    } finally {
        tiJiaoZhong.value = false;
    }
}
</script>

<template>
    <div class="shangLian">
        <div class="ka">
            <div class="ka-biaoti">
                <h2>办理流转环节</h2>
                <span class="fu">凭证一经上链不可修改</span>
            </div>
            <div class="ka-nei">
                <div v-if="jiazaiZhong" class="kong">正在加载商品…</div>
                <template v-else>
                    <div class="ziDuan" style="margin-bottom: 14px">
                        <label>选择商品<span class="bi">*</span></label>
                        <select v-model="biaodan.suyuanMa" class="xuanZe">
                            <option v-for="shangpin in shangpinLiebiao" :key="shangpin.suyuanMa" :value="shangpin.suyuanMa">
                                {{ shangpin.mingcheng }} · {{ shangpin.suyuanMa }} · {{ shangpin.jindu.zhuangtai }}
                            </option>
                        </select>
                    </div>

                    <div v-if="xiangqing" class="jinDuTiao">
                        <div class="jinDuTiao-ding">
                            <span>{{ xiangqing.shangpin.mingcheng }}</span>
                            <b>{{ xiangqing.jindu.wanchengShu }}/{{ xiangqing.jindu.zongShu }}</b>
                        </div>
                        <div class="jinDu"><div class="jinDu-in" :style="{ width: xiangqing.jindu.baiFenBi + '%' }"></div></div>
                        <div class="huanjieDie">
                            <span
                                v-for="huanjie in xiangqing.jindu.huanjieXiang"
                                :key="huanjie.bianma"
                                class="huanjieDie-xiang"
                                :class="{ wancheng: huanjie.wancheng }"
                            >
                                {{ huanjie.mingcheng }}
                            </span>
                        </div>
                    </div>

                    <div class="wangGe hang2" style="margin-top: 16px">
                        <div class="ziDuan">
                            <label>操作业务方<span class="bi">*</span></label>
                            <select v-model="biaodan.juese" class="xuanZe">
                                <option v-for="juese in jueseLiebiao" :key="juese.juese" :value="juese.juese">
                                    {{ juese.mingcheng }}（{{ juese.jiancheng }}）
                                </option>
                            </select>
                        </div>
                        <div class="ziDuan">
                            <label>流转环节<span class="bi">*</span></label>
                            <select v-model="biaodan.huanjie" class="xuanZe">
                                <option value="" disabled>请选择流转环节</option>
                                <option v-for="huanjie in keXuanHuanjie" :key="huanjie.bianma" :value="huanjie.bianma" :disabled="!huanjie.keYong">
                                    {{ huanjie.mingcheng }}{{ huanjie.yiWancheng ? '（已办理，可追加凭证）' : '' }}{{ huanjie.keYong ? '' : '（前置环节未完成）' }}
                                </option>
                            </select>
                        </div>
                        <div class="ziDuan" style="grid-column: span 2">
                            <label>操作发生地点<span class="bi">*</span></label>
                            <input v-model="biaodan.didian" class="shuRu" placeholder="例如：海口综保区保税仓 A 区" />
                        </div>
                        <div class="ziDuan" style="grid-column: span 2">
                            <label>备注</label>
                            <textarea v-model="biaodan.beizhu" class="shuRu" rows="2" placeholder="例如：集装箱号、查验结论、温度记录等"></textarea>
                        </div>
                    </div>

                    <div v-if="cuowu" class="jingGao">{{ cuowu }}</div>

                    <div class="tiJiaoHang">
                        <span class="tiJiaoShuo">
                            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
                                <path d="M9 12l2 2 4-4M12 3l7 4v5c0 4.4-3 7.9-7 9-4-1.1-7-4.6-7-9V7l7-4z" />
                            </svg>
                            提交后由该机构私钥签名，链端白名单验签后写入区块
                        </span>
                        <button class="anNiu zhu" :disabled="tiJiaoZhong" @click="tijiao">
                            <span v-if="tiJiaoZhong" class="jiaZai"></span>
                            {{ tiJiaoZhong ? '签名并上链中…' : '签名并写入区块链' }}
                        </button>
                    </div>
                </template>
            </div>
        </div>

        <div class="jieGuoLan">
            <div v-if="jieguo" class="ka chengGongKa">
                <div class="ka-biaoti">
                    <h2 style="color: #0b7a55">上链成功</h2>
                    <span class="biaoqian lv">区块 #{{ jieguo.qukuai.index }}</span>
                </div>
                <div class="ka-nei">
                    <div class="jieGuo-hang">
                        <span>凭证编号</span><b>{{ jieguo.shijian.shijianBianhao }}</b>
                    </div>
                    <div class="jieGuo-hang">
                        <span>商品 / 环节</span>
                        <b>{{ jieguo.shijian.shangpinMingcheng }} · {{ jieguo.shijian.huanjieMingcheng }}</b>
                    </div>
                    <div class="jieGuo-hang">
                        <span>操作方</span><b>{{ jueseBiao[jieguo.shijian.caozuoJuese]?.mingcheng }}</b>
                    </div>
                    <div class="jieGuo-hang">
                        <span>上链时间</span><b>{{ geshihuaShijian(jieguo.qukuai.timestamp) }}</b>
                    </div>
                    <div class="jieGuo-hang">
                        <span>区块哈希</span>
                        <span class="hash" @click="fuzhi(jieguo.qukuai.hash, tishi)">{{ duanHash(jieguo.qukuai.hash, 14) }}</span>
                    </div>
                    <div class="jieGuo-hang">
                        <span>前块哈希</span>
                        <span class="hash" @click="fuzhi(jieguo.qukuai.previousHash, tishi)">{{ duanHash(jieguo.qukuai.previousHash, 14) }}</span>
                    </div>
                    <div class="jieGuo-hang">
                        <span>工作量证明</span><b>nonce = {{ jieguo.qukuai.nonce }}（难度 3 个前导 0）</b>
                    </div>

                    <details class="qianMing">
                        <summary>查看数字签名与签名原文</summary>
                        <div class="qianMing-kuai">
                            <div class="qianMing-biao">待签名原文（规范化 JSON）</div>
                            <pre>{{ jieguo.daiQianmingWenben }}</pre>
                        </div>
                        <div class="qianMing-kuai">
                            <div class="qianMing-biao">Ed25519 签名值（Base64）</div>
                            <pre>{{ jieguo.shijian.qianming }}</pre>
                        </div>
                        <div class="qianMing-kuai">
                            <div class="qianMing-biao">公钥（已登记在链端白名单）</div>
                            <pre>{{ jieguo.shijian.gongyao }}</pre>
                        </div>
                    </details>

                    <div class="jieGuo-anniu">
                        <button class="anNiu wei" @click="router.push({ path: '/suyuan', query: { ma: biaodan.suyuanMa } })">
                            查看全链路溯源
                        </button>
                        <button class="anNiu" @click="router.push('/liulanqi')">进入区块浏览器</button>
                    </div>
                </div>
            </div>

            <div v-else class="ka">
                <div class="ka-biaoti"><h2>上链流程</h2></div>
                <div class="ka-nei">
                    <div class="liuChengBu">
                        <div class="liuChengBu-xiang">
                            <span class="buHao">1</span>
                            <div>
                                <strong>业务规则校验</strong>
                                <p>校验角色是否有权办理该环节、前置环节是否已完成，防止越权与倒签。</p>
                            </div>
                        </div>
                        <div class="liuChengBu-xiang">
                            <span class="buHao">2</span>
                            <div>
                                <strong>规范化事件</strong>
                                <p>固定 12 个业务字段的顺序，生成唯一待签名原文，避免签名歧义。</p>
                            </div>
                        </div>
                        <div class="liuChengBu-xiang">
                            <span class="buHao">3</span>
                            <div>
                                <strong>机构私钥签名</strong>
                                <p>用该机构的 Ed25519 私钥签名，私钥只存在于本机构后端，绝不上链。</p>
                            </div>
                        </div>
                        <div class="liuChengBu-xiang">
                            <span class="buHao">4</span>
                            <div>
                                <strong>挖矿与广播</strong>
                                <p>节点验签通过后打包出块，P2P 广播给联盟内另外两个节点，三方共同持有。</p>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div v-if="xiangqing && !jieguo" class="ka" style="margin-top: 16px">
                <div class="ka-biaoti">
                    <h2>该商品已上链凭证</h2>
                    <span class="fu">{{ xiangqing.shijianLiebiao.length }} 条</span>
                </div>
                <div class="ka-nei">
                    <div v-if="xiangqing.shijianLiebiao.length === 0" class="kong" style="padding: 20px 0">
                        还没有上链凭证，提交第一条即可写入新区块
                    </div>
                    <div
                        v-for="shijian in xiangqing.shijianLiebiao.slice(-4).reverse()"
                        :key="shijian.shijianBianhao"
                        class="yiShangLian"
                    >
                        <span class="yiShangLian-dian" :style="{ background: jueseBiao[shijian.caozuoJuese]?.yanSe || '#0f4c81' }"></span>
                        <div class="yiShangLian-zhu">
                            <strong>{{ shijian.huanjieMingcheng }}</strong>
                            <span>{{ shijian.didian }}</span>
                        </div>
                        <div class="yiShangLian-you">
                            <span class="biaoqian">#{{ shijian.qukuaiIndex }}</span>
                            <em>{{ geshihuaShijian(shijian.shijianchuo, true) }}</em>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    </div>
</template>

<style scoped>
.shangLian {
    display: grid;
    grid-template-columns: minmax(0, 1.55fr) minmax(330px, 1fr);
    gap: 16px;
    align-items: start;
}

.jinDuTiao {
    background: #f9fcff;
    border: 1px solid var(--line-2);
    border-radius: 11px;
    padding: 12px 14px;
}

.jinDuTiao-ding {
    display: flex;
    justify-content: space-between;
    font-size: 12.5px;
    margin-bottom: 7px;
}

.jinDuTiao-ding b {
    font-variant-numeric: tabular-nums;
}

.huanjieDie {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    margin-top: 10px;
}

.huanjieDie-xiang {
    font-size: 11.5px;
    padding: 2px 9px;
    border-radius: 99px;
    background: #f0f4f9;
    color: #8fa6ba;
    border: 1px solid var(--line-2);
}

.huanjieDie-xiang.wancheng {
    background: var(--ok-bg);
    border-color: #d3eddf;
    color: #0b7a55;
}

.jingGao {
    margin-top: 13px;
    background: var(--bad-bg);
    border: 1px solid #f7d4d4;
    color: #b91c1c;
    border-radius: 9px;
    padding: 9px 12px;
    font-size: 12.5px;
    line-height: 1.6;
}

.tiJiaoHang {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    margin-top: 16px;
    padding-top: 14px;
    border-top: 1px dashed var(--line);
}

.tiJiaoShuo {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-size: 11.8px;
    color: var(--ink-3);
}

.jieGuoLan {
    min-width: 0;
}

.chengGongKa {
    border-color: #ccecdd;
    box-shadow: 0 10px 26px rgba(14, 159, 110, 0.12);
}

.jieGuo-hang {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    font-size: 12.5px;
    padding: 6px 0;
    border-bottom: 1px dashed var(--line-2);
}

.jieGuo-hang > span:first-child {
    color: var(--ink-3);
    flex: 0 0 auto;
}

.jieGuo-hang b {
    font-weight: 550;
    text-align: right;
    word-break: break-all;
}

.qianMing {
    margin-top: 10px;
}

.qianMing summary {
    cursor: pointer;
    font-size: 12.5px;
    color: var(--brand);
    outline: none;
}

.qianMing-kuai {
    margin-top: 8px;
}

.qianMing-biao {
    font-size: 11.5px;
    color: var(--ink-3);
    margin-bottom: 3px;
}

.qianMing-kuai pre {
    margin: 0;
    background: #0e2438;
    color: #b9e4d3;
    border-radius: 8px;
    padding: 9px 11px;
    font-size: 11px;
    line-height: 1.6;
    overflow-x: auto;
    white-space: pre-wrap;
    word-break: break-all;
    font-family: Consolas, monospace;
}

.jieGuo-anniu {
    display: flex;
    gap: 8px;
    margin-top: 14px;
}

.liuChengBu {
    display: flex;
    flex-direction: column;
    gap: 15px;
}

.liuChengBu-xiang {
    display: flex;
    gap: 11px;
}

.buHao {
    width: 22px;
    height: 22px;
    flex: 0 0 22px;
    border-radius: 50%;
    display: grid;
    place-items: center;
    font-size: 11.5px;
    font-weight: 600;
    color: var(--brand);
    background: var(--brand-bg);
    border: 1px solid #d9e8f7;
}

.liuChengBu-xiang strong {
    font-size: 12.8px;
}

.liuChengBu-xiang p {
    margin: 2px 0 0;
    font-size: 11.8px;
    color: var(--ink-3);
    line-height: 1.65;
}

.yiShangLian {
    display: flex;
    align-items: center;
    gap: 9px;
    padding: 8px 0;
    border-bottom: 1px dashed var(--line-2);
}

.yiShangLian:last-child {
    border-bottom: none;
}

.yiShangLian-dian {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    flex: 0 0 8px;
}

.yiShangLian-zhu {
    flex: 1;
    min-width: 0;
}

.yiShangLian-zhu strong {
    display: block;
    font-size: 12.5px;
}

.yiShangLian-zhu span {
    display: block;
    font-size: 11.5px;
    color: var(--ink-3);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.yiShangLian-you {
    display: flex;
    align-items: center;
    gap: 7px;
}

.yiShangLian-you em {
    font-style: normal;
    font-size: 11px;
    color: var(--ink-3);
}

@media (max-width: 1080px) {
    .shangLian {
        grid-template-columns: 1fr;
    }
}
</style>
