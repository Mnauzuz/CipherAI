
const messageInput = document.getElementById("messageInput");
const sendButton = document.getElementById("sendButton");
const messages = document.getElementById("messages");
const welcome = document.getElementById("welcome");
const historyList = document.getElementById("historyList");
const newChatButton = document.getElementById("newChat");
const mobileMenu = document.getElementById("mobileMenu");
const sidebar = document.querySelector(".sidebar");

const STORAGE_KEY = "ciphercode_chat_history_v1";

let chatHistory = [];

// MARKDOWN CONFIGURATION
marked.setOptions({
    gfm: true,
    breaks: true
});

// SAVE CHAT
function saveChat() {
    localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify(chatHistory)
    );
}

// FORMAT AI RESPONSE
function formatAIResponse(text) {
    const rawHTML = marked.parse(text);

    return DOMPurify.sanitize(rawHTML);
}

// HIGHLIGHT CODE

function highlightCode(container) {
    container.querySelectorAll("pre code").forEach(code => {
        if (window.hljs) {
            hljs.highlightElement(code);
        }

        const pre = code.parentElement;

        if (pre.querySelector(".copy-code")) return;

        const copyButton = document.createElement("button");

        copyButton.className = "copy-code";

        copyButton.innerHTML = `
            <svg class="copy-icon" viewBox="0 0 24 24"
                fill="none" stroke="currentColor"
                stroke-width="1.8" stroke-linecap="round"
                stroke-linejoin="round">
                <rect x="8" y="8" width="13" height="13" rx="2"/>
                <path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/>
            </svg>
            <span>Copy</span>
        `;

        copyButton.addEventListener("click", async () => {
            try {
                await navigator.clipboard.writeText(code.textContent);

                copyButton.classList.add("copied");
                copyButton.querySelector("span").textContent = "Copied";

                copyButton.querySelector("svg").innerHTML = `
                    <path d="m5 12 4 4L19 6"/>
                `;

                setTimeout(() => {
                    copyButton.classList.remove("copied");
                    copyButton.querySelector("span").textContent = "Copy";

                    copyButton.querySelector("svg").innerHTML = `
                        <rect x="8" y="8" width="13" height="13" rx="2"/>
                        <path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/>
                    `;
                }, 1500);

            } catch (error) {
                console.error("Copy failed:", error);
                copyButton.querySelector("span").textContent = "Failed";
            }
        });

        pre.appendChild(copyButton);
    });
}


// ADD MESSAGE
function addMessage(text, type) {
    const message = document.createElement("div");

    message.className = `message ${type}`;

    if (type === "ai") {
        const avatar = document.createElement("div");
        avatar.className = "avatar";
        avatar.textContent = "C";

        const bubble = document.createElement("div");
        bubble.className = "bubble";

        bubble.innerHTML = formatAIResponse(text);

        highlightCode(bubble);

        message.append(avatar, bubble);

    } else {
        const bubble = document.createElement("div");
        bubble.className = "bubble";

        bubble.textContent = text;

        message.appendChild(bubble);
    }

    messages.appendChild(message);

    const chat = document.querySelector(".chat");
    chat.scrollTop = chat.scrollHeight;
}

// TYPING INDICATOR
function showTyping() {
    const message = document.createElement("div");

    message.className = "message ai";
    message.id = "typing";

    const avatar = document.createElement("div");
    avatar.className = "avatar";
    avatar.textContent = "C";

    const bubble = document.createElement("div");
    bubble.className = "bubble typing";
    bubble.textContent = "Ciphercode is thinking...";

    message.append(avatar, bubble);

    messages.appendChild(message);

    const chat = document.querySelector(".chat");
    chat.scrollTop = chat.scrollHeight;
}

function removeTyping() {
    document.getElementById("typing")?.remove();
}

// CHAT HISTORY
function addHistory(text) {
    const item = document.createElement("div");

    item.className = "history-item";
    item.textContent = text;

    historyList.prepend(item);
}

// RESTORE CHAT
function restoreChat() {
    try {
        const saved = localStorage.getItem(STORAGE_KEY);

        if (!saved) return;

        const parsed = JSON.parse(saved);

        if (!Array.isArray(parsed)) return;

        chatHistory = parsed.filter(item =>
            item &&
            ["user", "assistant"].includes(item.role) &&
            typeof item.content === "string"
        );

        if (chatHistory.length === 0) return;

        welcome.style.display = "none";

        chatHistory.forEach(item => {
            addMessage(
                item.content,
                item.role === "assistant" ? "ai" : "user"
            );
        });

    } catch (error) {
        console.error("Could not restore chat:", error);
        chatHistory = [];
    }
}

// SEND MESSAGE
async function sendMessage() {
    const text = messageInput.value.trim();

    if (!text || sendButton.disabled) return;

    welcome.style.display = "none";

    addMessage(text, "user");
    addHistory(text);

    chatHistory.push({
        role: "user",
        content: text
    });

    messageInput.value = "";
    messageInput.style.height = "auto";

    saveChat();

    showTyping();
    sendButton.disabled = true;

    try {
        const response = await fetch(
            "https://cypher-backend-tau.vercel.app/api/chat",
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    history: chatHistory
                })
            }
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(
                data.details || data.error || "Backend error"
            );
        }

        if (!data.reply) {
            throw new Error("Empty AI response");
        }

        addMessage(data.reply, "ai");

        chatHistory.push({
            role: "assistant",
            content: data.reply
        });

        saveChat();

    } catch (error) {
        console.error(error);

        addMessage(
            "Nepodařilo se spojit s Ciphercode: " + error.message,
            "ai"
        );

    } finally {
        removeTyping();
        sendButton.disabled = false;
        messageInput.focus();
    }
}

// EVENTS
sendButton.addEventListener("click", sendMessage);

messageInput.addEventListener("keydown", event => {
    if (event.key === "Enter" && !event.shiftKey) {
        event.preventDefault();
        sendMessage();
    }
});

messageInput.addEventListener("input", () => {
    messageInput.style.height = "auto";

    messageInput.style.height =
        Math.min(messageInput.scrollHeight, 180) + "px";
});

// NEW CHAT
newChatButton.addEventListener("click", () => {
    messages.innerHTML = "";
    historyList.innerHTML = "";

    chatHistory = [];

    localStorage.removeItem(STORAGE_KEY);

    welcome.style.display = "block";

    messageInput.focus();
});

// SUGGESTIONS
document.querySelectorAll(".suggestions button").forEach(button => {
    button.addEventListener("click", () => {
        messageInput.value = button.dataset.prompt;
        messageInput.focus();
    });
});

// MOBILE MENU
mobileMenu.addEventListener("click", () => {
    sidebar.classList.toggle("open");
});

// RESTORE
restoreChat();
