const P2p = require('./P2p.js'); // 引入 p2p 网络模块
const Blockchain = require('./Blockchain.js'); // 引入区块链模块
const express = require('express');
const cors = require('cors');

const blockchain = new Blockchain(); // 创建区块链实例（内存态，用于单机调试）
const p2p = new P2p(blockchain); // 创建 p2p 实例，传入区块链实例方便网络模块访问区块链数据

// 主函数：初始化 cli 命令行页面
function cli(vorpal) {
    vorpal
        .use(welcome)
        .use(connectCommand)
        .use(discoverCommand)
        .use(blockchainCommand)
        .use(peersCommand)
        .use(mineCommand)
        .use(openCommand)
        .use(apiCommand)
        .delimiter('blockchain>>>>>>>>>')
        .show();
    // welcome: 欢迎指令；connect: 连接节点指令；discover: 发现节点指令；
    // blockchain: 查看区块链；peers: 查看已连接节点；mine: 挖矿；open: 开启 P2P 端口；api: 开启 API
}

module.exports = cli; // 导出 cli 指令，方便其他模块使用

// 欢迎指令，显示欢迎消息并自动显示帮助
function welcome(vorpal) {
    vorpal.log('welcome to blockchain cli');
    vorpal.exec('help');
}

// 连接节点指令，连接到指定的 p2p 节点
function connectCommand(vorpal) {
    vorpal
        .command('connect <host> <port>', 'Connect to a new peer.eg: connect localhost 2727')
        .alias('c')
        .action(function (args, callback) {
            if (args.host && args.port) {
                try {
                    p2p.connectToPeer(args.host, args.port);
                } catch (err) {
                    this.log(err.message);
                }
            }
            callback();
        });
}

// 发现节点指令（当前版本仅输出提示信息）
function discoverCommand(vorpal) {
    vorpal
        .command('discover', 'Discover new peers from your connected peers.')
        .alias('d')
        .action(function (args, callback) {
            try {
                p2p.discoverPeers();
            } catch (err) {
                this.log(err.message);
            }
            callback();
        });
}

// 区块链查看指令，显示当前区块链的所有完整信息
function blockchainCommand(vorpal) {
    vorpal
        .command('blockchain', 'see the current state of the blockchain.')
        .alias('bc')
        .action(function (args, callback) {
            this.log(blockchain);
            callback();
        });
}

// 节点查看指令，显示当前已连接的节点信息
function peersCommand(vorpal) {
    vorpal
        .command('peers', 'Get the list of connected peers.')
        .alias('p')
        .action(function (args, callback) {
            if (p2p.peers.length === 0) {
                this.log('没有连接的节点');
            } else {
                this.log(`已连接的节点数量: ${p2p.peers.length}`);
                p2p.peers.forEach((peer, index) => {
                    const host = peer.peerInfo?.host || peer.remoteAddress || 'unknown';
                    const port = peer.peerInfo?.port || peer.remotePort || 'unknown';
                    this.log(`[${index + 1}] ${host}:${port}`);
                }, this);
            }
            callback();
        });
}

// 挖矿指令，开始挖矿并自动广播挖矿结果
function mineCommand(vorpal) {
    vorpal
        .command('mine <data>', 'Mine a new block.eg: mine "Hello World"')
        .alias('m')
        .action(function (args, callback) {
            if (args.data) {
                blockchain.mine(args.data);
                p2p.broadcastLatest();
            }
            callback();
        });
}

// 开启 P2P 端口指令
function openCommand(vorpal) {
    vorpal
        .command('open <port>', 'Open a port for peer-to-peer connections.eg: open 2727')
        .alias('o')
        .action(function (args, callback) {
            if (args.port) {
                if (typeof args.port === 'number') {
                    p2p.startServer(args.port);
                    this.log(`Listening on port ${args.port}`);
                } else {
                    this.log('Invalid port number');
                }
            }
            callback();
        });
}

// 开启 API 接口指令
function apiCommand(vorpal) {
    vorpal
        .command('api <port>', 'Start API server. eg: api 3001')
        .alias('a')
        .action(function (args, callback) {
            if (args.port) {
                initHttpServer(args.port);
            }
            callback();
        });
}

function initHttpServer(port) {
    const app = express();
    app.use(cors());
    app.use(express.json());

    app.get('/blocks', (req, res) => {
        res.send(blockchain.blockchain);
    });

    app.post('/mineBlock', (req, res) => {
        const data = req.body.data;
        if (data == null) {
            res.status(400).send('data parameter is missing');
            return;
        }
        blockchain.mine(data);
        const newBlock = blockchain.latestBlock;
        p2p.broadcastLatest();
        res.send(newBlock);
    });

    app.get('/peers', (req, res) => {
        res.send(
            p2p.peers.map((s) => {
                const host = s.peerInfo?.host || s.remoteAddress;
                const port = s.peerInfo?.port || s.remotePort;
                return `${host}:${port}`;
            })
        );
    });

    app.get('/nodeinfo', (req, res) => {
        res.send({
            p2pPort: p2p.serverPort,
            apiPort: port,
            blockCount: blockchain.blockchain.length
        });
    });

    app.post('/addPeer', (req, res) => {
        p2p.connectToPeer(req.body.peer);
        res.send();
    });

    app.listen(port, () => {
        console.log('Listening http on port: ' + port);
    });
}
