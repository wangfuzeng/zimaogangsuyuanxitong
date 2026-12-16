const { quLiuchengHuanjie, quHuanjieMingcheng, huanjieZiDian } = require('../peizhi/juesePeizhi.js');

/**
 * 溯源业务公共逻辑：从链上事件推导「流转进度」「当前状态」
 */

const liuchengHuanjie = quLiuchengHuanjie();

/**
 * 生成事件编号，例如 EVT-20261126-000123
 */
function shengchengShijianBianhao() {
    const xianzai = new Date();
    const riqi = `${xianzai.getFullYear()}${String(xianzai.getMonth() + 1).padStart(2, '0')}${String(
        xianzai.getDate()
    ).padStart(2, '0')}`;
    return `EVT-${riqi}-${String(Date.now()).slice(-6)}`;
}

/**
 * 过滤出某个溯源码的链上事件，并按环节顺序 + 时间排序
 */
function quSuyuanShijian(suyuanMa, shijianLiebiao) {
    return shijianLiebiao
        .filter((xiang) => xiang.suyuanMa === suyuanMa)
        .sort((a, b) => {
            const xunxuA = huanjieZiDian[a.huanjie]?.shunxu ?? 98;
            const xunxuB = huanjieZiDian[b.huanjie]?.shunxu ?? 98;
            if (xunxuA !== xunxuB) {
                return xunxuA - xunxuB;
            }
            return (a.shijianchuo || 0) - (b.shijianchuo || 0);
        })
        .map((xiang) => ({
            ...xiang,
            huanjieMingcheng: xiang.huanjieMingcheng || quHuanjieMingcheng(xiang.huanjie),
            gongyingshangQueren: Boolean(xiang.qianming)
        }));
}

/**
 * 计算流转进度
 */
function jisuanJindu(suyuanMa, shijianLiebiao) {
    const suyuanShijian = quSuyuanShijian(suyuanMa, shijianLiebiao);
    const wanchengHuanjie = new Set(suyuanShijian.map((xiang) => xiang.huanjie));
    const liuchengWancheng = liuchengHuanjie.filter((huanjie) => wanchengHuanjie.has(huanjie.bianma));
    const xiayigeHuanjie = liuchengHuanjie.find((huanjie) => !wanchengHuanjie.has(huanjie.bianma)) || null;

    let zhuangtai = '待备案';
    if (liuchengWancheng.length > 0 && liuchengWancheng.length < liuchengHuanjie.length) {
        zhuangtai = '运输流转中';
    }
    if (liuchengWancheng.length === liuchengHuanjie.length) {
        zhuangtai = '已通关放行';
    }

    const jinduXiang = liuchengHuanjie.map((huanjie) => ({
        ...huanjie,
        wancheng: wanchengHuanjie.has(huanjie.bianma),
        shijian: suyuanShijian.find((xiang) => xiang.huanjie === huanjie.bianma) || null
    }));

    return {
        zhuangtai,
        wanchengShu: liuchengWancheng.length,
        zongShu: liuchengHuanjie.length,
        baiFenBi: Math.round((liuchengWancheng.length / liuchengHuanjie.length) * 100),
        dangqianHuanjie: liuchengWancheng.length ? liuchengWancheng[liuchengWancheng.length - 1] : null,
        xiayigeHuanjie,
        huanjieXiang: jinduXiang,
        shijianShu: suyuanShijian.length,
        danzhengShu: suyuanShijian.filter((xiang) => xiang.huanjie === 'danzheng_cunzheng').length
    };
}

module.exports = {
    liuchengHuanjie,
    shengchengShijianBianhao,
    quSuyuanShijian,
    jisuanJindu
};
