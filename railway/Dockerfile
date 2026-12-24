FROM node:22-bookworm-slim
WORKDIR /app
COPY inference/package.json inference/package-lock.json ./inference/
RUN npm ci --prefix inference --omit=optional --ignore-scripts --no-audit --no-fund
COPY inference/respond.mjs ./inference/respond.mjs
COPY src/web/circuit-context.js ./src/web/circuit-context.js
COPY railway/generate.mjs railway/server.mjs ./railway/
RUN chmod 755 /app /app/railway /app/src /app/src/web /app/inference && \
    chmod 444 railway/*.mjs src/web/circuit-context.js inference/*.mjs inference/package.json
USER node
RUN node -e "import('./railway/generate.mjs').then(() => import('./inference/respond.mjs'))"
CMD ["node","/app/railway/server.mjs"]
