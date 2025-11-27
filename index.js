const express = require('express');
const http = require('http');
const WebSocket = require('ws');
const path = require('path');
var os = require('os');

const app = express();
const server = http.createServer(app);
const wss = new WebSocket.Server({ server });

// publicディレクトリの静的ファイルを提供
app.use(express.static(path.join(__dirname, 'public')));

// WebSocket接続処理
wss.on('connection', (ws) => {
  console.log('Client connected');

  ws.on('message', (message) => {
    // 受信したメッセージを他のすべてのクライアントにブロードキャスト
    wss.clients.forEach((client) => {
      if (client !== ws && client.readyState === WebSocket.OPEN) {
        client.send(message.toString());
      }
    });
  });

  ws.on('close', () => {
    console.log('Client disconnected');
  });
});

const PORT = process.env.PORT || 1234;
server.listen(PORT, () => {
  console.log(`Server is listening on port ${PORT}`);
  console.log('or: http://localhost:'+String(PORT));
});