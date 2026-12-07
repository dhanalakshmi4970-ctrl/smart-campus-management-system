
// ==========================================
// SMART CAMPUS - CLASSROOM MODULE
// Role-based classroom viewing and management
// ==========================================

const classroomToken = localStorage.getItem("access_token");

const classroomTableBody = document.getElementById("classroomTableBody");
const classroomCount = document.getElementById("classroomCount");
const classroomMessage = document.getElementById("classroomMessage");

const classroomForm = document.getElementById("classroomForm");
const addClassroomSection = document.getElementById("addClassroomSection");

const editClassroomContainer = document.getElementById("editClassroomContainer");
const editClassroomForm = document.getElementById("editClassroomForm");
const cancelEditButton = document.getElementById("cancelEditButton");

const classroomActionsHeader = document.getElementById("classroomActionsHeader");

let currentClassroomRole = "";
let classroomRecords = [];


// ==========================================
// ROLE PERMISSIONS
// ==========================================

const CLASSROOM_VIEW_ROLES = [
    "super_admin",
    "campus_admin",
    "hod",
    "staff",
    "student"
];

const CLASSROOM_ADD_ROLES = [
    "super_admin",
    "campus_admin",
    "hod",
    "staff"
];

const CLASSROOM_EDIT_ROLES = [
    "super_admin",
    "campus_admin",
    "hod",
    "staff"
];

const CLASSROOM_DELETE_ROLES = [
    "super_admin",
    "campus_admin",
    "hod"
];


// ==========================================
// MESSAGE DISPLAY
// ==========================================

function showClassroomMessage(message, success = false) {

    if (!classroomMessage) return;

    classroomMessage.textContent = message;

    classroomMessage.style.color = success
        ? "#16a34a"
        : "#dc2626";

    classroomMessage.style.marginBottom = "15px";
}


// ==========================================
// API REQUEST HELPER
// ==========================================

