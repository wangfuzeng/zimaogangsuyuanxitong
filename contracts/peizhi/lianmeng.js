/**
 * 联盟链成员配置
 * 联盟链与公有链的最大区别：节点必须经过联盟授权才能接入
 * 三个业务方各运行一个节点，三个节点共同维护同一份跨境商品溯源账本
 */
const lianmeng = {
    mingcheng: '海南自贸港跨境商品溯源存证联盟链',
    banben: '1.0.0',
    // 联盟成员：角色、节点身份、P2P 端口、业务 API 端口
    chengyuan: [
        {
            juese: 'gongyingshang',
            jiedianId: 'NODE-GYS-01',
            mingcheng: '海外供应商节点',
            qiye: '澳大利亚 NaturGold 乳业有限公司',
            p2pDuankou: 2727,
            apiDuankou: 3001
        },
        {
            juese: 'wuliu',
            jiedianId: 'NODE-LOG-02',
            mingcheng: '保税物流仓节点',
            qiye: '海口综保区国际物流有限公司',
            p2pDuankou: 2728,
            apiDuankou: 3002
        },
        {
            juese: 'haiguan',
            jiedianId: 'NODE-CUS-03',
            mingcheng: '自贸港海关节点',
            qiye: '海口海关驻综保区办事处',
            p2pDuankou: 2729,
            apiDuankou: 3003
        }
    ]
};

// 联盟授权 P2P 端口白名单（准入控制用）
lianmeng.yunxuP2pDuankou = lianmeng.chengyuan.map((xiang) => xiang.p2pDuankou);

/**
 * 按角色查找联盟成员
 */
lianmeng.quChengyuan = function (juese) {
    return lianmeng.chengyuan.find((xiang) => xiang.juese === juese) || null;
};

module.exports = lianmeng;
