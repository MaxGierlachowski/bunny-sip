# Bunny Sip API. Data lives in /data, mount a volume there (Dokploy: Volumes / Mounts).
# No build step and no native addons: Node 24 runs the TypeScript directly and node:sqlite is built in.
FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production DATA_DIR=/data PORT=8787 NODE_NO_WARNINGS=1
COPY server/package.json server/package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts && npm cache clean --force
COPY server/src ./src
COPY shared /shared
# A fresh named volume copies this directory, so it starts out owned by (and private to) the node user.
RUN mkdir -p /data && chown node:node /data && chmod 700 /data
VOLUME /data
EXPOSE 8787
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s CMD wget -qO- http://localhost:8787/api/health || exit 1
USER node
# Requires BETTER_AUTH_SECRET (refuses to start without it) and PUBLIC_URL.
# analytics.env (ANALYTICS_URL, ANALYTICS_SECRET) is an optional Dokploy file mount, see docs/analytics.md.
CMD ["node", "--env-file-if-exists=/app/analytics.env", "src/index.ts"]
