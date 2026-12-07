
// ==========================================
// SMART CAMPUS - COMPLAINT MANAGEMENT MODULE
// ==========================================

// ==========================================
// USER AND ROLE INFORMATION
// ==========================================

const complaintsToken = localStorage.getItem("access_token");

let complaintsUser = {};

try {
    complaintsUser = JSON.parse(
        localStorage.getItem("campus_user") || "{}"
    );
} catch (error) {
    complaintsUser = {};
}

const complaintsRole = String(
    complaintsUser.role || ""
).toLowerCase();

const isStudent = complaintsRole === "student";

const isManager = [
    "admin",
    "super_admin",
    "campus_admin",
    "hod"
].includes(complaintsRole);

const isStaff = [
    "staff",
    "maintenance",
    "maintenance_staff"
].includes(complaintsRole);

let complaintsData = [];

// ==========================================
// DOM ELEMENTS
// ==========================================

const complaintFormSection =
    document.getElementById("complaintFormSection");

const complaintForm =
    document.getElementById("complaintForm");

const complaintsList =
    document.getElementById("complaintsList");

const complaintListHeading =
    document.getElementById("complaintListHeading");

const formMessage =
    document.getElementById("formMessage");

const pageMessage =
    document.getElementById("pageMessage");

const searchComplaints =
    document.getElementById("searchComplaints");

const statusFilter =
    document.getElementById("statusFilter");

const priorityFilter =
    document.getElementById("priorityFilter");

// ==========================================
// API HELPER
// ==========================================

