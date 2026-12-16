#!/usr/bin/env node
/**
 * 自贸港跨境商品溯源与存证系统 · 一键启动
 *
 * 双击根目录的「启动系统.bat」等同执行本脚本。它按顺序完成：
 *   1. 检查三处依赖，缺了就自动 npm install
 *   2. 检查前端是否已构建，没构建就 npm run build
 *   3. 检查 3001/3002/3003/4000 四个端口是否被占用
 *   4. 拉起三个联盟节点与业务后端，输出带角色前缀的日志
 *   5. 轮询后端健康检查，就绪后打印访问地址并打开浏览器
 *
 * 参数：--no-open  不自动打开浏览器
 */
const { spawn, spawnSync } = require('child_process');
const path = require('path');
const fs = require('fs');
const net = require('net');
const http = require('http');

const GEN = __dirname;
const ZIDING = '\x1b[36m';
const LVSE = '\x1b[32m';
const HONG = '\x1b[31m';
const HUANG = '\x1b[33m';
const HUI = '\x1b[90m';
const CHONGZHI = '\x1b[0m';

const shifouZidongDakai = !process.argv.includes('--no-open');

function biaoti(wenben) {
    console.log(`\n${ZIDING}================ ${wenben} ================${CHONGZHI}\n`);
}

function buzou(wenben) {
    console.log(`${ZIDING}▶${CHONGZHI} ${wenben}`);
}

function cuowu(wenben) {
    console.log(`${HONG}✗${CHONGZHI} ${wenben}`);
}

function chenggong(wenben) {
    console.log(`${LVSE}✓${CHONGZHI} ${wenben}`);
}

/* ---------------- 1. 依赖检查 ---------------- */

const YILAI_MULU = [
    { mingcheng: '区块链端 contracts', mulu: path.join(GEN, 'contracts') },
    { mingcheng: '业务后端 backend', mulu: path.join(GEN, 'backend') },
    { mingcheng: '前端 frontend', mulu: path.join(GEN, 'frontend') }
];

function anzhuangYilai() {
    for (const xiang of YILAI_MULU) {
        if (!fs.existsSync(xiang.mulu)) {
            cuowu(`找不到目录：${xiang.mulu}`);
            process.exit(1);
        }
        if (fs.existsSync(path.join(xiang.mulu, 'node_modules'))) {
            chenggong(`${xiang.mingcheng} 依赖已就绪`);
            continue;
        }
        buzou(`${xiang.mingcheng} 缺少依赖，正在安装（首次较慢，请稍候）…`);
        const jieguo = spawnSync('npm', ['install', '--no-audit', '--no-fund'], {
            cwd: xiang.mulu,
            stdio: 'inherit',
            shell: true
        });
        if (jieguo.status !== 0) {
            cuowu(`${xiang.mingcheng} 依赖安装失败，请检查网络后重试`);
            process.exit(1);
        }
        chenggong(`${xiang.mingcheng} 依赖安装完成`);
    }
}

/* ---------------- 2. 前端构建 ---------------- */

function goujianQianDuan() {
    const distSuoyin = path.join(GEN, 'frontend', 'dist', 'index.html');
    if (fs.existsSync(distSuoyin)) {
        chenggong('前端已构建（frontend/dist 存在）');
        return;
    }
    buzou('前端尚未构建，正在构建…');
    const jieguo = spawnSync('npm', ['run', 'build'], {
        cwd: path.join(GEN, 'frontend'),
        stdio: 'inherit',
        shell: true
    });
    if (jieguo.status !== 0 || !fs.existsSync(distSuoyin)) {
        cuowu('前端构建失败');
        process.exit(1);
    }
    chenggong('前端构建完成');
}

/* ---------------- 3. 端口检查 ---------------- */

