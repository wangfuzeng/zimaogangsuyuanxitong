const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { juesePeizhi, quYunxuHuanjie } = require('../peizhi/juesePeizhi.js');

/**
 * 数字签名工具（链下部分）
 *
 * 设计要点：
 * 1. 每个业务方（机构）拥有一对 Ed25519 密钥，私钥只保存在自己的后端目录，永不外传；
 * 2. 上链前用私钥对「规范化业务事件」签名，链端用白名单里的公钥验签；
 * 3. 公钥白名单写入 contracts/keys/gongyaoBaimingdan.json，链节点每次校验都重新读取，
 *    因此新增/轮换机构只需重写白名单，无需重启链节点。
 */

const miYaoMuLu = path.join(__dirname, '..', 'data', 'keys');
const baimingdanWenjian = path.join(__dirname, '..', '..', 'contracts', 'keys', 'gongyaoBaimingdan.json');

/**
 * 规范化待签名原文：字段顺序固定、缺省补空串
 * 必须与 contracts/qianmingJiaoyan.js 的 pinjieDaiQianmingWenben 完全一致
 */
function goujianGuifanWenben(shijian) {
    const guifanDuixiang = {
        shijianBianhao: shijian.shijianBianhao || '',
        suyuanMa: shijian.suyuanMa || '',
        shangpinBianma: shijian.shangpinBianma || '',
        shangpinMingcheng: shijian.shangpinMingcheng || '',
        huanjie: shijian.huanjie || '',
        huanjieMingcheng: shijian.huanjieMingcheng || '',
        caozuoJuese: shijian.caozuoJuese || '',
        didian: shijian.didian || '',
        danzhengMingcheng: shijian.danzhengMingcheng || '',
        danzhengHash: shijian.danzhengHash || '',
        beizhu: shijian.beizhu || '',
        shijianchuo: shijian.shijianchuo || 0
    };
    return JSON.stringify(guifanDuixiang);
}

function querenMuLu() {
    if (!fs.existsSync(miYaoMuLu)) {
        fs.mkdirSync(miYaoMuLu, { recursive: true });
    }
}

/**
 * 读取某个角色的密钥对（不存在返回 null）
 */
function duquMiYao(juese) {
    const wenjian = path.join(miYaoMuLu, `${juese}.json`);
    if (!fs.existsSync(wenjian)) {
        return null;
    }
    try {
        return JSON.parse(fs.readFileSync(wenjian, 'utf8'));
    } catch (err) {
        console.log('=-=-=-=-=-=', `读取 ${juese} 密钥失败:`, err.message);
        return null;
    }
}

/**
 * 初始化三个业务方的 Ed25519 密钥（已存在则复用，保证链上历史签名始终可验）
 */
function chushihuaMiYao() {
    querenMuLu();
    const jieguo = {};

    Object.keys(juesePeizhi).forEach((juese) => {
        let miYao = duquMiYao(juese);
        if (!miYao) {
            const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519');
            miYao = {
                juese,
                mingcheng: juesePeizhi[juese].mingcheng,
                gongyao: publicKey.export({ type: 'spki', format: 'pem' }).toString(),
                siyao: privateKey.export({ type: 'pkcs8', format: 'pem' }).toString(),
                chuangjianShijian: Date.now()
            };
            fs.writeFileSync(path.join(miYaoMuLu, `${juese}.json`), JSON.stringify(miYao, null, 2), 'utf8');
            console.log('+++++++++++', `已为 ${juesePeizhi[juese].mingcheng} 生成 Ed25519 密钥对`);
        }
        jieguo[juese] = miYao;
    });

    // 每次启动都重写链端公钥白名单，保证链端授权表与业务规则一致
    tongbuGongyaoBaimingdan(jieguo);
    return jieguo;
}

/**
 * 把三个机构的公钥 + 授权环节写入链端白名单文件
 */
function tongbuGongyaoBaimingdan(miYaoBiao = null) {
    const baimingdan = {};
    Object.keys(juesePeizhi).forEach((juese) => {
        const miYao = miYaoBiao?.[juese] || duquMiYao(juese);
        if (!miYao) {
            return;
        }
        baimingdan[juese] = {
            juese,
            mingcheng: juesePeizhi[juese].mingcheng,
            qiye: juesePeizhi[juese].qiye,
            gongyao: miYao.gongyao,
            yunxuHuanjie: quYunxuHuanjie(juese),
            gengxinShijian: Date.now()
        };
    });

    const mulu = path.dirname(baimingdanWenjian);
    if (!fs.existsSync(mulu)) {
        fs.mkdirSync(mulu, { recursive: true });
    }
    fs.writeFileSync(baimingdanWenjian, JSON.stringify(baimingdan, null, 2), 'utf8');
    return baimingdan;
}

/**
 * 用指定角色的私钥对业务事件签名，返回可直接上链的签名体
 */
function qianmingShijian(juese, shijian) {
    const miYao = duquMiYao(juese);
    if (!miYao) {
        throw new Error(`角色 ${juese} 的密钥不存在，请先初始化密钥`);
    }
    const daiQianmingWenben = goujianGuifanWenben(shijian);
    const siyaoDuiXiang = crypto.createPrivateKey(miYao.siyao);
    const qianming = crypto.sign(null, Buffer.from(daiQianmingWenben, 'utf8'), siyaoDuiXiang).toString('base64');
    return {
        gongyao: miYao.gongyao,
        qianming,
        daiQianmingWenben
    };
}

/**
 * 本地验签（后端展示用，链端还会独立再验一次）
 */
function yanzhengShijian(juese, shijian) {
    const miYao = duquMiYao(juese);
    if (!miYao || !shijian.gongyao || !shijian.qianming) {
        return { tongguo: false, yuanyin: '签名信息缺失' };
    }
    try {
        const daiQianmingWenben = goujianGuifanWenben(shijian);
        const tongguo = crypto.verify(
            null,
            Buffer.from(daiQianmingWenben, 'utf8'),
            miYao.gongyao,
            Buffer.from(shijian.qianming, 'base64')
        );
        return {
            tongguo,
            yuanyin: tongguo ? '签名验证通过' : '签名验证失败（内容被篡改或非本人签发）',
            daiQianmingWenben
        };
    } catch (err) {
        return { tongguo: false, yuanyin: `签名格式非法: ${err.message}` };
    }
}

/**
 * 计算文件 SHA-256（单证存证用）
 */
function jisuanWenjianHash(wenjianLujing) {
    const neirong = fs.readFileSync(wenjianLujing);
    return crypto.createHash('sha256').update(neirong).digest('hex');
}

/**
 * 计算 Buffer 的 SHA-256（上传流式处理用）
 */
function jisuanHuanchongHash(huanchong) {
    return crypto.createHash('sha256').update(huanchong).digest('hex');
}

module.exports = {
    goujianGuifanWenben,
    chushihuaMiYao,
    duquMiYao,
    tongbuGongyaoBaimingdan,
    qianmingShijian,
    yanzhengShijian,
    jisuanWenjianHash,
    jisuanHuanchongHash,
    miYaoMuLu,
    baimingdanWenjian
};
