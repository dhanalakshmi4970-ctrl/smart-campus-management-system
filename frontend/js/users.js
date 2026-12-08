
// ==========================================
// SMART CAMPUS - USER MANAGEMENT
// ==========================================

const userToken = localStorage.getItem("access_token");

let loggedInUser = {};

try {
    loggedInUser = JSON.parse(
        localStorage.getItem("campus_user") || "{}"
    );
} catch (error) {
    loggedInUser = {};
}

const userForm = document.getElementById("userForm");
const message = document.getElementById("message");
const usersList = document.getElementById("usersList");

const roleSelect = document.getElementById("role");
const departmentField = document.getElementById("departmentField");
const departmentId = document.getElementById("departmentId");

const employeeFields = document.getElementById("employeeFields");


// ==========================================
// CHECK LOGIN AND PERMISSION
// ==========================================

if (!userToken) {
    alert("Please log in first.");
    window.location.href = "index.html";
}

if (
    loggedInUser.role !== "super_admin" &&
    loggedInUser.role !== "campus_admin"
) {
    alert("You do not have permission to manage users.");
    window.location.href = "dashboard.html";
}


// Campus Admin cannot create another Campus Admin.
if (loggedInUser.role === "campus_admin" && roleSelect) {
    const campusAdminOption = roleSelect.querySelector(
        'option[value="campus_admin"]'
    );

    if (campusAdminOption) {
        campusAdminOption.remove();
    }
}


// ==========================================
// API HEADERS
// ==========================================

