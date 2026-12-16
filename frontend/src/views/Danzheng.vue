<script setup>
import { computed, onMounted, ref, watch } from 'vue';
import { api } from '../api.js';
import { store, jueseBiao, tishi } from '../store.js';
import { duanHash, fuzhi, geshihuaDaxiao, geshihuaShijian } from '../utils.js';

const shangpinLiebiao = ref([]);
const liebiao = ref([]);
const jiazaiZhong = ref(true);
const shangchuanZhong = ref(false);
const cunzhengZhong = ref(false);
const jiaoyanZhong = ref({});
const jiaoyanJieguo = ref({});
const shangchuanJieguo = ref(null);
const wenjian = ref(null);
const tuoFang = ref(false);

const biaodan = ref({
    suyuanMa: '',
    mingcheng: '',
    juese: 'gongyingshang',
    didian: '线上存证'
});

const wenjianShuru = ref(null);

async function jiazai() {
    jiazaiZhong.value = true;
    try {
        const [shangpinJieguo, danzhengJieguo] = await Promise.all([api.shangpinLiebiao(), api.danzhengLiebiao()]);
        shangpinLiebiao.value = shangpinJieguo.shangpinLiebiao;
        liebiao.value = danzhengJieguo.danzhengLiebiao;
        if (!biaodan.value.suyuanMa && shangpinLiebiao.value.length) {
            biaodan.value.suyuanMa = shangpinLiebiao.value[0].suyuanMa;
        }
    } catch (err) {
        tishi(err.message, 'cuowu');
    } finally {
        jiazaiZhong.value = false;
    }
}

onMounted(jiazai);
watch(() => store.shuaxinCiShu, jiazai);

function xuanzeWenjian(shijian) {
    const wenjianDuiXiang = shijian.target?.files?.[0] || shijian.dataTransfer?.files?.[0];
    if (!wenjianDuiXiang) return;
    if (wenjianDuiXiang.size > 10 * 1024 * 1024) {
        tishi('文件不能超过 10MB', 'jinggao');
        return;
    }
    wenjian.value = wenjianDuiXiang;
    if (!biaodan.value.mingcheng) {
        biaodan.value.mingcheng = wenjianDuiXiang.name.replace(/\.[^.]+$/, '');
    }
}

async function shangchuan() {
    if (!biaodan.value.suyuanMa) {
        tishi('请先选择关联商品', 'jinggao');
        return;
    }
    if (!wenjian.value) {
        tishi('请选择要上传的单证文件', 'jinggao');
        return;
    }
    shangchuanZhong.value = true;
    try {
        const biaodanShuju = new FormData();
        biaodanShuju.append('wenjian', wenjian.value);
        biaodanShuju.append('suyuanMa', biaodan.value.suyuanMa);
        biaodanShuju.append('mingcheng', biaodan.value.mingcheng || wenjian.value.name);
        biaodanShuju.append('juese', biaodan.value.juese);
        shangchuanJieguo.value = await api.danzhengShangchuan(biaodanShuju);
        tishi('文件已上传，SHA-256 计算完成');
        await jiazai();
    } catch (err) {
        tishi(err.message, 'cuowu');
    } finally {
        shangchuanZhong.value = false;
    }
}

async function cunzheng() {
    cunzhengZhong.value = true;
    try {
        const jieguo = await api.danzhengCunzheng({
            danzhengId: shangchuanJieguo.value.danzhengId,
            juese: biaodan.value.juese,
            didian: biaodan.value.didian
        });
        tishi(`存证成功，写入区块 #${jieguo.qukuai.index}`);
        shangchuanJieguo.value = null;
        wenjian.value = null;
        biaodan.value.mingcheng = '';
        if (wenjianShuru.value) wenjianShuru.value.value = '';
        await jiazai();
    } catch (err) {
        tishi(err.message, 'cuowu');
    } finally {
        cunzhengZhong.value = false;
    }
}

async function jiaoyan(danzheng) {
    jiaoyanZhong.value[danzheng.danzhengId] = true;
    try {
        jiaoyanJieguo.value[danzheng.danzhengId] = await api.danzhengJiaoyan(danzheng.danzhengId);
    } catch (err) {
        tishi(err.message, 'cuowu');
    } finally {
        jiaoyanZhong.value[danzheng.danzhengId] = false;
    }
}

