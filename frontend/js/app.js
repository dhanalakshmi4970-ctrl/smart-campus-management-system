
// ==========================================
// SMART CAMPUS - DASHBOARD & ROLE PERMISSIONS
// ==========================================

const token = localStorage.getItem("access_token");
const logoutButton = document.getElementById("logoutButton");


// ==========================================
// 1. ROLE DISPLAY NAMES
// ==========================================

const ROLE_NAMES = {
    super_admin: "Super Admin",
    campus_admin: "Campus Admin",
    hod: "Head of Department",
    staff: "Staff",
    student: "Student",
    security: "Security",
    maintenance: "Maintenance",
    event_coordinator: "Event Coordinator",
    admin: "Administrator"
};


// ==========================================
// 2. CENTRAL ROLE PERMISSION SYSTEM
// ==========================================

const CAMPUS_ROLE_PERMISSIONS = {

    super_admin: {
        classrooms: ["view", "create", "edit", "delete"],
        latecomers: ["view", "create", "edit", "delete"],
        hall_bookings: ["view", "request", "allocate", "approve", "reject", "cancel"],
        gate_passes: ["view", "request", "review", "approve", "reject", "verify", "exit", "return"],
        events: ["view", "create", "edit", "delete", "register"],
        complaints: ["view", "create", "assign", "edit", "resolve", "delete"],
        notifications: ["view", "manage"],
        chatbot: ["view"]
    },

    campus_admin: {
        classrooms: ["view", "create", "edit", "delete"],
        latecomers: ["view", "create", "edit", "delete"],
        hall_bookings: ["view", "request", "allocate", "approve", "reject", "cancel"],
        gate_passes: ["view", "request", "review", "approve", "reject", "verify", "exit", "return"],
        events: ["view", "create", "edit", "delete", "register"],
        complaints: ["view", "create", "assign", "edit", "resolve", "delete"],
        notifications: ["view", "manage"],
        chatbot: ["view"]
    },

    hod: {
        classrooms: ["view"],
        latecomers: ["view", "create", "edit"],
        hall_bookings: ["view", "request", "approve", "reject"],
        gate_passes: ["view", "request", "review"],
        events: ["view", "register"],
        complaints: ["view", "create", "assign", "edit", "resolve"],
        notifications: ["view"],
        chatbot: ["view"]
    },

    staff: {
        classrooms: ["view"],
        latecomers: ["view", "create"],
        hall_bookings: ["view", "request"],
        gate_passes: ["view", "request", "review"],
        events: ["view", "register"],
        complaints: ["view", "create"],
        notifications: ["view"],
        chatbot: ["view"]
    },

    student: {
        classrooms: ["view"],

        // Students cannot access Hall Booking.
        hall_bookings: [],

        // Students can only view their own latecomer records.
        latecomers: ["view"],

        gate_passes: ["view", "request"],
        events: ["view", "register"],
        complaints: ["view", "create"],
        notifications: ["view"],
        chatbot: ["view"]
    },

    security: {
        classrooms: [],
        latecomers: [],
        hall_bookings: [],
        gate_passes: ["view", "verify", "exit", "return"],
        events: [],
        complaints: [],
        notifications: ["view"],
        chatbot: ["view"]
    },

    maintenance: {
        classrooms: [],
        latecomers: [],
        hall_bookings: [],
        gate_passes: [],
        events: [],
        complaints: ["view", "edit", "resolve"],
        notifications: ["view"],
        chatbot: ["view"]
    },

    event_coordinator: {
        classrooms: [],
        latecomers: [],
        hall_bookings: ["view", "request", "allocate", "approve", "reject"],
        gate_passes: [],
        events: ["view", "create", "edit", "delete", "register"],
        complaints: [],
        notifications: ["view"],
        chatbot: ["view"]
    }

};


// ==========================================
// 3. NORMALIZE ROLE
// ==========================================

function normalizeRole(role) {

    const normalizedRole = String(role || "")
        .trim()
        .toLowerCase();

    if (normalizedRole === "admin") {
        return "campus_admin";
    }

    return normalizedRole;
}


// ==========================================
// 4. CHECK PERMISSIONS
// ==========================================

function hasPermission(role, moduleName, action = "view") {

    const normalizedRole = normalizeRole(role);

    const rolePermissions =
        CAMPUS_ROLE_PERMISSIONS[normalizedRole];

    if (!rolePermissions) {
        return false;
    }

    const modulePermissions = rolePermissions[moduleName];

    if (!Array.isArray(modulePermissions)) {
        return false;
    }

    return modulePermissions.includes(action);
}


// ==========================================
// 5. MAKE PERMISSION SYSTEM AVAILABLE
// ==========================================

window.CampusPermissions = {

    roles: ROLE_NAMES,

    permissions: CAMPUS_ROLE_PERMISSIONS,

    normalizeRole: normalizeRole,

    can: hasPermission,

    canView: function (role, moduleName) {
        return hasPermission(role, moduleName, "view");
    }

};


// ==========================================
// 6. FIND MODULE FROM HTML LINK
// ==========================================

