import express from "express";
import { createServer as createViteServer } from "vite";
import dotenv from "dotenv";
import { WebSocketServer, WebSocket } from "ws";
import { createServer } from "http";
import apiRouter from "./server/api";

dotenv.config();

async function startServer() {
  const app = express();
  const httpServer = createServer(app);
  app.use(express.json());
  const PORT = 3000;

  // Shared Wallet Rooms
  const rooms: Record<string, Set<WebSocket>> = {};

  const wss = new WebSocketServer({ server: httpServer });

  wss.on("connection", (ws) => {
    let currentRoom: string | null = null;

    ws.on("message", (data) => {
      const message = JSON.parse(data.toString());

      if (message.type === "join") {
        currentRoom = message.roomId;
        if (!rooms[currentRoom!]) rooms[currentRoom!] = new Set();
        rooms[currentRoom!].add(ws);
        console.log(`User joined room: ${currentRoom}`);
      }

      if (message.type === "sync") {
        if (currentRoom && rooms[currentRoom]) {
          rooms[currentRoom].forEach((client) => {
            if (client !== ws && client.readyState === WebSocket.OPEN) {
              client.send(JSON.stringify({
                type: "update",
                data: message.data,
                sender: message.sender
              }));
            }
          });
        }
      }
    });

    ws.on("close", () => {
      if (currentRoom && rooms[currentRoom]) {
        rooms[currentRoom].delete(ws);
      }
    });
  });

  // API routes
  app.use("/api", apiRouter);

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static("dist"));
  }

  httpServer.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
