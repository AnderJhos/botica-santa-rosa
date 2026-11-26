# Botica Santa Rosa · API REST

API en Node.js + Express, empaquetada con Docker, para desplegar en **Render**.

| Método | Ruta | Acceso | Qué hace |
|---|---|---|---|
| GET | `/salud` | público | Estado del servicio (lo usa Render como health check) |
| GET | `/docs` | público | Documentación Swagger UI |
| GET | `/api/v1/negocio` | público | Datos, horario y si la botica está abierta ahora |
| GET | `/api/v1/categorias` | público | Categorías con cantidad de productos |
| GET | `/api/v1/productos?q=&categoria=&disponible=&receta=&orden=` | público | Búsqueda y filtros del catálogo |
| GET | `/api/v1/productos/:id` | público | Detalle de un producto |
| GET | `/api/v1/productos/:id/info-tecnica` | público | **API externa openFDA**: usos y advertencias (caché 24 h) |
| GET | `/api/v1/alertas` | admin | Stock bajo, lotes por vencer y vencidos |
| GET | `/api/v1/reportes/resumen?dias=30` | admin | Reservas por estado, ventas, ticket promedio, más reservados |

Admin = header `X-API-Key: <ADMIN_API_KEY>` o `Authorization: Bearer <access_token de Supabase>` de un usuario que esté en la tabla `admins`.

## Probar en local

```bash
npm install
npm test          # 8 pruebas
npm start         # http://localhost:8080/docs
```

Con Docker:

```bash
docker build -t botica-api .
docker run -p 8080:8080 botica-api
```

## Subir a Render (con Docker)

1. Crea un repositorio en GitHub (por ejemplo `botica-santa-rosa-api`) y sube **todo el contenido de esta carpeta** (sin `node_modules`).
2. En <https://dashboard.render.com> → **New** → **Web Service** → conecta el repositorio.
3. Render detecta el `Dockerfile`. Elige **Runtime: Docker**, plan **Free**.
4. En **Environment** agrega:
   - `CORS_ORIGINS` = la URL de la web (ej. `https://botica-santa-rosa.vercel.app`) o `*`
   - `ADMIN_API_KEY` = una clave larga
   - `SUPABASE_URL` y `SUPABASE_SERVICE_ROLE_KEY` = de Supabase → Project Settings → API (la *service_role* es secreta: solo va en Render, nunca en la web). Sin estas variables la API funciona con datos demo.
5. **Health check path**: `/salud`. Crea el servicio y espera el deploy.
6. Copia la URL (ej. `https://botica-santa-rosa-api.onrender.com`) y ponla en la web como `VITE_API_URL` en `.env`.

> También puedes usar **New → Blueprint** con el archivo `render.yaml` incluido.
> En el plan gratis, Render apaga el servicio tras 15 min sin uso; la primera petición tarda ~50 s en despertar.
