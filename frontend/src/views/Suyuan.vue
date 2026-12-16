<script setup>
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { api } from '../api.js';
import { store, jueseBiao, tishi } from '../store.js';
import { duanHash, fuzhi, geshihuaShijian, geshihuaDaxiao, xiangduiShijian } from '../utils.js';

const route = useRoute();
const shuru = ref('');
const jiazaiZhong = ref(false);
const chaxunZhong = ref(false);
const cuowu = ref('');
const jieguo = ref(null);
const danzhengJiaoyan = ref({});
const jiaoyanZhong = ref({});
const jianyi = ref([]);

const jindu = computed(() => jieguo.value?.jindu);
const shijianLiebiao = computed(() => jieguo.value?.shijianLiebiao || []);
const jiaoyan = computed(() => jieguo.value?.jiaoyan);
const danzhengLiebiao = computed(() => jieguo.value?.danzhengLiebiao || []);

async function chaxun(suyuanMa) {
    const ma = (suyuanMa || shuru.value || '').trim();
    if (!ma) {
        cuowu.value = '请输入溯源码，例如 FTP-20261126-0001';
        return;
    }
    shuru.value = ma;
    chaxunZhong.value = true;
    cuowu.value = '';
    jieguo.value = null;
    danzhengJiaoyan.value = {};
    try {
        jieguo.value = await api.suyuanXiangqing(ma);
    } catch (err) {
        cuowu.value = err.message;
    } finally {
        chaxunZhong.value = false;
    }
}

async function jiazaiJianyi() {
    try {
        const { shangpinLiebiao } = await api.shangpinLiebiao();
        // 快捷入口按「流转完成度」排序，默认展示进度最完整的商品，便于演示全链路
        const paixin = [...shangpinLiebiao].sort((a, b) => b.jindu.wanchengShu - a.jindu.wanchengShu);
        jianyi.value = paixin.slice(0, 4);
        if (!shuru.value && paixin.length) {
            await chaxun(paixin[0].suyuanMa);
        }
    } catch (err) {
        /* 静默失败，不影响手动查询 */
    }
}

onMounted(async () => {
    if (route.query.ma) {
        shuru.value = String(route.query.ma);
        await chaxun(shuru.value);
    }
    await jiazaiJianyi();
});

watch(
    () => store.shuaxinCiShu,
    () => {
        if (shuru.value) {
            chaxun(shuru.value);
        }
    }
);

watch(
    () => route.query.ma,
    (ma) => {
        if (ma && ma !== shuru.value) {
            chaxun(String(ma));
        }
    }
);

async function jiaoyanDanzheng(danzheng) {
    jiaoyanZhong.value[danzheng.danzhengId] = true;
    try {
        danzhengJiaoyan.value[danzheng.danzhengId] = await api.danzhengJiaoyan(danzheng.danzhengId);
    } catch (err) {
        tishi(err.message, 'cuowu');
    } finally {
        jiaoyanZhong.value[danzheng.danzhengId] = false;
    }
}

function jueseYanSe(juese) {
    return jueseBiao.value[juese]?.yanSe || '#0f4c81';
}

function zhuangtaiLei() {
    if (!jindu.value) return '';
    if (jindu.value.wanchengShu === jindu.value.zongShu) return 'lv';
    if (jindu.value.wanchengShu > 0) return 'huang';
    return '';
}
</script>

