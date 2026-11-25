# The lolpredictor.pro site on Railway: the home page plus Draftdle, served by Caddy.
# (Vercel ignores this file and builds web/ from vercel.json.)
FROM node:22-alpine AS build
WORKDIR /app/web
COPY web/package.json web/package-lock.json ./
RUN npm ci
COPY web/ ./
RUN npm run build

FROM caddy:2.8-alpine
COPY site/Caddyfile /etc/caddy/Caddyfile
COPY site/home /srv/home
COPY --from=build /app/web/dist /srv/draftdle
