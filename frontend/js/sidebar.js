
// ==========================================
// SMART CAMPUS - COMMON RESPONSIVE SIDEBAR
// ==========================================

document.addEventListener("DOMContentLoaded", function () {

    const dashboardLayout = document.querySelector(".dashboard-layout");
    const sidebarToggle = document.getElementById("sidebarToggle");
    const sidebarOverlay = document.getElementById("sidebarOverlay");
    const sidebar = document.querySelector(".dashboard-layout .sidebar");

    // Stop if this page does not contain a sidebar
    if (!dashboardLayout || !sidebarToggle || !sidebar) {
        return;
    }

    // Check whether the device is mobile/tablet
    const mobileScreen = window.matchMedia("(max-width: 700px)");

    // Update hamburger accessibility information
    function updateButtonState(isOpen) {
        sidebarToggle.setAttribute("aria-expanded", String(isOpen));
    }

    // Open sidebar
    function openSidebar() {

        if (mobileScreen.matches) {
            dashboardLayout.classList.remove("sidebar-collapsed");
            dashboardLayout.classList.add("sidebar-open");

            updateButtonState(true);

        } else {
            dashboardLayout.classList.remove("sidebar-collapsed");

            updateButtonState(true);
        }
    }

    // Close sidebar
    function closeSidebar() {

        if (mobileScreen.matches) {
            dashboardLayout.classList.remove("sidebar-open");
            dashboardLayout.classList.add("sidebar-collapsed");

            updateButtonState(false);

        } else {
            dashboardLayout.classList.add("sidebar-collapsed");

            updateButtonState(false);
        }
    }

    // Toggle sidebar
    sidebarToggle.addEventListener("click", function () {

        if (mobileScreen.matches) {

            const isOpen = dashboardLayout.classList.contains("sidebar-open");

            if (isOpen) {
                closeSidebar();
            } else {
                openSidebar();
            }

        } else {

            const isCollapsed = dashboardLayout.classList.contains("sidebar-collapsed");

            if (isCollapsed) {
                openSidebar();
            } else {
                closeSidebar();
            }
        }

    });

    // Close sidebar when clicking outside on mobile
    if (sidebarOverlay) {
        sidebarOverlay.addEventListener("click", closeSidebar);
    }

    // Close sidebar after selecting a navigation link on mobile
    sidebar.querySelectorAll(".nav-link").forEach(function (link) {

        link.addEventListener("click", function () {

            if (mobileScreen.matches) {
                closeSidebar();
            }

        });

    });

    // Handle screen resizing
    function handleScreenResize() {

        if (mobileScreen.matches) {

            // Start closed on mobile
            closeSidebar();

        } else {

            // Start open on desktop
            dashboardLayout.classList.remove("sidebar-open");
            dashboardLayout.classList.remove("sidebar-collapsed");

            updateButtonState(true);
        }

    }

    window.addEventListener("resize", handleScreenResize);

    // Initial sidebar state
    handleScreenResize();

});
