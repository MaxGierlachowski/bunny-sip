# Bunny Sip API. Data lives in /data, mount a volume there (Dokploy: Volumes / Mounts).
FROM node:24-alpine
WORKDIR /app
COPY server/package.json server/package-lock.json ./
RUN npm ci --omit=dev
COPY server/src ./src
COPY shared /shared
ENV NODE_ENV=production DATA_DIR=/data PORT=8787 NODE_NO_WARNINGS=1
VOLUME /data
EXPOSE 8787
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s CMD wget -qO- http://localhost:8787/api/health || exit 1
USER node
CMD ["node", "src/index.ts"]
