import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    rollupOptions: {
      output: {
        // SPEED: React aur Firebase ko alag files (chunks) me rakho —
        // ye libraries kabhi nahi badalti, is liye customer ke browser me
        // cache ho jati hain. Site update hone par sirf chhoti app file
        // dobara download hoti hai, poora bojh har dafa nahi uthta.
        manualChunks: {
          vendor: ['react', 'react-dom', 'react-router-dom'],
          firebase: ['firebase/app', 'firebase/firestore', 'firebase/auth'],
        },
      },
    },
  },
})
