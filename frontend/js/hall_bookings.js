
console.log("Hall Booking JavaScript Loaded Successfully!");

// ==========================================
// HALL BOOKING MANAGEMENT
// ==========================================

const hallToken = localStorage.getItem("access_token");
const hallUser = JSON.parse(localStorage.getItem("campus_user") || "{}");
const hallRole = (hallUser.role || "").toLowerCase();

// HTML elements
const bookingForm = document.getElementById("bookingForm");
const bookingTableBody = document.getElementById("bookingTableBody");

const totalBookings = document.getElementById("totalBookings");
const pendingBookings = document.getElementById("pendingBookings");
const approvedBookings = document.getElementById("approvedBookings");

const bookingSearch = document.getElementById("bookingSearch");
const bookingMessage = document.getElementById("bookingMessage");
const availabilityMessage = document.getElementById("availabilityMessage");

const hallNameInput = document.getElementById("hallName");
const eventTitleInput = document.getElementById("eventTitle");
const bookingDateInput = document.getElementById("bookingDate");
const expectedPeopleInput = document.getElementById("expectedPeople");
const startTimeInput = document.getElementById("startTime");
const endTimeInput = document.getElementById("endTime");
const bookingPurposeInput = document.getElementById("bookingPurpose");

const checkAvailabilityBtn = document.getElementById("checkAvailabilityBtn");

let hallBookings = [];

// ==========================================
// HELPER FUNCTIONS
// ==========================================

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);
}

function showBookingMessage(message, success = false) {
    if (!bookingMessage) return;

    bookingMessage.textContent = message;
    bookingMessage.style.color = success ? "green" : "red";
}

function showAvailabilityMessage(message, success = false) {
    if (!availabilityMessage) return;

    availabilityMessage.textContent = message;
    availabilityMessage.style.color = success ? "green" : "red";
}

function getTodayDate() {
    const today = new Date();

    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, "0");
    const day = String(today.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
}

if (bookingDateInput) {
    bookingDateInput.min = getTodayDate();
    bookingDateInput.value = getTodayDate();
}

