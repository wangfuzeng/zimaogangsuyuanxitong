/**
 * 演示数据生成脚本
 * 运行前请启动 3 个链节点 + 业务后端，然后：node ./shengchengYanshiShuju.js
 *
 * 生成 4 个处于不同流转阶段的跨境商品、若干条签名凭证与 3 份单证，
 * 用于答辩演示和截图，避免手动录入。
 */
const fs = require('fs');
const path = require('path');

const JICHU = process.env.JICHU || 'http://127.0.0.1:4000';

async function qingqiu(lujing, xuanxiang = {}) {
    const xiangying = await fetch(`${JICHU}${lujing}`, {
        method: xuanxiang.method || 'GET',
        headers: xuanxiang.body ? { 'Content-Type': 'application/json' } : undefined,
        body: xuanxiang.body ? JSON.stringify(xuanxiang.body) : undefined
    });
    const wenben = await xiangying.text();
    let jieguo = null;
    try {
        jieguo = wenben ? JSON.parse(wenben) : null;
    } catch (err) {
        jieguo = { raw: wenben };
    }
    if (!xiangying.ok) {
        throw new Error(jieguo?.error || `请求失败 ${xiangying.status}`);
    }
    return jieguo;
}

const shangpinQingdan = [
    {
        shangpin: {
            mingcheng: '澳洲进口成人奶粉',
            pinpai: 'NaturGold',
            guige: '900g/罐 × 6',
            pici: 'AU20261101',
            yuanchandi: '澳大利亚',
            fenlei: '进口乳制品',
            chuangjianJuese: 'gongyingshang',
            beizhu: '整柜 1200 箱，冷链运输'
        },
        liucheng: [
            { huanjie: 'chuchang_beian', juese: 'gongyingshang', didian: '澳大利亚墨尔本 NaturGold 工厂', beizhu: '出厂检验合格，批次质检报告 QI-2026-1101' },
            { huanjie: 'zhuangchuan_qiyun', juese: 'gongyingshang', didian: '墨尔本港 3 号泊位', beizhu: '集装箱号 MSKU7742913，海运提单已签发' },
            { huanjie: 'daogang_ruqu', juese: 'wuliu', didian: '海口洋浦港国际集装箱码头', beizhu: '到港时间 05:40，铅封完好' },
            { huanjie: 'baoshui_ruku', juese: 'wuliu', didian: '海口综保区保税仓 A 区 12 号库位', beizhu: '恒温 18℃ 入库，库存 1200 箱' },
            { huanjie: 'haiguan_chayan', juese: 'haiguan', didian: '海口综保区查验场 2 号台', beizhu: '抽样 5 箱，标签、生产日期核验通过' },
            { huanjie: 'haiguan_fangxing', juese: 'haiguan', didian: '海口综保区海关业务窗口', beizhu: '报关单 4601202611000123，准予放行' }
        ]
    },
    {
        shangpin: {
            mingcheng: '新西兰麦卢卡蜂蜜',
            pinpai: 'ManukaPure',
            guige: '250g/瓶 × 12',
            pici: 'NZ20261028',
            yuanchandi: '新西兰',
            fenlei: '进口食品',
            chuangjianJuese: 'gongyingshang',
            beizhu: 'UMF 10+，需恒温避光'
        },
        liucheng: [
            { huanjie: 'chuchang_beian', juese: 'gongyingshang', didian: '新西兰奥克兰 ManukaPure 工厂', beizhu: '蜂产品溯源编号 NZ-MP-2026-0891' },
            { huanjie: 'zhuangchuan_qiyun', juese: 'gongyingshang', didian: '奥克兰港 1 号泊位', beizhu: '冷藏集装箱 AQUA9912，温度记录已存证' },
            { huanjie: 'daogang_ruqu', juese: 'wuliu', didian: '海口洋浦港国际集装箱码头', beizhu: '到港时间 06:15，箱体无破损' },
            { huanjie: 'baoshui_ruku', juese: 'wuliu', didian: '海口综保区保税仓 B 区 5 号库位', beizhu: '入库 480 箱，温湿度符合要求' }
        ]
    },
    {
        shangpin: {
            mingcheng: '法国波尔多干红葡萄酒',
            pinpai: 'Château Lumière',
            guige: '750ml/瓶 × 6',
            pici: 'FR20260915',
            yuanchandi: '法国',
            fenlei: '进口酒类',
            chuangjianJuese: 'gongyingshang',
            beizhu: 'AOC 认证，酒精度 13.5%'
        },
        liucheng: [
            { huanjie: 'chuchang_beian', juese: 'gongyingshang', didian: '法国波尔多酒庄灌装线', beizhu: '灌装批次 FR-BX-2026-0915' },
            { huanjie: 'zhuangchuan_qiyun', juese: 'gongyingshang', didian: '勒阿弗尔港', beizhu: '恒温集装箱 18℃，已装船起运' }
        ]
    },
    {
        shangpin: {
            mingcheng: '日本进口婴幼儿纸尿裤',
            pinpai: 'MamCare',
            guige: 'L 码 54 片/包',
            pici: 'JP20261120',
            yuanchandi: '日本',
            fenlei: '进口母婴用品',
            chuangjianJuese: 'wuliu',
            beizhu: '新到港商品，尚未开始备案'
        },
        liucheng: []
    }
];

