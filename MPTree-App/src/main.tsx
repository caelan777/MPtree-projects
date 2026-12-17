import { Component, StrictMode, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { watchKeyboard } from './keyboard'

watchKeyboard()

/** An error while drawing takes the whole page down: nothing on the screen,
 *  and nothing that answers. It is made again, once; a second time within a
 *  minute it is not the moment but the page, and it is left to be seen. */
class StartAgain extends Component<{ children: ReactNode }, { down: boolean }> {
  state = { down: false }
  static getDerivedStateFromError() { return { down: true } }
  componentDidCatch(error: unknown) {
    console.error(error)
    try {
      const last = Number(sessionStorage.getItem('mptree_again') ?? 0)
      if (Date.now() - last < 60_000) return
      sessionStorage.setItem('mptree_again', String(Date.now()))
    } catch { return }
    location.reload()
  }
  render() { return this.state.down ? null : this.props.children }
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <StartAgain><App /></StartAgain>
  </StrictMode>,
)
