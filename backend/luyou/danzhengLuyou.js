const express = require('express');
const multer = require('multer');
const fs = require('fs');
const path = require('path');
const {
    lieBiaoDanzheng,
    chaZhaoDanzheng,
    baocunDanzheng,
    shengchengDanzhengId,
    chaZhaoShangpin,
    danzhengMuLu
} = require('../gongju/bendiShuju.js');
const { jisuanHuanchongHash, jisuanWenjianHash, qianmingShijian } = require('../gongju/qianmingGongju.js');
const { juheQuanwangShijian, shangLian } = require('../gongju/qukuailianKehu.js');
const { juesePeizhi, quHuanjieMingcheng } = require('../peizhi/juesePeizhi.js');
const { shengchengShijianBianhao } = require('../gongju/suyuanGongju.js');

const luyou = express.Router();

// 单证文件先放内存，拿到内容后立刻算 SHA-256 再落盘，避免大文件重复读取
const shangchuanZhongjian = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 10 * 1024 * 1024 }
});

function querenMuLu() {
    if (!fs.existsSync(danzhengMuLu)) {
        fs.mkdirSync(danzhengMuLu, { recursive: true });
    }
}

/**
 * 单证列表：本地文件信息 + 链上存证状态
 */
luyou.get('/', async (req, res, next) => {
    try {
        const { shijianLiebiao } = await juheQuanwangShijian();
        const cunzhengBiao = new Map();
        shijianLiebiao
            .filter((shijian) => shijian.huanjie === 'danzheng_cunzheng' && shijian.danzhengHash)
            .forEach((shijian) => cunzhengBiao.set(shijian.danzhengHash, shijian));

        const jieguo = lieBiaoDanzheng().map((danzheng) => {
            const lianShang = cunzhengBiao.get(danzheng.hash) || null;
            return {
                ...danzheng,
                cunzheng: lianShang
                    ? {
                          kuaiIndex: lianShang.qukuaiIndex,
                          kuaiHash: lianShang.qukuaiHash,
                          shijianBianhao: lianShang.shijianBianhao,
                          shijianchuo: lianShang.shijianchuo,
                          juese: lianShang.caozuoJuese,
                          didian: lianShang.didian
                      }
                    : null,
                yiCunzheng: Boolean(lianShang)
            };
        });

        res.send({ danzhengLiebiao: jieguo, zongShu: jieguo.length, yiCunzhengShu: jieguo.filter((x) => x.yiCunzheng).length });
    } catch (err) {
        next(err);
    }
});

/**
 * 上传单证文件：只做「算哈希 + 存文件」，此时还没有上链
 */
