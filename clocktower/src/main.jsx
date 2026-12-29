import React from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/almendra/latin-400.css'
import '@fontsource/almendra/latin-700.css'
import '@fontsource/alegreya-sans/latin-400.css'
import '@fontsource/alegreya-sans/latin-500.css'
import '@fontsource/alegreya-sans/latin-700.css'
import './ui/style.css'
import App from './ui/App.jsx'

createRoot(document.getElementById('root')).render(<App />)
if (import.meta.env.PROD && 'serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {})
