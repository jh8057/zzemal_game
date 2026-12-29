import { defineConfig } from 'vite';

// 상대 경로로 묶어 두면 나중에 Electron에서도 그대로 열린다
export default defineConfig({ base: './' });
