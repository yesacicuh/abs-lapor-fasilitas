FROM node:20-alpine

# Build tools untuk kompilasi native addon better-sqlite3
RUN apk add --no-cache python3 make g++

WORKDIR /app

COPY package*.json ./
RUN npm ci --omit=dev

COPY src ./src

RUN mkdir -p /app/src/db

EXPOSE 3003

CMD ["node", "src/server.js"]