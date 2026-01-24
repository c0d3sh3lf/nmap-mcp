# Build
FROM node:22-alpine AS build
RUN apk add --no-cache python3 make g++ nmap
WORKDIR /app
COPY dist/* ./

# Runtime
FROM node:22-alpine
RUN apk add --no-cache nmap
USER node
WORKDIR /app
ENV NODE_ENV=production
ENV MCP_TRANSPORT=http
ENV PORT=8080
EXPOSE 8080
CMD ["node", "index.js"]
