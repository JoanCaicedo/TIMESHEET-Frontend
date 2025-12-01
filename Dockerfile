# Etapa de build
FROM node:22-alpine AS build
WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .

# Permite elegir configuración de Angular en build time
ARG BUILD_CONFIG=production
RUN npm run build -- --configuration=${BUILD_CONFIG}

# Etapa de runtime (Nginx)
FROM nginx:1.27-alpine

# Copiamos TODO el dist para respetar rutas (incluida la carpeta /browser si existe)
COPY --from=build /app/dist/Timesheet-FrontEnd /usr/share/nginx/html

# ¡OJO! Ya NO copiamos default.conf aquí.
# Lo montaremos con docker-compose para cada entorno.

# Servimos HTTPS (puerto 443 dentro del contenedor)
EXPOSE 443
CMD ["nginx", "-g", "daemon off;"]
