import './style.css'
import { initApp } from './ui/app.js'

const app = document.querySelector('#app')
if (app) {
  initApp(app).catch((err) => {
    app.innerHTML = `<p class="error">Fehler beim Starten der App: ${err.message}</p>`
  })
}