async function classroomRequest(url, options = {}) {

    const response = await fetch(url, {
        ...options,
        headers: {
            ...(options.headers || {}),
            "Authorization": `Bearer ${classroomToken}`
        }
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
        throw new Error(
            data.error || data.message || "Classroom request failed."
        );
    }

    return data;
}


// ==========================================
// LOAD LOGGED-IN USER AND CHECK ROLE
// ==========================================

async function initializeClassroomPage() {

    if (!classroomToken) {
        window.location.href = "index.html";
        return;
    }

    try {

        const data = await classroomRequest(
            `${API_BASE_URL}/auth/me`
        );

        const user = data.user;

        if (!user || !user.role) {
            throw new Error("Unable to identify your account role.");
        }

        currentClassroomRole = String(user.role).toLowerCase();

        localStorage.setItem("campus_user", JSON.stringify(user));

        // Check whether this role can view classrooms.
        if (!CLASSROOM_VIEW_ROLES.includes(currentClassroomRole)) {

            alert("You do not have permission to access the Classroom module.");

            window.location.href = "dashboard.html";
            return;
        }

        // Display user details.
        const userName = document.getElementById("userName");
        const userRole = document.getElementById("userRole");
        const avatar = document.querySelector(".profile-avatar");

        if (userName) {
            userName.textContent = user.name || "User";
        }

        if (userRole) {
            userRole.textContent = currentClassroomRole
                .replaceAll("_", " ")
                .replace(/\b\w/g, letter => letter.toUpperCase());
        }

        if (avatar) {
            avatar.textContent = (user.name || "U")
                .charAt(0)
                .toUpperCase();
        }

        // Apply role-based visibility.
        applyClassroomPermissions();

        // Load classroom records.
        await loadClassrooms();

    } catch (error) {

        console.error("Classroom initialization error:", error);

        showClassroomMessage(error.message);

        if (
            error.message.toLowerCase().includes("unauthorized") ||
            error.message.toLowerCase().includes("token")
        ) {
            localStorage.removeItem("access_token");
            localStorage.removeItem("campus_user");

            window.location.href = "index.html";
        }
    }
}


// ==========================================
// APPLY ROLE-BASED VISIBILITY
// ==========================================

function applyClassroomPermissions() {

    const canAdd = CLASSROOM_ADD_ROLES.includes(currentClassroomRole);
    const canEdit = CLASSROOM_EDIT_ROLES.includes(currentClassroomRole);
    const canDelete = CLASSROOM_DELETE_ROLES.includes(currentClassroomRole);

    // Add classroom form.
    if (addClassroomSection) {
        addClassroomSection.style.display = canAdd ? "" : "none";
    }

    // Edit classroom form.
    if (editClassroomContainer) {
        editClassroomContainer.style.display = "none";
    }

    // Actions heading.
    if (classroomActionsHeader) {
        classroomActionsHeader.style.display =
            (canEdit || canDelete) ? "" : "none";
    }
}


// ==========================================
// LOAD CLASSROOMS
// ==========================================

async function loadClassrooms() {

    try {

        const data = await classroomRequest(
            `${API_BASE_URL}/classrooms`
        );

        if (!Array.isArray(data)) {
            throw new Error("Unexpected classroom data received.");
        }

        classroomRecords = data;

        displayClassrooms(classroomRecords);

    } catch (error) {

        console.error("Classroom loading error:", error);

        if (classroomCount) {
            classroomCount.textContent = "Loading failed";
        }

        showClassroomMessage(error.message);

        if (classroomTableBody) {
            classroomTableBody.innerHTML = `
                <tr>
                    <td colspan="6">Unable to load classroom records.</td>
                </tr>
            `;
        }
    }
}


// ==========================================
// DISPLAY CLASSROOM RECORDS
// ==========================================

function displayClassrooms(classrooms) {

    if (!classroomTableBody) return;

    classroomTableBody.innerHTML = "";

    if (classroomCount) {
        classroomCount.textContent =
            `${classrooms.length} Classrooms`;
    }

    if (classrooms.length === 0) {

        classroomTableBody.innerHTML = `
            <tr>
                <td colspan="6">No classrooms found.</td>
            </tr>
        `;

        return;
    }

    const canEdit = CLASSROOM_EDIT_ROLES.includes(currentClassroomRole);
    const canDelete = CLASSROOM_DELETE_ROLES.includes(currentClassroomRole);

    classrooms.forEach(classroom => {

        const row = document.createElement("tr");

        const values = [
            classroom.room_number || "-",
            classroom.building || "-",
            classroom.capacity ?? "-",
            classroom.facilities || "-",
            classroom.status || "-"
        ];

        values.forEach(value => {

            const cell = document.createElement("td");

            cell.textContent = value;
            cell.style.padding = "14px 10px";

            row.appendChild(cell);
        });

        // Students can view classroom details,
        // but do not receive an Actions column.
        if (canEdit || canDelete) {

            const actionCell = document.createElement("td");
            actionCell.style.padding = "14px 10px";

            // EDIT BUTTON
            if (canEdit) {

                const editButton = document.createElement("button");

                editButton.textContent = "Edit";
                editButton.style.background = "#2563eb";
                editButton.style.color = "white";
                editButton.style.border = "none";
                editButton.style.padding = "8px 14px";
                editButton.style.borderRadius = "6px";
                editButton.style.cursor = "pointer";
                editButton.style.marginRight = "8px";

                editButton.addEventListener("click", () => {
                    openEditForm(classroom);
                });

                actionCell.appendChild(editButton);
            }

            // DELETE BUTTON
            if (canDelete) {

                const deleteButton = document.createElement("button");

                deleteButton.textContent = "Delete";
                deleteButton.style.background = "#dc2626";
                deleteButton.style.color = "white";
                deleteButton.style.border = "none";
                deleteButton.style.padding = "8px 14px";
                deleteButton.style.borderRadius = "6px";
                deleteButton.style.cursor = "pointer";

                deleteButton.addEventListener("click", () => {
                    deleteClassroom(classroom.id);
                });

                actionCell.appendChild(deleteButton);
            }

            row.appendChild(actionCell);
        }

        classroomTableBody.appendChild(row);
    });
}


// ==========================================
// ADD CLASSROOM
// ==========================================

if (classroomForm) {

    classroomForm.addEventListener("submit", async function(event) {

        event.preventDefault();

        if (!CLASSROOM_ADD_ROLES.includes(currentClassroomRole)) {
            showClassroomMessage("You do not have permission to add classrooms.");
            return;
        }

        const roomNumber = document
            .getElementById("roomNumber")
            .value.trim();

        const building = document
            .getElementById("building")
            .value.trim();

        const capacity = Number(
            document.getElementById("capacity").value
        );

        const facilities = document
            .getElementById("facilities")
            .value.trim();

        const status = document
            .getElementById("classroomStatus")
            .value;

        if (!roomNumber) {
            showClassroomMessage("Please enter a room number.");
            return;
        }

        if (!Number.isInteger(capacity) || capacity <= 0) {
            showClassroomMessage("Please enter a valid positive capacity.");
            return;
        }

        const classroomData = {
            room_number: roomNumber,
            building,
            capacity,
            facilities,
            status
        };

        try {

            showClassroomMessage("Adding classroom...", true);

            await classroomRequest(`${API_BASE_URL}/classrooms`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(classroomData)
            });

            showClassroomMessage(
                "Classroom added successfully!",
                true
            );

            classroomForm.reset();

            await loadClassrooms();

        } catch (error) {

            console.error("Add classroom error:", error);

            showClassroomMessage(error.message);
        }
    });
}


