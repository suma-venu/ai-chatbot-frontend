
"use client";

import { useEffect, useState } from "react";
import { io, Socket } from "socket.io-client";

const API = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";

type Message = {
  _id?: string;
  role: "user" | "assistant";
  content: string;
  feedback?: "positive" | "negative" | null;
};

type Topic = "diet" | "education" | "fitness" | "travel";



type Chat = {
  _id: string;
  title: string;
  category?: Topic | "general" | "professional" | "creative" | "technical";
};

const TOPICS = [
  {
    id: "diet",
    name: "Diet & Nutrition",
    description: "Food, nutrients and healthy eating",
    icon: "🥗",
  },
  {
    id: "education",
    name: "Education & Study",
    description: "Learning, subjects and exam preparation",
    icon: "📚",
  },
  {
    id: "fitness",
    name: "Fitness & Sports",
    description: "Exercise, sports and training",
    icon: "🏃",
  },
  {
    id: "travel",
    name: "Travel & Tourism",
    description: "Destinations and travel planning",
    icon: "✈️",
  },
] as const;



type User = {
  id: string;
  name: string;
  email: string;
  isAdmin?: boolean;
};

export default function Home() {
  const [token, setToken] = useState("");
  const [user, setUser] = useState<User | null>(null);
  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [chats, setChats] = useState<Chat[]>([]);
  const [chatId, setChatId] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [botName, setBotName] = useState("AI Assistant");
  const [theme, setTheme] = useState<"dark" | "light">("dark");
 const [category, setCategory] = useState<Topic | "">("");
  const [analytics, setAnalytics] = useState<any>(null);
  const [adminOpen, setAdminOpen] = useState(false);
  const [socket, setSocket] = useState<Socket | null>(null);

  const dark = theme === "dark";
  const panel = dark ? "bg-[#151923]" : "bg-white";
  const page = dark ? "bg-[#0b0d12] text-white" : "bg-gray-100 text-gray-900";
  const muted = dark ? "text-gray-400" : "text-gray-500";
  const border = dark ? "border-white/10" : "border-gray-200";

  const headers = () => ({
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
  });

  useEffect(() => {
    if (!token) return;
    const connection = io(API, { auth: { token }, transports: ["websocket", "polling"] });
    setSocket(connection);
    connection.on("connect_error", (err) => setError(`Live connection: ${err.message}`));
    return () => { connection.disconnect(); setSocket(null); };
  }, [token]);

  const logout = () => {
    localStorage.removeItem("chatbot_token");
    localStorage.removeItem("chatbot_user");
    setToken("");
    setUser(null);
    setChats([]);
    setMessages([]);
    setChatId("");
  };

  const loadHistory = async () => {
    const response = await fetch(`${API}/api/chat/history`, {
      headers: headers(),
    });
    if (response.status === 401) {
      logout();
      return;
    }
    if (response.ok) setChats(await response.json());
  };

  const loadSettings = async () => {
    const response = await fetch(`${API}/api/auth/settings`, {
      headers: headers(),
    });
    if (response.ok) {
      const data = await response.json();
      setBotName(data.chatbotName || "AI Assistant");
      setTheme(data.theme || "dark");
    }
  };

  useEffect(() => {
    const savedToken = localStorage.getItem("chatbot_token");
    const savedUser = localStorage.getItem("chatbot_user");

    if (savedToken && savedUser) {
      try {
        setToken(savedToken);
        setUser(JSON.parse(savedUser));
      } catch {
        localStorage.removeItem("chatbot_token");
        localStorage.removeItem("chatbot_user");
      }
    }
  }, []);

  useEffect(() => {
    if (token) {
      loadHistory().catch(console.error);
      loadSettings().catch(console.error);
    }
  }, [token]);

  const authenticate = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      const endpoint = authMode === "login" ? "login" : "register";
      const response = await fetch(`${API}/api/auth/${endpoint}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          authMode === "login"
            ? { email, password }
            : { name, email, password }
        ),
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.message);

      localStorage.setItem("chatbot_token", data.token);
      localStorage.setItem("chatbot_user", JSON.stringify(data.user));
      setToken(data.token);
      setUser(data.user);
      setPassword("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed");
    } finally {
      setLoading(false);
    }
  };

  const newChat = () => {
  setChatId("");
  setMessages([]);
  setInput("");
  setCategory("");
  setError("");
};

  const openChat = async (id: string) => {
    setLoading(true);
    try {
      const response = await fetch(`${API}/api/chat/${id}`, {
        headers: headers(),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message);
      setChatId(data._id);
      setCategory(
  ["diet", "education", "fitness", "travel"].includes(data.category)
    ? data.category
    : ""
);
      setMessages(data.messages || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not open chat");
    } finally {
      setLoading(false);
    }
  };

 
const sendMessage = async (e: React.FormEvent) => {
  e.preventDefault();

  const message = input.trim();

  if (!message || loading) return;

  if (message.length > 12000) {
    setError("Messages must be 12,000 characters or fewer.");
    return;
  }

  if (!chatId && !category) {
    setError("Please select a topic before starting a conversation.");
    return;
  }

  if (!socket?.connected) {
    setError("Live chat is reconnecting. Please try again in a moment.");
    return;
  }

  setInput("");
  setError("");
  setMessages(previous => [
    ...previous,
    { role: "user", content: message },
  ]);
  setLoading(true);

  socket.timeout(90000).emit(
    "chat:send",
    {
      message,
      conversationId: chatId || undefined,
      category: category || undefined,
    },
    (err: Error | null, data: any) => {
      setLoading(false);

      if (err || !data?.ok) {
        setError(
          data?.message || "The AI service timed out. Please try again."
        );
        return;
      }

      setChatId(data.conversationId);
      setCategory(data.category);
      setMessages(data.messages || []);

      void loadHistory();
    }
  );
};


  const giveFeedback = async (
    messageId: string | undefined,
    rating: "positive" | "negative"
  ) => {
    if (!chatId || !messageId) {
      setError("This message cannot be rated. Please refresh the conversation.");
      return;
    }

    try {
      const response = await fetch(`${API}/api/chat/${chatId}/feedback`, {
        method: "POST",
        headers: headers(),
        body: JSON.stringify({ messageId, rating }),
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.message);

      setMessages((previous) =>
        previous.map((message) =>
          message._id === messageId
            ? { ...message, feedback: rating }
            : message
        )
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Feedback failed");
    }
  };

  const deleteChat = async (id: string) => {
    if (!window.confirm("Delete this conversation?")) return;

    try {
      const response = await fetch(`${API}/api/chat/${id}`, {
        method: "DELETE",
        headers: headers(),
      });
      if (!response.ok) throw new Error("Delete failed");

      setChats((previous) => previous.filter((chat) => chat._id !== id));
      if (chatId === id) newChat();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed");
    }
  };

  const loadAnalytics = async () => {
    try {
      const response = await fetch(`${API}/api/admin/analytics`, { headers: headers() });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Could not load analytics");
      setAnalytics(data); setAdminOpen(true);
    } catch (err) { setError(err instanceof Error ? err.message : "Admin analytics unavailable"); }
  };

  const saveSettings = async () => {
    try {
      const response = await fetch(`${API}/api/auth/settings`, {
        method: "PUT",
        headers: headers(),
        body: JSON.stringify({ chatbotName: botName, theme }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message);
      setBotName(data.chatbotName);
      setTheme(data.theme);
      setSettingsOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Settings could not be saved");
    }
  };

  if (!token || !user) {
    return (
      <main className="min-h-screen bg-[#0b0d12] flex items-center justify-center p-5 text-white">
        <form onSubmit={authenticate} className="w-full max-w-md rounded-2xl border border-white/10 bg-[#151923] p-8 space-y-4">
          <div className="text-center mb-7">
            <div className="text-4xl text-violet-400">✦</div>
            <h1 className="text-3xl font-bold mt-3">AI Chatbot</h1>
            <p className="text-gray-400 text-sm mt-2">Your intelligent assistant</p>
          </div>

          <div className="grid grid-cols-2 bg-[#0b0d12] rounded-lg p-1">
            <button type="button" onClick={() => setAuthMode("login")} className={`p-2 rounded-lg ${authMode === "login" ? "bg-violet-600" : ""}`}>Login</button>
            <button type="button" onClick={() => setAuthMode("register")} className={`p-2 rounded-lg ${authMode === "register" ? "bg-violet-600" : ""}`}>Register</button>
          </div>

          {authMode === "register" && (
            <input required placeholder="Full name" value={name} onChange={(e) => setName(e.target.value)} className="w-full rounded-xl bg-[#0b0d12] border border-white/10 p-3" />
          )}

          <input required type="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full rounded-xl bg-[#0b0d12] border border-white/10 p-3" />
          <input required minLength={8} type="password" placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} className="w-full rounded-xl bg-[#0b0d12] border border-white/10 p-3" />

          {error && <p className="text-red-400 text-sm">{error}</p>}

          <button disabled={loading} className="w-full rounded-xl bg-violet-600 p-3 font-semibold disabled:opacity-50">
            {loading ? "Please wait..." : authMode === "login" ? "Login" : "Create account"}
          </button>
        </form>
      </main>
    );
  }

  return (
    <main className={`flex h-screen overflow-hidden ${page}`}>
      <aside className={`hidden w-72 shrink-0 flex-col border-r ${border} ${dark ? "bg-[#11141c]" : "bg-gray-50"} md:flex`}>
        <div className={`p-5 border-b ${border}`}>
          <h1 className="text-xl font-bold">✦ {botName}</h1>
          <p className={`text-xs mt-1 ${muted}`}>Your AI assistant</p>
        </div>

        <button onClick={newChat} className="mx-4 mt-5 rounded-xl bg-violet-600 p-3 font-semibold text-white">
          + New Chat
        </button>

        <div className="flex-1 overflow-y-auto p-3">
          <p className={`text-xs uppercase mb-3 ${muted}`}>Recent conversations</p>
          {chats.map((chat) => (
            <div key={chat._id} className={`flex items-center rounded-lg mb-1 ${chatId === chat._id ? "bg-violet-600/20" : ""}`}>
              <button onClick={() => openChat(chat._id)} className="flex-1 min-w-0 truncate text-left p-3 text-sm">
                {chat.title}
              </button>
              <button onClick={() => deleteChat(chat._id)} className="px-3 text-gray-400 hover:text-red-400">×</button>
            </div>
          ))}
        </div>

        <div className={`border-t ${border} p-4`}>
          <p className="font-medium text-sm">{user.name}</p>
          <p className={`text-xs truncate ${muted}`}>{user.email}</p>
          {user.isAdmin && <button onClick={loadAnalytics} className="mt-3 block text-sm text-violet-400">▦ Admin analytics</button>}
          <button onClick={() => setSettingsOpen(true)} className="mt-3 block text-sm text-violet-400">⚙ Settings</button>
          <button onClick={logout} className="mt-2 text-sm text-red-400">Log out</button>
        </div>
      </aside>

      <section className="flex flex-1 min-w-0 flex-col">
        <header className={`border-b ${border} p-4 flex justify-between items-center`}>
          <div>
            <h2 className="font-semibold">{botName}</h2>
            <p className={`text-xs ${muted}`}>Powered by Gemini</p>
          </div>
          <button onClick={() => setSettingsOpen(true)} className="text-sm text-violet-400 md:hidden">Settings</button>
        </header>

        <div className="flex-1 overflow-y-auto p-4 md:p-8">
          <div className="max-w-3xl mx-auto space-y-6">
           {messages.length === 0 && (
  <div className="min-h-[55vh] flex flex-col justify-center items-center text-center">
    <div className="text-5xl text-violet-400">✦</div>

    <h2 className="text-3xl font-bold mt-5">
      Hello, {user.name}!
    </h2>

    {!category ? (
      <>
        <p className={`${muted} mt-3`}>
          Choose a topic to start your conversation.
        </p>

        <div className="grid sm:grid-cols-2 gap-4 mt-8 w-full">
          {TOPICS.map((topic) => (
            <button
              key={topic.id}
              onClick={() => {
                setCategory(topic.id);
                setError("");
              }}
              className={`border ${border} ${panel} rounded-2xl p-5 text-left hover:border-violet-500 transition`}
            >
              <span className="text-3xl">{topic.icon}</span>
              <h3 className="font-semibold mt-3">{topic.name}</h3>
              <p className={`text-sm mt-1 ${muted}`}>
                {topic.description}
              </p>
              <p className="text-violet-400 text-sm mt-3">
                Start conversation →
              </p>
            </button>
          ))}
        </div>
      </>
    ) : (
      <>
        <p className={`${muted} mt-3`}>
          Selected topic:{" "}
          <strong>
            {TOPICS.find((topic) => topic.id === category)?.name}
          </strong>
        </p>

        <button
          onClick={() => setCategory("")}
          className="mt-4 text-sm text-violet-400"
        >
          ← Choose another topic
        </button>
      </>
    )}
  </div>
)}

            {messages.map((message, index) => (
              <div key={message._id || index} className={`flex gap-3 ${message.role === "user" ? "justify-end" : "justify-start"}`}>
                {message.role === "assistant" && <div className="h-9 w-9 shrink-0 rounded-xl bg-violet-600 flex items-center justify-center text-white">✦</div>}
                <div className="max-w-[85%]">
                  <div className={`whitespace-pre-wrap rounded-2xl p-4 text-sm leading-7 ${message.role === "user" ? "bg-violet-600 text-white" : `${panel} border ${border}`}`}>
                    {message.content}
                  </div>
                  {message.role === "assistant" && (
                    <div className="flex gap-3 mt-2 text-sm text-gray-400">
                      <button onClick={() => giveFeedback(message._id, "positive")} className={message.feedback === "positive" ? "text-green-500" : "hover:text-green-500"} title="Helpful">👍</button>
                      <button onClick={() => giveFeedback(message._id, "negative")} className={message.feedback === "negative" ? "text-red-500" : "hover:text-red-500"} title="Not helpful">👎</button>
                    </div>
                  )}
                </div>
              </div>
            ))}

            {loading && <p className={`text-sm ${muted}`}>✦ Gemini is thinking...</p>}
            {error && <p className="text-sm text-red-400">{error}</p>}
          </div>
        </div>

        <div className={`border-t ${border} p-4`}>
          {category && (
  <div className="max-w-3xl mx-auto mb-2 flex items-center justify-between">
    <p className="text-sm">
      Topic:{" "}
      <strong>
        {TOPICS.find(topic => topic.id === category)?.name}
      </strong>
    </p>

    {!chatId && (
      <button
        onClick={() => setCategory("")}
        className="text-xs text-violet-400"
      >
        Change topic
      </button>
    )}
  </div>
)}
          <form onSubmit={sendMessage} className={`max-w-3xl mx-auto flex gap-3 items-end rounded-2xl border ${border} ${panel} p-3`}>
            <textarea rows={1} value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                if (input.trim() && !loading) {
                  void sendMessage(e as unknown as React.FormEvent);
                }
              }
            }} placeholder="Message your AI assistant..." className="flex-1 resize-y min-h-10 max-h-36 bg-transparent p-2 text-sm outline-none" />
            <button disabled={loading || !input.trim()} className="rounded-xl bg-violet-600 px-5 py-3 text-white disabled:opacity-40">Send</button>
          </form>
          <p className={`text-center text-xs mt-2 ${muted}`}>AI responses may be inaccurate. Verify important information.</p>
        </div>
      </section>

      {adminOpen && analytics && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4 overflow-y-auto">
          <div className={`w-full max-w-2xl rounded-2xl p-6 ${panel} border ${border} my-8`}>
            <div className="flex justify-between items-center mb-6"><h2 className="text-xl font-bold">Admin analytics</h2><button onClick={() => setAdminOpen(false)} className={muted}>✕</button></div>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
              {[['Users', analytics.users], ['Conversations', analytics.conversations], ['Messages', analytics.messages]].map(([label, value]) => <div key={String(label)} className={`rounded-xl border ${border} p-4`}><p className={`text-xs ${muted}`}>{label}</p><p className="text-2xl font-bold mt-1">{value}</p></div>)}
            </div>
            <h3 className="font-semibold mt-6 mb-2">Recent users</h3>
            <div className="space-y-2">{(analytics.recentUsers || []).map((item: any) => <div key={item._id} className={`flex justify-between gap-3 border-b ${border} py-2 text-sm`}><span>{item.name} <span className={muted}>({item.email})</span></span><span className={muted}>{new Date(item.createdAt).toLocaleDateString()}</span></div>)}</div>
            <h3 className="font-semibold mt-6 mb-2">Response feedback</h3>
            <p className={`text-sm ${muted}`}>{(analytics.feedback || []).map((f: any) => `${f._id}: ${f.count}`).join(" · ") || "No feedback yet"}</p>
          </div>
        </div>
      )}

      {settingsOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className={`w-full max-w-md rounded-2xl p-6 ${panel} border ${border}`}>
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-xl font-bold">Personalization</h2>
              <button onClick={() => setSettingsOpen(false)} className={muted}>✕</button>
            </div>

            <label className="block text-sm mb-2">Chatbot name</label>
            <input value={botName} maxLength={40} onChange={(e) => setBotName(e.target.value)} className={`w-full rounded-xl border ${border} p-3 bg-transparent mb-5`} />

            <label className="block text-sm mb-2">Appearance</label>
            <select value={theme} onChange={(e) => setTheme(e.target.value as "dark" | "light")} className={`w-full rounded-xl border ${border} p-3 bg-transparent mb-6`}>
              <option value="dark">Dark theme</option>
              <option value="light">Light theme</option>
            </select>

            <button onClick={saveSettings} className="w-full rounded-xl bg-violet-600 p-3 text-white font-semibold">Save settings</button>
          </div>
        </div>
      )}
    </main>
  );
}