// 单证：与商品绑定，先上传算哈希，再上链存证
const danzhengQingdan = [
    { suoyin: 0, mingcheng: '原产地证明', juese: 'gongyingshang', didian: '澳大利亚墨尔本商会', neirong: 'CERTIFICATE OF ORIGIN\n商品：澳洲进口成人奶粉\n批次：AU20261101\n原产地：澳大利亚 维多利亚州' },
    { suoyin: 0, mingcheng: '入境货物检验检疫证明', juese: 'haiguan', didian: '海口综保区海关业务窗口', neirong: '入境货物检验检疫证明\n编号：CIQ-HK-2026-110233\n结论：经检验检疫合格，准予销售使用' },
    { suoyin: 1, mingcheng: '卫生证书', juese: 'haiguan', didian: '海口综保区海关业务窗口', neirong: '卫生证书\n商品：新西兰麦卢卡蜂蜜\n结论：符合我国食品安全国家标准' }
];

async function chuangjianShangpin() {
    const jieguo = [];
    for (const xiang of shangpinQingdan) {
        const shangpin = await qingqiu('/api/shangpin', { method: 'POST', body: xiang.shangpin });
        console.log(`建档：${shangpin.mingcheng} → ${shangpin.suyuanMa}`);
        jieguo.push(shangpin);
    }
    return jieguo;
}

async function shangLianLiuCheng(shangpinLiebiao) {
    for (let i = 0; i < shangpinQingdan.length; i++) {
        const suyuanMa = shangpinLiebiao[i].suyuanMa;
        for (const huanjie of shangpinQingdan[i].liucheng) {
            const jieguo = await qingqiu('/api/suyuan/shanglian', {
                method: 'POST',
                body: { suyuanMa, ...huanjie }
            });
            console.log(`  上链 ${huanjie.huanjie} → 区块 #${jieguo.qukuai.index}`);
        }
    }
}

async function shangchuanDanzheng(shangpinLiebiao) {
    const mulu = path.join(__dirname, 'data', 'yanshi-danzheng');
    if (!fs.existsSync(mulu)) {
        fs.mkdirSync(mulu, { recursive: true });
    }

    for (const danzheng of danzhengQingdan) {
        const suyuanMa = shangpinLiebiao[danzheng.suoyin].suyuanMa;
        const wenjianMing = `${danzheng.mingcheng}.txt`;
        const wenjianLujing = path.join(mulu, wenjianMing);
        fs.writeFileSync(wenjianLujing, danzheng.neirong, 'utf8');

        const biaodan = new FormData();
        biaodan.append('wenjian', new Blob([fs.readFileSync(wenjianLujing)]), wenjianMing);
        biaodan.append('suyuanMa', suyuanMa);
        biaodan.append('mingcheng', danzheng.mingcheng);
        biaodan.append('juese', danzheng.juese);

        const shangchuanXiangying = await fetch(`${JICHU}/api/danzheng/shangchuan`, { method: 'POST', body: biaodan });
        const shangchuan = await shangchuanXiangying.json();
        if (!shangchuanXiangying.ok) {
            throw new Error(shangchuan?.error || '单证上传失败');
        }

        const cunzheng = await qingqiu('/api/danzheng/cunzheng', {
            method: 'POST',
            body: { danzhengId: shangchuan.danzhengId, juese: danzheng.juese, didian: danzheng.didian }
        });
        console.log(`单证存证：${danzheng.mingcheng} → 区块 #${cunzheng.qukuai.index}`);
    }
}

async function zhixing() {
    console.log('开始生成演示数据…\n');
    const shangpinLiebiao = await chuangjianShangpin();
    console.log('\n开始写入流转凭证…');
    await shangLianLiuCheng(shangpinLiebiao);
    console.log('\n开始上传并存证单证…');
    await shangchuanDanzheng(shangpinLiebiao);

    const gaishu = await qingqiu('/api/xitong/gaishu');
    console.log('\n================ 演示数据就绪 ================');
    console.log(
        `商品 ${gaishu.zhibiao.shangpinShu} 件｜凭证 ${gaishu.zhibiao.shangLianShijianShu} 条｜区块高度 ${gaishu.zhibiao.pingjunKuaiGao}｜单证 ${gaishu.zhibiao.danzhengShu} 份`
    );
    console.log('可以打开 http://127.0.0.1:5173 查看前端（或 http://127.0.0.1:4000 直接访问已构建版本）');
}

zhixing().catch((err) => {
    console.log('生成失败：', err.message);
});