const tongji = computed(() => ({
    zong: liebiao.value.length,
    yi: liebiao.value.filter((x) => x.yiCunzheng).length,
    dai: liebiao.value.filter((x) => !x.yiCunzheng).length
}));

function shangpinMing(suyuanMa) {
    return shangpinLiebiao.value.find((x) => x.suyuanMa === suyuanMa)?.mingcheng || suyuanMa;
}
</script>

<template>
    <div>
        <div class="wangGe hang3">
            <div class="ka xiaoKa">
                <div class="xiaoKa-shu">{{ tongji.zong }}</div>
                <div class="xiaoKa-ming">单证总数</div>
                <div class="xiaoKa-shuo">原产地证、卫生证、报关单等随附单据</div>
            </div>
            <div class="ka xiaoKa">
                <div class="xiaoKa-shu" style="color: #0e9f6e">{{ tongji.yi }}</div>
                <div class="xiaoKa-ming">已上链存证</div>
                <div class="xiaoKa-shuo">哈希已写入联盟链，不可篡改</div>
            </div>
            <div class="ka xiaoKa">
                <div class="xiaoKa-shu" style="color: #c98a12">{{ tongji.dai }}</div>
                <div class="xiaoKa-ming">待存证</div>
                <div class="xiaoKa-shuo">仅保存在业务方本地，尚未上链</div>
            </div>
        </div>

        <div class="shangChuanQu" style="margin-top: 16px">
            <div class="ka">
                <div class="ka-biaoti">
                    <h2>{{ shangchuanJieguo ? '第二步 · 写入区块链' : '第一步 · 上传单证' }}</h2>
                    <span class="fu">文件本体不上链，只上链哈希</span>
                </div>
                <div class="ka-nei">
                    <div class="wangGe hang2">
                        <div class="ziDuan">
                            <label>关联商品<span class="bi">*</span></label>
                            <select v-model="biaodan.suyuanMa" class="xuanZe">
                                <option v-for="shangpin in shangpinLiebiao" :key="shangpin.suyuanMa" :value="shangpin.suyuanMa">
                                    {{ shangpin.mingcheng }} · {{ shangpin.suyuanMa }}
                                </option>
                            </select>
                        </div>
                        <div class="ziDuan">
                            <label>单证名称</label>
                            <input v-model="biaodan.mingcheng" class="shuRu" placeholder="例如：原产地证明" />
                        </div>
                    </div>

                    <div
                        class="tuoFangQu"
                        :class="{ jiHuo: tuoFang }"
                        @dragover.prevent="tuoFang = true"
                        @dragleave.prevent="tuoFang = false"
                        @drop.prevent="tuoFang = false; xuanzeWenjian($event)"
                        @click="wenjianShuru?.click()"
                    >
                        <input ref="wenjianShuru" type="file" hidden @change="xuanzeWenjian" />
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
                            <path d="M12 16V4m0 0l-4 4m4-4l4 4M4 16v2a2 2 0 002 2h12a2 2 0 002-2v-2" />
                        </svg>
                        <div class="tuoFang-biao">{{ wenjian ? wenjian.name : '点击选择或拖拽单证文件到此处' }}</div>
                        <div class="tuoFang-shuo">
                            {{ wenjian ? geshihuaDaxiao(wenjian.size) + ' · 将计算 SHA-256 指纹' : '支持 PDF、图片、Office 文档，单个文件不超过 10MB' }}
                        </div>
                    </div>

                    <div v-if="shangchuanJieguo" class="haXiKa">
                        <div class="haXiKa-ding">
                            <span class="biaoqian lv">哈希已生成</span>
                            <span style="font-size: 11.8px; color: var(--ink-3)">{{ shangchuanJieguo.wenjianMing }}</span>
                        </div>
                        <div class="haXiKa-hash" @click="fuzhi(shangchuanJieguo.hash, tishi)">
                            {{ shangchuanJieguo.hash }}
                        </div>
                        <div class="haXiKa-shuo">
                            SHA-256 指纹是文件内容的唯一身份，文件被改动一个字节，指纹就会完全不同。
                        </div>
                        <div class="wangGe hang2" style="margin-top: 12px">
                            <div class="ziDuan">
                                <label>存证机构</label>
                                <select v-model="biaodan.juese" class="xuanZe">
                                    <option v-for="juese in store.peizhi?.jueseLiebiao || []" :key="juese.juese" :value="juese.juese">
                                        {{ juese.mingcheng }}
                                    </option>
                                </select>
                            </div>
                            <div class="ziDuan">
                                <label>存证地点</label>
                                <input v-model="biaodan.didian" class="shuRu" placeholder="例如：海口综保区海关窗口" />
                            </div>
                        </div>
                        <div class="haXiKa-anniu">
                            <button class="anNiu zhu" :disabled="cunzhengZhong" @click="cunzheng">
                                <span v-if="cunzhengZhong" class="jiaZai"></span>
                                {{ cunzhengZhong ? '上链存证中…' : '写入区块链存证' }}
                            </button>
                            <button class="anNiu" @click="shangchuanJieguo = null">重新上传</button>
                        </div>
                    </div>

                    <div v-else class="wanBu">
                        <button class="anNiu zhu" :disabled="shangchuanZhong" @click="shangchuan">
                            <span v-if="shangchuanZhong" class="jiaZai"></span>
                            {{ shangchuanZhong ? '上传中…' : '上传并计算哈希' }}
                        </button>
                    </div>
                </div>
            </div>

            <div class="ka">
                <div class="ka-biaoti"><h2>存证原理</h2></div>
                <div class="ka-nei">
                    <div class="yuanLi">
                        <div class="yuanLi-xiang">
                            <span>01</span>
                            <div><strong>链下存文件</strong><p>单证原文保存在业务方自己的存储中，保护商业隐私，也不占用链上空间。</p></div>
                        </div>
                        <div class="yuanLi-xiang">
                            <span>02</span>
                            <div><strong>链上存指纹</strong><p>只用 SHA-256 哈希上链，哈希与文件一一对应，无法反推文件内容。</p></div>
                        </div>
                        <div class="yuanLi-xiang">
                            <span>03</span>
                            <div><strong>随时可校验</strong><p>任何时候重算文件哈希与链上比对，即可证明单证未被调包或篡改。</p></div>
                        </div>
                    </div>
                </div>
            </div>
        </div>

        <div class="ka" style="margin-top: 16px">
            <div class="ka-biaoti">
                <h2>单证列表</h2>
                <span class="fu">共 {{ liebiao.length }} 份</span>
            </div>
            <div v-if="jiazaiZhong" class="kong">正在读取单证…</div>
            <div v-else-if="liebiao.length === 0" class="kong">
                <div>还没有上传单证</div>
                <div style="font-size: 12px; margin-top: 4px">上传原产地证明、卫生证书、报关单等，完成哈希存证</div>
            </div>
            <table v-else class="biao">
                <thead>
                    <tr>
                        <th>单证</th>
                        <th>关联商品</th>
                        <th style="width: 210px">SHA-256</th>
                        <th style="width: 130px">状态</th>
                        <th style="width: 130px">存证时间</th>
                        <th style="width: 190px">操作</th>
                    </tr>
                </thead>
                <tbody>
                    <tr v-for="danzheng in liebiao" :key="danzheng.danzhengId">
                        <td>
                            <div style="font-weight: 550">{{ danzheng.mingcheng }}</div>
                            <div style="font-size: 11.5px; color: var(--ink-3)">
                                {{ danzheng.wenjianMing }} · {{ geshihuaDaxiao(danzheng.wenjianDaxiao) }}
                            </div>
                        </td>
                        <td style="color: var(--ink-2)">{{ shangpinMing(danzheng.suyuanMa) }}</td>
                        <td>
                            <span class="hash" @click="fuzhi(danzheng.hash, tishi)">{{ duanHash(danzheng.hash, 10) }}</span>
                        </td>
                        <td>
                            <span class="biaoqian" :class="danzheng.yiCunzheng ? 'lv' : 'huang'">
                                {{ danzheng.yiCunzheng ? '已存证 #' + danzheng.cunzheng.kuaiIndex : '待存证' }}
                            </span>
                        </td>
                        <td style="font-size: 12px; color: var(--ink-3)">
                            {{ danzheng.cunzheng ? geshihuaShijian(danzheng.cunzheng.shijianchuo, true) : '—' }}
                        </td>
                        <td>
                            <div style="display: flex; gap: 6px; flex-wrap: wrap">
                                <button class="anNiu qian" :disabled="jiaoyanZhong[danzheng.danzhengId]" @click="jiaoyan(danzheng)">
                                    {{ jiaoyanZhong[danzheng.danzhengId] ? '校验中' : '校验' }}
                                </button>
                                <a class="anNiu qian" :href="api.danzhengXiazai(danzheng.danzhengId)">下载</a>
                                <span
                                    v-if="jiaoyanJieguo[danzheng.danzhengId]"
                                    class="biaoqian"
                                    :class="jiaoyanJieguo[danzheng.danzhengId].yizhi ? 'lv' : 'hong'"
                                >
                                    {{ jiaoyanJieguo[danzheng.danzhengId].yizhi ? '一致' : '不一致' }}
                                </span>
                            </div>
                        </td>
                    </tr>
                </tbody>
            </table>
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

