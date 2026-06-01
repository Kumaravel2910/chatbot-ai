import { useEffect, useState } from "react";
// import Sidebar from "../components/Sidebar";
import ChatArea from "../components/ChatArea";

export default function ChatPage() {
  const [messages, setMessages] = useState([]);
  const [isOpen, setIsOpen] = useState(false);
  const [showOptions, setShowOptions] = useState(true);
  const [context, setContext] = useState({});

  // Load chat from localStorage
  useEffect(() => {
    const saved = localStorage.getItem("chat_messages");
    if (saved) setMessages(JSON.parse(saved));
  }, []);

  // Save chat to localStorage
  useEffect(() => {
    localStorage.setItem("chat_messages", JSON.stringify(messages));
  }, [messages]);

  // Inject first bot message when chat opens
  useEffect(() => {
    if (isOpen && messages.length === 0) {
      setMessages([{ sender: "bot", text: "Hello 👋 Welcome to OotyGo. How can I help you ?" }]);
      setShowOptions(true);
    }
  },[isOpen, messages.length]);

  // 🔹 CLEAR CHAT FUNCTION
  const clearChat = () => {
    localStorage.removeItem("chat_messages");
    setMessages([{ sender: "bot", text: "Hello 👋 Welcome to OotyGo. How can I help you ?" }]);
    setShowOptions(true);
  };

  return (
    <>
      {!isOpen && (
        <div className="chat-float-btn" onClick={() => setIsOpen(true)}>
          💬
        </div>
      )}

      {isOpen && (
        <div className="chat-popup">
          <div className="chat-header">
            <span style={{ fontSize: "22px", fontWeight: "bold" }}>
              Chat Support
            </span>

            <div>
              <button
                style={{
                  marginLeft: "30px",
                  fontWeight: "bold",
                  padding: " 4px 10px",
                }}
                onClick={clearChat}
                title="Clear Chat"
              >
                CLEAR
              </button>
              <button
                style={{ marginLeft: "30px", padding: " 4px 10px" }}
                onClick={() => setIsOpen(false)}
              >
                ✕
              </button>
            </div>
          </div>

          <div className="chat-body">
            {/* <Sidebar /> */}
            <ChatArea
              messages={messages}
              setMessages={setMessages}
              showOptions={showOptions}
              setShowOptions={setShowOptions}
              context={context}
              setContext={setContext}
            />
          </div>
        </div>
      )}
    </>
  );
}
