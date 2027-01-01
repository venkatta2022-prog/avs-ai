const form = document.querySelector("#composer");
const input = document.querySelector("#messageInput");
const sendButton = document.querySelector("#sendButton");
const messages = document.querySelector("#messages");
const welcome = document.querySelector("#welcome");
const chat = document.querySelector("#chat");
const newChat = document.querySelector("#newChat");
const menuButton = document.querySelector("#menuButton");
const sidebar = document.querySelector("#sidebar");

const conversation = [];
let activeRequest;

function resizeInput() {
  input.style.height = "24px";
  input.style.height = `${Math.min(input.scrollHeight, 160)}px`;
  sendButton.disabled = activeRequest !== undefined || input.value.trim().length === 0;
}

function scrollToBottom() {
  chat.scrollTop = chat.scrollHeight;
}

function addMessage(text, role) {
  welcome.classList.add("hidden");
  const message = document.createElement("div");
  message.className = `message ${role}`;

  if (role === "assistant") {
    const mark = document.createElement("div");
    mark.className = "assistant-mark";
    mark.textContent = "A";
    const bubble = document.createElement("div");
    bubble.className = "bubble assistant-bubble";
    bubble.textContent = text;
    message.append(mark, bubble);
  } else {
    const bubble = document.createElement("div");
    bubble.className = "bubble";
    bubble.textContent = text;
    message.append(bubble);
  }

  messages.appendChild(message);
  scrollToBottom();
  return message.querySelector(".bubble");
}

function createAssistantMessage() {
  welcome.classList.add("hidden");
  const message = document.createElement("div");
  message.className = "message assistant";
  const mark = document.createElement("div");
  mark.className = "assistant-mark";
  mark.textContent = "A";
  const bubble = document.createElement("div");
  bubble.className = "bubble assistant-bubble";
  message.append(mark, bubble);
  messages.appendChild(message);
  scrollToBottom();
  return bubble;
}

async function streamResponse(bubble, signal) {
  if (location.hostname.endsWith("github.io")) {
    throw new Error("This public preview has no live AI backend yet. The backend must be deployed first.");
  }

  const response = await fetch("/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ messages: conversation }),
    signal
  });

  if (!response.ok) {
    const result = await response.json().catch(() => ({}));
    throw new Error(result.error || `Request failed (${response.status}).`);
  }
  if (!response.body) throw new Error("The server did not start a response stream.");

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let output = "";

  function processEvent(block) {
    const data = block
      .split("\n")
      .filter(line => line.startsWith("data:"))
      .map(line => line.slice(5).trimStart())
      .join("\n");
    if (!data || data === "[DONE]") return;

    const event = JSON.parse(data);
    if (event.type === "response.output_text.delta") {
      output += event.delta;
      bubble.textContent = output;
      scrollToBottom();
    } else if (event.type === "error" || event.type === "response.failed") {
      throw new Error(event.error?.message || event.response?.error?.message || "The AI response failed.");
    }
  }

  while (true) {
    const { value, done } = await reader.read();
    buffer += decoder.decode(value, { stream: !done }).replace(/\r\n/g, "\n");
    let boundary = buffer.indexOf("\n\n");
    while (boundary !== -1) {
      processEvent(buffer.slice(0, boundary));
      buffer = buffer.slice(boundary + 2);
      boundary = buffer.indexOf("\n\n");
    }
    if (done) break;
  }

  if (buffer.trim()) processEvent(buffer);
  if (!output) throw new Error("The AI returned an empty response.");
  return output;
}

form.addEventListener("submit", async event => {
  event.preventDefault();
  const text = input.value.trim();
  if (!text || activeRequest) return;

  conversation.push({ role: "user", content: text });
  addMessage(text, "user");
  input.value = "";
  activeRequest = new AbortController();
  resizeInput();

  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("sw.js").catch(error => {
        console.error("Could not register the AVS AI offline app shell:", error);
      });
    });
  }

  const request = activeRequest;
  const bubble = createAssistantMessage();
  try {
    const answer = await streamResponse(bubble, request.signal);
    conversation.push({ role: "assistant", content: answer });
  } catch (error) {
    bubble.closest(".message").remove();
    if (activeRequest === request && error.name !== "AbortError") {
      addMessage(error.message || "Unable to reach AVS AI. Check the server and try again.", "assistant");
      conversation.pop();
    }
  } finally {
    if (activeRequest === request) activeRequest = undefined;
    resizeInput();
  }
});

input.addEventListener("input", resizeInput);
input.addEventListener("keydown", event => {
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    form.requestSubmit();
  }
});

newChat.addEventListener("click", () => {
  activeRequest?.abort();
  activeRequest = undefined;
  conversation.length = 0;
  messages.innerHTML = "";
  welcome.classList.remove("hidden");
  input.value = "";
  resizeInput();
  input.focus();
  sidebar.classList.remove("open");
});

menuButton.addEventListener("click", () => {
  sidebar.classList.toggle("open");
});

document.querySelectorAll(".history-item").forEach(item => {
  item.addEventListener("click", () => {
    document.querySelectorAll(".history-item").forEach(historyItem => {
      historyItem.classList.remove("active");
    });
    item.classList.add("active");
    sidebar.classList.remove("open");
  });
});

document.addEventListener("keydown", event => {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
    event.preventDefault();
    newChat.click();
  }
});

resizeInput();
