const express = require('express');
const fs = require('fs');
const path = require('path');
const Blockchain = require('../../contracts/Blockchain.js');
const lianmeng = require('../../contracts/peizhi/lianmeng.js');
const { juesePeizhi } = require('../peizhi/juesePeizhi.js');
const {
    huoquSuoyouJiedianXinxi,
    huoquKuaiLiebiao,
    chufaTongbu,
    jiaoyanLian
} = require('../gongju/qukuailianKehu.js');

const luyou = express.Router();

/**
 * 联盟节点监控：三个节点的在线状态、块高、连通性、自身校验结果
 */
luyou.get('/', async (req, res, next) => {
    try {
        const jiedianLiebiao = await huoquSuoyouJiedianXinxi();
        res.send({
            lianmeng: {
                mingcheng: lianmeng.mingcheng,
                banben: lianmeng.banben,
                chengyuanShu: lianmeng.chengyuan.length
            },
            jiedianLiebiao
        });
    } catch (err) {
        next(err);
    }
});

/**
 * 查看某个节点的完整区块链（区块链浏览器用）
 */
luyou.get('/:juese/qukuai', async (req, res, next) => {
    try {
        const { juese } = req.params;
        if (!juesePeizhi[juese]) {
            res.status(400).send({ error: `未知节点：${juese}` });
            return;
        }
        const kuaiLiebiao = await huoquKuaiLiebiao(juese, 12000);
        res.send({
            juese,
            mingcheng: juesePeizhi[juese].mingcheng,
            kuaiShu: kuaiLiebiao.length,
            kuaiLiebiao
        });
    } catch (err) {
        next(err);
    }
});

/**
 * 手动触发某个节点向邻居同步（用于账本异常后的恢复）
 */
luyou.post('/:juese/tongbu', async (req, res, next) => {
    try {
        const { juese } = req.params;
        if (!juesePeizhi[juese]) {
            res.status(400).send({ error: `未知节点：${juese}` });
            return;
        }
        const jieguo = await chufaTongbu(juese);
        res.send({ chenggong: true, ...jieguo });
    } catch (err) {
        next(err);
    }
});

/**
 * 全网交叉校验：三个节点各自校验整链，结果并排展示
 * 任意一个节点被篡改，它的 valid 就会变 false，而其他两个仍然 true
 */
luyou.post('/quanwangJiaoyan', async (req, res, next) => {
    try {
        const jieguo = await Promise.all(
            Object.keys(juesePeizhi).map(async (juese) => {
                try {
                    const jiaoyan = await jiaoyanLian(juese);
                    return { juese, mingcheng: juesePeizhi[juese].mingcheng, online: true, ...jiaoyan };
                } catch (err) {
                    return { juese, mingcheng: juesePeizhi[juese].mingcheng, online: false, valid: false, reason: err.message };
                }
            })
        );
        res.send({
            quanzhengTongyi: jieguo.filter((x) => x.online).every((x) => x.valid),
            jiedianJieguo: jieguo,
            shijianchuo: Date.now()
        });
    } catch (err) {
        next(err);
    }
});

/**
 * 教学演示：模拟篡改账本
 * 做法：读取指定节点的本地账本文件 → 在内存副本上改一条溯源记录 → 用链端同一套校验逻辑复算
 * 不会动真实文件，演示完仍可正常使用
 */
luyou.post('/moniCuangai', (req, res, next) => {
    try {
        const juese = req.body?.juese || 'wuliu';
        if (!juesePeizhi[juese]) {
            res.status(400).send({ error: `未知节点：${juese}` });
            return;
        }

        const peizhi = juesePeizhi[juese];
        const zhangbenWenjian = path.join(__dirname, '..', '..', 'contracts', 'data', `chain-${peizhi.p2pDuankou}.json`);
        if (!fs.existsSync(zhangbenWenjian)) {
            res.status(404).send({ error: `节点账本文件不存在：${zhangbenWenjian}` });
            return;
        }

        const zhangben = JSON.parse(fs.readFileSync(zhangbenWenjian, 'utf8'));
        const mubiaoSuoyin = (() => {
            for (let i = zhangben.length - 1; i >= 1; i--) {
                if (zhangben[i].data && typeof zhangben[i].data === 'object' && zhangben[i].data.suyuanMa) {
                    return i;
                }
            }
            return -1;
        })();

        if (mubiaoSuoyin < 0) {
            res.status(400).send({ error: '当前链上还没有业务数据，请先上链几条溯源记录再演示篡改' });
            return;
        }

        const jianchaGongju = new Blockchain();
        const cuangaiQian = jianchaGongju.jiaoyanQukuailianXiangqing(zhangben);

        const cuangaiHouZhangben = JSON.parse(JSON.stringify(zhangben));
        const mubiaoKuai = cuangaiHouZhangben[mubiaoSuoyin];
        const yuanShuju = JSON.parse(JSON.stringify(mubiaoKuai.data));
        mubiaoKuai.data.didian = `${yuanShuju.didian}（被恶意篡改）`;
        const cuangaiHou = jianchaGongju.jiaoyanQukuailianXiangqing(cuangaiHouZhangben);

        res.send({
            juese,
            mingcheng: peizhi.mingcheng,
            mubiao: {
                index: mubiaoKuai.index,
                hash: mubiaoKuai.hash,
                suyuanMa: yuanShuju.suyuanMa,
                huanjieMingcheng: yuanShuju.huanjieMingcheng,
                yuanshiDidian: yuanShuju.didian,
                cuangaiHouDidian: mubiaoKuai.data.didian
            },
            cuangaiQian,
            cuangaiHou,
            shuoming:
                '演示逻辑：直接修改链上区块 data 后，该区块哈希与内容不再匹配，整链校验立即失败并定位到具体区块。真实攻击者若改动了节点本地 JSON，重启节点会报警，并可从其他两个节点的合法账本同步恢复。'
        });
    } catch (err) {
        next(err);
    }
});

module.exports = luyou;
