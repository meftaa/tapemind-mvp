FROM oven/bun:1.3.5-slim
WORKDIR /app
COPY --chown=bun:bun --chmod=0444 railway/generate.mjs ./generate.mjs
USER bun
CMD ["bun", "generate.mjs"]
