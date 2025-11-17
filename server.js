const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const mysql = require('mysql2/promise');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: '*' }
});

// Conexão com MySQL (AJUSTE A SENHA SE PRECISAR)
const pool = mysql.createPool({
  host: 'localhost',
  user: 'root',
  password: 'root1234', // coloque sua senha do MySQL se tiver
  database: 'chatdb'
});

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// ================== ROTAS HTTP (SELECT / UPDATE / DELETE) ==================

// RF 5.2 - Carregar histórico entre dois usuários
app.get('/history', async (req, res) => {
  const { user1, user2 } = req.query;

  if (!user1 || !user2) {
    return res.status(400).json({ error: 'Parâmetros user1 e user2 são obrigatórios.' });
  }

  try {
    const sql = `
      SELECT *
      FROM messages
      WHERE (sender_id = ? AND receiver_id = ?)
         OR (sender_id = ? AND receiver_id = ?)
      ORDER BY created_at ASC
    `;
    const [rows] = await pool.execute(sql, [user1, user2, user2, user1]);
    res.json(rows);
  } catch (err) {
    console.error('Erro ao carregar histórico:', err);
    res.status(500).json({ error: 'Erro ao carregar histórico' });
  }
});

// Editar mensagem (PUT /messages/:id)
app.put('/messages/:id', async (req, res) => {
  const { id } = req.params;
  const { content } = req.body;

  if (!content) {
    return res.status(400).json({ error: 'Conteúdo é obrigatório.' });
  }

  try {
    await pool.execute('UPDATE messages SET content = ? WHERE id = ?', [content, id]);
    res.json({ ok: true });
  } catch (err) {
    console.error('Erro ao editar mensagem:', err);
    res.status(500).json({ error: 'Erro ao editar mensagem' });
  }
});

// Excluir mensagem (DELETE /messages/:id)
app.delete('/messages/:id', async (req, res) => {
  const { id } = req.params;

  try {
    await pool.execute('DELETE FROM messages WHERE id = ?', [id]);
    res.json({ ok: true });
  } catch (err) {
    console.error('Erro ao excluir mensagem:', err);
    res.status(500).json({ error: 'Erro ao excluir mensagem' });
  }
});

// ================== SOCKET.IO (ENVIAR / EDITAR / EXCLUIR) ==================

io.on('connection', (socket) => {
  console.log('Usuário conectado:', socket.id);

  // Entrar na "sala" do usuário (id do usuário)
  socket.on('join', (userId) => {
    socket.join(String(userId));
    console.log('Usuário entrou na sala:', userId);
  });

  // RF 5.1 - Enviar mensagem
  socket.on('chat_message', async (msg) => {
    // msg: { sender_id, receiver_id, content }
    try {
      const [result] = await pool.execute(
        'INSERT INTO messages (sender_id, receiver_id, content) VALUES (?, ?, ?)',
        [msg.sender_id, msg.receiver_id, msg.content]
      );

      const savedMessage = {
        id: result.insertId,
        sender_id: msg.sender_id,
        receiver_id: msg.receiver_id,
        content: msg.content,
        created_at: new Date()
      };

      // Envia para mim e para o outro usuário
      io.to(String(msg.sender_id)).emit('chat_message', savedMessage);
      io.to(String(msg.receiver_id)).emit('chat_message', savedMessage);
    } catch (err) {
      console.error('Erro ao salvar/enviar mensagem:', err);
    }
  });

  // Edição em tempo real
  socket.on('edit_message', async (data) => {
    // data: { id, content, receiver_id }
    try {
      await pool.execute('UPDATE messages SET content = ? WHERE id = ?', [data.content, data.id]);

      // Notifica os dois lados
      io.to(String(data.receiver_id)).emit('edit_message', { id: data.id, content: data.content });
      // opcional: notificar o próprio remetente também
      // io.to(String(data.sender_id)).emit('edit_message', { id: data.id, content: data.content });
    } catch (err) {
      console.error('Erro ao editar mensagem (socket):', err);
    }
  });

  // Exclusão em tempo real
  socket.on('delete_message', async (data) => {
    // data: { id, receiver_id }
    try {
      await pool.execute('DELETE FROM messages WHERE id = ?', [data.id]);

      io.to(String(data.receiver_id)).emit('delete_message', { id: data.id });
      // opcional: notificar o próprio remetente também
      // io.to(String(data.sender_id)).emit('delete_message', { id: data.id });
    } catch (err) {
      console.error('Erro ao excluir mensagem (socket):', err);
    }
  });

  socket.on('disconnect', () => {
    console.log('Usuário desconectado:', socket.id);
  });
});

const PORT = 3000;
server.listen(PORT, () => {
  console.log(`Servidor rodando em http://localhost:${PORT}`);
});
