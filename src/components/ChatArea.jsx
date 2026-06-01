import { useEffect, useRef, useState } from "react";
import Message from "./Message";
import PromptInput from "./PromptInput";

const API_URL = "https://c7688c2bb2.execute-api.ap-south-1.amazonaws.com/chat";
export default function ChatArea({
  messages,
  setMessages,
  showOptions,
  setShowOptions,
}) {


    // ✅ ADD THIS HERE
  window.addBotMessage = (msg) => {
    setMessages(prev => [
      ...prev,
      { sender: "bot", ...msg }
    ]);
  };
  
  const bottomRef = useRef(null);
  const [context, setContext] = useState({});
  const [bookingId, setBookingId] = useState(null);

  // Auto scroll
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const sendOption = async (text) => {
    // Save selected package
    if (
      ["private group", "couples", "friends & family", "customizable"].includes(
        text.toLowerCase(),
      )
    ) {
      setContext({ packageType: text.toLowerCase() });
    }

    setMessages((prev) => [...prev, { sender: "user", text }]);
    // setShowOptions(false);
    const newContext = {
      ...context,
    };
    try {
      const res = await fetch(API_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: text,
          context: newContext,
        }),
      });

      const data = await res.json();
      console.log("🤖 BOT RESPONSE:", data);

      let currentBookingId = bookingId;
      if (data?.data?.bookingId) {
  localStorage.setItem("bookingId", data.data.bookingId);
  console.log("🔥 Stored bookingId (ChatArea):", data.data.bookingId);
}

if (data.bookingId) {
  currentBookingId = data.bookingId;
  setBookingId(data.bookingId);
}


     setTimeout(() => {
  setMessages((prev) => [
    ...prev,
    {
      sender: "bot",
      ...data,
      data: {
        ...data.data,
        bookingId: currentBookingId, // ✅ FIX HERE
      },
    },
  ]);
}, 400);

    } catch (err) {
      console.error("API ERROR", err);
      setMessages((prev) => [
        ...prev,
        { sender: "bot", type: "text", reply: "Server error" },
      ]);
    }
  };

  return (
    <div className="chat-area">
      <div className="input-bar">
        {showOptions && (
          <div className="menu-bar">
            <button onClick={() => sendOption("package")}>Package</button>
            <button onClick={() => sendOption("room")}>Room</button>
            <button onClick={() => sendOption("cab")}>Cab</button>
            <button onClick={() => sendOption("trip plan")}>Trip Plan</button>
          </div>
        )}
      </div>
      <div className="messages">
        {messages.map((msg, i) => (
          <Message key={i} {...msg} onOptionClick={sendOption} />
        ))}
        

        <div ref={bottomRef} />
      </div>

      <PromptInput setMessages={setMessages} context={context} />
      
    </div>
  );
}
