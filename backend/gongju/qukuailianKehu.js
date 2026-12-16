const { juesePeizhi } = require('../peizhi/juesePeizhi.js');

/**
 * 区块链节点 HTTP 客户端
 * 业务后端不直接读写链的 JSON 文件，而是全部通过节点的 HTTP API 交互，
 * 这样「链」与「业务系统」彻底解耦：链可以独立部署、独立扩容。
 */

const MOREN_CHAOSHI = 8000;

/**
 * 向某个角色的链节点发起请求
 */
async function qingqiuJiedian(juese, lujing, xuanxiang = {}) {
    const peizhi = juesePeizhi[juese];
    if (!peizhi) {
        throw new Error(`未知的业务角色：${juese}`);
    }

    const { method = 'GET', body = null, chaoshi = MOREN_CHAOSHI } = xuanxiang;
    const dizhi = `${peizhi.apiDizhi}${lujing}`;

    let xiangying;
    try {
        xiangying = await fetch(dizhi, {
            method,
            headers: body ? { 'Content-Type': 'application/json' } : undefined,
            body: body ? JSON.stringify(body) : undefined,
            signal: AbortSignal.timeout(chaoshi)
        });
    } catch (err) {
        const cuowu = new Error(
            `无法连接 ${peizhi.mingcheng} 节点（${peizhi.apiDizhi}），请确认链节点已启动：${err.message}`
        );
        cuowu.lianjieShiBai = true;
        throw cuowu;
    }

    const wenben = await xiangying.text();
    let jieguo = null;
    try {
        jieguo = wenben ? JSON.parse(wenben) : null;
    } catch (err) {
        jieguo = { error: wenben };
    }

    if (!xiangying.ok) {
        const cuowu = new Error(jieguo?.error || `链节点返回 ${xiangying.status}`);
        cuowu.zhuanTaiMa = xiangying.status;
        cuowu.lianjieShiBai = false;
        throw cuowu;
    }

    return jieguo;
}

/**
 * 查询单个节点状态（节点离线时返回 online=false，不抛异常）
 */
async function huoquJiedianXinxi(juese) {
    const peizhi = juesePeizhi[juese];
    try {
        const xinxi = await qingqiuJiedian(juese, '/nodeinfo', { chaoshi: 4000 });
        return {
            ...xinxi,
            juese,
            online: true,
            mingcheng: peizhi.mingcheng,
            qiye: peizhi.qiye,
            apiDizhi: peizhi.apiDizhi,
            p2pDuankou: peizhi.p2pDuankou,
            yanSe: peizhi.yanSe
        };
    } catch (err) {
        return {
            juese,
            online: false,
            mingcheng: peizhi.mingcheng,
            qiye: peizhi.qiye,
            apiDizhi: peizhi.apiDizhi,
            p2pDuankou: peizhi.p2pDuankou,
            yanSe: peizhi.yanSe,
            cuowu: err.message
        };
    }
}

/**
 * 批量查询三个节点的状态
 */
async function huoquSuoyouJiedianXinxi() {
    const jueseLiebiao = Object.keys(juesePeizhi);
    return Promise.all(jueseLiebiao.map((juese) => huoquJiedianXinxi(juese)));
}

/**
 * 提交业务事件上链（写入该角色自己的节点，再由 P2P 广播）
 */
async function shangLian(juese, shijian) {
    const qukuai = await qingqiuJiedian(juese, '/mineBlock', {
        method: 'POST',
        body: { data: shijian },
        chaoshi: 20000 // 含工作量证明耗时
    });
    return qukuai;
}

/**
 * 获取某个节点的完整区块链
 */
async function huoquKuaiLiebiao(juese, chaoshi = 8000) {
    return qingqiuJiedian(juese, '/blocks', { chaoshi });
}

/**
 * 校验某个节点的整条链
 */
async function jiaoyanLian(juese) {
    return qingqiuJiedian(juese, '/validate', { chaoshi: 15000 });
}

/**
 * 触发某个节点向邻居同步
 */
async function chufaTongbu(juese) {
    return qingqiuJiedian(juese, '/sync', { method: 'POST', chaoshi: 6000 });
}

/**
 * 聚合三个节点的溯源事件（按区块哈希去重，并标注共识情况）
 * 返回结构：{ shijianLiebiao, yizhi, jiedianTongji }
 */
async function juheQuanwangShijian() {
    const jueseLiebiao = Object.keys(juesePeizhi);
    const jiedianJieguo = await Promise.all(
        jueseLiebiao.map(async (juese) => {
            try {
                const kuaiLiebiao = await huoquKuaiLiebiao(juese, 10000);
                return { juese, chenggong: true, kuaiLiebiao };
            } catch (err) {
                return { juese, chenggong: false, cuowu: err.message, kuaiLiebiao: [] };
            }
        })
    );

    const shijianBiao = new Map();
    jiedianJieguo.forEach(({ juese, kuaiLiebiao }) => {
        kuaiLiebiao
            .filter((kuai) => kuai.data && typeof kuai.data === 'object' && kuai.data.suyuanMa)
            .forEach((kuai) => {
                const yiyou = shijianBiao.get(kuai.hash);
                if (yiyou) {
                    if (!yiyou.chixuJiedian.includes(juese)) {
                        yiyou.chixuJiedian.push(juese);
                    }
                } else {
                    shijianBiao.set(kuai.hash, {
                        ...kuai.data,
                        qukuaiIndex: kuai.index,
                        qukuaiHash: kuai.hash,
                        previousHash: kuai.previousHash,
                        qukuaiShijianchuo: kuai.timestamp,
                        nonce: kuai.nonce,
                        chixuJiedian: [juese]
                    });
                }
            });
    });

    const shijianLiebiao = Array.from(shijianBiao.values()).sort((a, b) => {
        if (a.qukuaiIndex !== b.qukuaiIndex) {
            return a.qukuaiIndex - b.qukuaiIndex;
        }
        return (a.shijianchuo || 0) - (b.shijianchuo || 0);
    });

    const zaixianJiedian = jiedianJieguo.filter((xiang) => xiang.chenggong);
    const zuixinHashJi = new Set(
        zaixianJiedian.map((xiang) => {
            const kuai = xiang.kuaiLiebiao[xiang.kuaiLiebiao.length - 1];
            return kuai ? kuai.hash : 'kong';
        })
    );

    return {
        shijianLiebiao,
        yizhi: zaixianJiedian.length > 0 && zuixinHashJi.size === 1,
        jiedianTongji: jiedianJieguo.map(({ juese, chenggong, kuaiLiebiao, cuowu }) => ({
            juese,
            mingcheng: juesePeizhi[juese].mingcheng,
            online: chenggong,
            blockCount: kuaiLiebiao.length,
            latestHash: kuaiLiebiao.length ? kuaiLiebiao[kuaiLiebiao.length - 1].hash : null,
            cuowu: cuowu || null
        }))
    };
}

module.exports = {
    qingqiuJiedian,
    huoquJiedianXinxi,
    huoquSuoyouJiedianXinxi,
    shangLian,
    huoquKuaiLiebiao,
    jiaoyanLian,
    chufaTongbu,
    juheQuanwangShijian
};