// ==========================================
// OPEN EDIT FORM
// ==========================================

function openEditForm(classroom) {

    if (!CLASSROOM_EDIT_ROLES.includes(currentClassroomRole)) {
        showClassroomMessage("You do not have permission to edit classrooms.");
        return;
    }

    document.getElementById("editClassroomId").value =
        classroom.id;

    document.getElementById("editRoomNumber").value =
        classroom.room_number || "";

    document.getElementById("editBuilding").value =
        classroom.building || "";

    document.getElementById("editCapacity").value =
        classroom.capacity ?? "";

    document.getElementById("editFacilities").value =
        classroom.facilities || "";

    document.getElementById("editClassroomStatus").value =
        classroom.status || "available";

    if (editClassroomContainer) {
        editClassroomContainer.style.display = "block";

        editClassroomContainer.scrollIntoView({
            behavior: "smooth",
            block: "center"
        });
    }

    showClassroomMessage(
        `Editing classroom ${classroom.room_number}`,
        true
    );
}


// ==========================================
// UPDATE CLASSROOM
// ==========================================

if (editClassroomForm) {

    editClassroomForm.addEventListener("submit", async function(event) {

        event.preventDefault();

        if (!CLASSROOM_EDIT_ROLES.includes(currentClassroomRole)) {
            showClassroomMessage("You do not have permission to edit classrooms.");
            return;
        }

        const classroomId = document
            .getElementById("editClassroomId")
            .value;

        const building = document
            .getElementById("editBuilding")
            .value.trim();

        const capacity = Number(
            document.getElementById("editCapacity").value
        );

        const facilities = document
            .getElementById("editFacilities")
            .value.trim();

        const status = document
            .getElementById("editClassroomStatus")
            .value;

        if (!Number.isInteger(capacity) || capacity <= 0) {
            showClassroomMessage("Please enter a valid positive capacity.");
            return;
        }

        const updatedData = {
            building,
            capacity,
            facilities,
            status
        };

        try {

            showClassroomMessage("Updating classroom...", true);

            await classroomRequest(
                `${API_BASE_URL}/classrooms/${classroomId}`,
                {
                    method: "PATCH",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify(updatedData)
                }
            );

            showClassroomMessage(
                "Classroom updated successfully!",
                true
            );

            editClassroomContainer.style.display = "none";
            editClassroomForm.reset();

            await loadClassrooms();

        } catch (error) {

            console.error("Update classroom error:", error);

            showClassroomMessage(error.message);
        }
    });
}


// ==========================================
// CANCEL EDIT
// ==========================================

if (cancelEditButton) {

    cancelEditButton.addEventListener("click", function() {

        if (editClassroomForm) {
            editClassroomForm.reset();
        }

        if (editClassroomContainer) {
            editClassroomContainer.style.display = "none";
        }

        showClassroomMessage("Edit cancelled.", true);
    });
}


// ==========================================
// DELETE CLASSROOM
// ==========================================

async function deleteClassroom(classroomId) {

    if (!CLASSROOM_DELETE_ROLES.includes(currentClassroomRole)) {
        showClassroomMessage("You do not have permission to delete classrooms.");
        return;
    }

    const confirmed = confirm(
        "Are you sure you want to delete this classroom?"
    );

    if (!confirmed) return;

    try {

        const data = await classroomRequest(
            `${API_BASE_URL}/classrooms/${classroomId}`,
            {
                method: "DELETE"
            }
        );

        showClassroomMessage(
            data.message || "Classroom deleted successfully!",
            true
        );

        if (editClassroomContainer) {
            editClassroomContainer.style.display = "none";
        }

        await loadClassrooms();

    } catch (error) {

        console.error("Delete classroom error:", error);

        showClassroomMessage(error.message);
    }
}


// ==========================================
// START CLASSROOM MODULE
// ==========================================

initializeClassroomPage();
