#!/usr/bin/env node
const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');

const { chushihuaMiYao } = require('./gongju/qianmingGongju.js');
const { juesePeizhi } = require('./peizhi/juesePeizhi.js');
const xitongLuyou = require('./luyou/xitongLuyou.js');
const shangpinLuyou = require('./luyou/shangpinLuyou.js');
const suyuanLuyou = require('./luyou/suyuanLuyou.js');
const danzhengLuyou = require('./luyou/danzhengLuyou.js');
const jiedianLuyou = require('./luyou/jiedianLuyou.js');

const DUANKOU = Number(process.env.PORT) || 4000;

const app = express();
app.use(cors());
app.use(express.json({ limit: '10mb' }));

// 启动时初始化三个业务方的 Ed25519 密钥，并把公钥白名单同步到链端
console.log('\n================ 自贸港溯源系统 · 业务后端 ================');
const miYaoBiao = chushihuaMiYao();
Object.keys(miYaoBiao).forEach((juese) => {
    console.log(
        '=-=-=-=-=-=',
        `${juesePeizhi[juese].mingcheng}｜节点 ${juesePeizhi[juese].apiDizhi}｜公钥指纹 ${String(
            require('crypto')
                .createHash('sha256')
                .update(miYaoBiao[juese].gongyao)
                .digest('hex')
        ).slice(0, 16)}`
    );
});
console.log('=-=-=-=-=-=', '公钥白名单已同步至 contracts/keys/gongyaoBaimingdan.json（链端验签生效）');

// 业务路由
app.use('/api/xitong', xitongLuyou);
app.use('/api/shangpin', shangpinLuyou);
app.use('/api/suyuan', suyuanLuyou);
app.use('/api/danzheng', danzhengLuyou);
app.use('/api/jiedian', jiedianLuyou);

// 健康检查 / 接口索引
app.get('/api', (req, res) => {
    res.send({
        fuwu: '自贸港跨境商品溯源与存证系统 · 业务后端',
        banben: '1.0.0',
        jiekou: [
            'GET    /api/xitong/peizhi            角色与环节配置',
            'GET    /api/xitong/gaishu             首页总览数据',
            'GET    /api/shangpin                  商品档案列表',
            'POST   /api/shangpin                  新建商品档案并生成溯源码',
            'GET    /api/shangpin/:suyuanMa        商品详情',
            'GET    /api/suyuan                    全部溯源进度',
            'GET    /api/suyuan/:suyuanMa          单码全链路查询 + 多方校验',
            'POST   /api/suyuan/shanglian          业务事件签名上链',
            'POST   /api/danzheng/shangchuan       上传单证并计算哈希',
            'POST   /api/danzheng/cunzheng         单证哈希存证上链',
            'GET    /api/danzheng                  单证列表',
            'GET    /api/danzheng/:id/jiaoyan      单证一致性校验',
            'GET    /api/jiedian                   三节点监控',
            'GET    /api/jiedian/:juese/qukuai     查看某节点区块链',
            'POST   /api/jiedian/quanwangJiaoyan   全网交叉校验',
            'POST   /api/jiedian/moniCuangai       篡改演示',
            'POST   /api/jiedian/:juese/tongbu     触发节点同步恢复'
        ]
    });
});

// 如果前端已构建（frontend/dist），后端可直接托管，一个端口跑完整系统
const qianDuanMulu = path.join(__dirname, '..', 'frontend', 'dist');
if (fs.existsSync(qianDuanMulu)) {
    app.use(express.static(qianDuanMulu));
    app.get(/^\/(?!api).*/, (req, res) => {
        res.sendFile(path.join(qianDuanMulu, 'index.html'));
    });
}

// 统一错误处理：把链节点离线、越权、签名失败等错误转成前端能直接展示的中文提示
app.use((err, req, res, next) => {
    const zhuangTai = err.zhuanTaiMa || (err.lianjieShiBai ? 503 : 500);
    if (zhuangTai >= 500) {
        console.log('=-=-=-=-=-=', `[接口异常] ${req.method} ${req.originalUrl} -> ${err.message}`);
    }
    res.status(zhuangTai).send({
        error: err.message || '服务器内部错误',
        lianjieShiBai: Boolean(err.lianjieShiBai)
    });
});

app.listen(DUANKOU, () => {
    console.log('+-+-+-+-+-+-+-+-+', `业务后端已启动: http://127.0.0.1:${DUANKOU}`);
    console.log('+-+-+-+-+-+-+-+-+', '请确保三个链节点（3001 / 3002 / 3003）已经先启动');
    console.log('==========================================================\n');
});
