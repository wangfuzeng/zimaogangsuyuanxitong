const express = require('express');
const { juesePeizhi, quHuanjieMingcheng, huanjieZiDian, shifouYouQuan } = require('../peizhi/juesePeizhi.js');
const { chaZhaoShangpin, baocunShangpin, chaZhaoDanzheng, baocunDanzheng, lieBiaoDanzheng } = require('../gongju/bendiShuju.js');
const { qianmingShijian, yanzhengShijian } = require('../gongju/qianmingGongju.js');
const { juheQuanwangShijian, shangLian, jiaoyanLian } = require('../gongju/qukuailianKehu.js');
const { liuchengHuanjie, shengchengShijianBianhao, quSuyuanShijian, jisuanJindu } = require('../gongju/suyuanGongju.js');

const luyou = express.Router();

/**
 * 校验环节顺序：必须按「出厂备案 → 装船起运 → 到港入区 → 保税入库 → 海关查验 → 海关放行」推进，
 * 防止出现「还没入库就已经放行」这类业务上不可能的凭证
 */
function jianchaHuanjieShunxu(huanjieBianma, yiwanchengHuanjie) {
    const dangqian = huanjieZiDian[huanjieBianma];
    if (!dangqian || dangqian.shunxu >= 99) {
        return null;
    }
    const queshiliebiao = liuchengHuanjie
        .filter((huanjie) => huanjie.shunxu < dangqian.shunxu && !yiwanchengHuanjie.has(huanjie.bianma))
        .map((huanjie) => huanjie.mingcheng);

    if (queshiliebiao.length > 0) {
        return `环节顺序不合法：办理「${dangqian.mingcheng}」之前必须先完成「${queshiliebiao.join('、')}」`;
    }
    return null;
}

/**
 * 全量溯源记录（按商品聚合最新进度）
 */
luyou.get('/', async (req, res, next) => {
    try {
        const { shijianLiebiao, yizhi } = await juheQuanwangShijian();
        const shangpinLiebiao = require('../gongju/bendiShuju.js').lieBiaoShangpin();

        const jieguo = shangpinLiebiao
            .map((shangpin) => {
                const jindu = jisuanJindu(shangpin.suyuanMa, shijianLiebiao);
                const suyuanShijian = quSuyuanShijian(shangpin.suyuanMa, shijianLiebiao);
                const zuixin = suyuanShijian[suyuanShijian.length - 1] || null;
                return {
                    suyuanMa: shangpin.suyuanMa,
                    shangpinBianma: shangpin.shangpinBianma,
                    mingcheng: shangpin.mingcheng,
                    pinpai: shangpin.pinpai,
                    guige: shangpin.guige,
                    yuanchandi: shangpin.yuanchandi,
                    jindu,
                    zuixinShijian: zuixin,
                    shijianShu: suyuanShijian.length
                };
            })
            .sort((a, b) => (b.jindu.wanchengShu || 0) - (a.jindu.wanchengShu || 0));

        res.send({ suyuanLiebiao: jieguo, lianShangYizhi: yizhi, zongShu: jieguo.length, shijianZongShu: shijianLiebiao.length });
    } catch (err) {
        next(err);
    }
});

/**
 * 单个溯源码的全链路查询 + 多方交叉校验
 * 返回：商品档案、六环节进度、链上事件、三方节点校验结果、签名验签结果、关联单证
 */
luyou.get('/:suyuanMa', async (req, res, next) => {
    try {
        const suyuanMa = req.params.suyuanMa;
        const shangpin = chaZhaoShangpin(suyuanMa);
        if (!shangpin) {
            res.status(404).send({ error: '未找到该溯源码对应的商品档案' });
            return;
        }

        const { shijianLiebiao, jiedianTongji } = await juheQuanwangShijian();
        const suyuanShijian = quSuyuanShijian(suyuanMa, shijianLiebiao).map((shijian) => {
            const yanzheng = yanzhengShijian(shijian.caozuoJuese, shijian);
            return {
                ...shijian,
                jueseMingcheng: juesePeizhi[shijian.caozuoJuese]?.mingcheng || shijian.caozuoJuese,
                qianmingYouxiao: yanzheng.tongguo,
                qianmingShuoming: yanzheng.yuanyin,
                chixuJiedianMingcheng: (shijian.chixuJiedian || []).map(
                    (juese) => juesePeizhi[juese]?.mingcheng || juese
                )
            };
        });

        // 三个节点分别校验整链，用于证明「单点篡改会被联盟发现」
        const jiaoyanJieguo = await Promise.all(
            Object.keys(juesePeizhi).map(async (juese) => {
                try {
                    const jieguo = await jiaoyanLian(juese);
                    return {
                        juese,
                        mingcheng: juesePeizhi[juese].mingcheng,
                        online: true,
                        ...jieguo
                    };
                } catch (err) {
                    return {
                        juese,
                        mingcheng: juesePeizhi[juese].mingcheng,
                        online: false,
                        valid: false,
                        reason: err.message
                    };
                }
            })
        );

        const danzhengHashJi = new Set(
            suyuanShijian.filter((shijian) => shijian.danzhengHash).map((shijian) => shijian.danzhengHash)
        );
        const danzhengLiebiao = lieBiaoDanzheng().filter(
            (danzheng) => danzheng.suyuanMa === suyuanMa || danzhengHashJi.has(danzheng.hash)
        );

        res.send({
            shangpin,
            jindu: jisuanJindu(suyuanMa, shijianLiebiao),
            shijianLiebiao: suyuanShijian,
            danzhengLiebiao,
            jiaoyan: {
                quanzhengTongyi: jiaoyanJieguo.every((xiang) => xiang.valid),
                jiedian: jiaoyanJieguo,
                jiedianTongji
            }
        });
    } catch (err) {
        next(err);
    }
});

