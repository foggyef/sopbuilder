import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import path from 'path'
import fs from 'fs'
import multer from 'multer'

const storage = multer.diskStorage({
  destination: path.resolve(__dirname, 'public/uploads'),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname) || '.jpg'
    cb(null, `${Date.now()}_${Math.random().toString(36).slice(2, 8)}${ext}`)
  }
})
const upload = multer({ storage, limits: { fileSize: 20 * 1024 * 1024 } })

export default defineConfig({
  plugins: [
    react(),
    {
      name: 'upload-middleware',
      configureServer(server) {
        server.middlewares.use('/api/upload', (req, res, next) => {
          if (req.method !== 'POST') return next()
          upload.single('file')(req, res, (err) => {
            if (err) { res.statusCode = 500; res.end(JSON.stringify({ error: err.message })); return }
            res.setHeader('Content-Type', 'application/json')
            res.end(JSON.stringify({ url: `/uploads/${req.file.filename}` }))
          })
        })
      }
    }
  ],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
})
