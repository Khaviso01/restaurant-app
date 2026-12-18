# Build customer and admin applications
FROM node:24-alpine AS build

WORKDIR /app

COPY client/package*.json ./client/
COPY admin/package*.json ./admin/

RUN npm --prefix client ci && npm --prefix admin ci

COPY client ./client
COPY admin ./admin

RUN npm --prefix client run build && npm --prefix admin run build

# Production server
FROM node:24-alpine

WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3000
ENV DB_PATH=/app/data/feasts.sqlite

COPY package.json package-lock.json ./

RUN npm ci --omit=dev --no-audit --no-fund

COPY server ./server
COPY downloads ./downloads

COPY --from=build /app/client/dist ./client/dist
COPY --from=build /app/admin/dist ./admin/dist

EXPOSE 3000

CMD ["node", "server/index.mjs"]