const socket = io();

// ---------- DOM ----------
const form = document.getElementById('form');
const messageInput = document.getElementById('input');
const messages = document.getElementById('messages');

const usernameForm = document.getElementById('username-form');
const usernameInput = document.getElementById('username-input');
const currentUsernameEl = document.getElementById('current-username');
const myAvatar = document.getElementById('my-avatar');

const roomList = document.getElementById('room-list');
const createRoomForm = document.getElementById('create-room');
const newRoomInput = document.getElementById('new-room');
const roomTitle = document.getElementById('room-title');
const roomSubtitle = document.getElementById('room-subtitle');

const userList = document.getElementById('user-list');
const userCount = document.getElementById('user-count');
const typingIndicator = document.getElementById('typing-indicator');
const typingText = document.getElementById('typing-text');

const sidebar = document.getElementById('sidebar');
const backdrop = document.getElementById('backdrop');
const openSidebarBtn = document.getElementById('open-sidebar');
const closeSidebarBtn = document.getElementById('close-sidebar');

// ---------- State ----------
const DEFAULT_ROOMS = ['general', 'random'];
let currentUsername = 'Anon';
let currentRoom = 'general';
let typingTimeout;

// ---------- Helpers ----------
function initials(name) {
  return (name || '?').trim().charAt(0).toUpperCase() || '?';
}

function formatTime(iso) {
  const date = iso ? new Date(iso) : new Date();
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function scrollToBottom() {
  messages.scrollTop = messages.scrollHeight;
}

function addSystemMessage(text) {
  const item = document.createElement('li');
  item.className = 'system-message';
  item.textContent = text;
  messages.appendChild(item);
  scrollToBottom();
}

function addChatMessage({ username, message, timestamp }) {
  const isMe = username === currentUsername;

  const item = document.createElement('li');
  item.className = `message${isMe ? ' me' : ''}`;

  const avatar = document.createElement('div');
  avatar.className = 'avatar';
  avatar.textContent = initials(username);

  const bubble = document.createElement('div');
  bubble.className = 'bubble';

  const meta = document.createElement('div');
  meta.className = 'bubble-meta';

  const author = document.createElement('span');
  author.className = 'bubble-author';
  author.textContent = isMe ? 'You' : username;

  const time = document.createElement('span');
  time.className = 'bubble-time';
  time.textContent = formatTime(timestamp);

  const text = document.createElement('div');
  text.className = 'bubble-text';
  text.textContent = message;

  meta.append(author, time);
  bubble.append(meta, text);
  item.append(avatar, bubble);
  messages.appendChild(item);
  scrollToBottom();
}

function addRoomToList(roomName) {
  if (roomList.querySelector(`[data-room="${CSS.escape(roomName)}"]`)) return;
  const roomItem = document.createElement('li');
  roomItem.className = 'room';
  roomItem.dataset.room = roomName;
  roomItem.textContent = roomName;
  if (roomName === currentRoom) roomItem.classList.add('active');
  roomList.appendChild(roomItem);
}

function setActiveRoom(room) {
  currentRoom = room;
  roomTitle.textContent = room;
  document.querySelectorAll('.room').forEach((r) => {
    r.classList.toggle('active', r.dataset.room === room);
  });
}

function joinRoom(room) {
  socket.emit('join room', room);
  setActiveRoom(room);
  messages.innerHTML = '';
  closeSidebar();
}

function updateProfile() {
  currentUsernameEl.textContent = currentUsername;
  myAvatar.textContent = initials(currentUsername);
}

function openSidebar() {
  sidebar.classList.add('open');
  backdrop.classList.add('visible');
}

function closeSidebar() {
  sidebar.classList.remove('open');
  backdrop.classList.remove('visible');
}

// ---------- Init ----------
DEFAULT_ROOMS.forEach(addRoomToList);
updateProfile();

socket.on('connect', () => {
  roomSubtitle.textContent = 'Connected';
  joinRoom(currentRoom);
});

socket.on('disconnect', () => {
  roomSubtitle.textContent = 'Reconnecting…';
});

// ---------- UI events ----------
openSidebarBtn.addEventListener('click', openSidebar);
closeSidebarBtn.addEventListener('click', closeSidebar);
backdrop.addEventListener('click', closeSidebar);

roomList.addEventListener('click', (e) => {
  const roomEl = e.target.closest('.room');
  if (roomEl && roomEl.dataset.room !== currentRoom) {
    joinRoom(roomEl.dataset.room);
  }
});

createRoomForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const roomName = newRoomInput.value.trim();
  if (roomName && !roomList.querySelector(`[data-room="${CSS.escape(roomName)}"]`)) {
    socket.emit('create room', roomName);
    newRoomInput.value = '';
  }
});

usernameForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const newUsername = usernameInput.value.trim();
  if (newUsername) {
    socket.emit('set username', newUsername);
    currentUsername = newUsername;
    updateProfile();
    usernameInput.value = '';
  }
});

messageInput.addEventListener('input', () => {
  if (!typingTimeout) socket.emit('typing', true);
  clearTimeout(typingTimeout);
  typingTimeout = setTimeout(() => {
    socket.emit('typing', false);
    typingTimeout = null;
  }, 1000);
});

form.addEventListener('submit', (e) => {
  e.preventDefault();
  const message = messageInput.value.trim();
  if (!message) return;

  socket.emit('chat message', { message, room: currentRoom });
  messageInput.value = '';

  if (typingTimeout) {
    clearTimeout(typingTimeout);
    typingTimeout = null;
    socket.emit('typing', false);
  }
});

// ---------- Socket events ----------
socket.on('room list', (rooms) => rooms.forEach(addRoomToList));

socket.on('room created', addRoomToList);

socket.on('joined room', (room) => {
  addSystemMessage(`You joined #${room}`);
});

socket.on('room message', (data) => {
  addSystemMessage(data.message);
});

socket.on('chat message', addChatMessage);

socket.on('user joined', (data) => {
  if (data.oldUsername === 'Anon' || data.oldUsername === 'Anonymous') {
    addSystemMessage(`${data.newUsername} has joined the chat`);
  } else {
    addSystemMessage(`${data.oldUsername} is now known as ${data.newUsername}`);
  }
});

socket.on('user left', (data) => {
  addSystemMessage(`${data.username} has left the chat`);
});

socket.on('user list', (data) => {
  if (data.room !== currentRoom) return;

  userList.innerHTML = '';
  userCount.textContent = data.users.length;
  roomSubtitle.textContent = `${data.users.length} member${data.users.length === 1 ? '' : 's'} online`;

  data.users.forEach((user) => {
    const li = document.createElement('li');

    const avatar = document.createElement('div');
    avatar.className = 'avatar online-dot';
    avatar.textContent = initials(user.username);

    const name = document.createElement('span');
    name.className = 'user-name';
    name.textContent = user.username === currentUsername ? `${user.username} (you)` : user.username;

    li.append(avatar, name);

    if (user.isTyping) {
      const typing = document.createElement('span');
      typing.className = 'typing';
      typing.textContent = 'typing…';
      li.appendChild(typing);
    }

    userList.appendChild(li);
  });
});

socket.on('typing users', (usernames) => {
  const others = usernames.filter((u) => u !== currentUsername);
  if (others.length > 0) {
    typingText.textContent = `${others.join(', ')} ${others.length > 1 ? 'are' : 'is'} typing…`;
    typingIndicator.classList.add('visible');
  } else {
    typingIndicator.classList.remove('visible');
  }
});
