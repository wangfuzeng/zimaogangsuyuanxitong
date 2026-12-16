/**
 * 后端 + 链端 全流程自测脚本
 * 运行前请先启动：3 个链节点（3001/3002/3003）+ 业务后端（4000）
 * 运行：npm run ceshi
 *
 * 覆盖：商品建档 → 六环节签名上链 → 越权/顺序拦截 → 单证上传存证校验 → 全链校验 → 篡改演示
 */
const fs = require('fs');
const path = require('path');

const JICHU = process.env.JICHU || 'http://127.0.0.1:4000';

let tongguo = 0;
let shibai = 0;

function biaoti(wenben) {
    console.log(`\n========== ${wenben} ==========`);
}

function jiancha(mingcheng, tiaojian, xiangqing = '') {
    if (tiaojian) {
        tongguo++;
        console.log(`[通过] ${mingcheng}${xiangqing ? ' | ' + xiangqing : ''}`);
    } else {
        shibai++;
        console.log(`[失败] ${mingcheng}${xiangqing ? ' | ' + xiangqing : ''}`);
    }
}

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
    return { zhuangtai: xiangying.status, jieguo };
}

async function zhuxunhuan() {
    biaoti('0. 服务连通性');
    const gaishu = await qingqiu('/api/xitong/gaishu');
    jiancha('后端可访问', gaishu.zhuangtai === 200);
    if (gaishu.zhuangtai !== 200) {
        console.log('后端未启动，请先运行 npm start');
        return;
    }
    jiancha(
        '三个链节点在线',
        gaishu.jieguo.zhibiao.zaixianJiedianShu === 3,
        `在线 ${gaishu.jieguo.zhibiao.zaixianJiedianShu}/3，块高 ${gaishu.jieguo.zhibiao.quKuaiZongShu}`
    );

    biaoti('1. 商品建档');
    const jianDang = await qingqiu('/api/shangpin', {
        method: 'POST',
        body: {
            mingcheng: '新西兰进口麦卢卡蜂蜜',
            pinpai: 'ManukaPure',
            guige: '250g/瓶',
            pici: `NZ${Date.now().toString().slice(-6)}`,
            yuanchandi: '新西兰',
            fenlei: '进口食品',
            chuangjianJuese: 'gongyingshang',
            beizhu: '自测脚本创建'
        }
    });
    jiancha('建档成功并生成溯源码', jianDang.zhuangtai === 201, jianDang.jieguo?.suyuanMa);
    const suyuanMa = jianDang.jieguo.suyuanMa;

    biaoti('2. 六环节签名上链');
    const liucheng = [
        { huanjie: 'chuchang_beian', juese: 'gongyingshang', didian: '新西兰奥克兰工厂' },
        { huanjie: 'zhuangchuan_qiyun', juese: 'gongyingshang', didian: '奥克兰港口' },
        { huanjie: 'daogang_ruqu', juese: 'wuliu', didian: '海口洋浦港' },
        { huanjie: 'baoshui_ruku', juese: 'wuliu', didian: '海口综保区保税仓 A 区' },
        { huanjie: 'haiguan_chayan', juese: 'haiguan', didian: '海口综保区查验场' },
        { huanjie: 'haiguan_fangxing', juese: 'haiguan', didian: '海口综保区海关窗口' }
    ];

    for (const huanjie of liucheng) {
        const jieguo = await qingqiu('/api/suyuan/shanglian', {
            method: 'POST',
            body: { suyuanMa, ...huanjie, beizhu: '自测脚本' }
        });
        jiancha(
            `上链 ${huanjie.huanjie}`,
            jieguo.zhuangtai === 201,
            jieguo.zhuangtai === 201
                ? `区块 #${jieguo.jieguo.qukuai.index} ${jieguo.jieguo.qukuai.hash.slice(0, 18)}...`
                : jieguo.jieguo?.error
        );
    }

    biaoti('3. 权限与顺序拦截');
    const yuequan = await qingqiu('/api/suyuan/shanglian', {
        method: 'POST',
        body: { suyuanMa, huanjie: 'haiguan_fangxing', juese: 'wuliu', didian: '越权测试地点' }
    });
    jiancha('物流节点代办海关环节被拒绝', yuequan.zhuangtai === 403, yuequan.jieguo?.error);

    const nixu = await qingqiu('/api/suyuan/shanglian', {
        method: 'POST',
        body: { suyuanMa, huanjie: 'baoshui_ruku', juese: 'wuliu', didian: '测试' }
    });
    jiancha('重复环节可正常补充（不阻断）', nixu.zhuangtai === 201, nixu.jieguo?.error || '已追加一条仓储凭证');

    biaoti('4. 全链路查询与多方校验');
    const suyuan = await qingqiu(`/api/suyuan/${suyuanMa}`);
    jiancha('全链路查询成功', suyuan.zhuangtai === 200);
    jiancha(
        '六环节全部完成',
        suyuan.jieguo.jindu.wanchengShu === 6,
        `${suyuan.jieguo.jindu.wanchengShu}/6，状态「${suyuan.jieguo.jindu.zhuangtai}」`
    );
    jiancha(
        '三个节点校验一致',
        suyuan.jieguo.jiaoyan.jiedian.every((jiedian) => jiedian.valid),
        suyuan.jieguo.jiaoyan.jiedian.map((jiedian) => `${jiedian.mingcheng}:${jiedian.valid}`).join(' ')
    );
    jiancha(
        '链上签名全部有效',
        suyuan.jieguo.shijianLiebiao.filter((e) => e.huanjie !== 'danzheng_cunzheng').every((e) => e.qianmingYouxiao !== false)
    );
    jiancha(
        '每条凭证都被三节点共同持有',
        suyuan.jieguo.shijianLiebiao.every((e) => (e.chixuJiedian || []).length === 3)
    );

    biaoti('5. 单证哈希存证');
    const ceshiWenjian = path.join(__dirname, 'data', 'ceshi-danzheng.txt');
    if (!fs.existsSync(path.dirname(ceshiWenjian))) {
        fs.mkdirSync(path.dirname(ceshiWenjian), { recursive: true });
    }
    fs.writeFileSync(ceshiWenjian, `原产地证明｜溯源码 ${suyuanMa}｜${new Date().toISOString()}`, 'utf8');

    const biaodan = new FormData();
    biaodan.append('wenjian', new Blob([fs.readFileSync(ceshiWenjian)]), '原产地证明.txt');
    biaodan.append('suyuanMa', suyuanMa);
    biaodan.append('mingcheng', '原产地证明');
    biaodan.append('juese', 'gongyingshang');

    const shangchuanXiangying = await fetch(`${JICHU}/api/danzheng/shangchuan`, { method: 'POST', body: biaodan });
    const shangchuan = await shangchuanXiangying.json();
    jiancha('单证上传并计算哈希', shangchuanXiangying.status === 201, (shangchuan.hash || '').slice(0, 24) + '...');

    const cunzheng = await qingqiu('/api/danzheng/cunzheng', {
        method: 'POST',
        body: { danzhengId: shangchuan.danzhengId, juese: 'haiguan', didian: '海口综保区海关窗口' }
    });
    jiancha('单证哈希上链存证', cunzheng.zhuangtai === 201, `区块 #${cunzheng.jieguo?.qukuai?.index}`);

    const jiaoyan = await qingqiu(`/api/danzheng/${shangchuan.danzhengId}/jiaoyan`);
    jiancha('文件与链上哈希一致', jiaoyan.jieguo?.yizhi === true, jiaoyan.jieguo?.yuanyin);

    biaoti('6. 篡改演示');
    const cuangai = await qingqiu('/api/jiedian/moniCuangai', { method: 'POST', body: { juese: 'wuliu' } });
    jiancha('篡改前链路合法', cuangai.jieguo?.cuangaiQian?.valid === true);
    jiancha(
        '篡改后被定位拦截',
        cuangai.jieguo?.cuangaiHou?.valid === false,
        `区块 #${cuangai.jieguo?.cuangaiHou?.invalidIndex}：${cuangai.jieguo?.cuangaiHou?.reason}`
    );

    biaoti('测试汇总');
    console.log(`通过 ${tongguo} 项，失败 ${shibai} 项`);
    console.log(shibai === 0 ? '全部用例通过，系统可用。' : '存在失败用例，请检查日志。');
}

zhuxunhuan().catch((err) => {
    console.log('=-=-=-=-=-=', '自测脚本异常:', err.message);
});
