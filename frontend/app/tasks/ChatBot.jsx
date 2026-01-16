"use client";

import { useEffect, useRef, useState } from "react";

const API = "http://localhost:8000";

function getToken() {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("token");
}

function authHeaders() {
  const token = getToken();
  return token
    ? { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }
    : { "Content-Type": "application/json" };
}

export default function ChatBot() {
  const [open, setOpen] = useState(false);
  const [typing, setTyping] = useState(false);

  const [messages, setMessages] = useState([
    {
      role: "assistant",
      content:
        "Hai 👋 Aku chatbot task kamu.\nCoba tanya:\n- Tampilkan semua task yang statusnya belum selesai\n- Berapa jumlah task yang sudah selesai?\n- Task apa saja yang deadlinenya hari ini?\n- Siapa assignee dari task [judul task]?",
    },
  ]);

  const [input, setInput] = useState("");
  const endRef = useRef(null);

  const scrollToBottom = () => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    if (open) scrollToBottom();
  }, [messages, open]);

  const sendMessage = async () => {
    const text = input.trim();
    if (!text) return;

    setMessages((prev) => [...prev, { role: "user", content: text }]);
    setInput("");
    setTyping(true);

    try {
      const res = await fetch(`${API}/chat`, {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({ message: text }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Chatbot gagal jawab");

      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: data.answer || "Aku gak ngerti." },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content:
            "⚠️ Error: " +
            err.message +
            "\nCek backend kamu sudah running dan endpoint /chat sudah ada.",
        },
      ]);
    } finally {
      setTyping(false);
      setTimeout(scrollToBottom, 60);
    }
  };

  const onKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  return (
    <>
      {/* Floating Button */}
      <button
        onClick={() => setOpen((v) => !v)}
        className="fixed bottom-5 right-5 z-[9999] rounded-full shadow-lg bg-indigo-600 hover:bg-indigo-700 text-white w-14 h-14 grid place-items-center transition"
        title="Chatbot"
      >
        💬
      </button>

      {/* Panel */}
      {open && (
        <div className="fixed bottom-24 right-5 z-[9999] w-[360px] max-w-[90vw] bg-white border border-slate-200 rounded-3xl shadow-2xl overflow-hidden">
          {/* Header */}
          <div className="px-4 py-3 border-b border-slate-200 bg-gradient-to-r from-indigo-600 to-indigo-800 text-white">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-black leading-tight">AI Task Chatbot</p>
                <p className="text-xs text-white/80">
                  Tanya soal task, bukan soal hidup.
                </p>
              </div>

              <button
                onClick={() => setOpen(false)}
                className="px-3 py-1 rounded-2xl bg-white/15 hover:bg-white/25 transition"
                title="Close"
              >
                ✕
              </button>
            </div>
          </div>

          {/* Messages */}
          <div className="h-[380px] overflow-auto px-3 py-3 space-y-2 bg-slate-50">
            {messages.map((m, idx) => (
              <div
                key={idx}
                className={`flex ${
                  m.role === "user" ? "justify-end" : "justify-start"
                }`}
              >
                <div
                  className={`max-w-[85%] whitespace-pre-line text-sm px-3 py-2 rounded-2xl shadow-sm border ${
                    m.role === "user"
                      ? "bg-indigo-600 text-white border-indigo-600"
                      : "bg-white text-slate-800 border-slate-200"
                  }`}
                >
                  {m.content}
                </div>
              </div>
            ))}

            {typing && (
              <div className="flex justify-start">
                <div className="max-w-[85%] text-sm px-3 py-2 rounded-2xl shadow-sm border bg-white text-slate-800 border-slate-200">
                  ngetik...
                </div>
              </div>
            )}

            <div ref={endRef} />
          </div>

          {/* Input */}
          <div className="p-3 border-t border-slate-200 bg-white">
            <div className="flex gap-2">
              <textarea
                rows={1}
                className="flex-1 resize-none px-3 py-2 rounded-2xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-200 text-sm"
                placeholder="Tanya soal task..."
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={onKeyDown}
              />
              <button
                onClick={sendMessage}
                className="px-4 py-2 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-sm transition"
              >
                Send
              </button>
            </div>

            <p className="text-[11px] text-slate-500 mt-2">
             
            </p>
          </div>
        </div>
      )}
    </>
  );
}
