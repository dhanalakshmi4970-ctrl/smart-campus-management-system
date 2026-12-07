
// ==========================================
// LATECOMER MANAGEMENT
// ==========================================

// Get login token and user details
const latecomerToken = localStorage.getItem("access_token");
const latecomerUser = JSON.parse(localStorage.getItem("campus_user") || "{}");

const latecomerRole = (latecomerUser.role || "").toLowerCase();

// Get HTML elements
const latecomerTableBody = document.getElementById("latecomerTableBody");
const latecomerCount = document.getElementById("latecomerCount");
const latecomerMessage = document.getElementById("latecomerMessage");
const latecomerForm = document.getElementById("latecomerForm");
const latecomerSearch = document.getElementById("latecomerSearch");

const totalLatecomers = document.getElementById("totalLatecomers");
const todayLatecomers = document.getElementById("todayLatecomers");

// Store records
let latecomerRecords = [];


// ==========================================
// DISPLAY MESSAGE
// ==========================================

function showLatecomerMessage(message, type = "success") {
    latecomerMessage.textContent = message;
    latecomerMessage.className = type;

    latecomerMessage.style.display = "block";
}


// ==========================================
// GET TODAY'S DATE
// ==========================================

function getLocalToday() {
    const today = new Date();

    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, "0");
    const day = String(today.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
}


// ==========================================
// API HEADERS
// ==========================================

function getLatecomerHeaders() {
    return {
        "Authorization": `Bearer ${latecomerToken}`,
        "Content-Type": "application/json"
    };
}


// ==========================================
// ROLE-BASED ACCESS
// ==========================================

function setupLatecomerPermissions() {
    const addFormContainer = latecomerForm;

    if (latecomerRole === "student") {
        if (addFormContainer) {
            addFormContainer.style.display = "none";
        }
    }
}


// ==========================================
// LOAD LATECOMER RECORDS
// ==========================================

async function loadLatecomers() {
    try {
        if (!latecomerToken) {
            showLatecomerMessage("Please login again.", "error");
            return;
        }

        const response = await fetch(`${API_BASE_URL}/latecomers`, {
            method: "GET",
            headers: getLatecomerHeaders()
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || "Unable to load latecomer records.");
        }

        latecomerRecords = data;

        displayLatecomers(latecomerRecords);
        updateLatecomerStats();

    } catch (error) {
        console.error("Latecomer loading error:", error);
        showLatecomerMessage(error.message, "error");
    }
}


// ==========================================
// DISPLAY LATECOMER RECORDS
// ==========================================

function displayLatecomers(records) {
    latecomerTableBody.innerHTML = "";

    latecomerCount.textContent = records.length;

    if (records.length === 0) {
        latecomerTableBody.innerHTML = `
            <tr>
                <td colspan="6">No latecomer records found.</td>
            </tr>
        `;
        return;
    }

    records.forEach(record => {
        const row = document.createElement("tr");

        const canDelete =
            latecomerRole === "admin" || latecomerRole === "hod";

        row.innerHTML = `
            <td>${record.id}</td>
            <td>${escapeLatecomerHTML(record.student_name || "N/A")}</td>
            <td>${record.student_id}</td>
            <td>${record.date}</td>
            <td>${escapeLatecomerHTML(record.arrival_time)}</td>
            <td>${record.minutes_late}</td>
            <td>${escapeLatecomerHTML(record.reason || "-")}</td>
            <td>
                ${canDelete
                    ? `<button onclick="deleteLatecomer(${record.id})">Delete</button>`
                    : "-"}
            </td>
        `;

        latecomerTableBody.appendChild(row);
    });
}


// ==========================================
// SAFE HTML DISPLAY
// ==========================================

function escapeLatecomerHTML(value) {
    return String(value).replace(/[&<>"']/g, character => {
        const entities = {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        };

        return entities[character];
    });
}


// ==========================================
// UPDATE STATISTICS
// ==========================================

function updateLatecomerStats() {
    const today = getLocalToday();

    const todayRecords = latecomerRecords.filter(
        record => record.date === today
    );

    totalLatecomers.textContent = latecomerRecords.length;
    todayLatecomers.textContent = todayRecords.length;
}


// ==========================================
// ADD LATECOMER RECORD
// ==========================================

if (latecomerForm) {
    latecomerForm.addEventListener("submit", async function(event) {
        event.preventDefault();

        const studentId = document.getElementById("studentId").value;
        const date = document.getElementById("latecomerDate").value;
        const arrivalTime = document.getElementById("arrivalTime").value;
        const minutesLate = document.getElementById("minutesLate").value;
        const reason = document.getElementById("latecomerReason").value;

        const record = {
            student_id: Number(studentId),
            date: date,
            arrival_time: arrivalTime,
            minutes_late: Number(minutesLate),
            reason: reason
        };

        try {
            const response = await fetch(`${API_BASE_URL}/latecomers`, {
                method: "POST",
                headers: getLatecomerHeaders(),
                body: JSON.stringify(record)
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || "Failed to add latecomer record.");
            }

            showLatecomerMessage(
                data.message || "Latecomer record added successfully."
            );

            latecomerForm.reset();

            document.getElementById("latecomerDate").value = getLocalToday();

            await loadLatecomers();

        } catch (error) {
            console.error("Add latecomer error:", error);
            showLatecomerMessage(error.message, "error");
        }
    });
}


// ==========================================
// SEARCH LATECOMER RECORDS
// ==========================================

if (latecomerSearch) {
    latecomerSearch.addEventListener("input", function() {
        const searchValue = this.value.toLowerCase().trim();

        const filteredRecords = latecomerRecords.filter(record => {
            return (
                String(record.student_id).includes(searchValue) ||
                String(record.student_name || "").toLowerCase().includes(searchValue) ||
                String(record.date).includes(searchValue)
            );
        });

        displayLatecomers(filteredRecords);
    });
}


// ==========================================
// DELETE LATECOMER RECORD
// ==========================================

async function deleteLatecomer(recordId) {
    const confirmDelete = confirm(
        "Are you sure you want to delete this latecomer record?"
    );

    if (!confirmDelete) {
        return;
    }

    try {
        const response = await fetch(
            `${API_BASE_URL}/latecomers/${recordId}`,
            {
                method: "DELETE",
                headers: getLatecomerHeaders()
            }
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || "Failed to delete record.");
        }

        showLatecomerMessage(
            data.message || "Latecomer record deleted successfully."
        );

        await loadLatecomers();

    } catch (error) {
        console.error("Delete latecomer error:", error);
        showLatecomerMessage(error.message, "error");
    }
}


// ==========================================
// INITIALIZE PAGE
// ==========================================

setupLatecomerPermissions();

if (document.getElementById("latecomerDate")) {
    document.getElementById("latecomerDate").value = getLocalToday();
}

loadLatecomers();
