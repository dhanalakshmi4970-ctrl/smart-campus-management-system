
// ==========================================
// SMART CAMPUS - AI CHATBOT
// DATABASE-BACKED CHAT HISTORY
// RESTORE PREVIOUS CONVERSATIONS
// RENAME AND DELETE FEATURES
// AUTOMATIC CHAT SCROLL FIX
// ==========================================


// ------------------------------------------
// DOM ELEMENTS
// ------------------------------------------

const chatbotToken = localStorage.getItem("access_token");

const chatMessages = document.getElementById("chatMessages");
const chatForm = document.getElementById("chatForm");
const chatInput = document.getElementById("chatInput");
const sendBtn = document.getElementById("sendBtn");
const chatError = document.getElementById("chatError");
const chatHistoryList = document.getElementById("chatHistoryList");
const suggestionsContainer = document.querySelector(".suggestions");


// ------------------------------------------
// LOGGED-IN USER
// ------------------------------------------

let chatbotUser = {};

try {
    chatbotUser = JSON.parse(
        localStorage.getItem("campus_user") || "{}"
    );
} catch (error) {
    chatbotUser = {};
}

const chatbotUserName =
    chatbotUser.full_name ||
    chatbotUser.name ||
    chatbotUser.username ||
    chatbotUser.email ||
    "Logged-in User";

const chatbotUserRole = chatbotUser.role || "User";


// ------------------------------------------
// LOGIN CHECK
// ------------------------------------------

if (!chatbotToken) {
    window.location.href = "index.html";
}

if (!chatMessages || !chatForm || !chatInput || !sendBtn) {
    console.error("Chatbot HTML elements are missing.");
    throw new Error("Chatbot page could not be initialized.");
}


// ------------------------------------------
// CHAT STATE
// ------------------------------------------

let currentConversationId = null;
let isLoading = false;
let isInitializing = true;
let conversations = [];
let viewRequestNumber = 0;


// ------------------------------------------
// CHAT SCROLL FIX
// ------------------------------------------

function scrollChatToBottom() {

    if (!chatMessages) return;

    // Prevent CSS smooth scrolling from interfering.
    chatMessages.style.setProperty(
        "scroll-behavior",
        "auto",
        "important"
    );

    // Wait until the browser completes layout and rendering.
    requestAnimationFrame(() => {

        chatMessages.scrollTop = chatMessages.scrollHeight;

        requestAnimationFrame(() => {

            chatMessages.scrollTop = chatMessages.scrollHeight;

        });

    });
}


// ------------------------------------------
// SUGGESTIONS VISIBILITY
// ------------------------------------------

function setSuggestionsVisible(visible) {

    if (!suggestionsContainer) {
        return;
    }

    suggestionsContainer.style.display = visible ? "" : "none";
}


// ------------------------------------------
// HTML ESCAPING
// ------------------------------------------

