/**
 * 后端接口统一封装
 * 所有请求都走 /api 前缀，开发时由 Vite 代理到 4000 端口
 */
async function qingqiu(lujing, xuanxiang = {}) {
    const xiangying = await fetch(`/api${lujing}`, {
        method: xuanxiang.method || 'GET',
        headers: xuanxiang.body ? { 'Content-Type': 'application/json' } : undefined,
        body: xuanxiang.body ? JSON.stringify(xuanxiang.body) : undefined
    });

    const wenben = await xiangying.text();
    let jieguo = null;
    try {
        jieguo = wenben ? JSON.parse(wenben) : null;
    } catch (err) {
        jieguo = { error: wenben };
    }

    if (!xiangying.ok) {
        const cuowu = new Error(jieguo?.error || `请求失败（${xiangying.status}）`);
        cuowu.zhuangTaiMa = xiangying.status;
        throw cuowu;
    }
    return jieguo;
}

export const api = {
    // 系统
    huoquPeizhi: () => qingqiu('/xitong/peizhi'),
    huoquGaishu: () => qingqiu('/xitong/gaishu'),

    // 商品
    shangpinLiebiao: () => qingqiu('/shangpin'),
    xinjianShangpin: (shuju) => qingqiu('/shangpin', { method: 'POST', body: shuju }),
    shangpinXiangqing: (suyuanMa) => qingqiu(`/shangpin/${encodeURIComponent(suyuanMa)}`),

    // 溯源
    suyuanLiebiao: () => qingqiu('/suyuan'),
    suyuanXiangqing: (suyuanMa) => qingqiu(`/suyuan/${encodeURIComponent(suyuanMa)}`),
    shangLian: (shuju) => qingqiu('/suyuan/shanglian', { method: 'POST', body: shuju }),

    // 单证
    danzhengLiebiao: () => qingqiu('/danzheng'),
    danzhengJiaoyan: (id) => qingqiu(`/danzheng/${id}/jiaoyan`),
    danzhengCunzheng: (shuju) => qingqiu('/danzheng/cunzheng', { method: 'POST', body: shuju }),
    async danzhengShangchuan(biaodan) {
        const xiangying = await fetch('/api/danzheng/shangchuan', { method: 'POST', body: biaodan });
        const jieguo = await xiangying.json();
        if (!xiangying.ok) {
            throw new Error(jieguo?.error || '上传失败');
        }
        return jieguo;
    },
    danzhengXiazai: (id) => `/api/danzheng/${id}/xiazai`,

    // 节点
    jiedianLiebiao: () => qingqiu('/jiedian'),
    jiedianQukuai: (juese) => qingqiu(`/jiedian/${juese}/qukuai`),
    jiedianTongbu: (juese) => qingqiu(`/jiedian/${juese}/tongbu`, { method: 'POST' }),
    quanwangJiaoyan: () => qingqiu('/jiedian/quanwangJiaoyan', { method: 'POST' }),
    moniCuangai: (juese) => qingqiu('/jiedian/moniCuangai', { method: 'POST', body: { juese } })
};
