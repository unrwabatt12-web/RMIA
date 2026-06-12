import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import os from 'os';

// Auto-detect local network IP
function getLocalIP() {
  const interfaces = os.networkInterfaces();
  for (const name of Object.keys(interfaces)) {
    for (const iface of interfaces[name]) {
      if (iface.family === 'IPv4' && !iface.internal) {
        return iface.address;
      }
    }
  }
  return 'localhost';
}

const LOCAL_IP  = getLocalIP();
const MODE      = process.env.VITE_MODE      || 'local';
const NGROK_URL = process.env.VITE_NGROK_URL || 'https://abc123.ngrok-free.app';
const PROD_URL  = process.env.VITE_PROD_URL  || 'https://your-app.railway.app';

const TARGET_MAP = {
  local: `http://${LOCAL_IP}:5000`,
  ngrok: NGROK_URL,
  prod:  PROD_URL,
};

const API_TARGET = TARGET_MAP[MODE] || `http://${LOCAL_IP}:5000`;

export default defineConfig({
  plugins: [react()],

  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },

  server: {
    port: 3000,
    host: true,
    open: true,
    strictPort: false,
    hmr: {
      overlay: true,
    },
    proxy: {
      '/api': {
        target:       API_TARGET,
        changeOrigin: true,
        secure:       MODE !== 'local',
        headers: MODE === 'ngrok' ? {
          'ngrok-skip-browser-warning': 'true',
        } : {},
      },
      '/uploads': {
        target:       API_TARGET,
        changeOrigin: true,
        secure:       MODE !== 'local',
      },
      '/profile': {
        target:       API_TARGET,
        changeOrigin: true,
        secure:       MODE !== 'local',
      },
    },
  },

  build: {
    target: 'es2020',
    minify: 'terser',
    terserOptions: {
      compress: {
        drop_console:  true,
        drop_debugger: true,
        pure_funcs: ['console.log', 'console.info', 'console.debug'],
      },
      mangle: true,
    },
    rollupOptions: {
      output: {
        manualChunks: {
          'react-vendor': ['react', 'react-dom', 'react-router-dom'],
          'ui-vendor':    ['framer-motion', 'lucide-react', 'react-hot-toast', 'clsx'],
          'chart-vendor': ['recharts'],
          'form-vendor':  ['react-dropzone'],
          'icon-vendor':  ['@fortawesome/react-fontawesome', '@fortawesome/free-solid-svg-icons'],
          'date-vendor':  ['date-fns'],
        },
        chunkFileNames:  'assets/js/[name]-[hash].js',
        entryFileNames:  'assets/js/[name]-[hash].js',
        assetFileNames:  'assets/[ext]/[name]-[hash].[ext]',
      },
    },
    chunkSizeWarningLimit: 1000,
    sourcemap:         false,
    cssCodeSplit:      true,
    assetsInlineLimit: 4096,
    emptyOutDir:       true,
  },

  optimizeDeps: {
    include: [
      'react',
      'react-dom',
      'react-router-dom',
      'recharts',
      'framer-motion',
      'clsx',
      'date-fns',
    ],
    exclude: [],
  },

  esbuild: {
    logOverride: { 'this-is-undefined-in-esm': 'silent' },
  },
});