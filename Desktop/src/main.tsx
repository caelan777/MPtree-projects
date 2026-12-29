import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { noBrowser } from './desktop/browser'
import { watchAway } from './desktop/away'

// In the Windows window: index.css leaves the phone's landscape column out.
if ('__TAURI_INTERNALS__' in window) { document.documentElement.dataset.win = ''; noBrowser(); watchAway() }

// The lettering first, or the first page is set in another and jumps. It comes
// from the app itself, so that takes a moment; never longer than this.
const lettering = Promise.all(
  ['400 20px Jost', '500 20px Jost', '600 20px Jost'].flatMap(f => [document.fonts.load(f, 'Aa'), document.fonts.load(f, 'Čć'), document.fonts.load(f, 'Жж')]),
).catch(() => {})
void Promise.race([lettering, new Promise(r => setTimeout(r, 400))]).then(() => {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
})