async function complaintsAPI(endpoint, options = {}) {

    const response = await fetch(
        `${API_BASE_URL}${endpoint}`,
        {
            ...options,

            headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${complaintsToken}`,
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
            data.message ||
            data.error ||
            `Request failed (${response.status})`
        );
    }

    return data;
}

// ==========================================
// MESSAGE HELPER
// ==========================================

function showComplaintMessage(element, message, type) {

    if (!element) return;

    element.textContent = message;
    element.className = `message ${type}`;

    setTimeout(() => {
        element.className = "message";
        element.textContent = "";
    }, 5000);
}

// ==========================================
// HTML SECURITY HELPER
// ==========================================

function escapeComplaintHTML(value) {

    return String(value ?? "").replace(/[&<>"']/g, character => {

        const replacements = {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        };

        return replacements[character];
    });
}

// ==========================================
// DATE FORMAT
// ==========================================

function formatComplaintDate(dateValue) {

    if (!dateValue) {
        return "Not available";
    }

    const date = new Date(dateValue);

    if (Number.isNaN(date.getTime())) {
        return "Not available";
    }

    return date.toLocaleString();
}

// ==========================================
// INITIAL PAGE SETUP
// ==========================================

function setupComplaintsPage() {

    if (!complaintsToken) {
        window.location.href = "index.html";
        return;
    }

    if (isStudent && complaintFormSection) {
        complaintFormSection.classList.remove("hidden");
    }

    if (isStudent && complaintListHeading) {
        complaintListHeading.textContent = "My Complaints";
    }

    else if (isStaff && complaintListHeading) {
        complaintListHeading.textContent = "Assigned Complaints";
    }

    else if (isManager && complaintListHeading) {
        complaintListHeading.textContent = "All Complaints";
    }

    loadComplaints();
}

// ==========================================
// LOAD COMPLAINTS
// ==========================================

async function loadComplaints() {

    if (!complaintsList) return;

    complaintsList.innerHTML =
        `<p class="empty-message">Loading complaints...</p>`;

    try {

        const data = await complaintsAPI("/complaints");

        complaintsData = Array.isArray(data)
            ? data
            : data.complaints || [];

        updateComplaintStatistics();

        displayComplaints();

    } catch (error) {

        console.error("Load complaints error:", error);

        complaintsList.innerHTML = `
            <p class="empty-message">
                Unable to load complaints.
                ${escapeComplaintHTML(error.message)}
            </p>
        `;
    }
}

// ==========================================
// UPDATE STATISTICS
// ==========================================

function updateComplaintStatistics() {

    const total = complaintsData.length;

    const open = complaintsData.filter(
        complaint => complaint.status === "open"
    ).length;

    const inProgress = complaintsData.filter(
        complaint => complaint.status === "in_progress"
    ).length;

    const resolved = complaintsData.filter(
        complaint => complaint.status === "resolved"
    ).length;

    const totalElement =
        document.getElementById("totalComplaints");

    const openElement =
        document.getElementById("openComplaints");

    const progressElement =
        document.getElementById("progressComplaints");

    const resolvedElement =
        document.getElementById("resolvedComplaints");

    if (totalElement) totalElement.textContent = total;
    if (openElement) openElement.textContent = open;
    if (progressElement) progressElement.textContent = inProgress;
    if (resolvedElement) resolvedElement.textContent = resolved;
}

// ==========================================
// DISPLAY COMPLAINTS
// ==========================================

function displayComplaints() {

    if (!complaintsList) return;

    const searchText = searchComplaints
        ? searchComplaints.value.toLowerCase().trim()
        : "";

    const selectedStatus = statusFilter
        ? statusFilter.value
        : "";

    const selectedPriority = priorityFilter
        ? priorityFilter.value
        : "";

    const filteredComplaints = complaintsData.filter(complaint => {

        const matchesSearch =
            String(complaint.title || "").toLowerCase().includes(searchText) ||
            String(complaint.description || "").toLowerCase().includes(searchText) ||
            String(complaint.category || "").toLowerCase().includes(searchText) ||
            String(complaint.submitter_name || "").toLowerCase().includes(searchText) ||
            String(complaint.assigned_to_name || "").toLowerCase().includes(searchText);

        const matchesStatus =
            !selectedStatus ||
            complaint.status === selectedStatus;

        const matchesPriority =
            !selectedPriority ||
            complaint.priority === selectedPriority;

        return matchesSearch && matchesStatus && matchesPriority;
    });

    if (filteredComplaints.length === 0) {

        complaintsList.innerHTML =
            `<p class="empty-message">No complaints found.</p>`;

        return;
    }

    complaintsList.innerHTML = filteredComplaints.map(complaint => {

        const status = complaint.status || "open";
        const priority = complaint.priority || "medium";

        return `
            <article class="complaint-card">

                <h3>
                    ${escapeComplaintHTML(complaint.title)}
                </h3>

                <p>
                    ${escapeComplaintHTML(complaint.description)}
                </p>

                <div class="complaint-meta">

                    <span class="complaint-badge">
                        ${escapeComplaintHTML(complaint.category || "Other")}
                    </span>

                    <span class="complaint-badge status-${escapeComplaintHTML(status)}">
                        ${escapeComplaintHTML(status.replace("_", " ").toUpperCase())}
                    </span>

                    <span class="complaint-badge priority-${escapeComplaintHTML(priority)}">
                        ${escapeComplaintHTML(priority.toUpperCase())} PRIORITY
                    </span>

                </div>

                <p>
                    <strong>Complaint ID:</strong>
                    ${escapeComplaintHTML(complaint.id)}
                </p>

                <p>
                    <strong>Submitted by:</strong>
                    ${escapeComplaintHTML(complaint.submitter_name || "Unknown")}
                </p>

                <p>
                    <strong>Assigned to:</strong>
                    ${escapeComplaintHTML(complaint.assigned_to_name || "Not assigned")}
                </p>

                <p>
                    <strong>Submitted on:</strong>
                    ${escapeComplaintHTML(formatComplaintDate(complaint.created_at))}
                </p>

                ${
                    complaint.resolution_note
                    ? `
                        <p>
                            <strong>Resolution Note:</strong>
                            ${escapeComplaintHTML(complaint.resolution_note)}
                        </p>
                    `
                    : ""
                }

                ${getComplaintActions(complaint)}

            </article>
        `;

    }).join("");
}

// ==========================================
// ROLE-BASED COMPLAINT ACTIONS
// ==========================================

function getComplaintActions(complaint) {

    if (!isManager && !isStaff) {
        return "";
    }

    return `
        <div class="complaint-actions">

            <button
                class="secondary-btn"
                onclick="updateComplaintStatus(${Number(complaint.id)})"
            >
                Update Status
            </button>

            <button
                class="secondary-btn"
                onclick="addResolutionNote(${Number(complaint.id)})"
            >
                Add Resolution Note
            </button>

            ${
                isManager
                ? `
                    <button
                        class="secondary-btn"
                        onclick="updateComplaintDetails(${Number(complaint.id)})"
                    >
                        Manage Complaint
                    </button>
                `
                : ""
            }

        </div>
    `;
}

// ==========================================
// SUBMIT COMPLAINT - STUDENT
// ==========================================

if (complaintForm) {

    complaintForm.addEventListener("submit", async function(event) {

        event.preventDefault();

        if (!isStudent) {

            showComplaintMessage(
                formMessage,
                "Only students can submit complaints.",
                "error"
            );

            return;
        }

        const title =
            document.getElementById("complaintTitle").value.trim();

        const description =
            document.getElementById("complaintDescription").value.trim();

        if (!title || !description) {

            showComplaintMessage(
                formMessage,
                "Please enter both title and description.",
                "error"
            );

            return;
        }

        const submitButton =
            complaintForm.querySelector("button[type='submit']");

        submitButton.disabled = true;
        submitButton.textContent = "Submitting...";

        try {

            const result = await complaintsAPI("/complaints", {
                method: "POST",

                body: JSON.stringify({
                    title,
                    description
                })
            });

            let successMessage =
                result.message || "Complaint submitted successfully.";

            if (result.ai_prediction) {

                const prediction = result.ai_prediction;

                successMessage +=
                    ` AI Prediction: ${prediction.category || "N/A"} category, ` +
                    `${prediction.priority || "N/A"} priority.`;
            }

            showComplaintMessage(
                formMessage,
                successMessage,
                "success"
            );

            complaintForm.reset();

            await loadComplaints();

        } catch (error) {

            console.error("Submit complaint error:", error);

            showComplaintMessage(
                formMessage,
                error.message || "Unable to submit complaint.",
                "error"
            );

        } finally {

            submitButton.disabled = false;
            submitButton.textContent = "Submit Complaint";
        }
    });
}

// ==========================================
// UPDATE COMPLAINT STATUS
// ==========================================

async function updateComplaintStatus(complaintId) {

    const complaint = complaintsData.find(
        item => Number(item.id) === Number(complaintId)
    );

    if (!complaint) return;

    const newStatus = prompt(
        "Enter new status:\n\nopen\nin_progress\nresolved\nrejected",
        complaint.status
    );

    if (newStatus === null) return;

    const validStatuses = [
        "open",
        "in_progress",
        "resolved",
        "rejected"
    ];

    const status = newStatus.trim().toLowerCase();

    if (!validStatuses.includes(status)) {

        alert("Invalid status. Please enter one of the listed statuses.");

        return;
    }

    try {

        await complaintsAPI(`/complaints/${complaintId}`, {
            method: "PATCH",

            body: JSON.stringify({
                status
            })
        });

        showComplaintMessage(
            pageMessage,
            "Complaint status updated successfully.",
            "success"
        );

        await loadComplaints();

    } catch (error) {

        console.error("Update status error:", error);

        alert(error.message);
    }
}

// ==========================================
// ADD RESOLUTION NOTE
// ==========================================

async function addResolutionNote(complaintId) {

    const complaint = complaintsData.find(
        item => Number(item.id) === Number(complaintId)
    );

    if (!complaint) return;

    const note = prompt(
        "Enter resolution note:",
        complaint.resolution_note || ""
    );

    if (note === null) return;

    try {

        await complaintsAPI(`/complaints/${complaintId}`, {
            method: "PATCH",

            body: JSON.stringify({
                resolution_note: note
            })
        });

        showComplaintMessage(
            pageMessage,
            "Resolution note saved successfully.",
            "success"
        );

        await loadComplaints();

    } catch (error) {

        console.error("Resolution note error:", error);

        alert(error.message);
    }
}

// ==========================================
// MANAGE COMPLAINT - MANAGERS
// ==========================================

async function updateComplaintDetails(complaintId) {

    if (!isManager) return;

    const complaint = complaintsData.find(
        item => Number(item.id) === Number(complaintId)
    );

    if (!complaint) return;

    const category = prompt(
        "Enter complaint category:",
        complaint.category || "Other"
    );

    if (category === null) return;

    if (!category.trim()) {
        alert("Category cannot be empty.");
        return;
    }

    const priority = prompt(
        "Enter priority (low, medium, high):",
        complaint.priority || "medium"
    );

    if (priority === null) return;

    const normalizedPriority = priority.trim().toLowerCase();

    const validPriorities = ["low", "medium", "high"];

    if (!validPriorities.includes(normalizedPriority)) {

        alert("Invalid priority. Enter low, medium or high.");

        return;
    }

    const assignedValue = prompt(
        "Enter the staff user ID to assign this complaint.\n" +
        "Enter 0 to remove the current assignment.\n" +
        "Leave blank to keep the current assignment.",
        ""
    );

    if (assignedValue === null) return;

    const updateData = {
        category: category.trim(),
        priority: normalizedPriority
    };

    if (assignedValue.trim() !== "") {

        const staffId = Number(assignedValue);

        if (!Number.isInteger(staffId) || staffId < 0) {

            alert("Please enter a valid staff user ID.");

            return;
        }

        updateData.assigned_to =
            staffId === 0 ? null : staffId;
    }

    try {

        await complaintsAPI(`/complaints/${complaintId}`, {
            method: "PATCH",

            body: JSON.stringify(updateData)
        });

        showComplaintMessage(
            pageMessage,
            "Complaint details updated successfully.",
            "success"
        );

        await loadComplaints();

    } catch (error) {

        console.error("Manage complaint error:", error);

        alert(error.message);
    }
}

// ==========================================
// SEARCH AND FILTER EVENTS
// ==========================================

if (searchComplaints) {
    searchComplaints.addEventListener(
        "input",
        displayComplaints
    );
}

if (statusFilter) {
    statusFilter.addEventListener(
        "change",
        displayComplaints
    );
}

if (priorityFilter) {
    priorityFilter.addEventListener(
        "change",
        displayComplaints
    );
}

// ==========================================
// START MODULE
// ==========================================

setupComplaintsPage();

console.log("Smart Campus Complaints Module Loaded Successfully!");
