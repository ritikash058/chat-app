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

io.on('connection', (socket) => {
    console.log('A user connected.');

    socket.username = 'Anon';
    socket.on('chat message',(msg) => {
        console.log('Message received:', msg);
        io.emit('chat message', {
            username: socket.username,
            message: msg,
            timestamp: new Date().toISOString()
        });
    });

    socket.on('set username', (username) => {
        const oldUsername = socket.username;
        socket.username = username || 'Anon';
        io.emit('user joined', {
            oldUsername: oldUsername,
            newUsername: socket.username,
        })
    })

    socket.on("disconnect", () => {
        console.log('A user disconnected.');
        io.emit('user left', { username : socket.username});
    });
});

const PORT = 3000;
server.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`)
});