function escapeChatHTML(value) {

    return String(value ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}


// ------------------------------------------
// ERROR MESSAGE
// ------------------------------------------

function showChatError(message = "") {

    if (chatError) {
        chatError.textContent = message;
    }
}


// ------------------------------------------
// API REQUEST HELPER
// ------------------------------------------

async function chatbotAPI(endpoint, options = {}) {

    const response = await fetch(
        `${API_BASE_URL}/chatbot${endpoint}`,
        {
            ...options,
            headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${chatbotToken}`,
                ...(options.headers || {})
            }
        }
    );

    let data = {};

    try {
        data = await response.json();
    } catch (error) {
        data = {};
    }

    if (!response.ok) {

        throw new Error(
            data.error || "Unable to complete chatbot request."
        );
    }

    return data;
}


// ------------------------------------------
// ADD MESSAGE
// ------------------------------------------

function addChatMessage(message, type = "bot-message") {

    const messageDiv = document.createElement("div");

    messageDiv.className = `message ${type}`;
    messageDiv.textContent = message;

    chatMessages.appendChild(messageDiv);

    scrollChatToBottom();

    return messageDiv;
}


// ------------------------------------------
// CLEAR MESSAGE AREA
// ------------------------------------------

function clearMessages() {

    chatMessages.innerHTML = "";
}


// ------------------------------------------
// WELCOME MESSAGE
// ------------------------------------------

function showWelcomeMessage() {

    clearMessages();

    setSuggestionsVisible(true);

    addChatMessage(
        `Hello ${chatbotUserName}! How can I help you today?`,
        "bot-message"
    );

    scrollChatToBottom();
}


// ------------------------------------------
// DISPLAY DATABASE RESULTS
// ------------------------------------------

function displayDatabaseResults(data, messageDiv) {

    let html = `
        <div class="chatbot-identity">
            <strong>${escapeChatHTML(chatbotUserName)}</strong>
            <span>${escapeChatHTML(chatbotUserRole)}</span>
        </div>

        <div class="chatbot-answer">
            ${escapeChatHTML(data.answer || "Here are your results.")}
        </div>
    `;

    const collections = [

        {
            key: "complaints",
            title: "Complaint Records",
            fields: [
                ["ID", "id"],
                ["Title", "title"],
                ["Status", "status"],
                ["Priority", "priority"],
                ["Category", "category"],
                ["Resolution Note", "resolution_note"]
            ]
        },

        {
            key: "gate_passes",
            title: "Gate Pass Records",
            fields: [
                ["ID", "id"],
                ["Reason", "reason"],
                ["Departure Date", "departure_date"],
                ["Departure Time", "departure_time"],
                ["Expected Return", "expected_return_time"],
                ["Status", "status"]
            ]
        },

        {
            key: "events",
            title: "Upcoming Events",
            fields: [
                ["Event", "title"],
                ["Description", "description"],
                ["Category", "category"],
                ["Date", "event_date"],
                ["Time", "start_time"],
                ["Venue", "venue"],
                ["Capacity", "capacity"],
                ["Registered", "registered_count"],
                ["Available Seats", "available_seats"]
            ]
        },

        {
            key: "registrations",
            title: "My Event Registrations",
            fields: [
                ["Event ID", "event_id"],
                ["Event", "title"],
                ["Date", "event_date"],
                ["Venue", "venue"]
            ]
        },

        {
            key: "bookings",
            title: "Hall Booking Records",
            fields: [
                ["ID", "id"],
                ["Hall", "hall_name"],
                ["Event", "event_title"],
                ["Date", "booking_date"],
                ["Start Time", "start_time"],
                ["End Time", "end_time"],
                ["Purpose", "purpose"],
                ["Status", "status"]
            ]
        }
    ];

    let hasRecords = false;

    collections.forEach(collection => {

        const records = data[collection.key];

        if (!Array.isArray(records) || records.length === 0) {
            return;
        }

        hasRecords = true;

        html += `
            <div class="chat-results">
                <h4>${escapeChatHTML(collection.title)}</h4>
        `;

        records.forEach(record => {

            html += `<div class="chat-record">`;

            collection.fields.forEach(([label, key]) => {

                const value = record[key];

                if (
                    value !== null &&
                    value !== undefined &&
                    value !== ""
                ) {

                    html += `
                        <div class="chat-record-row">
                            <strong>${escapeChatHTML(label)}:</strong>
                            <span>${escapeChatHTML(value)}</span>
                        </div>
                    `;
                }
            });

            html += `</div>`;
        });

        html += `</div>`;
    });

    if (!hasRecords) {

        html += `
            <p class="chat-no-records">
                No matching records were returned.
            </p>
        `;
    }

    messageDiv.innerHTML = html;
}


// ------------------------------------------
// RENDER LIVE BOT RESPONSE
// ------------------------------------------

function renderBotResponse(data) {

    const botMessage = document.createElement("div");

    botMessage.className = "message bot-message";

    if (data.source === "database") {

        displayDatabaseResults(data, botMessage);

    } else {

        botMessage.innerHTML = `
            <div class="chatbot-identity">
                <strong>${escapeChatHTML(chatbotUserName)}</strong>
                <span>${escapeChatHTML(chatbotUserRole)}</span>
            </div>

            <div class="chatbot-answer">
                ${escapeChatHTML(
                    data.answer || "No answer available."
                )}
            </div>
        `;
    }

    const sourceLabel = document.createElement("small");

    sourceLabel.className = "chatbot-source";

    sourceLabel.textContent =
        `Source: ${data.source || "AI Assistant"}`;

    botMessage.appendChild(sourceLabel);

    chatMessages.appendChild(botMessage);

    // Scroll after the complete response is added.
    scrollChatToBottom();

    return botMessage;
}


// ------------------------------------------
// RENDER SAVED MESSAGE
// ------------------------------------------

function renderSavedMessage(message) {

    if (message.role === "user") {

        addChatMessage(
            message.content,
            "user-message"
        );

        return;
    }

    const botMessage = document.createElement("div");

    botMessage.className = "message bot-message";

    botMessage.innerHTML = `
        <div class="chatbot-identity">
            <strong>${escapeChatHTML(chatbotUserName)}</strong>
            <span>${escapeChatHTML(chatbotUserRole)}</span>
        </div>

        <div class="chatbot-answer">
            ${escapeChatHTML(message.content)}
        </div>
    `;

    if (message.source) {

        const sourceLabel = document.createElement("small");

        sourceLabel.className = "chatbot-source";
        sourceLabel.textContent = `Source: ${message.source}`;

        botMessage.appendChild(sourceLabel);
    }

    chatMessages.appendChild(botMessage);
}


// ------------------------------------------
// LOAD CONVERSATION LIST
// ------------------------------------------

async function loadConversationList() {

    if (!chatHistoryList) {
        return;
    }

    try {

        const data = await chatbotAPI("/conversations");

        conversations = data.conversations || [];

        renderConversationList();

    } catch (error) {

        console.error("History loading error:", error);

        chatHistoryList.innerHTML = `
            <p class="history-error">
                Unable to load chat history.
            </p>
        `;
    }
}


// ------------------------------------------
// RENDER HISTORY PANEL
// ------------------------------------------

function renderConversationList() {

    if (!chatHistoryList) return;

    chatHistoryList.innerHTML = "";

    if (conversations.length === 0) {

        chatHistoryList.innerHTML = `
            <p class="empty-chat-history">
                No previous conversations yet.
                Start a new chat!
            </p>
        `;

        return;
    }

    conversations.forEach(conversation => {

        const item = document.createElement("div");

        item.className = "chat-history-item";

        if (
            Number(conversation.id) ===
            Number(currentConversationId)
        ) {
            item.classList.add("active");
        }

        const title = document.createElement("span");

        title.className = "chat-history-title";
        title.textContent = conversation.title || "New Chat";

        const actions = document.createElement("div");

        actions.className = "history-actions";

        const renameButton = document.createElement("button");

        renameButton.type = "button";
        renameButton.className = "rename-history-button";
        renameButton.textContent = "✎";
        renameButton.title = "Rename conversation";

        const deleteButton = document.createElement("button");

        deleteButton.type = "button";
        deleteButton.className = "delete-history-button";
        deleteButton.textContent = "×";
        deleteButton.title = "Delete conversation";

        actions.appendChild(renameButton);
        actions.appendChild(deleteButton);

        item.appendChild(title);
        item.appendChild(actions);

        item.addEventListener("click", () => {

            if (!isLoading && !isInitializing) {
                openConversation(conversation.id);
            }
        });

        renameButton.addEventListener("click", event => {

            event.stopPropagation();

            renameConversation(
                conversation.id,
                conversation.title
            );
        });

        deleteButton.addEventListener("click", event => {

            event.stopPropagation();

            deleteConversation(conversation.id);
        });

        chatHistoryList.appendChild(item);
    });
}


// ------------------------------------------
// LOAD ONE CONVERSATION
// ------------------------------------------

async function openConversation(conversationId) {

    if (isLoading || isInitializing) return;

    const requestedView = ++viewRequestNumber;

    try {

        isLoading = true;

        showChatError("");

        const data = await chatbotAPI(
            `/conversations/${conversationId}`
        );

        if (requestedView !== viewRequestNumber) {
            return;
        }

        currentConversationId = data.conversation.id;

        clearMessages();

        const messages = data.messages || [];

        if (messages.length === 0) {

            setSuggestionsVisible(true);

            addChatMessage(
                "Start your conversation by asking a question.",
                "bot-message"
            );

        } else {

            setSuggestionsVisible(false);

            messages.forEach(message => {
                renderSavedMessage(message);
            });
        }

        renderConversationList();

        scrollChatToBottom();

    } catch (error) {

        showChatError(error.message);

        console.error("Conversation loading error:", error);

    } finally {

        isLoading = false;
    }
}


// ------------------------------------------
// NEW CHAT BUTTON
// ------------------------------------------

const newChatButton = document.createElement("button");

newChatButton.type = "button";
newChatButton.id = "newChatButton";
newChatButton.className = "new-chat-button";
newChatButton.textContent = "+ New Chat";

if (chatHistoryList && chatHistoryList.parentElement) {

    chatHistoryList.parentElement.insertBefore(
        newChatButton,
        chatHistoryList
    );
}


// ------------------------------------------
// CREATE NEW CONVERSATION
// ------------------------------------------

async function createNewConversation() {

    if (isLoading || isInitializing) return;

    try {

        isLoading = true;

        newChatButton.disabled = true;

        showChatError("");

        const data = await chatbotAPI(
            "/conversations",
            {
                method: "POST",
                body: JSON.stringify({})
            }
        );

        currentConversationId = data.conversation.id;

        clearMessages();

        setSuggestionsVisible(true);

        addChatMessage(
            `Hello ${chatbotUserName}! How can I help you today?`,
            "bot-message"
        );

        chatInput.value = "";

        await loadConversationList();

        scrollChatToBottom();

        chatInput.focus();

    } catch (error) {

        showChatError(error.message);

        console.error("New chat error:", error);

    } finally {

        isLoading = false;

        newChatButton.disabled = false;
    }
}

newChatButton.addEventListener(
    "click",
    createNewConversation
);


// ------------------------------------------
// RENAME CONVERSATION
// ------------------------------------------

async function renameConversation(conversationId, currentTitle) {

    if (isLoading || isInitializing) return;

    const newTitle = window.prompt(
        "Enter a new name for this conversation:",
        currentTitle || "New Chat"
    );

    if (newTitle === null) return;

    const trimmedTitle = newTitle.trim();

    if (!trimmedTitle) {
        alert("Conversation name cannot be empty.");
        return;
    }

    if (trimmedTitle.length > 200) {
        alert("Conversation name cannot exceed 200 characters.");
        return;
    }

    if (trimmedTitle === currentTitle) return;

    try {

        isLoading = true;

        const data = await chatbotAPI(
            `/conversations/${conversationId}`,
            {
                method: "PATCH",
                body: JSON.stringify({
                    title: trimmedTitle
                })
            }
        );

        const conversation = conversations.find(
            item => Number(item.id) === Number(conversationId)
        );

        if (conversation) {
            conversation.title = data.conversation.title;
        }

        await loadConversationList();

        showChatError("");

        alert("Conversation renamed successfully!");

    } catch (error) {

        console.error("Rename conversation error:", error);

        showChatError(error.message);

        alert(
            "Unable to rename conversation.\n\n" +
            error.message
        );

    } finally {

        isLoading = false;
    }
}


// ------------------------------------------
// DELETE CONVERSATION
// ------------------------------------------

async function deleteConversation(conversationId) {

    if (isLoading || isInitializing) return;

    const confirmed = window.confirm(
        "Are you sure you want to delete this conversation?"
    );

    if (!confirmed) return;

    try {

        isLoading = true;

        await chatbotAPI(
            `/conversations/${conversationId}`,
            {
                method: "DELETE"
            }
        );

        if (
            Number(currentConversationId) ===
            Number(conversationId)
        ) {

            viewRequestNumber++;

            currentConversationId = null;

            showWelcomeMessage();
        }

        await loadConversationList();

        showChatError("");

    } catch (error) {

        showChatError(error.message);

        console.error("Delete conversation error:", error);

        alert("Unable to delete conversation: " + error.message);

    } finally {

        isLoading = false;
    }
}


// ------------------------------------------
// SEND QUESTION
// ------------------------------------------

async function sendChatQuestion(question) {

    if (
        !question.trim() ||
        isLoading ||
        isInitializing
    ) {
        return;
    }

    viewRequestNumber++;

    showChatError("");

    isLoading = true;

    sendBtn.disabled = true;
    chatInput.disabled = true;
    newChatButton.disabled = true;

    // Hide suggestions once the conversation starts.
    setSuggestionsVisible(false);

    addChatMessage(
        question.trim(),
        "user-message"
    );

    const loadingMessage = addChatMessage(
        "Thinking... Please wait.",
        "bot-message"
    );

    try {

        const requestBody = {
            question: question.trim()
        };

        if (currentConversationId !== null) {

            requestBody.conversation_id =
                Number(currentConversationId);
        }

        const data = await chatbotAPI(
            "/ask",
            {
                method: "POST",
                body: JSON.stringify(requestBody)
            }
        );

        loadingMessage.remove();

        currentConversationId = data.conversation_id;

        renderBotResponse(data);

        // Final scroll after the complete response is rendered.
        scrollChatToBottom();

        await loadConversationList();

    } catch (error) {

        loadingMessage.remove();

        showChatError(error.message);

        addChatMessage(
            "Sorry! Something went wrong. Please try again.",
            "bot-message"
        );

        console.error("Chatbot Error:", error);

    } finally {

        isLoading = false;

        sendBtn.disabled = false;
        chatInput.disabled = false;
        newChatButton.disabled = false;

        chatInput.focus();
    }
}


// ------------------------------------------
// FORM SUBMISSION
// ------------------------------------------

chatForm.addEventListener("submit", async function(event) {

    event.preventDefault();

    const question = chatInput.value.trim();

    if (!question || isLoading || isInitializing) return;

    chatInput.value = "";

    await sendChatQuestion(question);
});


// ------------------------------------------
// SUGGESTION BUTTONS
// ------------------------------------------

document.querySelectorAll(".suggestion-buttons button")
    .forEach(button => {

        button.addEventListener("click", async function(event) {

            event.preventDefault();

            const question = this.dataset.question;

            if (
                !question ||
                isLoading ||
                isInitializing
            ) {
                return;
            }

            await sendChatQuestion(question);
        });
    });


// ------------------------------------------
// CHAT HISTORY STYLES
// ------------------------------------------

const chatbotStyles = document.createElement("style");

chatbotStyles.textContent = `

    .new-chat-button {
        width: 100%;
        padding: 11px;
        margin-bottom: 15px;
        background: #10b981;
        color: #ffffff;
        border: none;
        border-radius: 8px;
        font-size: 14px;
        font-weight: 600;
        cursor: pointer;
    }

    .new-chat-button:hover {
        background: #059669;
    }

    .new-chat-button:disabled {
        opacity: 0.5;
        cursor: not-allowed;
    }

    .chat-history-item {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        padding: 11px;
        margin-bottom: 7px;
        background: #1e293b;
        border: 1px solid transparent;
        border-radius: 8px;
        cursor: pointer;
        color: #f1f5f9;
    }

    .chat-history-item:hover {
        background: #334155;
    }

    .chat-history-item.active {
        border-color: #10b981;
        background: #263c40;
    }

    .chat-history-title {
        flex: 1;
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        font-size: 13px;
    }

    .history-actions {
        display: flex;
        align-items: center;
        gap: 5px;
        flex-shrink: 0;
    }

    .rename-history-button,
    .delete-history-button {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 27px;
        height: 27px;
        background: transparent;
        border: none;
        border-radius: 5px;
        cursor: pointer;
        font-size: 17px;
    }

    .rename-history-button {
        color: #10b981;
    }

    .rename-history-button:hover {
        background: #064e3b;
        color: #34d399;
    }

    .delete-history-button {
        color: #f87171;
        font-size: 21px;
    }

    .delete-history-button:hover {
        background: #7f1d1d;
        color: #fecaca;
    }

    .empty-chat-history,
    .history-error {
        color: #94a3b8;
        font-size: 13px;
        line-height: 1.6;
        padding: 10px;
        text-align: center;
    }

    .bot-message .chatbot-identity {
        display: flex;
        align-items: center;
        gap: 8px;
        flex-wrap: wrap;
        margin-bottom: 8px;
        font-size: 13px;
        color: #94a3b8;
    }

    .bot-message .chatbot-identity strong {
        color: #10b981;
    }

    .bot-message .chatbot-identity span {
        background: #334155;
        padding: 2px 7px;
        border-radius: 10px;
        font-size: 11px;
    }

    .bot-message .chatbot-answer {
        line-height: 1.5;
        margin-bottom: 8px;
        overflow-wrap: anywhere;
    }

    .bot-message .chat-results {
        margin: 10px 0;
    }

    .bot-message .chat-results h4 {
        color: #10b981;
        font-size: 14px;
        margin: 8px 0;
    }

    .bot-message .chat-record {
        background: #1e293b;
        border: 1px solid #475569;
        border-radius: 8px;
        padding: 8px 11px;
        margin: 6px 0;
    }

    .bot-message .chat-record-row {
        display: flex;
        flex-wrap: wrap;
        gap: 5px;
        margin: 0;
        padding: 0;
        line-height: 1.4;
        font-size: 13px;
        overflow-wrap: anywhere;
    }

    .bot-message .chat-record-row strong {
        color: #10b981;
    }

    .bot-message .chat-record-row span {
        color: #f1f5f9;
    }

    .bot-message .chat-no-records {
        margin: 8px 0;
        font-size: 13px;
    }

    .bot-message .chatbot-source {
        display: block;
        margin-top: 8px;
        color: #94a3b8;
        font-size: 11px;
    }
`;

document.head.appendChild(chatbotStyles);


// ------------------------------------------
// INITIALIZE CHATBOT
// RESTORE MOST RECENT CONVERSATION
// ------------------------------------------

async function initializeChatbot() {

    isInitializing = true;

    try {

        clearMessages();

        await loadConversationList();

        if (conversations.length > 0) {

            const latestConversation = conversations[0];

            const data = await chatbotAPI(
                `/conversations/${latestConversation.id}`
            );

            currentConversationId = data.conversation.id;

            clearMessages();

            const messages = data.messages || [];

            if (messages.length > 0) {

                setSuggestionsVisible(false);

                messages.forEach(message => {
                    renderSavedMessage(message);
                });

            } else {

                setSuggestionsVisible(true);

                addChatMessage(
                    "Start your conversation by asking a question.",
                    "bot-message"
                );
            }

        } else {

            currentConversationId = null;

            showWelcomeMessage();
        }

        renderConversationList();

        showChatError("");

        scrollChatToBottom();

    } catch (error) {

        console.error("Chatbot initialization error:", error);

        showChatError(error.message);

        showWelcomeMessage();

    } finally {

        isInitializing = false;

        sendBtn.disabled = false;
        chatInput.disabled = false;
        newChatButton.disabled = false;

        chatInput.focus();

        scrollChatToBottom();
    }

    console.log(
        "Smart Campus Chatbot initialized successfully."
    );
}

initializeChatbot();
