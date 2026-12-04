FROM --platform=$BUILDPLATFORM node:22.23.3-alpine AS build-client

WORKDIR /app/client

COPY client/package.json client/package-lock.json ./
RUN npm ci --legacy-peer-deps

COPY client/ ./
ARG VITE_APP_GOOGLE_API_KEY
ARG VITE_APP_VERSION
ENV VITE_APP_GOOGLE_API_KEY=$VITE_APP_GOOGLE_API_KEY
ENV VITE_APP_VERSION=$VITE_APP_VERSION
RUN npm run build

FROM --platform=$BUILDPLATFORM node:22.23.3-alpine AS build-server

WORKDIR /app/server

COPY server/package.json server/package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts

FROM node:22.23.3-alpine

WORKDIR /app

COPY --from=build-server /app/server/node_modules ./server/node_modules
COPY server/ ./server/
COPY --from=build-client /app/client/dist ./client/dist

ENV NODE_ENV=production
EXPOSE 3000

WORKDIR /app/server
CMD ["node", "index"]
