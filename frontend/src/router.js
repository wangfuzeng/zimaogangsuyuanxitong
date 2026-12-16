import { createRouter, createWebHistory } from 'vue-router';

const Gaishu = () => import('./views/Gaishu.vue');
const Suyuan = () => import('./views/Suyuan.vue');
const Shangpin = () => import('./views/Shangpin.vue');
const ShangLian = () => import('./views/ShangLian.vue');
const Danzheng = () => import('./views/Danzheng.vue');
const Jiedian = () => import('./views/Jiedian.vue');
const Liulanqi = () => import('./views/Liulanqi.vue');

const router = createRouter({
    history: createWebHistory(),
    routes: [
        { path: '/', redirect: '/gaishu' },
        { path: '/gaishu', component: Gaishu, meta: { biaoti: '系统总览', fubiaoti: '自贸港跨境商品溯源与存证联盟链运行态势' } },
        { path: '/suyuan', component: Suyuan, meta: { biaoti: '溯源查询', fubiaoti: '输入溯源码，查看全链路凭证与三方交叉校验结果' } },
        { path: '/shangpin', component: Shangpin, meta: { biaoti: '商品管理', fubiaoti: '为跨境商品建档并生成唯一溯源码' } },
        { path: '/shanglian', component: ShangLian, meta: { biaoti: '凭证上链', fubiaoti: '业务方对流转环节签名背书，凭证写入联盟链' } },
        { path: '/danzheng', component: Danzheng, meta: { biaoti: '单证存证', fubiaoti: '单证文件哈希上链存证，随时可校验文件是否被篡改' } },
        { path: '/jiedian', component: Jiedian, meta: { biaoti: '节点监控', fubiaoti: '三个联盟节点运行状态、交叉校验与篡改演示' } },
        { path: '/liulanqi', component: Liulanqi, meta: { biaoti: '区块链浏览器', fubiaoti: '逐块查看联盟链账本，核对哈希链接与业务凭证' } }
    ],
    scrollBehavior() {
        return { top: 0 };
    }
});

export default router;
