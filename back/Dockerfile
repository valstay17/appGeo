# Usar Node.js LTS como base
FROM node:22-alpine

# Instalar dependencias del sistema para Prisma
RUN apk add --no-cache openssl

# Establecer directorio de trabajo
WORKDIR /app

# Copiar archivos de dependencias
COPY package*.json ./
COPY prisma ./prisma/

# Instalar dependencias
RUN npm install

# Copiar el resto del código
COPY . .

# Generar cliente de Prisma
RUN npx prisma generate

# Exponer puerto
EXPOSE 3000

# Crear directorio para uploads y apk
RUN mkdir -p /app/uploads /app/apk

# Comando para ejecutar migraciones y arrancar el servidor
CMD npx prisma migrate deploy && npm run start

