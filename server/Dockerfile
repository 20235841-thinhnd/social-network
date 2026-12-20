FROM node:22-bookworm-slim
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY package.json package-lock.json ./
RUN npm ci --include=dev --legacy-peer-deps --no-audit --no-fund
COPY . .
RUN npm run build

ENV NODE_ENV=production PORT=5000
USER node
EXPOSE 5000
CMD ["node", "--import", "tsx", "server.ts", "--prod"]
