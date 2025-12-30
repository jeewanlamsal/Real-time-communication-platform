// 1. IMPORTING THE TOOLS
import { createServer } from 'node:http'; // Import the standard Node.js engine to handle web traffic
import express from 'express';           // Import Express, which makes handling URLs and routes easier
import { Server } from 'socket.io';      // Import the Socket.io tool for real-time, two-way communication

// 2. INITIALIZING THE SERVER
const app = express();                   // Initialize the Express manager (our "app")
const server = createServer(app);        // Create the actual physical server engine using our Express app

// 3. SETTING UP THE SOCKET "TELEPHONE EXCHANGE"
const io = new Server(server, {          // Create a Socket.io master controller (io) tied to our server
    cors: {                              // Start the Security Configuration (CORS)
        origin: '*',                     // Allow "origin" (any website/port) to connect to this server
    },                                   // Close security config
});                                      // Close Socket.io initialization

// 4. GLOBAL SETTINGS
const ROOM = 'group';                    // Define a constant name for our chat room so we don't make typos

// 5. THE MAIN COMMUNICATION LOGIC
io.on('connection', (socket) => {        // Listen for the "front door" opening; 'socket' is the individual user
    console.log('a user connected', socket.id); // Print the unique ID of the person who just dialed in

      // Listen for 'typing' signal from a specific user
    socket.on('typing', (userName) => {
        // Send it to everyone else so their screen says "[Name] is typing..."
       socket.to(ROOM).emit('userTyping', userName);
    });

      // Listen for 'stopTyping' signal
      socket.on('stopTyping', () => {
       // Tell others to clear the typing indicator
       socket.to(ROOM).emit('userStoppedTyping');
      });

    // LOGIC FOR JOINING:
    socket.on('joinRoom', async (userName) => { // Listen for the user saying "I want to join the room"
        console.log(`${userName} is joining the group.`); // Log the name of the person joining to the console
        await socket.join(ROOM);               // Use the 'join' command to move this specific user into the 'group' bucket

        // BROADCASTING THE JOIN NOTICE:
        // 'socket.to(ROOM)' speaks to everyone in that room EXCEPT the person who just joined
        socket.to(ROOM).emit('roomNotice', userName); // Tell everyone else: "Hey, [Name] is here!"
    });                                        // Close the joinRoom listener

    // LOGIC FOR MESSAGES:
    socket.on('chatMessage', (msg) => {        // Listen for a 'chatMessage' signal coming from a user
        // Forward the message to the rest of the group
        // Again, we use 'socket.to' because the sender already has the message on their screen
        socket.to(ROOM).emit('chatMessage', msg); // Broadcast the message object to every other person in the room
    });                                        // Close the chatMessage listener

    // LOGIC FOR LEAVING:
    socket.on('disconnect', () => {            // Listen for the "hang up" event (user closes tab/loses internet)
        console.log('user disconnected', socket.id); // Log that the specific user has left the building
    });                                        // Close the disconnect listener
});                                            // Close the 'io.on' connection block

// 6. STANDARD WEB ROUTE
app.get('/', (req, res) => {                   // If someone visits the server's IP in a regular browser
    res.send('<h1>Hello world</h1>');          // Send back a simple "Hello world" to prove the server is running
});                                            // Close the web route

// 7. STARTING THE ENGINE
server.listen(4600, () => {                    // Tell the server to start listening for traffic on Port 4600
    console.log('server running at http://localhost:4600'); // Log a success message to the terminal
});                                            // Close the listen block