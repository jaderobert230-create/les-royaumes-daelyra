FROM node:22-alpine
WORKDIR /app
COPY server/package*.json ./server/
RUN cd server && npm install --omit=dev
COPY . ./repo/
WORKDIR /app/repo/server
ENV NODE_ENV=production
EXPOSE 8080
CMD ["npm","start"]
