# UNTESTED in this repository's build environment (no Docker daemon was available). Review before use.
FROM node:22-slim AS build
WORKDIR /app
COPY . .
RUN npm ci && npm run build
FROM node:22-slim
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app /app
EXPOSE 3000
# web:    npm start      worker: npm run worker      (run both; the worker is the reliable delivery path)
CMD ["npm", "start"]
