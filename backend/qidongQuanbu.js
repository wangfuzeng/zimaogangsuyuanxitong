#!/usr/bin/env node
/**
 * 一键启动脚本：同时拉起三个联盟节点与业务后端
 * 用法：node ./qidongQuanbu.js
 *
 * 如果你更喜欢按教学步骤分开演示，可以开四个终端分别执行：
 *   终端 1  cd contracts && npm run node:gongyingshang
 *   终端 2  cd contracts && npm run node:wuliu
 *   终端 3  cd contracts && npm run node:haiguan
 *   终端 4  cd backend  && npm start
 *   终端 5  cd frontend && npm run dev
 */
const { spawn } = require('child_process');
const path = require('path');

const genMulu = path.join(__dirname, '..', 'contracts');

const fuwuQingdan = [
    {
        mingcheng: '供应商节点',
        yanSe: '\x1b[34m',
        mingling: 'node',
        canshu: ['index.js', '--juese', 'gongyingshang', '--p2p', '2727', '--api', '3001'],
        mulu: genMulu
    },
    {
        mingcheng: '物流节点',
        yanSe: '\x1b[32m',
        mingling: 'node',
        canshu: ['index.js', '--juese', 'wuliu', '--p2p', '2728', '--api', '3002', '--peers', '127.0.0.1:2727'],
        mulu: genMulu
    },
    {
        mingcheng: '海关节点',
        yanSe: '\x1b[33m',
        mingling: 'node',
        canshu: [
            'index.js',
            '--juese',
            'haiguan',
            '--p2p',
            '2729',
            '--api',
            '3003',
            '--peers',
            '127.0.0.1:2727,127.0.0.1:2728'
        ],
        mulu: genMulu
    },
    {
        mingcheng: '业务后端',
        yanSe: '\x1b[35m',
        mingling: 'node',
        canshu: ['index.js'],
        mulu: __dirname,
        yanchi: 2500
    }
];

const jinchengLiebiao = [];
const CHONGZHI = '\x1b[0m';

function dayin(mingcheng, yanSe, neirong) {
    neirong
        .toString()
        .split('\n')
        .filter((hang) => hang.trim())
        .forEach((hang) => {
            console.log(`${yanSe}[${mingcheng}]${CHONGZHI} ${hang}`);
        });
}

fuwuQingdan.forEach((fuwu) => {
    setTimeout(() => {
        const jincheng = spawn(fuwu.mingling, fuwu.canshu, { cwd: fuwu.mulu, shell: false });
        jinchengLiebiao.push(jincheng);
        jincheng.stdout.on('data', (shuju) => dayin(fuwu.mingcheng, fuwu.yanSe, shuju));
        jincheng.stderr.on('data', (shuju) => dayin(fuwu.mingcheng, fuwu.yanSe, shuju));
        jincheng.on('exit', (daima) => {
            console.log(`${fuwu.yanSe}[${fuwu.mingcheng}]${CHONGZHI} 进程退出，退出码 ${daima}`);
        });
    }, fuwu.yanchi || 0);
});

console.log('\n================ 自贸港溯源与存证系统 · 一键启动 ================');
console.log('三个联盟节点与业务后端正在启动，请稍候…');
console.log('前端开发服务请另开终端：cd frontend && npm run dev');
console.log('已构建的前端也可直接访问：http://127.0.0.1:4000\n');

function tingzhi() {
    console.log('\n正在停止全部服务…');
    jinchengLiebiao.forEach((jincheng) => {
        try {
            jincheng.kill();
        } catch (err) {
            /* 忽略 */
        }
    });
    process.exit(0);
}

process.on('SIGINT', tingzhi);
process.on('SIGTERM', tingzhi);
