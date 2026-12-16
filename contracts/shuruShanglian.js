/**
 * 链端最小上链工具（命令行交互）
 *
 * 用途：在「还没有业务后端」的第一阶段，直接通过节点 HTTP API 把一条溯源事件写进链，
 *       用来验证：三节点是否联通、挖矿是否正常、广播是否生效、账本是否落盘。
 *
 * 注意：业务后端首次启动后会生成机构密钥并写入 contracts/keys/gongyaoBaimingdan.json，
 *       此后链端会强制校验 Ed25519 签名（见 qianmingJiaoyan.js），本工具发出的事件不带签名，
 *       会被链端以 403 拒绝。这是刻意设计的「防绕过」策略：
 *       正式业务上链请走 backend 后端接口，或直接使用前端页面。
 */
const readline = require('readline/promises');
const fs = require('fs');
const path = require('path');
const { stdin: input, stdout: output } = require('process');

// 3 个自贸港角色节点配置
const jiedianPeizhi = {
    1: {
        juese: 'gongyingshang',
        mingcheng: '海外供应商',
        apiDizhi: 'http://127.0.0.1:3001',
        morenHuanjie: 'chuchang_beian',
        huanjieMingcheng: '出厂备案',
        morenDidian: '澳大利亚墨尔本生产基地'
    },
    2: {
        juese: 'wuliu',
        mingcheng: '保税物流仓',
        apiDizhi: 'http://127.0.0.1:3002',
        morenHuanjie: 'baoshui_ruku',
        huanjieMingcheng: '保税入库',
        morenDidian: '海口综保区保税仓 A 区'
    },
    3: {
        juese: 'haiguan',
        mingcheng: '自贸港海关',
        apiDizhi: 'http://127.0.0.1:3003',
        morenHuanjie: 'haiguan_fangxing',
        huanjieMingcheng: '海关放行',
        morenDidian: '海口综合保税区查验场'
    }
};

const baimingdanWenjian = path.join(__dirname, 'keys', 'gongyaoBaimingdan.json');

/**
 * 询问单个字段输入，直接回车则使用默认值
 */
async function xunwenZiduan(duihua, tishiWenben, morenZhi) {
    const shuruNeirong = await duihua.question(`${tishiWenben} (默认 ${morenZhi}): `);
    return shuruNeirong.trim() || morenZhi;
}

/**
 * 让用户选择本次要操作的目标节点
 */
async function xuanzeJiedian(duihua) {
    console.log('\n---------- 请选择目标节点 ----------');
    console.log('[1] gongyingshang（海外供应商 - 3001）');
    console.log('[2] wuliu（保税物流仓 - 3002）');
    console.log('[3] haiguan（自贸港海关 - 3003）');

    const bianhao = (await duihua.question('请输入节点编号 (默认 1): ')).trim() || '1';
    const xuanzhongJiedian = jiedianPeizhi[bianhao];
    if (!xuanzhongJiedian) {
        console.log('=-=-=-=-=-=', '无效的节点编号，请重新输入');
        return null;
    }
    return xuanzhongJiedian;
}

/**
 * 问答式录入一条溯源信息并发送到对应节点挖矿上链
 */
async function luruSuyuanShanglian(duihua) {
    const mubiaoJiedian = await xuanzeJiedian(duihua);
    if (!mubiaoJiedian) {
        return;
    }

    const suyuanMa = await xunwenZiduan(duihua, '请输入溯源码 suyuanMa', 'FTP-2026-0001');
    const shangpinMingcheng = await xunwenZiduan(duihua, '请输入商品名称 shangpinMingcheng', '澳洲进口成人奶粉');
    const huanjie = await xunwenZiduan(duihua, '请输入流转环节 huanjie', mubiaoJiedian.morenHuanjie);
    const huanjieMingcheng = await xunwenZiduan(duihua, '请输入环节名称 huanjieMingcheng', mubiaoJiedian.huanjieMingcheng);
    const didian = await xunwenZiduan(duihua, '请输入操作地点 didian', mubiaoJiedian.morenDidian);

    const suyuanShijian = {
        shijianBianhao: `EVT-${Date.now()}`,
        suyuanMa,
        shangpinBianma: '',
        shangpinMingcheng,
        huanjie,
        huanjieMingcheng,
        caozuoJuese: mubiaoJiedian.juese,
        didian,
        danzhengMingcheng: '',
        danzhengHash: '',
        beizhu: '链端命令行工具录入',
        shijianchuo: Date.now()
    };

    console.log('\n+-+-+-+-+-+', `即将发送到 ${mubiaoJiedian.apiDizhi}/mineBlock 的数据：`);
    console.log(JSON.stringify({ data: suyuanShijian }, null, 2));

    const queren = (await duihua.question('\n确认提交上链吗？(Y/n，默认 Y): ')).trim().toLowerCase();
    if (queren === 'n' || queren === 'no') {
        console.log('----------', '已取消本次提交');
        return;
    }

    try {
        const xiangying = await fetch(`${mubiaoJiedian.apiDizhi}/mineBlock`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ data: suyuanShijian })
        });
        const jieguo = await xiangying.json();

        if (!xiangying.ok) {
            console.log('=-=-=-=-=-=', '上链失败:', jieguo.error || xiangying.status);
            return;
        }

        console.log('+++++++++++', `上链成功！区块 #${jieguo.index}，hash: ${jieguo.hash}`);
    } catch (err) {
        console.log('=-=-=-=-=-=', `请求 ${mubiaoJiedian.apiDizhi} 失败，请先确认对应节点终端已启动:`, err.message);
    }
}

