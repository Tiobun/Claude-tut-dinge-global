import React from 'react'
import ReactDOM from 'react-dom/client'
import '@fontsource/barlow/latin-400.css'
import '@fontsource/barlow/latin-600.css'
import '@fontsource/barlow/latin-700.css'
import '@fontsource/permanent-marker/latin-400.css'
import App from './App.jsx'
import { boot } from './kept.js'
import './index.css'

boot(() => ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
))
