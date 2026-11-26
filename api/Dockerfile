# API de Botica Santa Rosa — imagen de producción
FROM node:22-alpine AS base
WORKDIR /app
ENV NODE_ENV=production

# Instala solo dependencias de producción (capa cacheable)
COPY package*.json ./
RUN npm ci --omit=dev && npm cache clean --force

# Código
COPY src ./src

# Render inyecta PORT; 8080 por defecto en local
ENV PORT=8080
EXPOSE 8080

# Usuario sin privilegios
USER node

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s CMD wget -qO- http://127.0.0.1:${PORT}/salud || exit 1
CMD ["node", "src/server.js"]
