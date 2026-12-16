const express = require('express');
const {
    lieBiaoShangpin,
    chaZhaoShangpin,
    baocunShangpin,
    shengchengShangpinBianma,
    shengchengSuyuanMa
} = require('../gongju/bendiShuju.js');
const { juheQuanwangShijian } = require('../gongju/qukuailianKehu.js');
const { jisuanJindu } = require('../gongju/suyuanGongju.js');

const luyou = express.Router();

/**
 * 商品列表：本地档案 + 链上流转进度
 * 进度不是存在数据库里的，而是每次都从链上事件重新推导，保证前端看到的永远与链一致
 */
luyou.get('/', async (req, res, next) => {
    try {
        const shangpinLiebiao = lieBiaoShangpin();
        const { shijianLiebiao, yizhi } = await juheQuanwangShijian();

        const jieguo = shangpinLiebiao
            .map((shangpin) => ({
                ...shangpin,
                jindu: jisuanJindu(shangpin.suyuanMa, shijianLiebiao)
            }))
            .sort((a, b) => (b.chuangjianShijian || 0) - (a.chuangjianShijian || 0));

        res.send({ shangpinLiebiao: jieguo, lianShangYizhi: yizhi, zongShu: jieguo.length });
    } catch (err) {
        next(err);
    }
});

/**
 * 新建商品档案并生成溯源码
 * 建档本身不上链（档案可能修改），后续每个流转环节才产生不可篡改的链上凭证
 */
luyou.post('/', (req, res, next) => {
    try {
        const { mingcheng, pinpai, guige, pici, yuanchandi, fenlei, chuangjianJuese, beizhu } = req.body || {};

        if (!mingcheng || !String(mingcheng).trim()) {
            res.status(400).send({ error: '商品名称不能为空' });
            return;
        }
        if (!chuangjianJuese) {
            res.status(400).send({ error: '请选择建档业务方（供应商 / 物流 / 海关）' });
            return;
        }

        const suyuanMa = shengchengSuyuanMa();
        const shangpin = {
            shangpinBianma: shengchengShangpinBianma(),
            suyuanMa,
            mingcheng: String(mingcheng).trim(),
            pinpai: pinpai || '',
            guige: guige || '',
            pici: pici || '',
            yuanchandi: yuanchandi || '',
            fenlei: fenlei || '进口食品',
            chuangjianJuese,
            beizhu: beizhu || '',
            chuangjianShijian: Date.now()
        };

        baocunShangpin(shangpin);
        console.log('+++++++++++', `新商品建档：${shangpin.mingcheng}｜溯源码 ${suyuanMa}`);
        res.status(201).send(shangpin);
    } catch (err) {
        next(err);
    }
});

/**
 * 单个商品详情
 */
luyou.get('/:suyuanMa', async (req, res, next) => {
    try {
        const shangpin = chaZhaoShangpin(req.params.suyuanMa);
        if (!shangpin) {
            res.status(404).send({ error: '商品档案不存在，请确认溯源码是否正确' });
            return;
        }
        const { shijianLiebiao } = await juheQuanwangShijian();
        res.send({ ...shangpin, jindu: jisuanJindu(shangpin.suyuanMa, shijianLiebiao) });
    } catch (err) {
        next(err);
    }
});

module.exports = luyou;
