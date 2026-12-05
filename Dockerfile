FROM node:20-slim
WORKDIR /srv
COPY www ./www
COPY server ./server
RUN cd server && npm install --omit=dev
ENV DATA_DIR=/data PORT=8080 TZ=Asia/Kolkata
VOLUME /data
EXPOSE 8080
CMD ["node", "server/run.js"]
