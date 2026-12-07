
// ==========================================
// SMART CAMPUS - AUTHENTICATION MODULE
// STUDENT SIGNUP + LOGIN
// ==========================================


// ==========================================
// DOM ELEMENTS
// ==========================================

const loginForm = document.getElementById("loginForm");
const signupForm = document.getElementById("signupForm");

const loginTab = document.getElementById("loginTab");
const signupTab = document.getElementById("signupTab");

const loginSection = document.getElementById("loginSection");
const signupSection = document.getElementById("signupSection");

const loginMessage = document.getElementById("loginMessage");
const signupMessage = document.getElementById("signupMessage");

const loginButton = document.getElementById("loginButton");
const signupButton = document.getElementById("signupButton");

const departmentSelect = document.getElementById("signupDepartment");
const specializationSelect = document.getElementById("signupSpecialization");


// ==========================================
// MESSAGE DISPLAY
// ==========================================

function showMessage(element, message, success = false) {

    if (!element) return;

    element.textContent = message;

    element.style.color = success
        ? "#16a34a"
        : "#dc2626";
}


// ==========================================
// LOGIN / SIGNUP TAB SWITCHING
// ==========================================

function showLogin() {

    loginSection?.classList.remove("auth-form-hidden");
    signupSection?.classList.add("auth-form-hidden");

    loginTab?.classList.add("active");
    signupTab?.classList.remove("active");

    showMessage(loginMessage, "");
    showMessage(signupMessage, "");
}


function showSignup() {

    signupSection?.classList.remove("auth-form-hidden");
    loginSection?.classList.add("auth-form-hidden");

    signupTab?.classList.add("active");
    loginTab?.classList.remove("active");

    showMessage(loginMessage, "");
    showMessage(signupMessage, "");
}


loginTab?.addEventListener("click", showLogin);
signupTab?.addEventListener("click", showSignup);

document.getElementById("goToSignup")
    ?.addEventListener("click", showSignup);

document.getElementById("goToLogin")
    ?.addEventListener("click", showLogin);


// ==========================================
// PASSWORD VISIBILITY
// ==========================================

function setupPasswordToggle(inputId, buttonId) {

    const input = document.getElementById(inputId);
    const button = document.getElementById(buttonId);

    if (!input || !button) return;

    button.addEventListener("click", () => {

        const isPassword = input.type === "password";

        input.type = isPassword ? "text" : "password";

        button.textContent = isPassword ? "Hide" : "Show";

    });
}


setupPasswordToggle("password", "togglePassword");

setupPasswordToggle(
    "signupPassword",
    "toggleSignupPassword"
);


// ==========================================
// LOAD DEPARTMENTS
// ==========================================

async function loadDepartments() {

    if (!departmentSelect) return;

    departmentSelect.innerHTML =
        '<option value="">Loading departments...</option>';

    departmentSelect.disabled = true;

    try {

        const response = await fetch(
            `${API_BASE_URL}/academic/departments`
        );

        const data = await response.json();

        if (!response.ok) {

            throw new Error(
                data.error || "Unable to load departments."
            );

        }

        departmentSelect.innerHTML =
            '<option value="">Select Department</option>';

        const departments = data.departments || [];

        if (departments.length === 0) {

            departmentSelect.innerHTML =
                '<option value="">No departments available</option>';

            return;
        }

        departments.forEach(department => {

            const option = document.createElement("option");

            option.value = department.id;
            option.textContent = department.name;

            departmentSelect.appendChild(option);

        });

        departmentSelect.disabled = false;

    }

    catch (error) {

        console.error("Department loading error:", error);

        departmentSelect.innerHTML =
            '<option value="">Unable to load departments</option>';

        showMessage(
            signupMessage,
            "Could not load departments. Please refresh the page."
        );

    }

    finally {

        if (departmentSelect.options.length > 1) {
            departmentSelect.disabled = false;
        }

    }
}


// ==========================================
// LOAD SPECIALIZATIONS
// ==========================================

async function loadSpecializations(departmentId) {

    if (!specializationSelect) return;

    specializationSelect.innerHTML =
        '<option value="">Loading specializations...</option>';

    specializationSelect.disabled = true;

    if (!departmentId) {

        specializationSelect.innerHTML =
            '<option value="">Select Department First</option>';

        return;
    }

    try {

        const response = await fetch(
            `${API_BASE_URL}/academic/departments/${departmentId}/specializations`
        );

        const data = await response.json();

        if (!response.ok) {

            throw new Error(
                data.error || "Unable to load specializations."
            );

        }

        specializationSelect.innerHTML =
            '<option value="">Select Specialization</option>';

        const specializations = data.specializations || [];

        if (specializations.length === 0) {

            specializationSelect.innerHTML =
                '<option value="">No specializations available</option>';

            return;
        }

        specializations.forEach(specialization => {

            const option = document.createElement("option");

            option.value = specialization.id;
            option.textContent = specialization.name;

            specializationSelect.appendChild(option);

        });

        specializationSelect.disabled = false;

    }

    catch (error) {

        console.error("Specialization loading error:", error);

        specializationSelect.innerHTML =
            '<option value="">Unable to load specializations</option>';

        showMessage(
            signupMessage,
            "Could not load specializations. Please try again."
        );

    }

}


