import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const apiTarget = (process.env.VITE_API_TARGET || 'https://hrms-dev.vsolv.net/api').replace(/\/+$/, '');
const parsedTarget = new URL(apiTarget);
const targetOrigin = parsedTarget.origin;
const targetBasePath = parsedTarget.pathname.replace(/\/+$/, '');

function makeProxy() {
  return {
    target: targetOrigin,
    changeOrigin: true,
    secure: false,
    ...(targetBasePath ? { rewrite: (path: string) => `${targetBasePath}${path}` } : {}),
  };
}

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/taskserv': makeProxy(),
      '/atdserv': makeProxy(),
      '/usrserv': makeProxy(),
      '/hrmsserv': makeProxy(),
      '/devserv': makeProxy(),
    },
  },
});