function getModuleFromElement(element) {

    const href = element.getAttribute("href");

    if (!href) {
        return null;
    }

    const fileName = href
        .split("/")
        .pop()
        .split("?")[0]
        .toLowerCase();

    const moduleMap = {
        "classrooms.html": "classrooms",
        "latecomers.html": "latecomers",
        "my_latecomers.html": "latecomers",
        "hall_bookings.html": "hall_bookings",
        "gate_passes.html": "gate_passes",
        "gatepass.html": "gate_passes",
        "events.html": "events",
        "complaints.html": "complaints",
        "notifications.html": "notifications",
        "chatbot.html": "chatbot"
    };

    return moduleMap[fileName] || null;
}


// ==========================================
// 7. ROLE-BASED DASHBOARD NAVIGATION
// ==========================================

function updateRoleBasedNavigation(role) {

    const normalizedRole = normalizeRole(role);

    const roleElements = document.querySelectorAll("[data-roles]");

    roleElements.forEach(element => {

        const allowedRoles = element.dataset.roles
            .split(",")
            .map(item => normalizeRole(item));

        const moduleName = getModuleFromElement(element);

        let isVisible = allowedRoles.includes(normalizedRole);

        if (moduleName) {

            const canViewModule = hasPermission(
                normalizedRole,
                moduleName,
                "view"
            );

            isVisible = isVisible && canViewModule;
        }

        element.style.display = isVisible ? "" : "none";

        element.setAttribute(
            "aria-hidden",
            isVisible ? "false" : "true"
        );

    });


    // --------------------------------------
    // STUDENT: MY LATECOMER RECORDS LINK
    // --------------------------------------

    // This also handles the link if its original
    // data-roles attribute does not include student.

    const latecomerLinks = document.querySelectorAll("a[href]");

    latecomerLinks.forEach(link => {

        const currentFile = link.getAttribute("href")
            .split("/")
            .pop()
            .split("?")[0]
            .toLowerCase();

        const isLatecomerLink = [
            "latecomers.html",
            "my_latecomers.html"
        ].includes(currentFile);

        if (!isLatecomerLink) {
            return;
        }

        if (!link.dataset.originalHref) {
            link.dataset.originalHref = "latecomers.html";
        }

        if (!link.dataset.originalLabel) {
            link.dataset.originalLabel = link.textContent.trim();
        }

        if (normalizedRole === "student") {

            const canView = hasPermission(
                normalizedRole,
                "latecomers",
                "view"
            );

            link.style.display = canView ? "" : "none";

            link.setAttribute(
                "aria-hidden",
                canView ? "false" : "true"
            );

            if (canView) {

                link.href = "my_latecomers.html";
                link.textContent = "My Latecomer Records";

            }

        } else {

            link.href = link.dataset.originalHref;
            link.textContent = link.dataset.originalLabel;

        }

    });

}


// ==========================================
// 8. LOAD LOGGED-IN USER
// ==========================================

async function loadDashboardUser() {

    if (!token) {

        window.location.href = "index.html";

        return null;
    }

    try {

        const response = await fetch(
            `${API_BASE_URL}/auth/me`,
            {
                method: "GET",
                headers: {
                    "Authorization": `Bearer ${token}`
                }
            }
        );

        const data = await response.json();

        if (!response.ok) {

            if (
                response.status === 401 ||
                response.status === 422
            ) {

                localStorage.removeItem("access_token");
                localStorage.removeItem("campus_user");

                alert(
                    "Your session has expired. Please log in again."
                );

                window.location.href = "index.html";

                return null;
            }

            throw new Error(
                data.error || "Unable to load user details."
            );
        }

        const user = data.user;

        if (!user) {
            throw new Error("User information was not received.");
        }

        const role = normalizeRole(user.role);

        if (!CAMPUS_ROLE_PERMISSIONS[role]) {

            throw new Error(
                "Your account has an unrecognized user role."
            );
        }

        localStorage.setItem(
            "campus_user",
            JSON.stringify(user)
        );


        // USER NAME

        const userName = document.getElementById("userName");

        if (userName) {
            userName.textContent = user.name || "User";
        }


        // USER ROLE

        const userRole = document.getElementById("userRole");

        if (userRole) {
            userRole.textContent =
                ROLE_NAMES[role] || role;
        }


        // PROFILE AVATAR

        const avatar = document.querySelector(".profile-avatar");

        if (avatar) {

            avatar.textContent = (user.name || "U")
                .charAt(0)
                .toUpperCase();

        }


        // WELCOME HEADING

        const welcomeHeading = document.getElementById(
            "welcomeHeading"
        );

        if (welcomeHeading) {

            welcomeHeading.textContent =
                `Welcome, ${user.name || "User"}!`;

        }


        // WELCOME DESCRIPTION

        const welcomeDescription = document.getElementById(
            "welcomeDescription"
        );

        if (welcomeDescription) {

            welcomeDescription.textContent =
                `You are logged in as ${ROLE_NAMES[role] || role}.`;

        }


        // ROLE-BASED NAVIGATION

        updateRoleBasedNavigation(role);


        // STUDENT ACADEMIC PROFILE

        const studentProfileSection = document.getElementById(
            "studentProfileSection"
        );

        if (studentProfileSection) {

            if (role === "student") {

                studentProfileSection.style.display = "";

                const studentName = document.getElementById(
                    "studentProfileName"
                );

                const studentId = document.getElementById(
                    "studentProfileId"
                );

                const department = document.getElementById(
                    "studentProfileDepartment"
                );

                const specialization = document.getElementById(
                    "studentProfileSpecialization"
                );

                const academicYear = document.getElementById(
                    "studentProfileYear"
                );

                if (studentName) {
                    studentName.textContent = user.name || "--";
                }

                if (studentId) {
                    studentId.textContent = user.student_id || "--";
                }

                if (department) {
                    department.textContent =
                        user.department_name ||
                        user.department ||
                        "--";
                }

                if (specialization) {
                    specialization.textContent =
                        user.specialization_name || "--";
                }

                if (academicYear) {
                    academicYear.textContent =
                        user.year ? `Year ${user.year}` : "--";
                }

            } else {

                studentProfileSection.style.display = "none";

            }
        }


        // CAMPUS OVERVIEW - ADMIN ONLY

        const campusOverview = document.getElementById(
            "campusOverviewSection"
        );

        const isCampusAdministrator = [
            "super_admin",
            "campus_admin"
        ].includes(role);

        if (campusOverview) {

            campusOverview.style.display =
                isCampusAdministrator ? "" : "none";

        }

        return user;

    } catch (error) {

        console.error(
            "Dashboard user loading error:",
            error
        );

        alert(
            "Unable to load your profile. Please check that " +
            "the backend is running and refresh the page."
        );

        return null;
    }
}


