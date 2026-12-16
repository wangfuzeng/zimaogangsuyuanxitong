const express = require('express');
const { juesePeizhi, quLiuchengHuanjie, huanjieZiDian } = require('../peizhi/juesePeizhi.js');
const { lieBiaoShangpin, lieBiaoDanzheng } = require('../gongju/bendiShuju.js');
const { juheQuanwangShijian, huoquSuoyouJiedianXinxi } = require('../gongju/qukuailianKehu.js');
const lianmeng = require('../../contracts/peizhi/lianmeng.js');
const { jisuanJindu } = require('../gongju/suyuanGongju.js');

const luyou = express.Router();

/**
 * 系统基础配置：角色、环节、流程（前端表单直接用它渲染，避免前后端硬编码不一致）
 */
luyou.get('/peizhi', (req, res) => {
    res.send({
        lianmeng: {
            mingcheng: lianmeng.mingcheng,
            banben: lianmeng.banben,
            chengyuan: lianmeng.chengyuan
        },
        jueseLiebiao: Object.values(juesePeizhi),
        huanjieLiebiao: Object.keys(huanjieZiDian).map((bianma) => ({
            bianma,
            ...huanjieZiDian[bianma]
        })),
        liuchengHuanjie: quLiuchengHuanjie()
    });
});

/**
 * 首页总览：一屏看清「链上发生了什么」
 */
luyou.get('/gaishu', async (req, res, next) => {
    try {
        const [jiedianLiebiao, juhe] = await Promise.all([huoquSuoyouJiedianXinxi(), juheQuanwangShijian()]);
        const shangpinLiebiao = lieBiaoShangpin();
        const danzhengLiebiao = lieBiaoDanzheng();
        const { shijianLiebiao, yizhi } = juhe;

        const huanjieFenbu = Object.keys(huanjieZiDian).map((bianma) => ({
            bianma,
            mingcheng: huanjieZiDian[bianma].mingcheng,
            juese: huanjieZiDian[bianma].juese,
            shunxu: huanjieZiDian[bianma].shunxu,
            shuliang: shijianLiebiao.filter((shijian) => shijian.huanjie === bianma).length
        }));

        const jueseTongji = Object.keys(juesePeizhi).map((juese) => ({
            juese,
            mingcheng: juesePeizhi[juese].mingcheng,
            yanSe: juesePeizhi[juese].yanSe,
            shuliang: shijianLiebiao.filter((shijian) => shijian.caozuoJuese === juese).length
        }));

        const tongguanshu = shangpinLiebiao.filter((shangpin) => {
            const jindu = jisuanJindu(shangpin.suyuanMa, shijianLiebiao);
            return jindu.wanchengShu === jindu.zongShu;
        }).length;

        const zaixianShu = jiedianLiebiao.filter((jiedian) => jiedian.online).length;

        res.send({
            lianmeng: {
                mingcheng: lianmeng.mingcheng,
                banben: lianmeng.banben,
                chengyuanShu: lianmeng.chengyuan.length
            },
            zhibiao: {
                shangpinShu: shangpinLiebiao.length,
                shangLianShijianShu: shijianLiebiao.length,
                tongguanshu,
                danzhengShu: danzhengLiebiao.length,
                yiCunzhengShu: danzhengLiebiao.filter((danzheng) => danzheng.cunzheng).length,
                zaixianJiedianShu: zaixianShu,
                jiedianZongShu: jiedianLiebiao.length,
                quKuaiZongShu: Math.max(...jiedianLiebiao.map((jiedian) => jiedian.blockCount || 0), 0),
                quanzhengTongyi: yizhi,
                pingjunKuaiGao: zaixianShu
                    ? Math.round(
                          jiedianLiebiao.reduce((he, jiedian) => he + (jiedian.blockCount || 0), 0) / zaixianShu
                      )
                    : 0
            },
            jiedianLiebiao: jiedianLiebiao.map((jiedian) => ({
                juese: jiedian.juese,
                mingcheng: jiedian.mingcheng,
                qiye: jiedian.qiye,
                jiedianId: jiedian.jiedianId,
                online: jiedian.online,
                blockCount: jiedian.blockCount || 0,
                valid: jiedian.valid ?? false,
                peerCount: jiedian.peerCount ?? 0,
                latestHash: jiedian.latestHash || '',
                yanSe: jiedian.yanSe
            })),
            huanjieFenbu,
            jueseTongji,
            zuijinShijian: [...shijianLiebiao]
                .sort((a, b) => (b.qukuaiIndex || 0) - (a.qukuaiIndex || 0))
                .slice(0, 8)
                .map((shijian) => ({
                    shijianBianhao: shijian.shijianBianhao,
                    suyuanMa: shijian.suyuanMa,
                    shangpinMingcheng: shijian.shangpinMingcheng,
                    huanjie: shijian.huanjie,
                    huanjieMingcheng: shijian.huanjieMingcheng,
                    caozuoJuese: shijian.caozuoJuese,
                    jueseMingcheng: juesePeizhi[shijian.caozuoJuese]?.mingcheng || shijian.caozuoJuese,
                    didian: shijian.didian,
                    shijianchuo: shijian.shijianchuo,
                    qukuaiIndex: shijian.qukuaiIndex,
                    qukuaiHash: shijian.qukuaiHash
                }))
        });
    } catch (err) {
        next(err);
    }
});

module.exports = luyou;
