# 自贸溯源链 · 基于区块链的自贸港跨境商品溯源与存证系统

区块链技术原理及应用 · 期末小组作业

三个业务方（海外供应商 / 保税物流仓 / 自贸港海关）各自运行一个节点，组成 **3 节点联盟链**，
把跨境商品从出厂、起运、到港、入库、查验到放行的每一个环节写成 **带 Ed25519 数字签名的链上凭证**，
并用单证哈希存证保证随附单据不可篡改。

```
contracts/   区块链端：自研联盟链（区块结构 / PoW / P2P / 节点 API / 验签与准入）
backend/     业务后端：Node.js + Express（签名服务、链节点客户端、业务库、接口）
frontend/    前端：Vue3 + Vite（七个页面，可视化全链路与链上账本）
```

---

## 一、技术方案

| 层 | 选型 | 说明 |
| --- | --- | --- |
| 区块链端 | 自研（Node.js） | 区块结构 + SHA-256 + 工作量证明（难度 3）+ P2P 广播/同步 + 联盟准入 + Ed25519 验签，不依赖 Hardhat / FISCO BCOS |
| 后端 | Node.js 22 + Express 5 | 机构密钥管理、事件规范化与签名、链节点 HTTP 客户端、业务档案与单证本地存储 |
| 前端 | Vue3 + Vue Router + Vite | 七个页面，无 UI 框架，纯手写设计系统 |

### 区块链数据结构

```js
class Block {
    index;         // 区块高度
    previousHash;  // 前块哈希，形成链式结构
    timestamp;     // 出块时间戳（ms）
    data;          // 业务溯源凭证（结构化 JSON）
    hash;          // sha256(`${index}|${previousHash}|${timestamp}|${JSON.stringify(data)}|${nonce}`)
    nonce;         // 工作量证明计数器
}
```

创世区块固定为：

```
index 0 / previousHash '0' / timestamp 1508270000000
data 'first block' / nonce 1030
hash 000b46a619521114027f1ec029fb1c2183dc8605cc7faf8a8a8a92fb828df7ab
```

### 共识与网络

- **共识**：PoW（前导 0 个数 = 3）+ 最长链原则；收到更长且合法的链时替换本地链。
- **广播**：出块后 `broadcastLatest()` 把最新块推给所有邻居；邻居发现本地链异常时自动请求整链恢复。
- **协议**：TCP + NDJSON（按换行拆包，处理粘包/半包），5 类消息：请求/响应最新块、请求/响应整链、握手。
- **联盟准入**：握手时校验对方 P2P 端口是否在 `contracts/peizhi/lianmeng.js` 的白名单内，非联盟成员直接断开连接。

### 为什么「单点篡改」挡不住联盟

1. 每个区块的 hash 由自身内容算出，改一个字节 hash 立即不符；
2. 每个区块的 `previousHash` 指向上一块，改一块就会让后续所有链条断裂；
3. 每条业务凭证都带签发机构的 Ed25519 签名，改内容必然验签失败；
4. 三个节点各自持有一份账本，业务方只能改自己那份，另外两份仍能证明原始数据。

后端的「篡改演示」接口会读取物流节点账本副本、改动一条记录、再用链端同一套校验逻辑复算，
返回「篡改前通过 / 篡改后定位到区块 #N 失败」的对比结果。

---

## 二、业务设计

### 三个业务方与六个流转环节

| 环节 | 编码 | 责任方 | 业务含义 |
| --- | --- | --- | --- |
| 出厂备案 | `chuchang_beian` | 海外供应商 | 境外工厂出厂检验、批次备案 |
| 装船起运 | `zhuangchuan_qiyun` | 海外供应商 | 装柜、铅封、海运提单签发 |
| 到港入区 | `daogang_ruqu` | 保税物流仓 | 到港、开箱核验、进入综保区 |
| 保税入库 | `baoshui_ruku` | 保税物流仓 | 保税仓入库、库位与温湿度登记 |
| 海关查验 | `haiguan_chayan` | 自贸港海关 | 抽样查验、标签与日期核验 |
| 海关放行 | `haiguan_fangxing` | 自贸港海关 | 报关单核销、准予销售 |