function getUserHeaders() {
    return {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${userToken}`
    };
}


// ==========================================
// SHOW / HIDE DEPARTMENT FIELD
// ==========================================

if (roleSelect) {
    roleSelect.addEventListener("change", function () {

        const selectedRole = roleSelect.value;

        if (selectedRole === "hod") {
            departmentField.style.display = "block";
            departmentId.required = true;
        } else {
            departmentField.style.display = "none";
            departmentId.required = false;
            departmentId.value = "";
        }

    });
}


// ==========================================
// CREATE USER ACCOUNT
// ==========================================

if (userForm) {
    userForm.addEventListener("submit", async function (event) {

        event.preventDefault();

        message.textContent = "Creating account...";
        message.style.color = "black";

        const selectedRole = roleSelect.value;

        const userData = {
            name: document.getElementById("name").value.trim(),
            email: document.getElementById("email").value.trim(),
            password: document.getElementById("password").value,
            role: selectedRole,
            employee_id: document.getElementById("employeeId").value.trim(),
            designation: document.getElementById("designation").value.trim(),
            shift: document.getElementById("shift").value.trim()
        };

        const enteredDepartment = departmentId.value.trim();

        if (enteredDepartment) {
            userData.department_id = Number(enteredDepartment);
        }

        if (selectedRole === "hod" && !enteredDepartment) {
            message.textContent = "HOD must have a department.";
            message.style.color = "red";
            return;
        }

        try {

            const response = await fetch(
                `${API_BASE_URL}/users/`,
                {
                    method: "POST",
                    headers: getUserHeaders(),
                    body: JSON.stringify(userData)
                }
            );

            const result = await response.json();

            if (!response.ok) {
                throw new Error(
                    result.error ||
                    result.message ||
                    "Unable to create account."
                );
            }

            message.textContent =
                result.message || "Account created successfully!";

            message.style.color = "green";

            userForm.reset();

            departmentId.required = false;

            if (departmentField) {
                departmentField.style.display = "none";
            }

            await loadUsers();

        } catch (error) {

            message.textContent = error.message;
            message.style.color = "red";

        }

    });
}


// ==========================================
// LOAD EXISTING USERS
// ==========================================

async function loadUsers() {

    usersList.textContent = "Loading users...";

    try {

        const response = await fetch(
            `${API_BASE_URL}/users/`,
            {
                method: "GET",
                headers: getUserHeaders()
            }
        );

        const result = await response.json();

        if (!response.ok) {
            throw new Error(
                result.error ||
                result.message ||
                "Unable to load users."
            );
        }

        const users = Array.isArray(result)
            ? result
            : (result.users || result.data || []);

        displayUsers(users);

    } catch (error) {

        usersList.textContent = error.message;

    }

}


// ==========================================
// CHECK WHETHER CURRENT ADMIN CAN DELETE
// ==========================================

function canDeleteUser(user) {

    // Nobody can delete their own account.
    if (Number(user.id) === Number(loggedInUser.id)) {
        return false;
    }

    // Super Admin cannot delete another Super Admin.
    if (user.role === "super_admin") {
        return false;
    }

    // Campus Admin cannot delete Super Admin or Campus Admin.
    if (
        loggedInUser.role === "campus_admin" &&
        user.role === "campus_admin"
    ) {
        return false;
    }

    return true;
}


// ==========================================
// DELETE USER ACCOUNT
// ==========================================

async function deleteUser(userId, userName) {

    const confirmation = confirm(
        `Are you sure you want to delete ${userName}?\n\n` +
        "This action cannot be undone."
    );

    if (!confirmation) {
        return;
    }

    message.textContent = `Deleting ${userName}...`;
    message.style.color = "black";

    try {

        const response = await fetch(
            `${API_BASE_URL}/users/${userId}`,
            {
                method: "DELETE",
                headers: getUserHeaders()
            }
        );

        const result = await response.json();

        if (!response.ok) {
            throw new Error(
                result.error ||
                result.message ||
                "Unable to delete user."
            );
        }

        message.textContent =
            result.message || "User deleted successfully.";

        message.style.color = "green";

        // Refresh the table after successful deletion.
        await loadUsers();

    } catch (error) {

        message.textContent = error.message;
        message.style.color = "red";

    }

}


// ==========================================
// DISPLAY EXISTING USERS
// ==========================================

function displayUsers(users) {

    usersList.innerHTML = "";

    if (!users.length) {
        usersList.textContent = "No users found.";
        return;
    }

    const table = document.createElement("table");

    table.border = "1";
    table.cellPadding = "10";
    table.style.borderCollapse = "collapse";
    table.style.width = "100%";

    // TABLE HEADER

    const header = document.createElement("tr");

    [
        "ID",
        "Name",
        "Email",
        "Role",
        "Department",
        "Status",
        "Action"
    ].forEach(function (heading) {

        const th = document.createElement("th");
        th.textContent = heading;
        header.appendChild(th);

    });

    table.appendChild(header);


    // TABLE BODY

    users.forEach(function (user) {

        const row = document.createElement("tr");

        const values = [
            user.id,
            user.name,
            user.email,
            user.role,
            user.department_name || user.department || "-",
            user.account_status || "-"
        ];

        values.forEach(function (value) {

            const cell = document.createElement("td");
            cell.textContent = value ?? "-";
            row.appendChild(cell);

        });


        // ACTION COLUMN

        const actionCell = document.createElement("td");

        if (canDeleteUser(user)) {

            const deleteButton = document.createElement("button");

            deleteButton.textContent = "Delete";
            deleteButton.type = "button";

            deleteButton.style.backgroundColor = "#dc3545";
            deleteButton.style.color = "white";
            deleteButton.style.border = "none";
            deleteButton.style.padding = "7px 12px";
            deleteButton.style.borderRadius = "5px";
            deleteButton.style.cursor = "pointer";

            deleteButton.addEventListener("click", function () {
                deleteUser(user.id, user.name);
            });

            actionCell.appendChild(deleteButton);

        } else {

            actionCell.textContent = "Not allowed";
            
        }

        row.appendChild(actionCell);

        table.appendChild(row);

    });

    usersList.appendChild(table);

}


// ==========================================
// LOAD USERS BUTTON
// ==========================================

const loadUsersButton = document.getElementById("loadUsersButton");

if (loadUsersButton) {
    loadUsersButton.addEventListener("click", loadUsers);
}


// ==========================================
// INITIAL LOAD
// ==========================================

if (
    userToken &&
    (
        loggedInUser.role === "super_admin" ||
        loggedInUser.role === "campus_admin"
    )
) {
    loadUsers();
}