.xiaoKa-shuo {
    font-size: 11px;
    color: #a3b6c7;
    margin-top: 3px;
}

.shangChuanQu {
    display: grid;
    grid-template-columns: minmax(0, 1.7fr) minmax(280px, 1fr);
    gap: 16px;
    align-items: start;
}

.tuoFangQu {
    margin-top: 14px;
    border: 1.5px dashed #cfdfef;
    border-radius: 12px;
    background: #fafdff;
    padding: 22px 16px;
    text-align: center;
    cursor: pointer;
    transition: all 0.18s ease;
}

.tuoFangQu:hover,
.tuoFangQu.jiHuo {
    border-color: #7fb2dd;
    background: #f4faff;
}

.tuoFangQu svg {
    width: 26px;
    height: 26px;
    color: #8db4d6;
    margin-bottom: 6px;
}

.tuoFang-biao {
    font-size: 13px;
    font-weight: 550;
    color: var(--ink-2);
}

.tuoFang-shuo {
    font-size: 11.5px;
    color: var(--ink-3);
    margin-top: 3px;
}

.wanBu {
    display: flex;
    justify-content: flex-end;
    margin-top: 14px;
}

.haXiKa {
    margin-top: 14px;
    border: 1px solid #d5eddf;
    background: #f6fdf9;
    border-radius: 12px;
    padding: 13px 14px;
}