另有一个跨环节动作 **单证存证** `danzheng_cunzheng`，三个业务方都可以为自己的单证做哈希存证。

### 双重业务规则校验

| 位置 | 校验内容 | 目的 |
| --- | --- | --- |
| 后端 `suyuanLuyou.js` | 商品存在、角色是否有权办理该环节、前置环节是否完成 | 保证业务流程正确 |
| 链端 `qianmingJiaoyan.js` | 公钥是否为白名单登记、角色是否有权签发该环节、签名是否有效 | 防止绕过业务后端直接调用 `/mineBlock` 伪造上链 |

实测：直接 `POST /mineBlock` 不带签名会被链端 403 拒绝；物流节点代办「海关放行」会被后端 403 拒绝。

### 数据分层

| 数据 | 存放位置 | 是否上链 |
| --- | --- | --- |
| 商品档案（名称、品牌、规格、批次） | `backend/data/shangpin.json` | 否（可修改） |
| 流转凭证（谁、何时、何地、哪个环节） | 联盟链区块 `data` | 是（不可改） |
| 单证文件本体 | `backend/data/danzheng/` | 否（保护隐私、节省链上空间） |
| 单证 SHA-256 哈希 | 联盟链区块 `data.danzhengHash` | 是 |

---

## 三、运行方式

### 最快方式：双击 `启动系统.bat`

在项目根目录双击 **`启动系统.bat`**，脚本按顺序自动完成：

1. 检查 `contracts` / `backend` / `frontend` 三处依赖，缺失则自动 `npm install`；
2. 检查前端构建产物，缺失则自动 `npm run build`；
3. 检查 `3001/3002/3003/4000` 端口是否被占用，被占用时直接打印排查命令；
4. 依次拉起三个联盟节点与业务后端，日志用颜色区分角色；
5. 轮询后端健康检查，就绪后打印访问地址并自动打开浏览器。

窗口里按 **Ctrl + C** 会结束全部四个服务（含子进程树），不会留下占着端口的残留进程。

> 命令行等价写法：`node qidongXitong.cjs`（加 `--no-open` 则不自动开浏览器）。

### 环境要求

- Node.js ≥ 18（开发使用 22.22.2）
- 端口占用：`2727/2728/2729`（P2P）、`3001/3002/3003`（节点 API）、`4000`（业务后端）、`5173`（前端开发服务）

### 分终端启动（教学演示用，可看到每个节点独立的日志）

#### 步骤 1：安装依赖（首次）

```bash
cd contracts && npm install
cd ../backend && npm install
cd ../frontend && npm install
```

#### 步骤 2：启动三个联盟节点（三个终端）

```bash
# 终端 1
cd contracts && npm run node:gongyingshang

# 终端 2
cd contracts && npm run node:wuliu

# 终端 3
cd contracts && npm run node:haiguan
```

节点启动后会自动互连，`peerCount` 为 2 表示三节点全互联。

#### 步骤 3：启动业务后端（终端 4）

```bash
cd backend && npm start
```

首次启动会自动完成两件事：

1. 为三家机构生成 Ed25519 密钥对（私钥留在本机构目录，不出本机）；
2. 把三家公钥与「角色—环节」授权表写入 `contracts/keys/gongyaoBaimingdan.json`，链端即时生效，无需重启。

#### 步骤 4：启动前端（终端 5）

```bash
cd frontend && npm run dev      # http://127.0.0.1:5173
```

也可以先构建一次，然后直接用后端托管（一个端口跑完整系统）：

```bash
cd frontend && npm run build    # 构建后访问 http://127.0.0.1:4000
```

#### 只起节点与后端（第三种方式）

```bash
cd backend && npm run quanbu
```

会同时拉起三个节点和后端，彩色前缀区分日志；前端仍需另开终端 `npm run dev`。

### 生成演示数据（可选）

```bash
cd backend && npm run yanshi
```

生成 4 个处于不同阶段的商品、15 条凭证、3 份已存证单证，方便直接截图与答辩。

---

## 四、页面与演示动线

