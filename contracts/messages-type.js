// 联盟链 P2P 网络的消息类型定义
// 每个数字代表一种协议动作，节点之间只通过这几类消息协作
const messageType = {
    REQUEST_LATEST_BLOCK: 0,      // 请求最新的区块
    RECEIVE_LATEST_BLOCK: 1,      // 响应最新的区块（将最新的区块发送给请求方）
    REQUEST_LATEST_BLOCKCHAIN: 2, // 请求整个区块链
    RECEIVE_LATEST_BLOCKCHAIN: 3, // 响应整个区块链（将整个区块链发送给请求方）
    HANDSHAKE: 4                  // 握手消息，交换节点的监听端口与节点身份
};

module.exports = messageType;
