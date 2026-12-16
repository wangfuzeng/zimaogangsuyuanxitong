const fs = require('fs');
const path = require('path');

/**
 * 业务本地存储
 *
 * 为什么要「链上 + 链下」两套数据？
 * - 链上只放「不可篡改的凭证」：谁、在什么时候、对哪个溯源码、做了什么环节、单证哈希是多少
 * - 链下放「业务档案」：商品图片、规格、单证原始文件等大体积、可变更的数据
 * 这样既能保证关键事实不可篡改，又不会把区块链撑爆（这也是真实溯源系统的通用做法）
 */

const shujuMuLu = path.join(__dirname, '..', 'data');
const danzhengMuLu = path.join(shujuMuLu, 'danzheng');
const shangpinWenjian = path.join(shujuMuLu, 'shangpin.json');
const danzhengWenjian = path.join(shujuMuLu, 'danzheng.json');

function querenMuLu() {
    [shujuMuLu, danzhengMuLu].forEach((mulu) => {
        if (!fs.existsSync(mulu)) {
            fs.mkdirSync(mulu, { recursive: true });
        }
    });
}

function duquJSON(wenjian, morenZhi) {
    querenMuLu();
    if (!fs.existsSync(wenjian)) {
        return morenZhi;
    }
    try {
        const wenben = fs.readFileSync(wenjian, 'utf8');
        if (!wenben.trim()) {
            return morenZhi;
        }
        return JSON.parse(wenben);
    } catch (err) {
        console.log('=-=-=-=-=-=', `读取 ${path.basename(wenjian)} 失败:`, err.message);
        return morenZhi;
    }
}

function baocunJSON(wenjian, shuju) {
    querenMuLu();
    fs.writeFileSync(wenjian, JSON.stringify(shuju, null, 2), 'utf8');
}

function quRiQiBianma() {
    const xianzai = new Date();
    const nian = xianzai.getFullYear();
    const yue = String(xianzai.getMonth() + 1).padStart(2, '0');
    const ri = String(xianzai.getDate()).padStart(2, '0');
    return `${nian}${yue}${ri}`;
}

/**
 * 生成商品编码，例如 SP-20261126-0007
 */
function shengchengShangpinBianma() {
    const shangpinLiebiao = lieBiaoShangpin();
    const riqi = quRiQiBianma();
    const jintianShuliang = shangpinLiebiao.filter((xiang) => xiang.shangpinBianma.includes(riqi)).length;
    return `SP-${riqi}-${String(jintianShuliang + 1).padStart(4, '0')}`;
}

/**
 * 生成溯源码，例如 FTP-20261126-0007
 */
function shengchengSuyuanMa() {
    const shangpinLiebiao = lieBiaoShangpin();
    const riqi = quRiQiBianma();
    const jintianShuliang = shangpinLiebiao.filter((xiang) => xiang.suyuanMa.includes(riqi)).length;
    return `FTP-${riqi}-${String(jintianShuliang + 1).padStart(4, '0')}`;
}

/* ------------------------------ 商品档案 ------------------------------ */

function lieBiaoShangpin() {
    const liebiao = duquJSON(shangpinWenjian, []);
    return Array.isArray(liebiao) ? liebiao : [];
}

function chaZhaoShangpin(suyuanMa) {
    return lieBiaoShangpin().find((xiang) => xiang.suyuanMa === suyuanMa) || null;
}

function baocunShangpin(shangpin) {
    const liebiao = lieBiaoShangpin();
    const suoyin = liebiao.findIndex((xiang) => xiang.suyuanMa === shangpin.suyuanMa);
    if (suoyin >= 0) {
        liebiao[suoyin] = { ...liebiao[suoyin], ...shangpin };
    } else {
        liebiao.push(shangpin);
    }
    baocunJSON(shangpinWenjian, liebiao);
    return shangpin;
}

/* ------------------------------ 单证记录 ------------------------------ */

function lieBiaoDanzheng() {
    const liebiao = duquJSON(danzhengWenjian, []);
    return Array.isArray(liebiao) ? liebiao : [];
}

function chaZhaoDanzheng(danzhengId) {
    return lieBiaoDanzheng().find((xiang) => xiang.danzhengId === danzhengId) || null;
}

function baocunDanzheng(danzheng) {
    const liebiao = lieBiaoDanzheng();
    const suoyin = liebiao.findIndex((xiang) => xiang.danzhengId === danzheng.danzhengId);
    if (suoyin >= 0) {
        liebiao[suoyin] = { ...liebiao[suoyin], ...danzheng };
    } else {
        liebiao.unshift(danzheng);
    }
    baocunJSON(danzhengWenjian, liebiao);
    return danzheng;
}

function shengchengDanzhengId() {
    return `DZ-${Date.now()}-${Math.floor(Math.random() * 900 + 100)}`;
}

module.exports = {
    shujuMuLu,
    danzhengMuLu,
    shengchengShangpinBianma,
    shengchengSuyuanMa,
    lieBiaoShangpin,
    chaZhaoShangpin,
    baocunShangpin,
    lieBiaoDanzheng,
    chaZhaoDanzheng,
    baocunDanzheng,
    shengchengDanzhengId,
    duquJSON,
    baocunJSON
};
