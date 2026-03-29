import 'dotenv/config';
import mongoose from 'mongoose';
import http from 'http';
import { Server as SocketServer } from 'socket.io';
import app from './app';

const DB = process.env.MONGO_URI;
if (!DB) {
  console.error('DB connection error: MONGO_URI is not defined.');
  process.exit(1);
}

mongoose
  .connect(DB)
  .then(() => console.log('DB connected successfully'))
  .catch((err) => {
    console.error('DB connection error:', err);
    process.exit(1);
  });

const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;
const HOST = process.env.HOST || '0.0.0.0';

const server = http.createServer(app);

export const io = new SocketServer(server, {
  cors: { origin: '*', methods: ['GET', 'POST'] },
});

io.on('connection', (socket) => {
  console.log('Socket connected:', socket.id);
});

server.listen(PORT, HOST, () => {
  console.log(`App listening on http://${HOST}:${PORT}`);
});