/**
 * 汇总查看 3 个节点的在线状态、区块高度与校验结果
 */
async function chakanQuanwangZhuangtai() {
    console.log('\n*-*-*-*------****----- 3 个港口节点状态巡检 -----');
    const jiedianLiebiao = Object.values(jiedianPeizhi);

    for (let i = 0; i < jiedianLiebiao.length; i++) {
        const jiedian = jiedianLiebiao[i];
        try {
            const xiangying = await fetch(`${jiedian.apiDizhi}/nodeinfo`);
            const xinxi = await xiangying.json();
            const zhuangtaiWenben = xinxi.valid ? '正常' : '校验异常(可能被篡改)';
            console.log(
                `[${xinxi.jiedianId}｜${jiedian.mingcheng}] 在线 | 块高: ${xinxi.blockCount} | 邻居数: ${xinxi.peerCount} | 状态: ${zhuangtaiWenben} | 最新哈希: ${xinxi.latestHash}`
            );
        } catch (err) {
            console.log(`[${jiedian.mingcheng} - ${jiedian.apiDizhi}] 离线（无法连接）`);
        }
    }
}

/**
 * 手动触发指定节点向邻居同步恢复
 */
async function chufaJiedianTongbu(duihua) {
    const mubiaoJiedian = await xuanzeJiedian(duihua);
    if (!mubiaoJiedian) {
        return;
    }

    try {
        const xiangying = await fetch(`${mubiaoJiedian.apiDizhi}/sync`, { method: 'POST' });
        const jieguo = await xiangying.json();
        if (!xiangying.ok) {
            console.log('=-=-=-=-=-=', '触发同步失败:', jieguo.error || xiangying.status);
            return;
        }
        console.log('+++++++++++', `${mubiaoJiedian.juese}: ${jieguo.message}`);
    } catch (err) {
        console.log('=-=-=-=-=-=', `请求 ${mubiaoJiedian.apiDizhi} 失败:`, err.message);
    }
}

/**
 * 交互主菜单循环
 */
async function zhuxunhuan() {
    const duihua = readline.createInterface({ input, output });
    console.log('+-+-+-+-+-+-+-+-+', '自贸港溯源链交互录入工具已启动');
    console.log('=-=-=-=-=-=', '提示：本工具用于链端独立验证，不带数字签名；业务正式上链请使用 backend 后端。');

    if (fs.existsSync(baimingdanWenjian)) {
        console.log(
            '=-=-=-=-=-=',
            '检测到机构公钥白名单已初始化，链端将强制验签，本工具提交会被拒绝（这是设计上的防绕过策略）。'
        );
    }

    try {
        while (true) {
            console.log('\n==============================');
            console.log('[1] 录入溯源信息并挖矿上链');
            console.log('[2] 查看 3 个节点状态与校验结果');
            console.log('[3] 触发指定节点同步恢复 (/sync)');
            console.log('[0] 退出');

            const xuanxiang = (await duihua.question('请选择操作 (默认 1): ')).trim() || '1';

            if (xuanxiang === '1') {
                await luruSuyuanShanglian(duihua);
            } else if (xuanxiang === '2') {
                await chakanQuanwangZhuangtai();
            } else if (xuanxiang === '3') {
                await chufaJiedianTongbu(duihua);
            } else if (xuanxiang === '0') {
                console.log('----------', '已退出交互录入工具');
                break;
            } else {
                console.log('=-=-=-=-=-=', '无效菜单编号，请重新选择');
            }
        }
    } finally {
        duihua.close();
    }
}

zhuxunhuan().catch((err) => {
    console.log('=-=-=-=-=-=', '交互工具运行异常:', err.message);
});