luyou.post('/shangchuan', shangchuanZhongjian.single('wenjian'), (req, res, next) => {
    try {
        const { suyuanMa, mingcheng, juese } = req.body || {};
        if (!req.file) {
            res.status(400).send({ error: '请选择要上传的单证文件' });
            return;
        }
        if (!suyuanMa || !chaZhaoShangpin(suyuanMa)) {
            res.status(400).send({ error: '请选择有效的溯源码（需先为商品建档）' });
            return;
        }

        const hash = jisuanHuanchongHash(req.file.buffer);
        const danzhengId = shengchengDanzhengId();
        querenMuLu();

        // 浏览器与 Node 对 multipart 文件名编码处理不同，这里把 latin1 误解码的中文名还原
        let yuanshiMing = req.file.originalname || 'unnamed';
        try {
            const huanYuan = Buffer.from(yuanshiMing, 'latin1').toString('utf8');
            if (!huanYuan.includes('\uFFFD')) {
                yuanshiMing = huanYuan;
            }
        } catch (err) {
            /* 保持原名 */
        }

        // 文件名做安全处理，避免路径穿越
        const anquanMing = path.basename(yuanshiMing).replace(/[\\/:*?"<>|]/g, '_');
        const cunchuMing = `${danzhengId}__${anquanMing}`;
        fs.writeFileSync(path.join(danzhengMuLu, cunchuMing), req.file.buffer);

        const danzheng = {
            danzhengId,
            suyuanMa,
            mingcheng: mingcheng || anquanMing,
            wenjianMing: anquanMing,
            wenjianDaxiao: req.file.size,
            wenjianLeixing: req.file.mimetype,
            hash,
            cunchuMing,
            shangchuanJuese: juese || 'gongyingshang',
            shangchuanShijian: Date.now(),
            cunzheng: null
        };
        baocunDanzheng(danzheng);

        console.log('+++++++++++', `单证已上传：${anquanMing}｜SHA-256 ${hash.slice(0, 16)}...`);
        res.status(201).send({
            ...danzheng,
            shuoming: '文件哈希已计算，下一步可将该哈希写入区块链完成存证'
        });
    } catch (err) {
        next(err);
    }
});

/**
 * 单证存证上链：把「文件哈希 + 文件名 + 存证机构」写入链上
 * 注意链上只存哈希，不存文件本身，既保护商业隐私又保证可校验
 */
luyou.post('/cunzheng', async (req, res, next) => {
    try {
        const { danzhengId, juese, didian, beizhu } = req.body || {};
        const danzheng = chaZhaoDanzheng(danzhengId);
        if (!danzheng) {
            res.status(404).send({ error: '单证记录不存在，请先上传文件' });
            return;
        }
        if (!juesePeizhi[juese]) {
            res.status(400).send({ error: `${quHuanjieMingcheng('danzheng_cunzheng')}需要指定存证机构` });
            return;
        }

        const shangpin = chaZhaoShangpin(danzheng.suyuanMa);
        if (!shangpin) {
            res.status(404).send({ error: '单证对应的商品档案不存在' });
            return;
        }

        const shijian = {
            shijianBianhao: shengchengShijianBianhao(),
            suyuanMa: danzheng.suyuanMa,
            shangpinBianma: shangpin.shangpinBianma,
            shangpinMingcheng: shangpin.mingcheng,
            huanjie: 'danzheng_cunzheng',
            huanjieMingcheng: quHuanjieMingcheng('danzheng_cunzheng'),
            caozuoJuese: juese,
            didian: didian || '线上存证',
            danzhengMingcheng: danzheng.wenjianMing,
            danzhengHash: danzheng.hash,
            beizhu: beizhu || '单证哈希存证',
            shijianchuo: Date.now()
        };

        const { gongyao, qianming } = qianmingShijian(juese, shijian);
        const kuai = await shangLian(juese, { ...shijian, gongyao, qianming });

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

        res.status(201).send({
            chenggong: true,
            danzhengId,
            qukuai: { index: kuai.index, hash: kuai.hash, timestamp: kuai.timestamp, nonce: kuai.nonce },
            shijian: { ...shijian, gongyao, qianming }
        });
    } catch (err) {
        next(err);
    }
});

/**
 * 下载原始单证文件
 */
luyou.get('/:danzhengId/xiazai', (req, res, next) => {
    try {
        const danzheng = chaZhaoDanzheng(req.params.danzhengId);
        if (!danzheng) {
            res.status(404).send({ error: '单证不存在' });
            return;
        }
        const lujing = path.join(danzhengMuLu, danzheng.cunchuMing);
        if (!fs.existsSync(lujing)) {
            res.status(404).send({ error: '原始文件已丢失，无法下载' });
            return;
        }
        res.download(lujing, danzheng.wenjianMing);
    } catch (err) {
        next(err);
    }
});

/**
 * 单证一致性校验：重新计算本地文件哈希，与链上存证哈希比对
 * 这是「存证」真正的价值所在——文件只要被改一个字节，比对就会失败
 */
luyou.get('/:danzhengId/jiaoyan', async (req, res, next) => {
    try {
        const danzheng = chaZhaoDanzheng(req.params.danzhengId);
        if (!danzheng) {
            res.status(404).send({ error: '单证不存在' });
            return;
        }
        const lujing = path.join(danzhengMuLu, danzheng.cunchuMing);
        if (!fs.existsSync(lujing)) {
            res.send({ yizhi: false, yuanyin: '原始文件不存在，无法校验' });
            return;
        }

        const dangqianHash = jisuanWenjianHash(lujing);
        const { shijianLiebiao } = await juheQuanwangShijian();
        const lianShang = shijianLiebiao.find(
            (shijian) => shijian.huanjie === 'danzheng_cunzheng' && shijian.danzhengHash === danzheng.hash
        );

        if (!lianShang) {
            res.send({
                yizhi: false,
                yuanyin: '该单证尚未上链存证，无法做链上比对',
                dangqianHash,
                lianShangHash: null,
                jiLuHash: danzheng.hash
            });
            return;
        }

        const yizhi = dangqianHash === lianShang.danzhengHash;
        res.send({
            yizhi,
            yuanyin: yizhi ? '文件与链上存证哈希完全一致，未被篡改' : '文件哈希与链上存证不一致，文件可能已被修改',
            dangqianHash,
            lianShangHash: lianShang.danzhengHash,
            jiLuHash: danzheng.hash,
            qukuai: { index: lianShang.qukuaiIndex, hash: lianShang.qukuaiHash }
        });
    } catch (err) {
        next(err);
    }
});

/**
 * 删除单证（仅删除链下文件与记录，链上存证永久保留，符合区块链不可删改特性）
 */
luyou.delete('/:danzhengId', (req, res, next) => {
    try {
        const danzheng = chaZhaoDanzheng(req.params.danzhengId);
        if (!danzheng) {
            res.status(404).send({ error: '单证不存在' });
            return;
        }
        const lujing = path.join(danzhengMuLu, danzheng.cunchuMing);
        if (fs.existsSync(lujing)) {
            fs.unlinkSync(lujing);
        }
        const shengyu = lieBiaoDanzheng().filter((xiang) => xiang.danzhengId !== req.params.danzhengId);
        require('../gongju/bendiShuju.js').baocunJSON(
            path.join(require('../gongju/bendiShuju.js').shujuMuLu, 'danzheng.json'),
            shengyu
        );
        res.send({ chenggong: true, shuoming: '链下文件已删除，链上存证记录不可删除' });
    } catch (err) {
        next(err);
    }
});

module.exports = luyou;
