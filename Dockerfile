# Build
FROM node:22-alpine AS build
RUN apk add --no-cache python3 make g++ nmap
WORKDIR /app
COPY package*.json ./
RUN npm ci
RUN npm install --save-dev @types/xml2js tsup tsx typescript 
COPY . .
RUN npm run build

# Runtime
FROM node:22-alpine
RUN apk add --no-cache nmap
USER node
WORKDIR /app
ENV NODE_ENV=production
ENV MCP_TRANSPORT=http
ENV PORT=8080
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
EXPOSE 8080
CMD ["node", "dist/index.js"]