/**
 * 业务事件上链（核心接口）
 * 流程：业务校验 → 组装规范化事件 → 机构私钥签名 → 提交本机构链节点 → 节点挖矿出块 → P2P 广播全网
 */
luyou.post('/shanglian', async (req, res, next) => {
    try {
        const { suyuanMa, huanjie, juese, didian, danzhengMingcheng, danzhengHash, danzhengId, beizhu } = req.body || {};

        if (!suyuanMa || !huanjie || !juese) {
            res.status(400).send({ error: '溯源码、流转环节、操作角色不能为空' });
            return;
        }
        if (!didian || !String(didian).trim()) {
            res.status(400).send({ error: '操作地点不能为空（溯源凭证需要记录发生地）' });
            return;
        }

        const shangpin = chaZhaoShangpin(suyuanMa);
        if (!shangpin) {
            res.status(404).send({ error: '商品档案不存在，请先为商品建档并生成溯源码' });
            return;
        }

        if (!juesePeizhi[juese]) {
            res.status(400).send({ error: `未知的业务角色：${juese}` });
            return;
        }
        if (!shifouYouQuan(juese, huanjie)) {
            const huanjieMing = quHuanjieMingcheng(huanjie);
            res.status(403).send({
                error: `越权操作：${juesePeizhi[juese].mingcheng} 无权办理「${huanjieMing}」环节`
            });
            return;
        }

        const { shijianLiebiao } = await juheQuanwangShijian();
        const yiwancheng = new Set(
            quSuyuanShijian(suyuanMa, shijianLiebiao).map((shijian) => shijian.huanjie)
        );
        const shunxuCuowu = jianchaHuanjieShunxu(huanjie, yiwancheng);
        if (shunxuCuowu) {
            res.status(409).send({ error: shunxuCuowu });
            return;
        }

        // 1. 组装规范化业务事件（字段顺序与链端验签规则严格一致）
        const shijian = {
            shijianBianhao: shengchengShijianBianhao(),
            suyuanMa,
            shangpinBianma: shangpin.shangpinBianma,
            shangpinMingcheng: shangpin.mingcheng,
            huanjie,
            huanjieMingcheng: quHuanjieMingcheng(huanjie),
            caozuoJuese: juese,
            didian: String(didian).trim(),
            danzhengMingcheng: danzhengMingcheng || '',
            danzhengHash: danzhengHash || '',
            beizhu: beizhu || '',
            shijianchuo: Date.now()
        };

        // 2. 用该机构私钥做 Ed25519 签名，链端会用白名单公钥验签
        const { gongyao, qianming, daiQianmingWenben } = qianmingShijian(juese, shijian);
        const shangLianShijian = { ...shijian, gongyao, qianming };

        // 3. 提交本机构节点上链，节点挖矿后通过 P2P 广播给联盟其他节点
        const kuai = await shangLian(juese, shangLianShijian);

        console.log(
            '+++++++++++',
            `[${juesePeizhi[juese].mingcheng}] ${shangpin.mingcheng} ${shijian.huanjieMingcheng} 已上链 #${kuai.index}`
        );

        // 4. 若来自单证存证流程，回写单证记录的上链信息
        if (danzhengId) {
            const danzheng = chaZhaoDanzheng(danzhengId);
            if (danzheng) {
                baocunDanzheng({
                    ...danzheng,
                    cunzheng: {
                        kuaiIndex: kuai.index,
                        kuaiHash: kuai.hash,
                        shijianBianhao: shijian.shijianBianhao,
                        shijianchuo: shijian.shijianchuo,
                        juese
                    }
                });
            }
        }

        const { shijianLiebiao: zuixinShijian } = await juheQuanwangShijian();

        res.status(201).send({
            chenggong: true,
            shijian: shangLianShijian,
            daiQianmingWenben,
            qukuai: {
                index: kuai.index,
                hash: kuai.hash,
                previousHash: kuai.previousHash,
                timestamp: kuai.timestamp,
                nonce: kuai.nonce
            },
            jindu: jisuanJindu(suyuanMa, zuixinShijian)
        });
    } catch (err) {
        next(err);
    }
});

/**
 * 修改商品档案（业务库可改，但已上链的凭证不可改，两者形成对照）
 */
luyou.patch('/shangpin/:suyuanMa', (req, res, next) => {
    try {
        const shangpin = chaZhaoShangpin(req.params.suyuanMa);
        if (!shangpin) {
            res.status(404).send({ error: '商品档案不存在' });
            return;
        }
        const yunxuZiduan = ['mingcheng', 'pinpai', 'guige', 'pici', 'yuanchandi', 'fenlei', 'beizhu'];
        const xiugai = {};
        yunxuZiduan.forEach((ziduan) => {
            if (req.body?.[ziduan] !== undefined) {
                xiugai[ziduan] = req.body[ziduan];
            }
        });
        const gengxin = baocunShangpin({ ...shangpin, ...xiugai, gengxinShijian: Date.now() });
        res.send(gengxin);
    } catch (err) {
        next(err);
    }
});

module.exports = luyou;
