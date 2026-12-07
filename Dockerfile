# ---- build the React app ----
FROM node:20-bookworm-slim AS client
WORKDIR /client
COPY client/package*.json ./
RUN npm install
COPY client ./
RUN npm run build

# ---- run the API (also serves the built React app) ----
FROM node:20-bookworm-slim
ENV NODE_ENV=production
WORKDIR /app/server
COPY server/package*.json ./
RUN npm install --omit=dev
COPY server ./
COPY --from=client /client/dist /app/client/dist
EXPOSE 5000
CMD ["node", "src/server.js"]
