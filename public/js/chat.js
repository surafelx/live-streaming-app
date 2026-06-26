const chatInput = document.getElementById('chatInput');
const sendMessageBtn = document.getElementById('sendMessage');
const chatMessages = document.getElementById('chatMessages');

function sendChatMessage() {
  const message = chatInput.value.trim();
  if (!message) return;

  socket.emit('chat-message', {
    message: message,
    username: username || 'Broadcaster',
    roomId: roomId
  });

  chatInput.value = '';
}

sendMessageBtn.addEventListener('click', sendChatMessage);
chatInput.addEventListener('keypress', (e) => {
  if (e.key === 'Enter') {
    sendChatMessage();
  }
});

socket.on('chat-message', (data) => {
  const msgEl = document.createElement('div');
  msgEl.className = 'chat-message';
  msgEl.innerHTML = `
    <div class="username">${escapeHtml(data.username)}</div>
    <div class="text">${escapeHtml(data.message)}</div>
    <div class="timestamp">${formatTime(data.timestamp)}</div>
  `;
  chatMessages.appendChild(msgEl);
  chatMessages.scrollTop = chatMessages.scrollHeight;
});

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}
