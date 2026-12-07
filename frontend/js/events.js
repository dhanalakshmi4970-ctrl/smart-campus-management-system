
// ==========================================
// SMART CAMPUS - EVENTS MODULE
// ==========================================

console.log("Events JavaScript Loaded Successfully!");

const eventsToken = localStorage.getItem("access_token");

let eventsUser = {};

try {
    eventsUser = JSON.parse(
        localStorage.getItem("campus_user") || "{}"
    );
} catch (error) {
    eventsUser = {};
}

let allEvents = [];
let myRegistrations = [];

const eventRole = String(
    eventsUser.role || ""
).toLowerCase().trim();

const isStudent = eventRole === "student";

// Roles allowed to manage events in the frontend.
// Backend permissions must also allow these roles.
const canManageEvents = [
    "admin",
    "super_admin",
    "campus_admin",
    "hod",
    "staff",
    "event_coordinator"
].includes(eventRole);


// ==========================================
// COMMON HELPERS
// ==========================================

function eventHeaders() {
    return {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${eventsToken}`
    };
}

function eventElement(id) {
    return document.getElementById(id);
}

function escapeEventHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);
}

function showEventMessage(message, type = "success") {
    const element = eventElement("eventMessage");

    if (!element) return;

    element.textContent = message;
    element.className = `event-message ${type}`;

    element.scrollIntoView({
        behavior: "smooth",
        block: "nearest"
    });

    clearTimeout(showEventMessage.timer);

    showEventMessage.timer = setTimeout(() => {
        element.className = "event-message";
        element.textContent = "";
    }, 5000);
}

async function eventAPI(url, options = {}) {
    if (!eventsToken) {
        throw new Error(
            "Please log in again. Your session has expired."
        );
    }

    const response = await fetch(`${API_BASE_URL}${url}`, {
        ...options,
        headers: {
            ...eventHeaders(),
            ...(options.headers || {})
        }
    });

    let result = {};

    try {
        result = await response.json();
    } catch (error) {
        result = {};
    }

    if (!response.ok) {
        throw new Error(
            result.error ||
            result.message ||
            `Request failed with status ${response.status}`
        );
    }

    return result;
}

function formatEventDate(dateValue) {
    if (!dateValue) return "Not specified";

    const date = new Date(`${dateValue}T00:00:00`);

    if (Number.isNaN(date.getTime())) {
        return dateValue;
    }

    return date.toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric"
    });
}

function formatEventDateTime(dateValue) {
    if (!dateValue) return "Not available";

    const date = new Date(dateValue);

    if (Number.isNaN(date.getTime())) {
        return dateValue;
    }

    return date.toLocaleString("en-IN");
}

function getLocalDateString() {
    const today = new Date();

    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, "0");
    const day = String(today.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
}

function isPastEvent(event) {
    if (!event.event_date) return false;

    return event.event_date < getLocalDateString();
}


// ==========================================
// PAGE ACCESS CONTROL
// ==========================================

function setupEventAccess() {

    if (!eventsToken) {
        alert("Please log in to access Events.");
        window.location.href = "index.html";
        return false;
    }

    if (canManageEvents) {
        eventElement("eventFormSection")
            ?.classList.remove("event-hidden");

        eventElement("eventRegistrationsSection")
            ?.classList.remove("event-hidden");
    }

    if (isStudent) {
        eventElement("myRegistrationsSection")
            ?.classList.remove("event-hidden");
    }

    return true;
}


// ==========================================
// LOAD ALL EVENTS
// ==========================================

async function loadEvents() {

    const list = eventElement("eventsList");

    if (list) {
        list.innerHTML = `
            <p class="event-empty">Loading events...</p>
        `;
    }

    try {
        const result = await eventAPI("/events");

        if (!Array.isArray(result)) {
            throw new Error(
                "Invalid events response from server."
            );
        }

        allEvents = result;

        updateEventStatistics();
        renderEvents();

    } catch (error) {
        console.error("Load Events Error:", error);

        if (list) {
            list.innerHTML = `
                <p class="event-empty">
                    ${escapeEventHTML(error.message)}
                </p>
            `;
        }

        showEventMessage(error.message, "error");
    }
}


// ==========================================
// UPDATE EVENT STATISTICS
// ==========================================

function updateEventStatistics() {

    const upcoming = allEvents.filter(
        event => !isPastEvent(event)
    );

    const registrations = allEvents.reduce(
        (total, event) =>
            total + Number(event.registered_count || 0),
        0
    );

    const seats = allEvents.reduce(
        (total, event) =>
            total + Number(event.available_seats || 0),
        0
    );

    if (eventElement("totalEvents")) {
        eventElement("totalEvents").textContent =
            allEvents.length;
    }

    if (eventElement("upcomingEvents")) {
        eventElement("upcomingEvents").textContent =
            upcoming.length;
    }

    if (eventElement("totalRegistrations")) {
        eventElement("totalRegistrations").textContent =
            registrations;
    }

    if (eventElement("availableSeats")) {
        eventElement("availableSeats").textContent =
            seats;
    }
}


// ==========================================
// RENDER EVENTS
// ==========================================

function renderEvents() {

    const list = eventElement("eventsList");

    if (!list) return;

    const search = (
        eventElement("eventSearch")?.value || ""
    ).toLowerCase().trim();

    const category = (
        eventElement("eventCategoryFilter")?.value || ""
    ).toLowerCase();

    const status = (
        eventElement("eventStatusFilter")?.value || "all"
    );

    const filtered = allEvents.filter(event => {

        const matchesSearch = [
            event.title,
            event.description,
            event.venue,
            event.category
        ].some(value =>
            String(value || "")
                .toLowerCase()
                .includes(search)
        );

        const matchesCategory = !category ||
            String(event.category || "").toLowerCase() === category;

        const past = isPastEvent(event);

        const matchesStatus =
            status === "all" ||
            (status === "upcoming" && !past) ||
            (status === "past" && past);

        return matchesSearch &&
            matchesCategory &&
            matchesStatus;
    });

    if (filtered.length === 0) {
        list.innerHTML = `
            <p class="event-empty">No events found.</p>
        `;
        return;
    }

    list.innerHTML = filtered.map(event => {

        const registered = Number(
            event.registered_count || 0
        );

        const available = Number(
            event.available_seats || 0
        );

        const capacity = Number(
            event.capacity || 0
        );

        const past = isPastEvent(event);
        const isFull = available <= 0;

        let studentRegistrationButton = "";

        if (isStudent) {

            studentRegistrationButton = past
                ? `
                    <button
                        class="event-btn event-btn-secondary"
                        disabled>
                        Registration Closed
                    </button>
                `
                : isFull
                    ? `
                        <button
                            class="event-btn event-btn-secondary"
                            disabled>
                            Event Full
                        </button>
                    `
                    : `
                        <button
                            class="event-btn event-btn-primary"
                            data-action="register"
                            data-id="${Number(event.id)}">
                            Register
                        </button>
                    `;
        }

        let managementButtons = "";

        if (canManageEvents) {
            managementButtons = `
                <button
                    class="event-btn event-btn-secondary"
                    data-action="edit"
                    data-id="${Number(event.id)}">
                    Edit
                </button>

                <button
                    class="event-btn event-btn-danger"
                    data-action="delete"
                    data-id="${Number(event.id)}">
                    Delete
                </button>
            `;
        }

        return `
            <article class="event-card">

                <span class="event-category">
                    ${escapeEventHTML(event.category || "General")}
                </span>

                <h3>
                    ${escapeEventHTML(event.title)}
                </h3>

                <p>
                    <strong>Date:</strong>
                    ${formatEventDate(event.event_date)}
                </p>

                <p>
                    <strong>Time:</strong>
                    ${escapeEventHTML(event.start_time || "Not specified")}
                </p>

                <p>
                    <strong>Venue:</strong>
                    ${escapeEventHTML(event.venue || "Not specified")}
                </p>

                <p>
                    <strong>Description:</strong>
                    ${escapeEventHTML(
                        event.description || "No description available"
                    )}
                </p>

                <p>
                    <strong>Registrations:</strong>
                    ${registered} / ${capacity}
                </p>

                <p>
                    <strong>Available Seats:</strong>
                    ${available}
                </p>

                <p>
                    <strong>Status:</strong>
                    ${past ? "Past Event" : "Upcoming Event"}
                </p>

                <div class="event-card-actions">
                    ${studentRegistrationButton}
                    ${managementButtons}
                </div>

            </article>
        `;
    }).join("");
}


// ==========================================
// CREATE EVENT
// ==========================================

async function createEvent(data) {

    try {
        const result = await eventAPI("/events", {
            method: "POST",
            body: JSON.stringify(data)
        });

        showEventMessage(
            result.message || "Event created successfully!"
        );

        resetEventForm();

        await loadEvents();

    } catch (error) {
        console.error("Create Event Error:", error);
        showEventMessage(error.message, "error");
    }
}


// ==========================================
// UPDATE EVENT
// ==========================================

async function updateEvent(id, data) {

    try {
        const result = await eventAPI(`/events/${id}`, {
            method: "PUT",
            body: JSON.stringify(data)
        });

        showEventMessage(
            result.message || "Event updated successfully!"
        );

        resetEventForm();

        await loadEvents();

    } catch (error) {
        console.error("Update Event Error:", error);
        showEventMessage(error.message, "error");
    }
}


// ==========================================
// DELETE EVENT
// ==========================================

async function deleteEvent(id) {

    const confirmed = confirm(
        "Are you sure you want to delete this event?"
    );

    if (!confirmed) return;

    try {
        const result = await eventAPI(`/events/${id}`, {
            method: "DELETE"
        });

        showEventMessage(
            result.message || "Event deleted successfully!"
        );

        await loadEvents();

    } catch (error) {
        console.error("Delete Event Error:", error);
        showEventMessage(error.message, "error");
    }
}


// ==========================================
// EVENT FORM SUBMISSION
// ==========================================

async function handleEventForm(event) {

    event.preventDefault();

    if (!canManageEvents) return;

    const id = eventElement("eventId")?.value || "";

    const title = (
        eventElement("eventTitle")?.value || ""
    ).trim();

    const eventDate = (
        eventElement("eventDate")?.value || ""
    );

    const capacityValue = (
        eventElement("eventCapacity")?.value || ""
    );

    if (!title || !eventDate) {
        showEventMessage(
            "Event title and date are required.",
            "error"
        );
        return;
    }

    if (eventDate < getLocalDateString()) {
        showEventMessage(
            "You cannot create or update an event with a past date.",
            "error"
        );
        return;
    }

    const capacity = Number(capacityValue);

    if (!Number.isInteger(capacity) || capacity <= 0) {
        showEventMessage(
            "Capacity must be a positive whole number.",
            "error"
        );
        return;
    }

    const data = {
        title: title,
        event_date: eventDate,
        description: (
            eventElement("eventDescription")?.value || ""
        ).trim(),
        category: (
            eventElement("eventCategory")?.value || ""
        ),
        start_time: (
            eventElement("eventTime")?.value || ""
        ),
        venue: (
            eventElement("eventVenue")?.value || ""
        ).trim(),
        capacity: capacity
    };

    const saveButton = eventElement("saveEventBtn");

    if (!saveButton) return;

    saveButton.disabled = true;
    saveButton.textContent = id ? "Updating..." : "Creating...";

    try {
        if (id) {
            await updateEvent(id, data);
        } else {
            await createEvent(data);
        }
    } finally {
        saveButton.disabled = false;

        saveButton.textContent = id
            ? "Update Event"
            : "Create Event";
    }
}


// ==========================================
// EDIT EVENT
// ==========================================

function editEvent(id) {

    if (!canManageEvents) return;

    const event = allEvents.find(
        item => Number(item.id) === Number(id)
    );

    if (!event) {
        showEventMessage("Event not found.", "error");
        return;
    }

    eventElement("eventId").value = event.id;
    eventElement("eventTitle").value = event.title || "";
    eventElement("eventCategory").value = event.category || "";
    eventElement("eventDate").value = event.event_date || "";
    eventElement("eventTime").value = event.start_time || "";
    eventElement("eventVenue").value = event.venue || "";
    eventElement("eventCapacity").value = event.capacity || 100;
    eventElement("eventDescription").value =
        event.description || "";

    if (eventElement("eventFormTitle")) {
        eventElement("eventFormTitle").textContent = "Edit Event";
    }

    if (eventElement("saveEventBtn")) {
        eventElement("saveEventBtn").textContent = "Update Event";
    }

    eventElement("eventFormSection")?.scrollIntoView({
        behavior: "smooth"
    });
}


// ==========================================
// RESET EVENT FORM
// ==========================================

function resetEventForm() {

    const form = eventElement("eventForm");

    if (form) {
        form.reset();
    }

    if (eventElement("eventId")) {
        eventElement("eventId").value = "";
    }

    if (eventElement("eventCapacity")) {
        eventElement("eventCapacity").value = 100;
    }

    if (eventElement("eventFormTitle")) {
        eventElement("eventFormTitle").textContent =
            "Create New Event";
    }

    if (eventElement("saveEventBtn")) {
        eventElement("saveEventBtn").textContent =
            "Create Event";
    }
}


// ==========================================
// STUDENT EVENT REGISTRATION
// ==========================================

async function registerForEvent(id) {

    if (!isStudent) return;

    const confirmed = confirm(
        "Do you want to register for this event?"
    );

    if (!confirmed) return;

    try {
        const result = await eventAPI(
            `/events/${id}/register`,
            {
                method: "POST",
                body: JSON.stringify({})
            }
        );

        showEventMessage(
            result.message || "Registered successfully!"
        );

        await loadEvents();
        await loadMyRegistrations();

    } catch (error) {
        console.error("Event Registration Error:", error);
        showEventMessage(error.message, "error");
    }
}


// ==========================================
// LOAD MY REGISTRATIONS
// ==========================================

async function loadMyRegistrations() {

    if (!isStudent) return;

    const tbody = eventElement("myRegistrationsBody");

    if (!tbody) return;

    try {
        const result = await eventAPI(
            "/events/my-registrations"
        );

        if (!Array.isArray(result)) {
            throw new Error(
                "Invalid registrations response."
            );
        }

        myRegistrations = result;

        if (result.length === 0) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="4" class="event-empty">
                        You have not registered for any events yet.
                    </td>
                </tr>
            `;
            return;
        }

        tbody.innerHTML = result.map(item => {

            const event = item.event || {};
            const registration = item.registration || {};

            return `
                <tr>
                    <td>
                        ${escapeEventHTML(event.title || "Unknown Event")}
                    </td>

                    <td>
                        ${formatEventDate(event.event_date)}
                    </td>

                    <td>
                        ${escapeEventHTML(event.venue || "Not specified")}
                    </td>

                    <td>
                        ${formatEventDateTime(registration.registered_at)}
                    </td>
                </tr>
            `;
        }).join("");

    } catch (error) {
        console.error("My Registrations Error:", error);

        tbody.innerHTML = `
            <tr>
                <td colspan="4" class="event-empty">
                    ${escapeEventHTML(error.message)}
                </td>
            </tr>
        `;
    }
}


