FROM node:22-slim

RUN npm install -g pnpm@11.9.0

WORKDIR /app

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
RUN pnpm install --frozen-lockfile --ignore-scripts

COPY . .

# Public pages are prerendered, so the site address is needed at build time
ARG SITE_URL=https://solertianovarum.com
ENV SITE_URL=$SITE_URL
RUN pnpm run build

EXPOSE 3004
USER node
CMD ["node_modules/.bin/tsx", "server.ts"]