.haXiKa-ding {
    display: flex;
    align-items: center;
    gap: 8px;
}

.haXiKa-hash {
    font-family: Consolas, monospace;
    font-size: 12px;
    color: #0b7a55;
    background: #fff;
    border: 1px dashed #cfe9db;
    border-radius: 8px;
    padding: 8px 10px;
    margin-top: 8px;
    word-break: break-all;
    cursor: pointer;
}

.haXiKa-shuo {
    font-size: 11.5px;
    color: #4d7a68;
    margin-top: 7px;
    line-height: 1.6;
}

.haXiKa-anniu {
    display: flex;
    gap: 8px;
    margin-top: 13px;
}

.yuanLi {
    display: flex;
    flex-direction: column;
    gap: 15px;
}

.yuanLi-xiang {
    display: flex;
    gap: 11px;
}

.yuanLi-xiang > span {
    font-size: 11px;
    font-weight: 700;
    color: var(--brand-2);
    background: #e8f7f6;
    border-radius: 6px;
    padding: 1px 6px;
    height: 20px;
    flex: 0 0 auto;
}

.yuanLi-xiang strong {
    font-size: 12.8px;
}

.yuanLi-xiang p {
    margin: 2px 0 0;
    font-size: 11.8px;
    color: var(--ink-3);
    line-height: 1.65;
}

@media (max-width: 1080px) {
    .shangChuanQu {
        grid-template-columns: 1fr;
    }
}
</style>
