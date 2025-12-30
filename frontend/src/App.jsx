import { useEffect, useRef, useState } from "react";
import { connectWS } from "./ws";

export default function App() {
  // --- THE "SECRET NOTEBOOKS" (Refs) ---
  // 1. Socket Ref: Holds the "phone line" (connection) so it doesn't drop when the screen blinks.
  const socket = useRef(null);

  // 2. Scroll Ref: Points to an invisible div at the bottom so we can auto-scroll the chat.
  const messagesEndRef = useRef(null);

  // 3. Typing Timer Ref: A secret notebook to store our "stopwatch" for the typing indicator.
  const typingTimeoutRef = useRef(null);

  // --- THE "WHITEBOARDS" (State) ---
  const [userName, setUserName] = useState("");         // Stores your identity
  const [showNamePopup, setShowNamePopup] = useState(true); // Controls if we see the login screen
  const [inputName, setInputName] = useState("");       // Stores what you type in the login box
  const [messages, setMessages] = useState([]);         // The list of all chat bubbles
  const [text, setText] = useState("");                 // Stores what you are currently typing in the chat
  const [typingUser, setTypingUser] = useState("");     // Stores the name of the OTHER person typing

  // --- ROBOT 1: The Connection Manager ---
  useEffect(() => {
    // A. Start the connection
    const socketInstance = connectWS();
    socket.current = socketInstance; // Store it in our ref notebook

    // B. Listener: Someone joined (System notice)
    socketInstance.on("roomNotice", (user) => {
      console.log(`${user} joined the chat`);
    });

    // C. Listener: Someone sent a message
    socketInstance.on("chatMessage", (msg) => {
      setMessages((prev) => [...prev, msg]); // Add to whiteboard
    });

    // D. Listener: Someone ELSE started typing (Signal from server)
    socketInstance.on('userTyping', (name) => {
      setTypingUser(name); // Update whiteboard to show "[Name] is typing..."
    });

    // E. Listener: Someone ELSE stopped typing
    socketInstance.on('userStoppedTyping', () => {
      setTypingUser(''); // Clear the typing indicator from the UI
    });

    // F. Cleanup: Hang up the phone when the component dies
    return () => {
      socketInstance.off("roomNotice");
      socketInstance.off("chatMessage");
      socketInstance.off("userTyping");
      socketInstance.off("userStoppedTyping");
      socketInstance.disconnect();
    };
  }, []); // Only run once on load

  // --- ROBOT 2: The Scroller ---
  useEffect(() => {
    // Automatically move the screen to the bottom whenever 'messages' changes
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // --- THE TYPING LOGIC (The "Mouth") ---
  function handleTextChange(e) {
    const val = e.target.value; // Get the current value from the textarea
    setText(val);               // Update our local whiteboard so you see what you type

    // 1. Tell the server: "I am typing right now!"
    if (socket.current) {
      socket.current.emit('typing', userName);
    }

    // 2. Handle the "Stop Typing" logic (Debouncing)
    // Clear any previous stopwatch we had running
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);

    // Start a new 2-second stopwatch. If the user doesn't press a key for 2 seconds...
    typingTimeoutRef.current = setTimeout(() => {
      // ...tell the server: "I have stopped typing."
      socket.current.emit('stopTyping');
    }, 2000);
  }

  // --- HELPER: Submit Name ---
  function handleNameSubmit(e) {
    e.preventDefault(); // Stop page refresh
    const trimmed = inputName.trim();
    if (!trimmed) return;
    socket.current.emit("joinRoom", trimmed); // Join the socket room
    setUserName(trimmed); // Save identity
    setShowNamePopup(false); // Switch to chat screen
  }

  // --- HELPER: Send Message ---
  function sendMessage() {
    const t = text.trim();
    if (!t) return;

    // Create message object
    const msg = {
      id: Date.now(),
      sender: userName,
      text: t,
      ts: Date.now(),
    };

    setMessages((prev) => [...prev, msg]); // Add to my screen instantly
    socket.current.emit("chatMessage", msg); // Send to everyone else
    
    // Logic: If I send a message, I am definitely done typing. Tell server.
    socket.current.emit('stopTyping');
    setText(""); // Clear the input box
  }

  // --- HELPER: Enter Key Logic ---
  function handleKeyDown(e) {
    if (e.key === "Enter" && !e.shiftKey) { // Pressing Enter without Shift sends
      e.preventDefault(); 
      sendMessage();
    }
  }

  // --- HELPER: Time Formatter ---
  function formatTime(ts) {
    const d = new Date(ts);
    const hh = String(d.getHours()).padStart(2, "0");
    const mm = String(d.getMinutes()).padStart(2, "0");
    return `${hh}:${mm}`;
  }

  // --- THE UI RENDER ---
  return (
    <div className="min-h-screen flex items-center justify-center bg-zinc-100 p-4 font-inter">
      
      {/* 1. POPUP SCREEN */}
      {showNamePopup && (
        <div className="fixed inset-0 flex items-center justify-center z-40 bg-black/50">
          <div className="bg-white rounded-xl shadow-lg max-w-md p-6 w-full">
            <h1 className="text-xl font-semibold text-black">Enter your name</h1>
            <form onSubmit={handleNameSubmit} className="mt-4">
              <input
                autoFocus
                value={inputName}
                onChange={(e) => setInputName(e.target.value)}
                className="w-full border border-gray-200 rounded-md px-3 py-2 outline-green-500"
                placeholder="Your name"
              />
              <button type="submit" className="block ml-auto mt-3 px-4 py-1.5 rounded-full bg-green-500 text-white">
                Continue
              </button>
            </form>
          </div>
        </div>
      )}

      {/* 2. CHAT SCREEN */}
      {!showNamePopup && (
        <div className="w-full max-w-2xl h-[90vh] bg-white rounded-xl shadow-md flex flex-col overflow-hidden">
          
          {/* Header Section */}
          <div className="px-4 py-3 border-b border-gray-200 bg-gray-50">
            <div className="text-sm font-medium">Realtime Group Chat</div>
            {/* THIS IS WHERE THE "TYPING..." TEXT APPEARS */}
            <div className="text-xs text-green-600 h-4 italic">
              {typingUser ? `${typingUser} is typing...` : ""}
            </div>
          </div>

          {/* Messages Area */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#E5DDD5] flex flex-col">
            {messages.map((m) => {
              const mine = m.sender === userName;
              return (
                <div key={m.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
                  <div className={`max-w-[75%] p-2 px-3 rounded-lg text-sm shadow-sm ${mine ? "bg-[#DCF8C6]" : "bg-white"}`}>
                    <div className="break-words whitespace-pre-wrap">{m.text}</div>
                    <div className="text-[10px] text-gray-500 text-right">{formatTime(m.ts)}</div>
                  </div>
                </div>
              );
            })}
            {/* Auto-scroll target */}
            <div ref={messagesEndRef} />
          </div>

          {/* Input Section */}
          <div className="p-3 bg-[#F0F2F5]">
            <div className="flex items-center gap-2 bg-white px-4 py-2 rounded-full border border-gray-200">
              <textarea
                rows={1}
                value={text}
                onChange={handleTextChange} // This triggers the typing signal
                onKeyDown={handleKeyDown}
                placeholder="Type a message..."
                className="flex-1 resize-none outline-none text-sm py-2"
              />
              <button onClick={sendMessage} className="text-green-600 font-bold px-2">Send</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}