import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'wxt';

export default defineConfig({
  modules: ['@wxt-dev/module-react'],
  vite: () => ({
    plugins: [tailwindcss()],
  }),
  runner: {
    disabled: true,
  },
  manifest: {
    name: 'Rubo AI',
    description: 'AI 智能回复助手，多种风格一键生成评论与回复',
    permissions: ['storage', 'sidePanel', 'contextMenus'],
    action: {
      default_title: 'Rubo AI',
      default_icon: {
        16: 'icon/16.png',
        32: 'icon/32.png',
        48: 'icon/48.png',
        128: 'icon/128.png',
      },
    },
  },
});