<template>
    <div>
        <!-- 查询区 -->
        <div class="ka chaxunKa">
            <div class="chaxun-hang">
                <div class="chaxun-kuang">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">
                        <path d="M11 19a8 8 0 100-16 8 8 0 000 16zM21 21l-4.3-4.3" />
                    </svg>
                    <input
                        v-model="shuru"
                        placeholder="输入溯源码查询，例如 FTP-20261126-0001"
                        @keyup.enter="chaxun()"
                    />
                </div>
                <button class="anNiu zhu" :disabled="chaxunZhong" @click="chaxun()">
                    <span v-if="chaxunZhong" class="jiaZai"></span>
                    {{ chaxunZhong ? '查询中' : '查询全链路' }}
                </button>
            </div>
            <div v-if="jianyi.length" class="chaxun-jianyi">
                <span>在链商品：</span>
                <button v-for="shangpin in jianyi" :key="shangpin.suyuanMa" class="chaxun-chip" @click="chaxun(shangpin.suyuanMa)">
                    {{ shangpin.mingcheng }}
                    <i>{{ shangpin.suyuanMa }}</i>
                </button>
            </div>
        </div>

        <div v-if="cuowu" class="ka" style="margin-top: 16px">
            <div class="kong">
                <div style="color: var(--bad); font-weight: 550">{{ cuowu }}</div>
                <div style="font-size: 12px; margin-top: 6px">
                    还没有建档？去
                    <router-link to="/shangpin" style="color: var(--brand); text-decoration: underline">商品管理</router-link>
                    新建一个商品，系统会自动生成溯源码。
                </div>
            </div>
        </div>

        <template v-if="jieguo">
            <!-- 商品信息 -->
            <div class="ka shangpinKa">
                <div class="shangpin-tou">
                    <div class="shangpin-biaoshi">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
                            <path d="M3 7l9-4 9 4v10l-9 4-9-4V7zM3 7l9 4 9-4M12 21V11" />
                        </svg>
                    </div>
                    <div class="shangpin-zhu">
                        <h2>{{ jieguo.shangpin.mingcheng }}</h2>
                        <div class="shangpin-shuxing">
                            <span>{{ jieguo.shangpin.pinpai || '未知品牌' }}</span>
                            <span>{{ jieguo.shangpin.guige || '—' }}</span>
                            <span>原产地 {{ jieguo.shangpin.yuanchandi || '—' }}</span>
                            <span>批次 {{ jieguo.shangpin.pici || '—' }}</span>
                        </div>
                    </div>
                    <div class="shangpin-you">
                        <span class="biaoqian" :class="zhuangtaiLei()" style="height: 26px; font-size: 12.5px">
                            {{ jindu.zhuangtai }}
                        </span>
                        <div class="shangpin-ma" @click="fuzhi(jieguo.shangpin.suyuanMa, tishi)">
                            {{ jieguo.shangpin.suyuanMa }}
                        </div>
                    </div>
                </div>

                <div class="shangpin-jindu">
                    <div class="jindu-ding">
                        <span>流转进度</span>
                        <b>{{ jindu.wanchengShu }}/{{ jindu.zongShu }} 环节</b>
                    </div>
                    <div class="jinDu"><div class="jinDu-in" :style="{ width: jindu.baiFenBi + '%' }"></div></div>
                    <div class="jindu-huanjie">
                        <div
                            v-for="huanjie in jindu.huanjieXiang"
                            :key="huanjie.bianma"
                            class="jindu-jie"
                            :class="{ wancheng: huanjie.wancheng }"
                        >
                            <span class="jindu-dian" :style="{ background: huanjie.wancheng ? jueseYanSe(huanjie.juese) : '#dbe6f1' }"></span>
                            <span class="jindu-ming">{{ huanjie.mingcheng }}</span>
                            <span v-if="huanjie.shijian" class="jindu-shi">{{ geshihuaShijian(huanjie.shijian.shijianchuo, true) }}</span>
                            <span v-else class="jindu-shi" style="color: #b0c2d2">待办理</span>
                        </div>
                    </div>
                </div>
            </div>

            <div class="suyuan-zhu" style="margin-top: 16px">
                <!-- 时间线 -->
                <div class="ka">
                    <div class="ka-biaoti">
                        <h2>链上流转凭证</h2>
                        <span class="fu">共 {{ shijianLiebiao.length }} 条，每条均为签名凭证</span>
                    </div>
                    <div class="ka-nei">
                        <div v-if="shijianLiebiao.length === 0" class="kong">该商品还没有上链凭证</div>
                        <div v-else class="shiJianXian">
                            <div v-for="shijian in shijianLiebiao" :key="shijian.shijianBianhao" class="shiJian">
                                <div class="shiJian-zhou">
                                    <div class="shiJian-dian" :style="{ background: jueseYanSe(shijian.caozuoJuese) }"></div>
                                    <div class="shiJian-xian"></div>
                                </div>
                                <div class="shiJian-ka">
                                    <div class="shiJian-ding">
                                        <strong>{{ shijian.huanjieMingcheng }}</strong>
                                        <span class="biaoqian" :class="shijian.huanjie === 'danzheng_cunzheng' ? 'huang' : 'lan'">
                                            {{ shijian.jueseMingcheng }}
                                        </span>
                                        <span v-if="shijian.qianmingYouxiao" class="biaoqian lv">
                                            <span class="dian"></span>签名有效
                                        </span>
                                        <span v-else-if="shijian.qianming" class="biaoqian hong">验签失败</span>
                                        <span class="shiJian-shijian">{{ geshihuaShijian(shijian.shijianchuo) }}</span>
                                    </div>
                                    <div class="shiJian-xinxi">
                                        <span><em>发生地点</em>{{ shijian.didian || '—' }}</span>
                                        <span><em>事件编号</em>{{ shijian.shijianBianhao }}</span>
                                        <span v-if="shijian.danzhengMingcheng"><em>关联单证</em>{{ shijian.danzhengMingcheng }}</span>
                                        <span><em>共同持有</em>{{ (shijian.chixuJiedianMingcheng || []).join(' / ') }}</span>
                                    </div>
                                    <div v-if="shijian.beizhu" class="shiJian-beizhu">{{ shijian.beizhu }}</div>
                                    <div class="shiJian-lian">
                                        <span class="biaoqian">区块 #{{ shijian.qukuaiIndex }}</span>
                                        <span class="hash" @click="fuzhi(shijian.qukuaiHash, tishi)">{{ duanHash(shijian.qukuaiHash, 16) }}</span>
                                        <span class="hash" style="background: transparent; border-color: transparent" @click="fuzhi(shijian.previousHash, tishi)">
                                            ← {{ duanHash(shijian.previousHash, 8) }}
                                        </span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- 校验侧栏 -->
                <div class="ceLan">
                    <div class="ka">
                        <div class="ka-biaoti">
                            <h2>联盟交叉校验</h2>
                            <span class="biaoqian" :class="jiaoyan?.quanzhengTongyi ? 'lv' : 'hong'">
                                {{ jiaoyan?.quanzhengTongyi ? '三节点一致' : '存在异常' }}
                            </span>
                        </div>
                        <div class="ka-nei">
                            <div v-for="jiedian in jiaoyan?.jiedian || []" :key="jiedian.juese" class="jiaoYan">
                                <div class="jiaoYan-ding">
                                    <span class="jiaoYan-dian" :style="{ background: jueseYanSe(jiedian.juese) }"></span>
                                    <span>{{ jiedian.mingcheng }}</span>
                                    <span class="biaoqian" :class="jiedian.valid ? 'lv' : 'hong'" style="margin-left: auto">
                                        {{ jiedian.online ? (jiedian.valid ? '校验通过' : '校验失败') : '离线' }}
                                    </span>
                                </div>
                                <div class="jiaoYan-shuo">{{ jiedian.reason }}</div>
                            </div>
                            <p class="jiaoYan-zhu">
                                三个节点各自独立校验整条账本，只要有一份账本被改动，它的哈希就对不上，其余两个节点仍可证明原始数据。
                            </p>
                        </div>
                    </div>

                    <div class="ka" style="margin-top: 16px">
                        <div class="ka-biaoti">
                            <h2>关联单证</h2>
                            <span class="fu">{{ danzhengLiebiao.length }} 份</span>
                        </div>
                        <div class="ka-nei">
                            <div v-if="danzhengLiebiao.length === 0" class="kong" style="padding: 22px 0">
                                暂无单证，可到「单证存证」上传
                            </div>
                            <div v-for="danzheng in danzhengLiebiao" :key="danzheng.danzhengId" class="danZheng">
                                <div class="danZheng-ding">
                                    <strong>{{ danzheng.mingcheng }}</strong>
                                    <span class="biaoqian" :class="danzheng.cunzheng ? 'lv' : 'huang'">
                                        {{ danzheng.cunzheng ? '已存证' : '待存证' }}
                                    </span>
                                </div>
                                <div class="danZheng-shu">
                                    {{ geshihuaDaxiao(danzheng.wenjianDaxiao) }} · {{ geshihuaShijian(danzheng.shangchuanShijian, true) }}
                                </div>
                                <div class="danZheng-hash">
                                    <span class="hash" style="font-size: 11px" @click="fuzhi(danzheng.hash, tishi)">
                                        SHA-256 {{ duanHash(danzheng.hash, 10) }}
                                    </span>
                                </div>
                                <div class="danZheng-anniu">
                                    <button class="anNiu qian" :disabled="jiaoyanZhong[danzheng.danzhengId]" @click="jiaoyanDanzheng(danzheng)">
                                        {{ jiaoyanZhong[danzheng.danzhengId] ? '校验中…' : '校验文件' }}
                                    </button>
                                    <a class="anNiu qian" :href="api.danzhengXiazai(danzheng.danzhengId)">下载</a>
                                </div>
                                <div v-if="danzhengJiaoyan[danzheng.danzhengId]" class="danZheng-jieguo" :class="{ cuo: !danzhengJiaoyan[danzheng.danzhengId].yizhi }">
                                    {{ danzhengJiaoyan[danzheng.danzhengId].yuanyin }}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </template>
    </div>
