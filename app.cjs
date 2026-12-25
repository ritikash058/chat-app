const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path')

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.static(path.join(__dirname, 'public'))); //server static files

app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public' , 'index.html'));
});
const rooms = new Set(['general', 'random']);
const usersInRooms = new Map();
const typingUsers = new Map();
io.on('connection', (socket) => {
    console.log('A user connected.');

    socket.username = 'Anon';

    // Send the full list of existing rooms to the newly connected client
    socket.emit('room list', Array.from(rooms));

    socket.on('set username', (username) => {
        const oldUsername = socket.username;
        socket.username = username || 'Anon';
        io.emit('user joined', {
            oldUsername: oldUsername,
            newUsername: socket.username,
        })
    })
    socket.on('join room', (room) => {
        // Leave all rooms except the default one
        socket.rooms.forEach(r => {
        if (r !== socket.id) {
            socket.leave(r);
            socket.emit('left room', r);
        }
        });

        // Join the new room
        socket.join(room);
        socket.emit('joined room', room);

        // Notify others in the room
        socket.to(room).emit('room message', {
        username: 'System',
        message: `${socket.username} has joined the room`,
        timestamp: new Date().toISOString()
        });
        // Initialize user data for the room
     if (!usersInRooms.has(room)) {
         usersInRooms.set(room, new Map());
         typingUsers.set(room, new Set());
     }

     // Add user to room
     usersInRooms.get(room).set(socket.id, {
         username: socket.username,
         id: socket.id
     });
    
     // Send updated user list to room
     updateUserList(room);
    });

    socket.on('create room', (roomName) => {
    if (!rooms.has(roomName)) {
        rooms.add(roomName);
        io.emit('room created', roomName);
        }
    });

    socket.on('chat message', (data) => {
        const room = Array.from(socket.rooms).find(r => r !== socket.id) || 'general';
        io.to(room).emit('chat message', {
        username: socket.username,
        message: data.message,
        timestamp: new Date().toISOString(),
        room: room
        });
    });

    socket.on('typing', (isTyping) => {
     const room = Array.from(socket.rooms).find(r => r !== socket.id);
     if (!room) return;
    
     if (isTyping) {
         typingUsers.get(room).add(socket.username);
     } else {
         typingUsers.get(room).delete(socket.username);
     }
    
     // Notify room about typing users
     io.to(room).emit('typing users', Array.from(typingUsers.get(room)));
   });

    socket.on("disconnect", () => {
        console.log('A user disconnected.');
        io.emit('user left', { username : socket.username});
        Array.from(usersInRooms.entries()).forEach(([room, users]) => {
         if (users.has(socket.id)) {
            users.delete(socket.id);
            typingUsers.get(room)?.delete(socket.username);
            updateUserList(room);
         }
     });
    });

    function updateUserList(room) {
     const users = Array.from(usersInRooms.get(room)?.values() || []);
     io.to(room).emit('user list', {
         room: room,
         users: users.map(u => ({
            username: u.username,
            isTyping: typingUsers.get(room)?.has(u.username) || false
         }))
     });
   }
});

const PORT = 3000;
server.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`)
});