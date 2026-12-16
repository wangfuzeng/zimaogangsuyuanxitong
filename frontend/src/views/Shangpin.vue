<script setup>
import { computed, onMounted, reactive, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { api } from '../api.js';
import { store, jueseBiao, tishi } from '../store.js';
import { fuzhi, geshihuaShijian } from '../utils.js';

const router = useRouter();
const jiazaiZhong = ref(true);
const liebiao = ref([]);
const chuangjianZhong = ref(false);
const tanChuangKai = ref(false);
const tiJiaoZhong = ref(false);

const biaodan = reactive({
    mingcheng: '',
    pinpai: '',
    guige: '',
    pici: '',
    yuanchandi: '',
    fenlei: '进口食品',
    chuangjianJuese: 'gongyingshang',
    beizhu: ''
});

const fenleiXuanXiang = ['进口食品', '进口乳制品', '进口保健品', '进口酒类', '进口化妆品', '进口生鲜', '其他'];

async function jiazai() {
    jiazaiZhong.value = true;
    try {
        const jieguo = await api.shangpinLiebiao();
        liebiao.value = jieguo.shangpinLiebiao;
    } catch (err) {
        tishi(err.message, 'cuowu');
    } finally {
        jiazaiZhong.value = false;
    }
}

onMounted(jiazai);
watch(() => store.shuaxinCiShu, jiazai);

function dakaiTanChuang() {
    Object.assign(biaodan, {
        mingcheng: '',
        pinpai: '',
        guige: '',
        pici: '',
        yuanchandi: '',
        fenlei: '进口食品',
        chuangjianJuese: 'gongyingshang',
        beizhu: ''
    });
    tanChuangKai.value = true;
}

async function tijiao() {
    if (!biaodan.mingcheng.trim()) {
        tishi('请填写商品名称', 'jinggao');
        return;
    }
    tiJiaoZhong.value = true;
    try {
        const jieguo = await api.xinjianShangpin({ ...biaodan });
        tanChuangKai.value = false;
        tishi(`建档成功，溯源码 ${jieguo.suyuanMa}`);
        await jiazai();
    } catch (err) {
        tishi(err.message, 'cuowu');
    } finally {
        tiJiaoZhong.value = false;
    }
}

function zhuangtaiLei(jindu) {
    if (jindu.wanchengShu === jindu.zongShu) return 'lv';
    if (jindu.wanchengShu > 0) return 'huang';
    return '';
}

const tongji = computed(() => {
    const zong = liebiao.value.length;
    const tong = liebiao.value.filter((x) => x.jindu.wanchengShu === x.jindu.zongShu).length;
    const jin = liebiao.value.filter((x) => x.jindu.wanchengShu > 0 && x.jindu.wanchengShu < x.jindu.zongShu).length;
    return { zong, tong, jin, dai: zong - tong - jin };
});
</script>

<template>
    <div>
        <div class="wangGe hang4">
            <div v-for="xiang in [
                    { biaoti: '商品总数', zhi: tongji.zong, yan: '#0f4c81' },
                    { biaoti: '已通关', zhi: tongji.tong, yan: '#0e9f6e' },
                    { biaoti: '流转中', zhi: tongji.jin, yan: '#c98a12' },
                    { biaoti: '待备案', zhi: tongji.dai, yan: '#8299ae' }
                ]"
                :key="xiang.biaoti"
                class="ka xiaoKa"
            >
                <div class="xiaoKa-shu" :style="{ color: xiang.yan }">{{ xiang.zhi }}</div>
                <div class="xiaoKa-ming">{{ xiang.biaoti }}</div>
            </div>
        </div>

        <div class="ka" style="margin-top: 16px">
            <div class="ka-biaoti">
                <h2>商品档案</h2>
                <div style="display: flex; gap: 8px; align-items: center">
                    <span class="fu">建档后系统自动生成唯一溯源码</span>
                    <button class="anNiu zhu" @click="dakaiTanChuang">
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
                            <path d="M12 5v14M5 12h14" />
                        </svg>
                        新建商品
                    </button>
                </div>
            </div>

            <div v-if="jiazaiZhong" class="kong">正在读取商品档案…</div>
            <div v-else-if="liebiao.length === 0" class="kong">
                <div>还没有商品档案</div>
                <div style="font-size: 12px; margin-top: 4px">点击右上角「新建商品」，为跨境商品建档并生成溯源码</div>
            </div>
            <table v-else class="biao">
                <thead>
                    <tr>
                        <th>商品</th>
                        <th style="width: 170px">溯源码</th>
                        <th>品牌 / 规格</th>
                        <th>原产地</th>
                        <th style="width: 110px">流转状态</th>
                        <th style="width: 190px">进度</th>
                        <th style="width: 150px">操作</th>
                    </tr>
                </thead>
                <tbody>
                    <tr v-for="shangpin in liebiao" :key="shangpin.suyuanMa">
                        <td>
                            <div style="font-weight: 550">{{ shangpin.mingcheng }}</div>
                            <div style="font-size: 11.5px; color: var(--ink-3)">
                                {{ shangpin.shangpinBianma }} · 建档 {{ geshihuaShijian(shangpin.chuangjianShijian) }}
                            </div>
                        </td>
                        <td>
                            <span class="hash" @click="fuzhi(shangpin.suyuanMa, tishi)">{{ shangpin.suyuanMa }}</span>
                        </td>
                        <td>
                            <div>{{ shangpin.pinpai || '—' }}</div>
                            <div style="font-size: 11.5px; color: var(--ink-3)">{{ shangpin.guige || '—' }}</div>
                        </td>
                        <td style="color: var(--ink-2)">{{ shangpin.yuanchandi || '—' }}</td>
                        <td>
                            <span class="biaoqian" :class="zhuangtaiLei(shangpin.jindu)">{{ shangpin.jindu.zhuangtai }}</span>
                        </td>
                        <td>
                            <div style="display: flex; align-items: center; gap: 8px">
                                <div class="jinDu" style="flex: 1">
                                    <div class="jinDu-in" :style="{ width: shangpin.jindu.baiFenBi + '%' }"></div>
                                </div>
                                <span style="font-size: 11.5px; color: var(--ink-3); white-space: nowrap">
                                    {{ shangpin.jindu.wanchengShu }}/{{ shangpin.jindu.zongShu }}
                                </span>
                            </div>
                            <div style="font-size: 11px; color: var(--ink-3); margin-top: 2px">
                                下一环节：{{ shangpin.jindu.xiayigeHuanjie?.mingcheng || '已全部完成' }}
                            </div>
                        </td>
                        <td>
                            <div style="display: flex; gap: 6px">
                                <button class="anNiu qian" @click="router.push({ path: '/suyuan', query: { ma: shangpin.suyuanMa } })">
                                    溯源
                                </button>
                                <button class="anNiu qian po" @click="router.push({ path: '/shanglian', query: { ma: shangpin.suyuanMa } })">
                                    上链
                                </button>
                            </div>
                        </td>
                    </tr>
                </tbody>
            </table>
        </div>

        <!-- 新建商品弹窗 -->
        <div v-if="tanChuangKai" class="zheZhao" @click.self="tanChuangKai = false">
            <div class="tanChuang">
                <div class="tanChuang-ding">
                    <div>
                        <h3>新建商品档案</h3>
                        <p>建档信息保存在业务库，后续每个环节的凭证才写入区块链</p>
                    </div>
                    <button class="guanBi" @click="tanChuangKai = false">×</button>
                </div>
                <div class="tanChuang-nei">
                    <div class="wangGe hang2">
                        <div class="ziDuan" style="grid-column: span 2">
                            <label>商品名称<span class="bi">*</span></label>
                            <input v-model="biaodan.mingcheng" class="shuRu" placeholder="例如：澳洲进口成人奶粉" />
                        </div>
                        <div class="ziDuan">
                            <label>品牌</label>
                            <input v-model="biaodan.pinpai" class="shuRu" placeholder="例如：NaturGold" />
                        </div>
                        <div class="ziDuan">
                            <label>规格</label>
                            <input v-model="biaodan.guige" class="shuRu" placeholder="例如：900g/罐" />
                        </div>
                        <div class="ziDuan">
                            <label>批次号</label>
                            <input v-model="biaodan.pici" class="shuRu" placeholder="例如：AU20261101" />
                        </div>
                        <div class="ziDuan">
                            <label>原产地</label>
                            <input v-model="biaodan.yuanchandi" class="shuRu" placeholder="例如：澳大利亚" />
                        </div>
                        <div class="ziDuan">
                            <label>商品类别</label>
                            <select v-model="biaodan.fenlei" class="xuanZe">
                                <option v-for="fenlei in fenleiXuanXiang" :key="fenlei" :value="fenlei">{{ fenlei }}</option>
                            </select>
                        </div>
                        <div class="ziDuan">
                            <label>建档业务方</label>
                            <select v-model="biaodan.chuangjianJuese" class="xuanZe">
                                <option v-for="juese in store.peizhi?.jueseLiebiao || []" :key="juese.juese" :value="juese.juese">
                                    {{ juese.mingcheng }}
                                </option>
                            </select>
                        </div>
                        <div class="ziDuan" style="grid-column: span 2">
                            <label>备注</label>
                            <textarea v-model="biaodan.beizhu" class="shuRu" rows="2" placeholder="可填写质检报告编号、贸易条款等"></textarea>
                        </div>
                    </div>
                </div>
                <div class="tanChuang-di">
                    <button class="anNiu" @click="tanChuangKai = false">取消</button>
                    <button class="anNiu zhu" :disabled="tiJiaoZhong" @click="tijiao">
                        <span v-if="tiJiaoZhong" class="jiaZai"></span>
                        {{ tiJiaoZhong ? '建档中' : '确认建档' }}
                    </button>
                </div>
            </div>
        </div>
    </div>
</template>

<style scoped>
.xiaoKa {
    padding: 15px 18px;
}

.xiaoKa-shu {
    font-size: 25px;
    font-weight: 650;
    line-height: 1.2;
    font-variant-numeric: tabular-nums;
}

.xiaoKa-ming {
    font-size: 12px;
    color: var(--ink-3);
}

.tanChuang-ding {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    padding: 18px 20px 14px;
    border-bottom: 1px solid var(--line-2);
}

.tanChuang-ding h3 {
    margin: 0;
    font-size: 15.5px;
}

.tanChuang-ding p {
    margin: 3px 0 0;
    font-size: 11.8px;
    color: var(--ink-3);
}

.guanBi {
    border: none;
    background: transparent;
    font-size: 21px;
    line-height: 1;
    color: var(--ink-3);
    cursor: pointer;
    padding: 0 2px;
}

.guanBi:hover {
    color: var(--ink);
}

.tanChuang-nei {
    padding: 18px 20px;
    overflow-y: auto;
}

.tanChuang-di {
    display: flex;
    justify-content: flex-end;
    gap: 9px;
    padding: 12px 20px 16px;
    border-top: 1px solid var(--line-2);
    background: #fbfdff;
}
</style>
