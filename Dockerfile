# Multi-stage production build for ComfyUI Asset Manager (Nitro + TanStack Start).
# Requires Node >= 22.5 (Node 24 LTS) for built-in node:sqlite.

FROM node:24-slim AS builder
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npm run build

FROM node:24-slim AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV HOST=0.0.0.0
ENV PORT=3000
ENV COMFYUI_OUTPUT_DIR=/comfyui-output
ENV COMFYUI_GALLERY_DB_PATH=/data/gallery-index.sqlite

RUN mkdir -p /data /comfyui-output && chown -R node:node /data /app

COPY --from=builder --chown=node:node /app/.output ./.output

USER node
EXPOSE 3000

CMD ["node", ".output/server/index.mjs"]
