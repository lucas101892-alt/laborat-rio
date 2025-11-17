const socket = io();

const meInput = document.getElementById('me');
const otherInput = document.getElementById('other');
const btnConnect = document.getElementById('btnConnect');
const btnLoad = document.getElementById('btnLoad');
const messagesDiv = document.getElementById('messages');
const form = document.getElementById('form');
const input = document.getElementById('input');

let me = null;
let other = null;

btnConnect.addEventListener('click', () => {
  me = parseInt(meInput.value);
  other = parseInt(otherInput.value);

  if (!me || !other) {
    alert('Informe os dois IDs');
    return;
  }

  socket.emit('join', me);
  alert('Conectado como usuário ' + me);
});

// RF 5.2 - carregar histórico
btnLoad.addEventListener('click', async () => {
  if (!me || !other) {
    alert('Conecte-se primeiro');
    return;
  }

  const url = `/history?user1=${me}&user2=${other}`;
  const res = await fetch(url);
  const data = await res.json();

  messagesDiv.innerHTML = '';
  data.forEach(m => addMessageToUI(m));
});

// RF 5.1 - enviar mensagem
form.addEventListener('submit', (e) => {
  e.preventDefault();
  if (!input.value || !me || !other) return;

  const msg = {
    sender_id: me,
    receiver_id: other,
    content: input.value
  };

  socket.emit('chat_message', msg);
  input.value = '';
});

// receber mensagem (minha ou do outro)
socket.on('chat_message', (msg) => {
  addMessageToUI(msg);
});

// receber edição em tempo real
socket.on('edit_message', (data) => {
  const msgDiv = messagesDiv.querySelector(`.message[data-id='${data.id}']`);
  if (msgDiv) {
    const textSpan = msgDiv.querySelector('.text');
    if (textSpan) {
      textSpan.textContent = data.content;
    }
  }
});

// receber exclusão em tempo real
socket.on('delete_message', (data) => {
  const msgDiv = messagesDiv.querySelector(`.message[data-id='${data.id}']`);
  if (msgDiv) {
    msgDiv.remove();
  }
});

// delegação de eventos para botões editar/excluir
messagesDiv.addEventListener('click', async (e) => {
  const btn = e.target;

  if (btn.classList.contains('btn-edit')) {
    const msgDiv = btn.closest('.message');
    const id = msgDiv.dataset.id;
    const textSpan = msgDiv.querySelector('.text');
    const antigo = textSpan.textContent;
    const novo = prompt('Editar mensagem:', antigo);
    if (novo && novo !== antigo) {
      const res = await fetch(`/messages/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: novo })
      });
      if (res.ok) {
        textSpan.textContent = novo;
        socket.emit('edit_message', { id, content: novo, receiver_id: other });
      } else {
        alert('Erro ao editar mensagem');
      }
    }
  }

  if (btn.classList.contains('btn-delete')) {
    const msgDiv = btn.closest('.message');
    const id = msgDiv.dataset.id;
    if (confirm('Deseja excluir esta mensagem?')) {
      const res = await fetch(`/messages/${id}`, {
        method: 'DELETE'
      });
      if (res.ok) {
        msgDiv.remove();
        socket.emit('delete_message', { id, receiver_id: other });
      } else {
        alert('Erro ao excluir mensagem');
      }
    }
  }
});

function addMessageToUI(m) {
  const type = (m.sender_id == me) ? 'me' : 'other';

  const div = document.createElement('div');
  div.classList.add('message', type);
  if (m.id) {
    div.dataset.id = m.id;
  }

  div.innerHTML = `
    <strong>${type === 'me' ? 'Você' : 'Contato'}:</strong>
    <span class="text">${m.content}</span>
    ${type === 'me' ? `
      <button class="btn-edit">Editar</button>
      <button class="btn-delete">Excluir</button>
    ` : ''}
  `;
  messagesDiv.appendChild(div);
  messagesDiv.scrollTop = messagesDiv.scrollHeight;
}