// ==========================================
// 9. LOAD CAMPUS STATISTICS
// ==========================================

async function loadDashboardStatistics() {

    const statsStatus = document.getElementById("statsStatus");

    if (!token) {
        return;
    }

    try {

        const response = await fetch(
            `${API_BASE_URL}/dashboard/summary`,
            {
                method: "GET",
                headers: {
                    "Authorization": `Bearer ${token}`
                }
            }
        );

        const data = await response.json();

        if (!response.ok) {

            throw new Error(
                data.error || "Unable to load dashboard statistics."
            );

        }

        const statistics = {
            totalUsers: data.total_users,
            totalStudents: data.students,
            latecomersToday: data.latecomers_today,
            availableClassrooms: data.available_classrooms,
            pendingHallBookings: data.pending_hall_bookings,
            pendingGatePasses: data.pending_gate_passes,
            upcomingEvents: data.upcoming_events,
            openComplaints: data.open_complaints
        };

        Object.entries(statistics).forEach(([elementId, value]) => {

            const element = document.getElementById(elementId);

            if (element) {
                element.textContent = value ?? "--";
            }

        });

        if (statsStatus) {

            statsStatus.textContent = "Live database data";
            statsStatus.style.color = "";

        }

    } catch (error) {

        console.error(
            "Dashboard statistics error:",
            error
        );

        if (statsStatus) {

            statsStatus.textContent =
                "Unable to load statistics";

            statsStatus.style.color = "#dc5555";

        }
    }
}


// ==========================================
// 10. LOGOUT
// ==========================================

if (logoutButton) {

    logoutButton.addEventListener("click", function () {

        const confirmLogout = confirm(
            "Are you sure you want to logout?"
        );

        if (!confirmLogout) {
            return;
        }

        localStorage.removeItem("access_token");
        localStorage.removeItem("campus_user");

        window.location.href = "index.html";

    });

}



// ==========================================
// 11. INITIALIZE ALL SMART CAMPUS PAGES
// ==========================================

async function startDashboard() {

    // --------------------------------------
    // A. APPLY CACHED ROLE IMMEDIATELY
    // --------------------------------------

    let cachedUser = {};

    try {
        cachedUser = JSON.parse(
            localStorage.getItem("campus_user") || "{}"
        );
    } catch (error) {
        console.error("Unable to read saved user:", error);
    }

    if (cachedUser.role) {

        const cachedRole = normalizeRole(cachedUser.role);

        updateRoleBasedNavigation(cachedRole);

    }


    // --------------------------------------
    // B. LOAD THE LATEST USER DETAILS
    // ON EVERY PAGE
    // --------------------------------------

    const user = await loadDashboardUser();

    if (!user) {
        return;
    }

    const role = normalizeRole(user.role);


    // --------------------------------------
    // C. LOAD STATISTICS ONLY ON
    // ADMIN DASHBOARD
    // --------------------------------------

    const isAdmin = [
        "super_admin",
        "campus_admin"
    ].includes(role);

    if (
        isAdmin &&
        document.getElementById("statsStatus")
    ) {
        await loadDashboardStatistics();
    }

}


// ==========================================
// 12. INITIALIZE APPLICATION
// ==========================================

document.addEventListener("DOMContentLoaded", function () {

    startDashboard();

});