function duankouZhanYong(duankou) {
    return new Promise((jiejue) => {
        const lianjie = net.connect({ host: '127.0.0.1', port: duankou });
        let yiJuece = false;
        lianjie.setTimeout(700);
        lianjie.on('connect', () => {
            yiJuece = true;
            lianjie.destroy();
            jiejue(true);
        });
        lianjie.on('timeout', () => {
            if (!yiJuece) {
                yiJuece = true;
                lianjie.destroy();
                jiejue(false);
            }
        });
        lianjie.on('error', () => {
            if (!yiJuece) {
                yiJuece = true;
                jiejue(false);
            }
        });
    });
}

async function jianchaDuankou() {
    const zhanYong = [];
    for (const duankou of [3001, 3002, 3003, 4000]) {
        if (await duankouZhanYong(duankou)) {
            zhanYong.push(duankou);
        }
    }
    if (zhanYong.length > 0) {
        cuowu(`以下端口已被占用：${zhanYong.join(', ')}`);
        console.log(`${HUI}   可能是上次启动的进程没有完全退出。查看占用进程：${CHONGZHI}`);
        zhanYong.forEach((d) => console.log(`${HUI}   netstat -ano | findstr :${d}${CHONGZHI}`));
        console.log(`${HUI}   结束进程（把 PID 换成上一行查到的最后一位数字）：${CHONGZHI}`);
        console.log(`${HUI}   taskkill /PID <PID> /F${CHONGZHI}\n`);
        process.exit(1);
    }
    chenggong('端口 3001 / 3002 / 3003 / 4000 均空闲');
}

/* ---------------- 4. 启动服务 ---------------- */

const FUWU_QINGDAN = [
    {
        mingcheng: '供应商节点',
        yanSe: '\x1b[34m',
        canshu: ['index.js', '--juese', 'gongyingshang', '--p2p', '2727', '--api', '3001'],
        mulu: path.join(GEN, 'contracts'),
        yanchi: 0
    },
    {
        mingcheng: '物流节点',
        yanSe: '\x1b[32m',
        canshu: [
            'index.js', '--juese', 'wuliu', '--p2p', '2728', '--api', '3002',
            '--peers', '127.0.0.1:2727'
        ],
        mulu: path.join(GEN, 'contracts'),
        yanchi: 300
    },
    {
        mingcheng: '海关节点',
        yanSe: '\x1b[33m',
        canshu: [
            'index.js', '--juese', 'haiguan', '--p2p', '2729', '--api', '3003',
            '--peers', '127.0.0.1:2727,127.0.0.1:2728'
        ],
        mulu: path.join(GEN, 'contracts'),
        yanchi: 600
    },
    {
        mingcheng: '业务后端',
        yanSe: '\x1b[35m',
        canshu: ['index.js'],
        mulu: path.join(GEN, 'backend'),
        yanchi: 1500
    }
];

const jinchengLiebiao = [];

function dayin(mingcheng, yanSe, shuju) {
    shuju
        .toString()
        .split('\n')
        .filter((hang) => hang.trim())
        .forEach((hang) => console.log(`${yanSe}[${mingcheng}]${CHONGZHI} ${hang}`));
}

function qidongFuwu() {
    FUWU_QINGDAN.forEach((fuwu) => {
        setTimeout(() => {
            const jincheng = spawn(process.execPath, fuwu.canshu, {
                cwd: fuwu.mulu,
                shell: false
            });
            jinchengLiebiao.push({ jincheng, mingcheng: fuwu.mingcheng });
            jincheng.stdout.on('data', (shuju) => dayin(fuwu.mingcheng, fuwu.yanSe, shuju));
            jincheng.stderr.on('data', (shuju) => dayin(fuwu.mingcheng, fuwu.yanSe, shuju));
            jincheng.on('exit', (daima) => {
                if (daima !== 0 && daima !== null) {
                    console.log(`${HONG}[${fuwu.mingcheng}]${CHONGZHI} 进程异常退出，退出码 ${daima}`);
                }
            });
        }, fuwu.yanchi);
    });
}

/* ---------------- 5. 健康检查 ---------------- */

