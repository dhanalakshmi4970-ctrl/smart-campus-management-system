
// ==========================================
// SMART CAMPUS - PROFILE MODULE
// ==========================================

(function () {
    "use strict";

    const profileToken = localStorage.getItem("access_token");

    let profileUser = {};

    try {
        profileUser = JSON.parse(
            localStorage.getItem("campus_user") || "{}"
        );
    } catch (error) {
        profileUser = {};
    }

    // PROFILE ELEMENTS

    const profileModal = document.getElementById("profileModal");
    const openProfileButton = document.getElementById("openProfileButton");
    const closeProfileButton = document.getElementById("closeProfileButton");
    const cancelProfileButton = document.getElementById("cancelProfileButton");

    const profileForm = document.getElementById("profileForm");
    const profileMessage = document.getElementById("profileMessage");

    // PASSWORD ELEMENTS

    const changePasswordForm = document.getElementById("changePasswordForm");
    const currentPasswordField = document.getElementById("currentPassword");
    const newPasswordField = document.getElementById("newPassword");
    const confirmNewPasswordField = document.getElementById("confirmNewPassword");
    const passwordMessage = document.getElementById("passwordMessage");

    const profileFields = {
        name: document.getElementById("profileName"),
        email: document.getElementById("profileEmail"),
        studentId: document.getElementById("profileStudentId"),
        department: document.getElementById("profileDepartment"),
        specialization: document.getElementById("profileSpecialization"),
        year: document.getElementById("profileYear"),
        employeeId: document.getElementById("profileEmployeeId"),
        designation: document.getElementById("profileDesignation"),
        shift: document.getElementById("profileShift"),
        role: document.getElementById("profileRole"),
        status: document.getElementById("profileStatus")
    };


    // ==========================================
    // PROFILE MESSAGES
    // ==========================================

    function showMessage(message, type) {
        if (!profileMessage) return;

        profileMessage.textContent = message;
        profileMessage.style.color =
            type === "success" ? "green" : "red";
    }

    function clearMessage() {
        if (profileMessage) {
            profileMessage.textContent = "";
        }
    }


    // ==========================================
    // PASSWORD MESSAGES
    // ==========================================

    function showPasswordMessage(message, type) {
        if (!passwordMessage) return;

        passwordMessage.textContent = message;
        passwordMessage.style.color =
            type === "success" ? "green" : "red";
    }

    function clearPasswordMessage() {
        if (passwordMessage) {
            passwordMessage.textContent = "";
        }
    }


    // ==========================================
    // GET PROFILE
    // ==========================================

    async function getProfile() {

        if (!profileToken) {
            showMessage("Please log in again.", "error");
            return false;
        }

        try {

            const response = await fetch(`${API_BASE_URL}/auth/me`, {
                method: "GET",
                headers: {
                    Authorization: `Bearer ${profileToken}`
                }
            });

            const result = await response.json();

            if (!response.ok) {
                throw new Error(
                    result.error || result.message || "Unable to load profile."
                );
            }

            profileUser = result.user || {};

            localStorage.setItem(
                "campus_user",
                JSON.stringify(profileUser)
            );

            populateProfile();

            return true;

        } catch (error) {

            console.error("Profile loading error:", error);
            showMessage(error.message, "error");

            return false;
        }
    }


    // ==========================================
    // POPULATE PROFILE
    // ==========================================

    function setFieldValue(field, value) {

        if (!field) return;

        field.value =
            value !== null && value !== undefined && value !== ""
                ? value
                : "Not available";
    }

    function populateProfile() {

        setFieldValue(profileFields.name, profileUser.name);
        setFieldValue(profileFields.email, profileUser.email);

        setFieldValue(profileFields.studentId, profileUser.student_id);
        setFieldValue(profileFields.department, profileUser.department);

        setFieldValue(
            profileFields.specialization,
            profileUser.specialization
        );

        setFieldValue(profileFields.year, profileUser.year);

        setFieldValue(profileFields.employeeId, profileUser.employee_id);
        setFieldValue(profileFields.designation, profileUser.designation);
        setFieldValue(profileFields.shift, profileUser.shift);

        setFieldValue(profileFields.role, profileUser.role);
        setFieldValue(profileFields.status, profileUser.account_status);
    }


    // ==========================================
    // OPEN PROFILE MODAL
    // ==========================================

    function openModal() {

        if (!profileModal) return;

        clearMessage();
        clearPasswordMessage();

        if (changePasswordForm) {
            changePasswordForm.reset();
        }

        profileModal.style.display = "flex";

        getProfile();
    }


    // ==========================================
    // CLOSE PROFILE MODAL
    // ==========================================

    function closeModal() {

        if (!profileModal) return;

        profileModal.style.display = "none";

        clearMessage();
        clearPasswordMessage();

        if (changePasswordForm) {
            changePasswordForm.reset();
        }
    }


    // ==========================================
    // UPDATE DASHBOARD HEADER
    // ==========================================

    function updateDashboardHeader() {

        const userName = document.getElementById("userName");
        const userRole = document.getElementById("userRole");
        const profileAvatar = document.getElementById("profileAvatar");

        if (userName) {
            userName.textContent = profileUser.name || "User";
        }

        if (userRole) {
            userRole.textContent = profileUser.role || "";
        }

        if (profileAvatar) {
            profileAvatar.textContent =
                (profileUser.name || "U").charAt(0).toUpperCase();
        }
    }


    // ==========================================
    // SAVE PROFILE
    // ==========================================

    async function saveProfile(event) {

        event.preventDefault();

        if (!profileToken) {
            showMessage("Please log in again.", "error");
            return;
        }

        const name = profileFields.name?.value.trim();
        const email = profileFields.email?.value.trim();

        if (!name || !email) {
            showMessage("Name and email are required.", "error");
            return;
        }

        const saveButton = document.getElementById("saveProfileButton");

        if (saveButton) {
            saveButton.disabled = true;
            saveButton.textContent = "Saving...";
        }

        try {

            const response = await fetch(`${API_BASE_URL}/auth/me`, {
                method: "PUT",

                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${profileToken}`
                },

                body: JSON.stringify({
                    name: name,
                    email: email
                })
            });

            const result = await response.json();

            if (!response.ok) {
                throw new Error(
                    result.error || result.message || "Unable to update profile."
                );
            }

            profileUser = result.user;

            localStorage.setItem(
                "campus_user",
                JSON.stringify(profileUser)
            );

            populateProfile();
            updateDashboardHeader();

            showMessage(
                "Profile updated successfully!",
                "success"
            );

        } catch (error) {

            console.error("Profile update error:", error);
            showMessage(error.message, "error");

        } finally {

            if (saveButton) {
                saveButton.disabled = false;
                saveButton.textContent = "Save Changes";
            }
        }
    }


    // ==========================================
    // CHANGE PASSWORD
    // ==========================================

    async function changePassword(event) {

        event.preventDefault();

        clearPasswordMessage();

        if (!profileToken) {
            showPasswordMessage(
                "Please log in again.",
                "error"
            );
            return;
        }

        const currentPassword = currentPasswordField?.value;
        const newPassword = newPasswordField?.value;
        const confirmPassword = confirmNewPasswordField?.value;

        if (!currentPassword || !newPassword || !confirmPassword) {

            showPasswordMessage(
                "Please fill in all password fields.",
                "error"
            );

            return;
        }

        if (newPassword.length < 8) {

            showPasswordMessage(
                "New password must contain at least 8 characters.",
                "error"
            );

            return;
        }

        if (newPassword !== confirmPassword) {

            showPasswordMessage(
                "New password and confirmation do not match.",
                "error"
            );

            return;
        }

        const changeButton = document.getElementById("changePasswordButton");

        if (changeButton) {
            changeButton.disabled = true;
            changeButton.textContent = "Updating...";
        }

        try {

            const response = await fetch(
                `${API_BASE_URL}/auth/change-password`,
                {
                    method: "PUT",

                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${profileToken}`
                    },

                    body: JSON.stringify({
                        current_password: currentPassword,
                        new_password: newPassword,
                        confirm_password: confirmPassword
                    })
                }
            );

            const result = await response.json();

            if (!response.ok) {

                throw new Error(
                    result.error ||
                    result.message ||
                    "Unable to change password."
                );
            }

            showPasswordMessage(
                "Password changed successfully!",
                "success"
            );

            changePasswordForm.reset();

        } catch (error) {

            console.error("Password change error:", error);

            showPasswordMessage(
                error.message,
                "error"
            );

        } finally {

            if (changeButton) {
                changeButton.disabled = false;
                changeButton.textContent = "Update Password";
            }
        }
    }


    // ==========================================
    // EVENT LISTENERS
    // ==========================================

    // Open profile

    if (openProfileButton) {
        openProfileButton.addEventListener("click", openModal);
    }


    // Close profile

    if (closeProfileButton) {
        closeProfileButton.addEventListener("click", closeModal);
    }

    if (cancelProfileButton) {
        cancelProfileButton.addEventListener("click", closeModal);
    }


    // Close when clicking outside modal content

    if (profileModal) {

        profileModal.addEventListener("click", function (event) {

            if (event.target === profileModal) {
                closeModal();
            }

        });
    }


    // Save profile

    if (profileForm) {
        profileForm.addEventListener("submit", saveProfile);
    }


    // Change password

    if (changePasswordForm) {
        changePasswordForm.addEventListener("submit", changePassword);
    }


    // ==========================================
    // INITIAL PROFILE LOADING
    // ==========================================

    if (profileToken) {

        getProfile().then(function (success) {

            if (success) {
                updateDashboardHeader();
            }

        });
    }

})();
