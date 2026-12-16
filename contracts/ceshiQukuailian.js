/**
 * 区块链端自测脚本（不依赖网络、不依赖业务后端）
 * 运行：npm test
 *
 * 验证四件事：
 * 1. 创世区块与难度规则是否正确
 * 2. 挖矿出块、哈希与前后链接是否自洽
 * 3. 整链校验是否通过
 * 4. 数据被篡改后能否被定位发现
 */
const Blockchain = require('./Blockchain.js');

function dayinBiaoti(wenben) {
    console.log('\n====================', wenben, '====================');
}

const lian = new Blockchain();

dayinBiaoti('1. 创世区块与难度');
console.log('创世区块 hash：', lian.blockchain[0].hash);
console.log('难度设定：前导 0 个数 =', lian.difficulty, '；创世区块是否满足难度：', lian.isValidHashDifficulty(lian.blockchain[0].hash));

dayinBiaoti('2. 挖矿出块');
const shijian1 = {
    shijianBianhao: 'EVT-TEST-001',
    suyuanMa: 'FTP-2026-TEST',
    shangpinBiancheng: 'SP-001',
    huanjie: 'chuchang_beian',
    huanjieMingcheng: '出厂备案',
    caozuoJuese: 'gongyingshang',
    didian: '墨尔本工厂',
    shijianchuo: Date.now()
};
const kuai1 = lian.mine(shijian1);
console.log('新区块高度：', kuai1.index, '｜nonce：', kuai1.nonce, '｜hash：', kuai1.hash);

const kuai2 = lian.mine({ ...shijian1, huanjie: 'zhuangchuan_qiyun', huanjieMingcheng: '装船起运' });
console.log('新区块高度：', kuai2.index, '｜previousHash 是否等于上一块 hash：', kuai2.previousHash === kuai1.hash);

dayinBiaoti('3. 整链校验');
console.log(lian.jiaoyanQukuailianXiangqing());

dayinBiaoti('4. 篡改检测');
lian.blockchain[2].data.huanjieMingcheng = '被篡改的环节名称';
console.log(lian.jiaoyanQukuailianXiangqing());

dayinBiaoti('5. 按溯源码查询链上事件');
console.log(lian.chaxunSuyuanShijian('FTP-2026-TEST').map((xiang) => `${xiang.index} ${xiang.huanjieMingcheng}`));
