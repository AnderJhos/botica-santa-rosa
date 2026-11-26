import { crearApp } from './app.js'
import { iniciarDatos } from './datos.js'

const PORT = process.env.PORT || 8080
await iniciarDatos()
crearApp().listen(PORT, '0.0.0.0', () => console.log(`API escuchando en http://0.0.0.0:${PORT}`))