</template>

<style scoped>
.chaxunKa {
    padding: 16px 18px;
}

.chaxun-hang {
    display: flex;
    gap: 10px;
}

.chaxun-kuang {
    flex: 1;
    display: flex;
    align-items: center;
    gap: 9px;
    height: 40px;
    padding: 0 14px;
    border: 1px solid var(--line);
    border-radius: 10px;
    background: #fbfdff;
    transition: all 0.16s ease;
}

.chaxun-kuang:focus-within {
    border-color: #8fb8de;
    background: #fff;
    box-shadow: 0 0 0 3px rgba(15, 76, 129, 0.08);
}

.chaxun-kuang svg {
    width: 16px;
    height: 16px;
    color: var(--ink-3);
}

.chaxun-kuang input {
    flex: 1;
    border: none;
    outline: none;
    background: transparent;
    font-size: 13.5px;
    font-family: inherit;
    color: var(--ink);
}

.chaxun-hang .anNiu.zhu {
    height: 40px;
    padding: 0 22px;
}

.chaxun-jianyi {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
    margin-top: 11px;
    font-size: 12px;
    color: var(--ink-3);
}

.chaxun-chip {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    border: 1px solid var(--line);
    background: #fff;
    border-radius: 99px;
    padding: 3px 11px;
    font-size: 12px;
    color: var(--ink-2);
    cursor: pointer;
    transition: all 0.15s ease;
    font-family: inherit;
}

