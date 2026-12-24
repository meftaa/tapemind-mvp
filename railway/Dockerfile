FROM node:22-bookworm-slim
WORKDIR /app
COPY inference/package*.json ./inference/
RUN npm ci --prefix inference --omit=optional --ignore-scripts --no-audit --no-fund
COPY --chmod=0444 inference/respond.mjs ./inference/
COPY --chmod=0444 src/web/circuit-context.js ./src/web/
COPY --chmod=0444 railway/*.mjs ./railway/
USER node
CMD ["node","railway/server.mjs"]
