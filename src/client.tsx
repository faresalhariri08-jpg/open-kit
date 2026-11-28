import { createRoot, hydrateRoot } from 'react-dom/client'
import { App } from './app'
import { lookup } from './registry'
import { loadTool } from './tools/components'
import './styles.css'

const root = document.getElementById('root')!
const route = lookup(window.location.pathname)
const toolComponent = route.tool ? await loadTool[route.tool.id]().catch(() => undefined) : undefined
const app = <App route={route} toolComponent={toolComponent} />
if (root.querySelector('main') && (!route.tool || toolComponent) && !location.pathname.endsWith('.html')) hydrateRoot(root, app)
else createRoot(root).render(app)