// ==========================================
// VIEW EVENT REGISTRATIONS
// ==========================================

async function viewEventRegistrations() {

    if (!canManageEvents) return;

    const id = (
        eventElement("registrationEventId")?.value || ""
    ).trim();

    if (!id || !Number.isInteger(Number(id)) || Number(id) <= 0) {
        showEventMessage(
            "Please enter a valid Event ID.",
            "error"
        );
        return;
    }

    const tbody = eventElement("eventRegistrationsBody");

    if (!tbody) return;

    tbody.innerHTML = `
        <tr>
            <td colspan="4" class="event-empty">
                Loading registrations...
            </td>
        </tr>
    `;

    try {
        const result = await eventAPI(
            `/events/${id}/registrations`
        );

        if (!Array.isArray(result)) {
            throw new Error(
                "Invalid registrations response."
            );
        }

        if (result.length === 0) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="4" class="event-empty">
                        No registrations found for this event.
                    </td>
                </tr>
            `;
            return;
        }

        tbody.innerHTML = result.map(registration => `
            <tr>
                <td>${Number(registration.id)}</td>
                <td>${Number(registration.event_id)}</td>
                <td>${Number(registration.student_id)}</td>
                <td>
                    ${formatEventDateTime(registration.registered_at)}
                </td>
            </tr>
        `).join("");

    } catch (error) {
        console.error("View Registrations Error:", error);

        tbody.innerHTML = `
            <tr>
                <td colspan="4" class="event-empty">
                    ${escapeEventHTML(error.message)}
                </td>
            </tr>
        `;
    }
}


// ==========================================
// EVENT CARD BUTTON ACTIONS
// ==========================================

function handleEventCardClick(event) {

    const button = event.target.closest(
        "button[data-action]"
    );

    if (!button) return;

    const action = button.dataset.action;
    const id = Number(button.dataset.id);

    if (!Number.isInteger(id) || id <= 0) return;

    if (action === "register" && isStudent) {
        registerForEvent(id);
    }

    if (action === "edit" && canManageEvents) {
        editEvent(id);
    }

    if (action === "delete" && canManageEvents) {
        deleteEvent(id);
    }
}


// ==========================================
// EVENT LISTENERS
// ==========================================

function setupEventListeners() {

    eventElement("eventForm")?.addEventListener(
        "submit",
        handleEventForm
    );

    eventElement("cancelEventEditBtn")?.addEventListener(
        "click",
        resetEventForm
    );

    eventElement("refreshEventsBtn")?.addEventListener(
        "click",
        loadEvents
    );

    eventElement("eventSearch")?.addEventListener(
        "input",
        renderEvents
    );

    eventElement("eventCategoryFilter")?.addEventListener(
        "change",
        renderEvents
    );

    eventElement("eventStatusFilter")?.addEventListener(
        "change",
        renderEvents
    );

    eventElement("eventsList")?.addEventListener(
        "click",
        handleEventCardClick
    );

    eventElement("viewRegistrationsBtn")?.addEventListener(
        "click",
        viewEventRegistrations
    );
}


// ==========================================
// INITIALIZE EVENTS MODULE
// ==========================================

document.addEventListener("DOMContentLoaded", async () => {

    const hasAccess = setupEventAccess();

    if (!hasAccess) return;

    setupEventListeners();

    await loadEvents();

    if (isStudent) {
        await loadMyRegistrations();
    }
});