// ==========================================
// DEPARTMENT CHANGE EVENT
// ==========================================

departmentSelect?.addEventListener("change", () => {

    const departmentId = departmentSelect.value;

    showMessage(signupMessage, "");

    loadSpecializations(departmentId);

});


// ==========================================
// LOGIN FUNCTION
// ==========================================

loginForm?.addEventListener("submit", async (event) => {

    event.preventDefault();

    const email = document.getElementById("email").value.trim();

    const password = document.getElementById("password").value;

    if (!email || !password) {

        showMessage(
            loginMessage,
            "Please enter your email and password."
        );

        return;
    }

    loginButton.disabled = true;
    loginButton.textContent = "Signing In...";

    showMessage(loginMessage, "");

    try {

        const response = await fetch(
            `${API_BASE_URL}/auth/login`,
            {
                method: "POST",

                headers: {
                    "Content-Type": "application/json"
                },

                body: JSON.stringify({
                    email: email,
                    password: password
                })
            }
        );

        const data = await response.json();

        if (!response.ok) {

            throw new Error(
                data.error || "Login failed."
            );

        }

        if (!data.access_token || !data.user) {

            throw new Error(
                "Invalid login response from server."
            );

        }

        // Save authentication information.

        localStorage.setItem(
            "access_token",
            data.access_token
        );

        localStorage.setItem(
            "campus_user",
            JSON.stringify(data.user)
        );

        showMessage(
            loginMessage,
            "Login successful! Redirecting...",
            true
        );

        window.location.href = "dashboard.html";

    }

    catch (error) {

        console.error("Login error:", error);

        showMessage(
            loginMessage,
            error.message || "Unable to connect to the server."
        );

    }

    finally {

        loginButton.disabled = false;
        loginButton.textContent = "Sign In";

    }

});


// ==========================================
// STUDENT SIGNUP FUNCTION
// ==========================================

signupForm?.addEventListener("submit", async (event) => {

    event.preventDefault();

    showMessage(signupMessage, "");

    // --------------------------------------
    // GET FORM VALUES
    // --------------------------------------

    const name = document
        .getElementById("signupName")
        .value.trim();

    const studentId = document
        .getElementById("signupStudentId")
        .value.trim();

    const year = document
        .getElementById("signupYear")
        .value;

    const departmentId = departmentSelect.value;

    const specializationId = specializationSelect.value;

    const email = document
        .getElementById("signupEmail")
        .value.trim();

    const password = document
        .getElementById("signupPassword")
        .value;

    const confirmPassword = document
        .getElementById("confirmPassword")
        .value;


    // --------------------------------------
    // VALIDATION
    // --------------------------------------

    if (
        !name ||
        !studentId ||
        !year ||
        !departmentId ||
        !specializationId ||
        !email ||
        !password ||
        !confirmPassword
    ) {

        showMessage(
            signupMessage,
            "Please complete all required fields."
        );

        return;
    }


    if (password.length < 8) {

        showMessage(
            signupMessage,
            "Password must contain at least 8 characters."
        );

        return;
    }


    if (password !== confirmPassword) {

        showMessage(
            signupMessage,
            "Passwords do not match."
        );

        return;
    }


    // --------------------------------------
    // REGISTRATION DATA
    // --------------------------------------

    const signupData = {

        name: name,

        email: email,

        password: password,

        role: "student",

        student_id: studentId,

        year: Number(year),

        department_id: Number(departmentId),

        specialization_id: Number(specializationId)

    };


    // --------------------------------------
    // SEND REGISTRATION REQUEST
    // --------------------------------------

    signupButton.disabled = true;
    signupButton.textContent = "Creating Account...";

    try {

        const response = await fetch(
            `${API_BASE_URL}/auth/register`,
            {
                method: "POST",

                headers: {
                    "Content-Type": "application/json"
                },

                body: JSON.stringify(signupData)
            }
        );

        const data = await response.json();

        if (!response.ok) {

            throw new Error(
                data.error || "Registration failed."
            );

        }


        // ----------------------------------
        // REGISTRATION SUCCESS
        // ----------------------------------

        showMessage(
            signupMessage,
            data.message || "Your student account was created successfully.",
            true
        );

        const registeredEmail = email;

        signupForm.reset();

        specializationSelect.innerHTML =
            '<option value="">Select Department First</option>';

        specializationSelect.disabled = true;

        // Switch to login after successful signup.

        setTimeout(() => {

            showLogin();

            document.getElementById("email").value =
                registeredEmail;

            showMessage(
                loginMessage,
                "Registration successful! You can now sign in.",
                true
            );

        }, 1800);

    }

    catch (error) {

        console.error("Signup error:", error);

        showMessage(
            signupMessage,
            error.message || "Unable to connect to the server."
        );

    }

    finally {

        signupButton.disabled = false;
        signupButton.textContent = "Create Account";

    }

});


// ==========================================
// INITIALIZATION
// ==========================================

async function initializeAuthentication() {

    if (specializationSelect) {

        specializationSelect.innerHTML =
            '<option value="">Select Department First</option>';

        specializationSelect.disabled = true;

    }

    await loadDepartments();

}

initializeAuthentication();