.chaxun-chip:hover {
    border-color: #b9d3ea;
    color: var(--brand);
    background: #f7fbff;
}

.chaxun-chip i {
    font-style: normal;
    color: var(--ink-3);
    font-size: 11px;
}

.shangpinKa {
    margin-top: 16px;
    overflow: hidden;
}

.shangpin-tou {
    display: flex;
    gap: 14px;
    align-items: center;
    padding: 18px 20px 14px;
}

.shangpin-biaoshi {
    width: 46px;
    height: 46px;
    border-radius: 13px;
    background: linear-gradient(135deg, #eaf4fd, #e6f7f5);
    color: var(--brand);
    display: grid;
    place-items: center;
    flex: 0 0 46px;
}

.shangpin-biaoshi svg {
    width: 24px;
    height: 24px;
}

.shangpin-zhu {
    flex: 1;
    min-width: 0;
}

.shangpin-zhu h2 {
    margin: 0 0 3px;
    font-size: 18px;
    font-weight: 650;
}

.shangpin-shuxing {
    display: flex;
    flex-wrap: wrap;
    gap: 14px;
    font-size: 12px;
    color: var(--ink-3);
}

.shangpin-you {
    text-align: right;
}

.shangpin-ma {
    font-family: Consolas, monospace;
    font-size: 12.5px;
    color: var(--brand);
    background: var(--brand-bg);
    border-radius: 7px;
    padding: 3px 9px;
    margin-top: 7px;
    cursor: pointer;
    display: inline-block;
}

.shangpin-jindu {
    padding: 6px 20px 18px;
    border-top: 1px dashed var(--line);
    margin-top: 2px;
    padding-top: 14px;
}

.jindu-ding {
    display: flex;
    justify-content: space-between;
    font-size: 12px;
    color: var(--ink-3);
    margin-bottom: 7px;
}

.jindu-ding b {
    color: var(--ink);
}

.jindu-huanjie {
    display: flex;
    gap: 6px;
    margin-top: 12px;
    flex-wrap: wrap;
}

.jindu-jie {
    flex: 1;
    min-width: 118px;
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 7px 9px;
    border-radius: 8px;
    background: #f8fbfe;
    border: 1px solid var(--line-2);
    font-size: 12px;
    color: var(--ink-3);
}

.jindu-jie.wancheng {
    background: #f4fbf8;
    border-color: #d6efe4;
    color: var(--ink-2);
}

.jindu-dian {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    flex: 0 0 7px;
}

.jindu-ming {
    font-weight: 550;
    white-space: nowrap;
}

.jindu-shi {
    margin-left: auto;
    font-size: 11px;
    font-variant-numeric: tabular-nums;
}

.suyuan-zhu {
    display: grid;
    grid-template-columns: minmax(0, 1.9fr) minmax(300px, 1fr);
    gap: 16px;
    align-items: start;
}

.shiJianXian {
    padding-left: 3px;
}

.shiJian {
    display: flex;
    gap: 13px;
}

.shiJian-zhou {
    display: flex;
    flex-direction: column;
    align-items: center;
    padding-top: 15px;
    width: 13px;
    flex: 0 0 13px;
}

.shiJian-dian {
    width: 11px;
    height: 11px;
    border-radius: 50%;
    flex: 0 0 11px;
    box-shadow: 0 0 0 3px #fff, 0 0 0 4px #e7eef7;
}

.shiJian-xian {
    flex: 1;
    width: 1px;
    background: linear-gradient(180deg, #dbe6f1, #eef3f9);
    margin: 4px 0;
    min-height: 14px;
}

.shiJian:last-child .shiJian-xian {
    background: transparent;
}

.shiJian-ka {
    flex: 1;
    min-width: 0;
    background: #fbfdff;
    border: 1px solid var(--line-2);
    border-radius: 11px;
    padding: 11px 13px 10px;
    margin-bottom: 10px;
    transition: all 0.16s ease;
}

.shiJian-ka:hover {
    border-color: #d5e5f4;
    background: #fff;
    box-shadow: var(--shadow-sm);
}

.shiJian-ding {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
}

.shiJian-ding strong {
    font-size: 13.5px;
}

.shiJian-shijian {
    margin-left: auto;
    font-size: 11.5px;
    color: var(--ink-3);
    font-variant-numeric: tabular-nums;
}

.shiJian-xinxi {
    display: flex;
    flex-wrap: wrap;
    gap: 6px 18px;
    margin-top: 7px;
    font-size: 12px;
    color: var(--ink-2);
}

.shiJian-xinxi em {
    font-style: normal;
    color: var(--ink-3);
    margin-right: 5px;
}

.shiJian-beizhu {
    margin-top: 6px;
    font-size: 12px;
    color: var(--ink-2);
    background: #f4f8fc;
    border-left: 2px solid #cfe0f0;
    padding: 4px 9px;
    border-radius: 0 6px 6px 0;
}

.shiJian-lian {
    display: flex;
    align-items: center;
    gap: 7px;
    margin-top: 8px;
    flex-wrap: wrap;
}

.ceLan {
    min-width: 0;
}

.jiaoYan {
    padding: 9px 0;
    border-bottom: 1px dashed var(--line-2);
}

.jiaoYan:first-child {
    padding-top: 0;
}

.jiaoYan-ding {
    display: flex;
    align-items: center;
    gap: 7px;
    font-size: 12.5px;
    font-weight: 550;
}

.jiaoYan-dian {
    width: 8px;
    height: 8px;
    border-radius: 2px;
}

.jiaoYan-shuo {
    font-size: 11.5px;
    color: var(--ink-3);
    margin-top: 3px;
    padding-left: 15px;
    line-height: 1.6;
}

.jiaoYan-zhu {
    font-size: 11.5px;
    color: var(--ink-3);
    line-height: 1.7;
    margin: 12px 0 0;
    padding-top: 10px;
    border-top: 1px dashed var(--line);
}

.danZheng {
    padding: 10px 0;
    border-bottom: 1px dashed var(--line-2);
}

.danZheng:last-child {
    border-bottom: none;
    padding-bottom: 0;
}

.danZheng-ding {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    font-size: 12.5px;
}

.danZheng-shu {
    font-size: 11.5px;
    color: var(--ink-3);
    margin-top: 2px;
}

.danZheng-hash {
    margin-top: 5px;
}

.danZheng-anniu {
    display: flex;
    gap: 6px;
    margin-top: 7px;
}

.danZheng-jieguo {
    margin-top: 7px;
    font-size: 11.5px;
    color: #0b7a55;
    background: var(--ok-bg);
    padding: 4px 8px;
    border-radius: 6px;
}

.danZheng-jieguo.cuo {
    color: #b91c1c;
    background: var(--bad-bg);
}

@media (max-width: 1080px) {
    .suyuan-zhu {
        grid-template-columns: 1fr;
    }
}
</style>