function getHeaders() {
    return {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${hallToken}`
    };
}

function isManagementRole() {
    return ["admin", "hod", "staff"].includes(hallRole);
}

// ==========================================
// LOAD HALL BOOKINGS
// ==========================================

async function loadHallBookings() {
    if (!hallToken) {
        showBookingMessage("Please log in to view hall bookings.");
        return;
    }

    try {
        const response = await fetch(
            `${API_BASE_URL}/hall-bookings`,
            {
                method: "GET",
                headers: getHeaders()
            }
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || "Unable to load hall bookings.");
        }

        hallBookings = Array.isArray(data) ? data : [];

        updateBookingStatistics();
        displayHallBookings();

    } catch (error) {
        console.error("Hall booking error:", error);
        showBookingMessage(error.message);
    }
}

// ==========================================
// UPDATE STATISTICS
// ==========================================

function updateBookingStatistics() {
    if (totalBookings) {
        totalBookings.textContent = hallBookings.length;
    }

    if (pendingBookings) {
        pendingBookings.textContent =
            hallBookings.filter(b => b.status === "pending").length;
    }

    if (approvedBookings) {
        approvedBookings.textContent =
            hallBookings.filter(b => b.status === "approved").length;
    }
}

// ==========================================
// DISPLAY HALL BOOKINGS
// ==========================================

function displayHallBookings() {
    if (!bookingTableBody) return;

    const searchText = bookingSearch
        ? bookingSearch.value.toLowerCase().trim()
        : "";

    const filteredBookings = hallBookings.filter(booking => {
        const searchableText = [
            booking.hall_name,
            booking.requester_name,
            booking.event_title,
            booking.booking_date,
            booking.status
        ].join(" ").toLowerCase();

        return searchableText.includes(searchText);
    });

    if (filteredBookings.length === 0) {
        bookingTableBody.innerHTML = `
            <tr>
                <td colspan="10" style="text-align:center;">
                    No hall bookings found.
                </td>
            </tr>
        `;
        return;
    }

    bookingTableBody.innerHTML = filteredBookings.map(booking => {
        const status = (booking.status || "").toLowerCase();

        let actions = "";

        if (status === "pending" || status === "approved") {

            if (isManagementRole() && status === "pending") {
                actions += `
                    <button class="approve-btn"
                        data-action="approve"
                        data-id="${booking.id}">
                        Approve
                    </button>

                    <button class="reject-btn"
                        data-action="reject"
                        data-id="${booking.id}">
                        Reject
                    </button>
                `;
            }

            actions += `
                <button class="cancel-btn"
                    data-action="cancel"
                    data-id="${booking.id}">
                    Cancel
                </button>
            `;
        }

        return `
            <tr>
                <td>${booking.id}</td>
                <td>${escapeHTML(booking.hall_name)}</td>
                <td>${escapeHTML(
                    booking.requester_name || booking.requested_by
                )}</td>
                <td>${escapeHTML(booking.event_title)}</td>
                <td>${escapeHTML(booking.booking_date)}</td>
                <td>${escapeHTML(booking.start_time)}</td>
                <td>${escapeHTML(booking.end_time)}</td>
                <td>${escapeHTML(booking.expected_people)}</td>
                <td>${escapeHTML(status.toUpperCase())}</td>
                <td>${actions || "No actions"}</td>
            </tr>
        `;
    }).join("");
}

// ==========================================
// CHECK HALL AVAILABILITY
// ==========================================

async function checkHallAvailability() {
    const hallName = hallNameInput.value.trim();
    const bookingDate = bookingDateInput.value;
    const startTime = startTimeInput.value;
    const endTime = endTimeInput.value;

    if (!hallName || !bookingDate || !startTime || !endTime) {
        showAvailabilityMessage(
            "Please enter hall name, date, start time and end time."
        );
        return;
    }

    if (endTime <= startTime) {
        showAvailabilityMessage(
            "End time must be later than start time."
        );
        return;
    }

    showAvailabilityMessage("Checking availability...", true);

    try {
        const params = new URLSearchParams({
            hall_name: hallName,
            booking_date: bookingDate,
            start_time: startTime,
            end_time: endTime
        });

        const response = await fetch(
            `${API_BASE_URL}/hall-bookings/availability?${params}`,
            {
                method: "GET",
                headers: getHeaders()
            }
        );

        const data = await response.json();

        console.log("Availability API Status:", response.status);
        console.log("Availability API Response:", data);

        if (!response.ok) {
            throw new Error(
                data.error || "Unable to check hall availability."
            );
        }

        showAvailabilityMessage(
            data.message || (
                data.available
                    ? "Hall is available!"
                    : "Hall is not available."
            ),
            data.available
        );

    } catch (error) {
        console.error("Availability error:", error);
        showAvailabilityMessage(error.message);
    }
}

// ==========================================
// CHECK AVAILABILITY BUTTON
// ==========================================

if (checkAvailabilityBtn) {
    checkAvailabilityBtn.addEventListener(
        "click",
        checkHallAvailability
    );
}

// ==========================================
// ADD NEW HALL BOOKING
// ==========================================

if (bookingForm) {
    bookingForm.addEventListener("submit", async function(event) {
        event.preventDefault();

        const bookingData = {
            hall_name: hallNameInput.value.trim(),
            event_title: eventTitleInput.value.trim(),
            booking_date: bookingDateInput.value,
            expected_people: Number(expectedPeopleInput.value),
            start_time: startTimeInput.value,
            end_time: endTimeInput.value,
            purpose: bookingPurposeInput.value.trim()
        };

        if (
            !bookingData.hall_name ||
            !bookingData.event_title ||
            !bookingData.booking_date ||
            !bookingData.start_time ||
            !bookingData.end_time ||
            !bookingData.expected_people
        ) {
            showBookingMessage("Please fill in all required fields.");
            return;
        }

        if (bookingData.end_time <= bookingData.start_time) {
            showBookingMessage("End time must be later than start time.");
            return;
        }

        if (bookingData.expected_people < 1) {
            showBookingMessage("Expected people must be at least 1.");
            return;
        }

        try {
            const response = await fetch(
                `${API_BASE_URL}/hall-bookings`,
                {
                    method: "POST",
                    headers: getHeaders(),
                    body: JSON.stringify(bookingData)
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || "Booking request failed.");
            }

            showBookingMessage(
                data.message || "Hall booking request submitted successfully!",
                true
            );

            bookingForm.reset();

            bookingDateInput.min = getTodayDate();
            bookingDateInput.value = getTodayDate();

            showAvailabilityMessage("");
            await loadHallBookings();

        } catch (error) {
            console.error("Booking submission error:", error);
            showBookingMessage(error.message);
        }
    });
}

// ==========================================
// APPROVE OR REJECT BOOKING
// ==========================================

async function decideHallBooking(bookingId, status) {
    if (!isManagementRole()) return;

    const actionText = status === "approved" ? "approve" : "reject";

    if (!confirm(`Are you sure you want to ${actionText} this booking?`)) {
        return;
    }

    try {
        const response = await fetch(
            `${API_BASE_URL}/hall-bookings/${bookingId}/decision`,
            {
                method: "PATCH",
                headers: getHeaders(),
                body: JSON.stringify({ status })
            }
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || "Unable to update booking.");
        }

        showBookingMessage(
            data.message || `Booking ${status} successfully.`,
            true
        );

        await loadHallBookings();

    } catch (error) {
        console.error("Booking decision error:", error);
        showBookingMessage(error.message);
    }
}

// ==========================================
// CANCEL BOOKING
// ==========================================

async function cancelHallBooking(bookingId) {
    if (!confirm("Are you sure you want to cancel this booking?")) {
        return;
    }

    try {
        const response = await fetch(
            `${API_BASE_URL}/hall-bookings/${bookingId}/cancel`,
            {
                method: "PATCH",
                headers: getHeaders()
            }
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || "Unable to cancel booking.");
        }

        showBookingMessage(
            data.message || "Booking cancelled successfully.",
            true
        );

        await loadHallBookings();

    } catch (error) {
        console.error("Booking cancellation error:", error);
        showBookingMessage(error.message);
    }
}

// ==========================================
// HANDLE TABLE ACTION BUTTONS
// ==========================================

if (bookingTableBody) {
    bookingTableBody.addEventListener("click", function(event) {
        const button = event.target.closest("button[data-action]");

        if (!button) return;

        const bookingId = button.dataset.id;
        const action = button.dataset.action;

        if (action === "approve") {
            decideHallBooking(bookingId, "approved");
        } else if (action === "reject") {
            decideHallBooking(bookingId, "rejected");
        } else if (action === "cancel") {
            cancelHallBooking(bookingId);
        }
    });
}

// ==========================================
// SEARCH BOOKINGS
// ==========================================

if (bookingSearch) {
    bookingSearch.addEventListener("input", displayHallBookings);
}

// ==========================================
// INITIAL LOAD
// ==========================================

loadHallBookings();
