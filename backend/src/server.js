import http from "node:http";
import { createApp } from "./app.js";
import { env } from "./config/env.js";
import { initializeSocket } from "./socket/index.js";

const app = createApp();
const server = http.createServer(app);
const io = initializeSocket(server);

server.listen(env.PORT, () => {
  console.log(
    `Krikbuzz Live backend listening on http://localhost:${env.PORT} (${env.NODE_ENV})`
  );
  console.log(`Health endpoint: http://localhost:${env.PORT}/api/health`);
  console.log(`Allowed CORS origins: ${env.allowedOrigins.join(", ")}`);
});

function shutdown(signal) {
  console.log(`\nReceived ${signal}. Shutting down gracefully...`);
  io.close();
  server.close(() => {
    console.log("HTTP server closed.");
    process.exit(0);
  });
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
