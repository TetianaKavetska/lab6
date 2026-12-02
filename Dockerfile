FROM node:24-alpine

WORKDIR /app

COPY package*.json ./
RUN npm ci --ignore-scripts

COPY . .

EXPOSE 8080

CMD ["node", "server.js"]
