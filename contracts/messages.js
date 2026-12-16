const messageType = require('./messages-type.js');
const {
    REQUEST_LATEST_BLOCK,
    RECEIVE_LATEST_BLOCK,
    REQUEST_LATEST_BLOCKCHAIN,
    RECEIVE_LATEST_BLOCKCHAIN,
    HANDSHAKE
} = messageType;

/**
 * 消息构造函数集合：把「业务意图」翻译成链上 P2P 协议报文
 */
class Messages {
    // 请求最新区块的消息函数
    static getLatestBlock() {
        return {
            type: REQUEST_LATEST_BLOCK
        };
    }

    // 响应最新区块的消息函数（将最新的区块发送给请求方）
    static sendLatestBlock(block) {
        return {
            type: RECEIVE_LATEST_BLOCK,
            data: block
        };
    }

    // 请求整个区块链的消息函数
    static getBlockchain() {
        return {
            type: REQUEST_LATEST_BLOCKCHAIN
        };
    }

    // 响应整个区块链的消息函数（将整个区块链发送给请求方）
    static sendBlockchain(blockchain) {
        return {
            type: RECEIVE_LATEST_BLOCKCHAIN,
            data: blockchain
        };
    }

    // 发送握手消息，包含本节点的监听端口与联盟成员身份
    static sendHandshake(port, jiedianId, mingcheng) {
        return {
            type: HANDSHAKE,
            data: { port, jiedianId, mingcheng }
        };
    }
}

module.exports = Messages;
