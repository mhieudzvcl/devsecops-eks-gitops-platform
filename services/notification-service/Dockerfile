# syntax=docker/dockerfile:1.7
FROM node:26.15-alpine AS builder
WORKDIR /app

COPY package*.json nest-cli.json tsconfig.json ./
RUN npm install --no-audit --no-fund
COPY src ./src
RUN npm run build

FROM node:26.15-alpine AS runtime
LABEL org.opencontainers.image.title="notification-service" \
      org.opencontainers.image.description="Hardened NestJS Notification Service for DevSecOps EKS GitOps Platform" \
      org.opencontainers.image.source="https://github.com/mhieudzvcl/devsecops-eks-gitops-platform"

RUN apk add --no-cache dumb-init

ENV NODE_ENV=production \
    PORT=8085

WORKDIR /app
COPY --from=builder --chown=node:node /app/package*.json ./
RUN npm install --omit=dev --no-audit --no-fund && npm cache clean --force
COPY --from=builder --chown=node:node /app/dist ./dist

USER node
EXPOSE 8085

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:8085/api/v1/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

ENTRYPOINT ["dumb-init", "--"]
CMD ["node", "dist/main.js"]