function jianchaYige(url) {
    return new Promise((jiejue) => {
        const qingqiu = http.get(url, (xiangying) => {
            xiangying.resume();
            jiejue(xiangying.statusCode === 200);
        });
        qingqiu.setTimeout(1200, () => {
            qingqiu.destroy();
            jiejue(false);
        });
        qingqiu.on('error', () => jiejue(false));
    });
}

const sleep = (haomiao) => new Promise((j) => setTimeout(j, haomiao));

async function dengdaiJiuXu() {
    const zongCiShu = 30;
    for (let i = 1; i <= zongCiShu; i++) {
        await sleep(1000);
        if (await jianchaYige('http://127.0.0.1:4000/api/xitong/gaishu')) {
            const jiedian = [];
            for (const duankou of [3001, 3002, 3003]) {
                jiedian.push(await jianchaYige(`http://127.0.0.1:${duankou}/nodeinfo`));
            }
            return jiedian.filter(Boolean).length;
        }
        process.stdout.write(`${HUI}   等待服务就绪 ${i}/${zongCiShu}…${CHONGZHI}\r`);
    }
    return -1;
}

/* ---------------- 主流程 ---------------- */

function dakaiLiulanqi(url) {
    // 用系统默认浏览器打开；失败不影响服务运行
    try {
        spawn('cmd', ['/c', 'start', '', url], { detached: true, stdio: 'ignore' }).unref();
    } catch (err) {
        /* 忽略 */
    }
}

async function zhuxin() {
    biaoti('自贸港跨境商品溯源与存证系统 · 一键启动');

    buzou('检查依赖');
    anzhuangYilai();

    buzou('检查前端构建产物');
    goujianQianDuan();

    buzou('检查端口占用');
    await jianchaDuankou();

    buzou('启动三个联盟节点与业务后端');
    qidongFuwu();

    const zaixianJiedianShu = await dengdaiJiuXu();
    console.log('');
    if (zaixianJiedianShu < 0) {
        cuowu('后端在 30 秒内未就绪，请查看上方日志定位原因');
        tingzhi(1);
        return;
    }

    const wangzhi = 'http://127.0.0.1:4000';
    biaoti('系统已就绪');
    console.log(`  前端页面    ${LVSE}${wangzhi}${CHONGZHI}`);
    console.log(`  联盟节点    ${zaixianJiedianShu}/3 在线  ${HUI}(API: 3001 / 3002 / 3003)${CHONGZHI}`);
    console.log('');
    console.log(`  ${HUI}演示动线：总览 → 溯源查询「FTP-20261126-0001」→ 节点监控「模拟篡改」${CHONGZHI}`);
    console.log(`  ${HUI}停止服务：本窗口按 Ctrl+C${CHONGZHI}`);
    console.log('');

    if (shifouZidongDakai) {
        dakaiLiulanqi(wangzhi);
    }
}

/* ---------------- 退出清理 ---------------- */

let zhengzaiTingzhi = false;

function tingzhi(tuichuma = 0) {
    if (zhengzaiTingzhi) return;
    zhengzaiTingzhi = true;
    console.log(`\n${HUANG}正在停止全部服务…${CHONGZHI}`);
    jinchengLiebiao.forEach(({ jincheng, mingcheng }) => {
        if (!jincheng.pid || jincheng.killed) return;
        if (process.platform === 'win32') {
            // Windows 下 kill 不会结束子进程树，用 taskkill 强制收干净
            spawnSync('taskkill', ['/PID', String(jincheng.pid), '/T', '/F'], {
                stdio: 'ignore'
            });
        } else {
            try {
                jincheng.kill('SIGTERM');
            } catch (err) {
                /* 忽略 */
            }
        }
        console.log(`${HUI}   已结束 ${mingcheng}${CHONGZHI}`);
    });
    console.log(`${LVSE}全部服务已停止${CHONGZHI}\n`);
    process.exit(tuichuma);
}

process.on('SIGINT', () => tingzhi(0));
process.on('SIGTERM', () => tingzhi(0));

zhuxin().catch((err) => {
    cuowu(`启动失败：${err.message}`);
    tingzhi(1);
});
