/**
 * 自贸港业务角色与环节配置
 * 这里是整个系统的「业务规则唯一来源」：
 * - 有哪些业务方（＝联盟链上有哪些节点）
 * - 每个业务方负责哪些流转环节
 * - 每个业务方对应哪个链节点
 *
 * 链端 qianmingJiaoyan.js 会按同样的「角色-环节」授权表做二次校验，
 * 因此即使有人绕过业务后端直接调用链节点接口，也无法越权签发不属于自己的环节。
 */

// 流转环节字典：编码 -> 中文名、负责角色、顺序
const huanjieZiDian = {
    chuchang_beian: { mingcheng: '出厂备案', juese: 'gongyingshang', shunxu: 1 },
    zhuangchuan_qiyun: { mingcheng: '装船起运', juese: 'gongyingshang', shunxu: 2 },
    daogang_ruqu: { mingcheng: '到港入区', juese: 'wuliu', shunxu: 3 },
    baoshui_ruku: { mingcheng: '保税入库', juese: 'wuliu', shunxu: 4 },
    haiguan_chayan: { mingcheng: '海关查验', juese: 'haiguan', shunxu: 5 },
    haiguan_fangxing: { mingcheng: '海关放行', juese: 'haiguan', shunxu: 6 },
    // 单证存证是跨环节的独立动作，三个业务方都可以为自己的单证做哈希存证
    danzheng_cunzheng: { mingcheng: '单证存证', juese: '*', shunxu: 99 }
};

/**
 * 业务角色（＝联盟链节点）
 * apiDizhi 指向该机构自己运行的链节点，业务数据只允许写入自己的节点，
 * 由 P2P 网络同步给联盟内其他节点，体现「谁的数据谁签名、谁上链」
 */
const juesePeizhi = {
    gongyingshang: {
        juese: 'gongyingshang',
        mingcheng: '海外供应商',
        jiancheng: '供应商',
        qiye: '澳大利亚 NaturGold 乳业有限公司',
        zhize: '负责商品出厂备案与装船起运，是溯源链的起点',
        apiDizhi: 'http://127.0.0.1:3001',
        p2pDuankou: 2727,
        yanSe: '#1F6FEB',
        tubiao: 'factory'
    },
    wuliu: {
        juese: 'wuliu',
        mingcheng: '保税物流仓',
        jiancheng: '物流',
        qiye: '海口综保区国际物流有限公司',
        zhize: '负责跨境运输、到港入区与保税仓储，衔接境外与关内',
        apiDizhi: 'http://127.0.0.1:3002',
        p2pDuankou: 2728,
        yanSe: '#0E9F6E',
        tubiao: 'truck'
    },
    haiguan: {
        juese: 'haiguan',
        mingcheng: '自贸港海关',
        jiancheng: '海关',
        qiye: '海口海关驻综保区办事处',
        zhize: '负责查验与放行，是商品合法进入自贸港的监管节点',
        apiDizhi: 'http://127.0.0.1:3003',
        p2pDuankou: 2729,
        yanSe: '#C2410C',
        tubiao: 'shield'
    }
};

/**
 * 计算某角色允许签发的环节列表（链端公钥白名单会用这个结果）
 */
function quYunxuHuanjie(juese) {
    return Object.keys(huanjieZiDian).filter((bianma) => {
        const huanjie = huanjieZiDian[bianma];
        return huanjie.juese === '*' || huanjie.juese === juese;
    });
}

/**
 * 判断某角色是否有权签发某环节
 */
function shifouYouQuan(juese, huanjieBianma) {
    if (!juesePeizhi[juese]) {
        return false;
    }
    const huanjie = huanjieZiDian[huanjieBianma];
    if (!huanjie) {
        return false;
    }
    return huanjie.juese === '*' || huanjie.juese === juese;
}

/**
 * 取环节中文名，找不到时回退为编码本身
 */
function quHuanjieMingcheng(huanjieBianma) {
    return huanjieZiDian[huanjieBianma]?.mingcheng || huanjieBianma || '未知环节';
}

/**
 * 按顺序返回正常流转的 6 个环节（不含单证存证）
 */
function quLiuchengHuanjie() {
    return Object.keys(huanjieZiDian)
        .filter((bianma) => huanjieZiDian[bianma].shunxu < 99)
        .sort((a, b) => huanjieZiDian[a].shunxu - huanjieZiDian[b].shunxu)
        .map((bianma) => ({
            bianma,
            mingcheng: huanjieZiDian[bianma].mingcheng,
            juese: huanjieZiDian[bianma].juese,
            shunxu: huanjieZiDian[bianma].shunxu
        }));
}

module.exports = {
    huanjieZiDian,
    juesePeizhi,
    quYunxuHuanjie,
    shifouYouQuan,
    quHuanjieMingcheng,
    quLiuchengHuanjie
};
