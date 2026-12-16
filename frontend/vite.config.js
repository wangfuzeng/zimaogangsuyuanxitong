import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';

// 前端开发服务器把 /api 代理到业务后端（4000），避免跨域配置
export default defineConfig({
    plugins: [vue()],
    server: {
        port: 5173,
        open: true,
        proxy: {
            '/api': {
                target: 'http://127.0.0.1:4000',
                changeOrigin: true
            }
        }
    },
    build: {
        outDir: 'dist',
        chunkSizeWarningLimit: 1200
    }
});
