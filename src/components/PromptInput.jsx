import { useState } from "react";


const API_URL = "https://c7688c2bb2.execute-api.ap-south-1.amazonaws.com/chat";

export default function PromptInput({ setMessages }) {
  console.log("✅ PromptInput rendered");

  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);

  const sendMessageToBackend = async (text) => {
    setMessages((prev) => [...prev, { sender: "user", text }]);
    setLoading(true);

    try {
      const res = await fetch(API_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text }),
      });

      const data = await res.json();

      setTimeout(() => {
        setMessages((prev) => [...prev, { sender: "bot", ...data }]);
        setLoading(false);
      }, 700);
    } catch {
      setMessages((prev) => [
        ...prev,
        { sender: "bot", text: "Server error" },
      ]);
      setLoading(false);
    }
  };

  const sendFromInput = () => {
    if (!input.trim()) return;
    sendMessageToBackend(input);
    setInput("");
  };

  return (
    <div className="prompt-box">
    
      <input
        className="prompt-input"
        value={input}
        onChange={(e) => setInput(e.target.value)}
        placeholder="Type your message..."
        onKeyDown={(e) => e.key === "Enter" && sendFromInput()}
        disabled={loading}
      />

      <button className="send-btn" onClick={sendFromInput} disabled={loading}>
        {loading ? "..." : "➤"}
      </button>
    </div>
  );
}
