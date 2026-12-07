
console.log("Notifications JavaScript Loaded Successfully!");

const notificationToken = localStorage.getItem("access_token");

const notificationList = document.getElementById("notificationList");
const totalNotifications = document.getElementById("totalNotifications");
const unreadCount = document.getElementById("unreadCount");
const notificationFilter = document.getElementById("notificationFilter");
const readAllBtn = document.getElementById("readAllBtn");
const notificationMessage = document.getElementById("notificationMessage");

let notifications = [];

// Prevent unsafe HTML from API data
function escapeNotificationHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);
}

// Display success and error messages
function showNotificationMessage(message, success = false) {
    if (!notificationMessage) return;

    notificationMessage.textContent = message;
    notificationMessage.style.color = success ? "#10b981" : "#ef4444";
}

// Authorization headers
function notificationHeaders() {
    return {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${notificationToken}`
    };
}

// Format notification date
function formatNotificationDate(value) {
    if (!value) return "Date unavailable";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return String(value);
    }

    return date.toLocaleString();
}

// Load notifications from backend
async function loadNotifications() {
    if (!notificationToken) {
        showNotificationMessage("Please log in to view notifications.");

        if (notificationList) {
            notificationList.innerHTML =
                '<div class="notification-empty">Please log in to view notifications.</div>';
        }

        return;
    }

    try {
        const response = await fetch(`${API_BASE_URL}/notifications/`, {
            method: "GET",
            headers: notificationHeaders()
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || "Unable to load notifications.");
        }

        notifications = Array.isArray(data.notifications)
            ? data.notifications
            : [];

        if (totalNotifications) {
            totalNotifications.textContent =
                data.total ?? notifications.length;
        }

        if (unreadCount) {
            unreadCount.textContent =
                data.unread_count ??
                notifications.filter(item => !item.is_read).length;
        }

        displayNotifications();

    } catch (error) {
        console.error("Notification loading error:", error);
        showNotificationMessage(error.message);

        if (notificationList) {
            notificationList.innerHTML =
                '<div class="notification-empty">Unable to load notifications.</div>';
        }
    }
}

// Display notifications based on selected filter
function displayNotifications() {
    if (!notificationList) return;

    const filter = notificationFilter
        ? notificationFilter.value
        : "all";

    const filtered = notifications.filter(item => {
        if (filter === "unread") return !item.is_read;
        if (filter === "read") return Boolean(item.is_read);
        return true;
    });

    if (filtered.length === 0) {
        notificationList.innerHTML = `
            <div class="notification-empty">
                No ${filter === "all" ? "" : filter + " "}notifications found.
            </div>
        `;
        return;
    }

    notificationList.innerHTML = filtered.map(item => {
        const unread = !item.is_read;

        return `
            <div class="notification-card ${unread ? "unread" : ""}">
                <h3>${escapeNotificationHTML(item.title || "Notification")}</h3>

                <p>${escapeNotificationHTML(item.message || "")}</p>

                <div class="notification-meta">
                    <span class="notification-category">
                        ${escapeNotificationHTML(item.category || "General")}
                    </span>

                    <span class="notification-status">
                        ${unread ? "UNREAD" : "READ"}
                    </span>
                </div>

                <div class="notification-meta">
                    <small>
                        ${escapeNotificationHTML(formatNotificationDate(item.created_at))}
                    </small>

                    ${unread ? `
                        <button
                            type="button"
                            class="mark-read-btn"
                            data-action="read"
                            data-id="${Number(item.id)}">
                            Mark as Read
                        </button>
                    ` : ""}
                </div>
            </div>
        `;
    }).join("");
}

// Mark one notification as read
async function markNotificationAsRead(notificationId) {
    try {
        const response = await fetch(
            `${API_BASE_URL}/notifications/${notificationId}/read`,
            {
                method: "PATCH",
                headers: notificationHeaders()
            }
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(
                data.error || "Unable to mark notification as read."
            );
        }

        showNotificationMessage(
            data.message || "Notification marked as read.",
            true
        );

        await loadNotifications();

    } catch (error) {
        console.error("Mark notification read error:", error);
        showNotificationMessage(error.message);
    }
}

// Mark all notifications as read
async function markAllNotificationsAsRead() {
    if (!notifications.some(item => !item.is_read)) {
        showNotificationMessage(
            "There are no unread notifications.",
            true
        );
        return;
    }

    try {
        const response = await fetch(
            `${API_BASE_URL}/notifications/read-all`,
            {
                method: "PATCH",
                headers: notificationHeaders()
            }
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(
                data.error || "Unable to mark all as read."
            );
        }

        showNotificationMessage(
            data.message || "All notifications marked as read.",
            true
        );

        await loadNotifications();

    } catch (error) {
        console.error("Mark all notifications read error:", error);
        showNotificationMessage(error.message);
    }
}

// Filter change event
if (notificationFilter) {
    notificationFilter.addEventListener("change", displayNotifications);
}

// Mark all as read button
if (readAllBtn) {
    readAllBtn.addEventListener("click", markAllNotificationsAsRead);
}

// Mark individual notification as read
if (notificationList) {
    notificationList.addEventListener("click", function(event) {
        const button = event.target.closest('button[data-action="read"]');

        if (!button) return;

        markNotificationAsRead(button.dataset.id);
    });
}

// Initial loading
loadNotifications();