| 页面 | 作用 |
| --- | --- |
| 系统总览 | 联盟链概览、四个核心指标、三节点状态、六环节分布、业务方上链贡献、最近上链动态 |
| 溯源查询 | 输入溯源码看六环节时间线、每条凭证的签名状态与共同持有节点、三节点交叉校验、关联单证 |
| 商品管理 | 商品建档并生成溯源码（`FTP-年月日-序号`），查看流转进度 |
| 凭证上链 | 选择商品与角色 → 自动定位下一环节 → 填写地点与备注 → 签名上链，展示区块号、哈希、nonce、签名原文与签名值 |
| 单证存证 | 上传单证 → 计算 SHA-256 → 哈希上链 → 随时校验文件是否被改动 |
| 节点监控 | 三节点状态、全网交叉校验、篡改演示、联盟成员清单 |
| 区块链浏览器 | 切换节点查看完整账本，展开区块看业务凭证与原始 JSON |

**建议演示顺序**

1. 总览页讲清「三个业务方 = 三个节点」的联盟结构；
2. 商品管理新建一个商品，拿到溯源码；
3. 凭证上链依次办理六个环节（不同角色切着做），强调越权会被拒绝；
4. 溯源查询展示全链路时间线与三方校验；
5. 单证存证上传一份文件，校验通过；改一下文件再校验，展示比对失败；
6. 节点监控点「模拟篡改账本」，展示区块定位报警，再讲「另外两个节点仍持有正确账本」；
7. 区块链浏览器展示区块间 `previousHash` 链接关系。

---

## 五、接口清单

### 区块链节点（3001 / 3002 / 3003）

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `/nodeinfo` | 节点身份、块高、邻居、校验状态 |
| GET | `/blocks` | 完整账本 |
| GET | `/blocks/:index` | 指定高度区块 |
| GET | `/validate` | 校验整链并定位出错区块 |
| GET | `/shijian` | 链上全部溯源事件（可按 `suyuanMa` 过滤） |
| GET | `/suyuan/:suyuanMa` | 单码链路事件 |
| POST | `/mineBlock` | 验签后挖矿出块并广播 |
| GET | `/peers` · POST `/addPeer` · POST `/sync` | 邻居查询、连接、同步 |
| GET | `/lianmeng` | 联盟成员配置 |

### 业务后端（4000，统一 `/api` 前缀）

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `/api/xitong/peizhi` | 角色、环节、流程配置 |
| GET | `/api/xitong/gaishu` | 首页总览 |
| GET/POST | `/api/shangpin` | 商品列表 / 建档 |
| GET | `/api/suyuan` · `/api/suyuan/:suyuanMa` | 全部进度 / 单码全链路 |
| POST | `/api/suyuan/shanglian` | 签名并上链 |
| POST | `/api/danzheng/shangchuan` | 上传单证并计算哈希 |
| POST | `/api/danzheng/cunzheng` | 单证哈希存证上链 |
| GET | `/api/danzheng/:id/jiaoyan` | 文件与链上哈希比对 |
| GET | `/api/jiedian` · `/api/jiedian/:juese/qukuai` | 节点监控 / 指定节点账本 |
| POST | `/api/jiedian/quanwangJiaoyan` | 三节点交叉校验 |
| POST | `/api/jiedian/moniCuangai` | 篡改演示（不动真实文件） |
| POST | `/api/jiedian/:juese/tongbu` | 触发同步恢复 |

---

## 六、自测

```bash
cd contracts && npm test        # 链端单元自测：出块、校验、篡改定位
cd backend   && npm run ceshi   # 端到端自测：建档 → 六环节上链 → 越权拦截 → 单证存证 → 篡改演示
```

端到端自测覆盖 21 项断言，正常情况下全部通过。

链端命令行工具（第一阶段演示用）：

```bash
cd contracts && npm run shuru
```

> 注意：业务后端首次启动后会启用链端验签，此时该工具发出的无签名事件会被拒绝——这是刻意设计的防绕过策略，正式上链请走业务后端或前端。

---

## 七、常见问题

**Q：前端提示「无法连接某节点」？**
A：先确认三个链节点终端还在运行，浏览器访问 `http://127.0.0.1:3001/nodeinfo` 应能返回 JSON。

**Q：想清空所有数据重新演示？**
A：停止四个服务后删除 `contracts/data/` 与 `backend/data/` 两个目录，再重新启动即可（密钥会重新生成并同步白名单）。

**Q：想加第四个业务方（例如分销商 / 检测机构）？**
A：三步即可：
1. `contracts/peizhi/lianmeng.js` 追加成员（新 P2P 端口，自动进入准入白名单）；
2. `contracts/package.json` 增加一个 `node:xxx` 启动脚本；
3. `backend/peizhi/juesePeizhi.js` 增加角色、分配环节，并补上节点地址。前端配置由后端接口下发，无需改动。

**Q：端口被占用？**
A：一键启动脚本会自动检测并直接打印四条排查命令；手工排查用 `netstat -ano | findstr :3001` 找到 PID，再 `taskkill /PID <pid> /F`。

**Q：双击 `启动系统.bat` 窗口一闪就没了？**
A：多半是没装 Node.js（脚本会提示并停住）。装好 Node.js 18+ 后重试；也可在根目录开终端执行 `node qidongXitong.cjs`，错误信息会留在窗口里。

---

## 八、目录说明

```
启动系统.bat               双击启动全部服务（Windows）
qidongXitong.cjs           一键启动脚本：装依赖 → 构建前端 → 查端口 → 起服务 → 开浏览器
README.md                  本文件

contracts/
  Block.js                 区块结构定义（含创世区块）
  Blockchain.js            链核心：挖矿、校验、分叉替换、按溯源码查询
  P2p.js                   P2P 网络：握手、广播、同步、联盟准入
  messages.js / messages-type.js   P2P 协议报文
  qianmingJiaoyan.js       链端 Ed25519 验签 + 角色环节授权校验
  jiedianFuwu.js           节点 HTTP API
  index.js                 节点启动入口（解析 --juese/--p2p/--api/--peers）
  cli.js                   单机交互命令行（未传端口时启用）
  shuruShanglian.js        链端最小上链工具
  bendiCunchu.js           账本本地持久化
  peizhi/lianmeng.js       联盟成员与准入白名单
  ceshiQukuailian.js       链端自测
  data/                    各节点账本（运行后生成）
  keys/                    公钥白名单（后端写入）

backend/
  index.js                 后端入口、路由挂载、错误处理、前端静态托管
  peizhi/juesePeizhi.js    业务角色与环节定义
  gongju/qianmingGongju.js 密钥生成、规范化原文、签名与验签、文件哈希
  gongju/qukuailianKehu.js 链节点 HTTP 客户端与全网事件聚合
  gongju/bendiShuju.js     商品与单证本地存储
  gongju/suyuanGongju.js   流转进度推导、事件排序
  luyou/*.js               五组业务路由
  ceshiBackend.js          端到端自测
  shengchengYanshiShuju.js 演示数据生成
  qidongQuanbu.js          一键启动三节点 + 后端
  data/                    业务数据（运行后生成）

frontend/
  src/views/               七个页面
  src/api.js               接口封装
  src/store.js             全局配置与提示
  src/styles.css           设计系统

wendang/
  自贸港跨境商品溯源与存证系统-项目报告.docx   课程设计报告成品（约 1.4 万字，10 章 + 附录）
  源文件/报告正文.md                         报告正文（Markdown，改内容只改这个）
  源文件/排版稿.html                         排版中间稿（A4 样式、封面、目录）
  源文件/生成排版稿.py                        正文 Markdown → 排版稿 HTML 的转换脚本
```

> **改报告的正确姿势**：编辑 `wendang/源文件/报告正文.md` → 在该目录执行 `python 生成排版稿.py` 重建正文排版 → 再用工作区外的 docx 转换脚本导出。封面与目录由排版稿自带，重跑不会丢。

---

## 九、可继续扩展的方向

1. **多业务方**：按上文三步扩到 4~6 个节点，形成更完整的跨境链路（检测机构、船公司、分销商）。
2. **轻节点 / SPV**：消费者只需验证与自己溯源码相关区块的默克尔证明。
3. **PBFT 共识**：替换 PoW，更贴近真实联盟链（无挖矿开销、秒级确认）。
4. **证书体系**：用 CA 或国密 SM2 替换当前的自签 Ed25519，接入机构真实身份。
5. **隐私保护**：凭证中的敏感字段做哈希承诺或零知识证明，实现「可验证但不可见」。
