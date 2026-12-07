
// ==========================================
// SMART CAMPUS - GATE PASS MODULE
// ==========================================

// AUTHENTICATION
const gatePassToken = localStorage.getItem("access_token");

let gatePassUser = {};

try {
    gatePassUser = JSON.parse(
        localStorage.getItem("campus_user") || "{}"
    );
} catch (error) {
    gatePassUser = {};
}

const gatePassRole = (gatePassUser.role || "").toLowerCase();

const gatePassHeaders = {
    "Content-Type": "application/json",
    "Authorization": `Bearer ${gatePassToken}`
};

let gatePassRecords = [];

const gatePassBody = document.getElementById("gatePassTableBody");
const gatePassMessage = document.getElementById("gatePassMessage");


// ==========================================
// COMMON FUNCTIONS
// ==========================================

function gpEscape(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[character]);
}

function gpMessage(message, type = "success") {
    if (!gatePassMessage) return;

    gatePassMessage.textContent = message;
    gatePassMessage.style.display = "block";
    gatePassMessage.style.padding = "12px";
    gatePassMessage.style.marginBottom = "15px";
    gatePassMessage.style.borderRadius = "8px";

    gatePassMessage.style.background =
        type === "error" ? "#fee2e2" : "#dcfce7";

    gatePassMessage.style.color =
        type === "error" ? "#991b1b" : "#166534";
}


// SHOW RESULT SECTIONS
function gpShowResult(id, html) {
    const element = document.getElementById(id);

    if (!element) {
        console.error(`Element #${id} was not found.`);
        return;
    }

    element.innerHTML = html;

    // IMPORTANT: Make the result visible
    element.style.display = "block";
}


// API REQUEST
async function gpRequest(url, options = {}) {
    if (!gatePassToken) {
        throw new Error("Please log in again.");
    }

    const response = await fetch(url, {
        ...options,
        headers: {
            ...gatePassHeaders,
            ...(options.headers || {})
        }
    });

    let data;

    try {
        data = await response.json();
    } catch {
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


function gpSetText(id, value) {
    const element = document.getElementById(id);

    if (element) {
        element.textContent = value;
    }
}


function gpShowSection(id, show) {
    const element = document.getElementById(id);

    if (element) {
        element.style.display = show ? "" : "none";
    }
}


function gpToday() {
    const now = new Date();

    const localDate = new Date(
        now.getTime() - now.getTimezoneOffset() * 60000
    );

    return localDate.toISOString().split("T")[0];
}


// ==========================================
// ROLE-BASED PAGE ACCESS
// ==========================================

function configureGatePassSections() {
    const isStudent = gatePassRole === "student";
    const isSecurity = gatePassRole === "security";

    gpShowSection("gatePassFormSection", isStudent);
    gpShowSection("locationCheckSection", isStudent);

    gpShowSection("qrGenerationSection", true);
    gpShowSection("qrVerificationSection", isSecurity);
    gpShowSection("securityTrackingSection", isSecurity);

    gpShowSection("journeySection", true);
    gpShowSection("lateReturnSection", true);

    const dateInput = document.getElementById("departureDate");

    if (dateInput) {
        dateInput.min = gpToday();
    }

    if (!["student", "admin", "hod", "staff", "security"].includes(gatePassRole)) {
        gpMessage(
            "Your account role is not authorized to access Gate Pass features.",
            "error"
        );
    }
}


// ==========================================
// LOAD GATE PASSES
// ==========================================

async function loadGatePasses() {
    try {
        const data = await gpRequest(
            `${API_BASE_URL}/gate-passes`
        );

        gatePassRecords = Array.isArray(data) ? data : [];

        updateGatePassStats();
        renderGatePasses();

        gpMessage("Gate Pass records loaded successfully.");

    } catch (error) {
        gpMessage(error.message, "error");

        if (gatePassBody) {
            gatePassBody.innerHTML = `
                <tr>
                    <td colspan="8">${gpEscape(error.message)}</td>
                </tr>
            `;
        }
    }
}


// ==========================================
// UPDATE STATISTICS
// ==========================================

function updateGatePassStats() {
    gpSetText("totalGatePasses", gatePassRecords.length);

    gpSetText(
        "pendingGatePasses",
        gatePassRecords.filter(
            pass => pass.status === "pending"
        ).length
    );

    gpSetText(
        "approvedGatePasses",
        gatePassRecords.filter(
            pass => pass.status === "approved"
        ).length
    );

    gpSetText(
        "rejectedGatePasses",
        gatePassRecords.filter(
            pass => pass.status === "rejected"
        ).length
    );
}


// ==========================================
// DISPLAY GATE PASS TABLE
// ==========================================

function renderGatePasses() {
    if (!gatePassBody) return;

    const searchValue = (
        document.getElementById("gatePassSearch")?.value || ""
    ).toLowerCase();

    const selectedStatus =
        document.getElementById("gatePassFilter")?.value || "all";

    const filtered = gatePassRecords.filter(pass => {
        const searchableText = [
            pass.id,
            pass.student_name,
            pass.reason,
            pass.departure_date,
            pass.status
        ].join(" ").toLowerCase();

        const matchesSearch =
            searchableText.includes(searchValue);

        const matchesStatus =
            selectedStatus === "all" ||
            pass.status === selectedStatus;

        return matchesSearch && matchesStatus;
    });

    if (filtered.length === 0) {
        gatePassBody.innerHTML = `
            <tr>
                <td colspan="8">No Gate Pass records found.</td>
            </tr>
        `;
        return;
    }

    const canReview = ["admin", "hod", "staff"].includes(gatePassRole);

    gatePassBody.innerHTML = filtered.map(pass => {
        const status = gpEscape(pass.status);

        let actions = `
            <button class="gp-action-btn"
                data-action="journey"
                data-id="${pass.id}">
                Journey
            </button>
        `;

        if (pass.status === "approved") {
            actions += `
                <button class="gp-action-btn"
                    data-action="qr"
                    data-id="${pass.id}">
                    Generate QR
                </button>
            `;
        }

        if (canReview && pass.status === "pending") {
            actions += `
                <button class="gp-action-btn"
                    data-action="approve"
                    data-id="${pass.id}">
                    Approve
                </button>

                <button class="gp-action-btn"
                    data-action="reject"
                    data-id="${pass.id}">
                    Reject
                </button>
            `;
        }

        return `
            <tr>
                <td>${gpEscape(pass.id)}</td>
                <td>${gpEscape(pass.student_name || "Student")}</td>
                <td>${gpEscape(pass.reason)}</td>
                <td>${gpEscape(pass.departure_date)}</td>
                <td>${gpEscape(pass.departure_time)}</td>
                <td>${gpEscape(pass.expected_return_time || "-")}</td>
                <td>${status}</td>
                <td>${actions}</td>
            </tr>
        `;
    }).join("");
}


// ==========================================
// APPLY FOR GATE PASS
// ==========================================

const gatePassForm = document.getElementById("gatePassForm");

if (gatePassForm) {
    gatePassForm.addEventListener("submit", async event => {
        event.preventDefault();

        const reason =
            document.getElementById("gateReason").value.trim();

        const departureDate =
            document.getElementById("departureDate").value;

        const departureTime =
            document.getElementById("departureTime").value;

        const expectedReturnTime =
            document.getElementById("expectedReturnTime").value;

        if (!reason || !departureDate || !departureTime) {
            gpMessage(
                "Please fill in all required fields.",
                "error"
            );
            return;
        }

        if (departureDate < gpToday()) {
            gpMessage(
                "Departure date cannot be in the past.",
                "error"
            );
            return;
        }

        try {
            const result = await gpRequest(
                `${API_BASE_URL}/gate-passes`,
                {
                    method: "POST",
                    body: JSON.stringify({
                        reason,
                        departure_date: departureDate,
                        departure_time: departureTime,
                        expected_return_time: expectedReturnTime || null
                    })
                }
            );

            gpMessage(
                result.message || "Gate Pass application submitted."
            );

            gatePassForm.reset();

            const dateInput =
                document.getElementById("departureDate");

            if (dateInput) {
                dateInput.min = gpToday();
            }

            await loadGatePasses();

        } catch (error) {
            gpMessage(error.message, "error");
        }
    });
}


// ==========================================
// APPROVE / REJECT GATE PASS
// ==========================================

async function decideGatePass(passId, status) {
    const reviewNote = prompt(
        `Enter an optional review note for this ${status} decision:`
    );

    if (reviewNote === null) return;

    try {
        const result = await gpRequest(
            `${API_BASE_URL}/gate-passes/${passId}/decision`,
            {
                method: "PATCH",
                body: JSON.stringify({
                    status,
                    review_note: reviewNote
                })
            }
        );

        gpMessage(
            result.message || `Gate Pass ${status}.`
        );

        await loadGatePasses();

    } catch (error) {
        gpMessage(error.message, "error");
    }
}


// ==========================================
// GENERATE QR CODE
// ==========================================

async function generateGatePassQR(passId) {
    const qrResult = document.getElementById("qrResult");

    if (qrResult) {
        qrResult.style.display = "block";
        qrResult.textContent = "Generating QR code...";
    }

    try {
        const result = await gpRequest(
            `${API_BASE_URL}/gate-passes/${passId}/qr`
        );

        if (!result.qr_code) {
            throw new Error("QR image was not returned by the server.");
        }

        if (!result.qr_code.startsWith("data:image/")) {
            throw new Error("The server returned an invalid QR image.");
        }

        if (!result.qr_token) {
            throw new Error("QR token was not returned by the server.");
        }

        const safePassId = gpEscape(result.gate_pass_id);

        gpShowResult("qrResult", `
            <h3>Gate Pass QR Code Generated Successfully!</h3>

            <p>
                <strong>Gate Pass ID:</strong>
                ${safePassId}
            </p>

            <img
                src="${result.qr_code}"
                alt="Gate Pass QR Code"
                style="
                    width: 240px;
                    height: 240px;
                    max-width: 100%;
                    object-fit: contain;
                    display: block;
                    margin: 20px auto;
                    background: white;
                    padding: 12px;
                    border-radius: 10px;
                "
                onerror="this.alt='QR image could not be displayed'; this.style.display='none';"
            >

            <p><strong>QR Token:</strong></p>

            <textarea
                id="generatedQrToken"
                readonly
                rows="4"
                style="
                    width: 100%;
                    padding: 12px;
                    background: #1e293b;
                    color: white;
                    border: 1px solid #475569;
                    border-radius: 7px;
                    overflow-wrap: anywhere;
                ">${gpEscape(result.qr_token)}</textarea>

            <button
                id="copyQrTokenBtn"
                type="button"
                class="gate-btn gate-btn-primary">
                Copy QR Token
            </button>
        `);

        const copyButton =
            document.getElementById("copyQrTokenBtn");

        if (copyButton) {
            copyButton.addEventListener("click", async () => {
                try {
                    await navigator.clipboard.writeText(result.qr_token);
                    gpMessage("QR token copied successfully.");
                } catch (error) {
                    const tokenInput =
                        document.getElementById("generatedQrToken");

                    if (tokenInput) {
                        tokenInput.select();
                    }

                    gpMessage(
                        "Please copy the selected QR token manually.",
                        "error"
                    );
                }
            });
        }

        gpMessage("QR code generated successfully.");

    } catch (error) {
        gpShowResult(
            "qrResult",
            `<p style="color:#f87171;">
                ${gpEscape(error.message)}
            </p>`
        );

        gpMessage(error.message, "error");
    }
}


// ==========================================
// VERIFY QR CODE - SECURITY
// ==========================================

async function verifyGatePassQR() {
    const token =
        document.getElementById("qrTokenInput")?.value.trim();

    if (!token) {
        gpMessage("Please enter or scan a QR token.", "error");
        return;
    }

    try {
        const result = await gpRequest(
            `${API_BASE_URL}/gate-passes/verify-qr`,
            {
                method: "POST",
                body: JSON.stringify({
                    qr_token: token
                })
            }
        );

        const pass = result.gate_pass;

        gpShowResult("qrVerificationResult", `
            <h3>QR Verification Successful</h3>

            <p><strong>Student:</strong>
                ${gpEscape(pass.student_name)}</p>

            <p><strong>Student ID:</strong>
                ${gpEscape(pass.student_id)}</p>

            <p><strong>Gate Pass ID:</strong>
                ${gpEscape(pass.id)}</p>

            <p><strong>Reason:</strong>
                ${gpEscape(pass.reason)}</p>

            <p><strong>Departure:</strong>
                ${gpEscape(pass.departure_date)}
                ${gpEscape(pass.departure_time)}</p>

            <p><strong>Expected Return:</strong>
                ${gpEscape(pass.expected_return_time || "-")}</p>

            <p><strong>Status:</strong>
                ${gpEscape(pass.status)}</p>
        `);

        gpMessage(
            result.message || "QR verified successfully."
        );

    } catch (error) {
        gpShowResult(
            "qrVerificationResult",
            `<p style="color:#f87171;">
                ${gpEscape(error.message)}
            </p>`
        );

        gpMessage(error.message, "error");
    }
}


// ==========================================
// GET CURRENT GPS LOCATION
// ==========================================

function getGatePassLocation() {
    return new Promise((resolve, reject) => {
        if (!navigator.geolocation) {
            reject(
                new Error("Geolocation is not supported by this browser.")
            );
            return;
        }

        navigator.geolocation.getCurrentPosition(
            position => {
                resolve({
                    latitude: position.coords.latitude,
                    longitude: position.coords.longitude
                });
            },

            error => {
                reject(
                    new Error(
                        error.message ||
                        "Unable to get your current location."
                    )
                );
            },

            {
                enableHighAccuracy: true,
                timeout: 15000,
                maximumAge: 0
            }
        );
    });
}


// ==========================================
// STUDENT LOCATION CHECK
// ==========================================

async function checkCampusLocation() {
    try {
        gpShowResult(
            "locationResult",
            "<p>Getting your current location...</p>"
        );

        const location = await getGatePassLocation();

        const result = await gpRequest(
            `${API_BASE_URL}/gate-passes/location-check`,
            {
                method: "POST",
                body: JSON.stringify(location)
            }
        );

        gpShowResult(
            "locationResult",
            `
                <h3>Campus Location Result</h3>
                <p>${gpEscape(result.message)}</p>
                <p><strong>Inside Campus:</strong>
                    ${result.inside_campus ? "Yes" : "No"}</p>
                <p><strong>Distance:</strong>
                    ${gpEscape(result.distance_meters)} metres</p>
                <p><strong>Geofence Radius:</strong>
                    ${gpEscape(result.geofence_radius_meters)} metres</p>
            `
        );

        gpMessage(
            result.message || "Location check completed."
        );

    } catch (error) {
        gpShowResult(
            "locationResult",
            `<p style="color:#f87171;">
                ${gpEscape(error.message)}
            </p>`
        );

        gpMessage(error.message, "error");
    }
}


// ==========================================
// SECURITY: RECORD EXIT / RETURN
// ==========================================

async function recordGatePassMovement(action) {
    const passId =
        document.getElementById("trackingPassId")?.value.trim();

    if (!passId) {
        gpMessage("Please enter a Gate Pass ID.", "error");
        return;
    }

    try {
        gpShowResult(
            "trackingResult",
            "<p>Getting security location...</p>"
        );

        const location = await getGatePassLocation();

        const result = await gpRequest(
            `${API_BASE_URL}/gate-passes/${passId}/${action}`,
            {
                method: "POST",
                body: JSON.stringify(location)
            }
        );

        gpShowResult(
            "trackingResult",
            `
                <h3>Student ${action} Recorded</h3>
                <p>${gpEscape(result.message)}</p>
            `
        );

        gpMessage(
            result.message || `${action} recorded successfully.`
        );

        await loadGatePasses();

    } catch (error) {
        gpShowResult(
            "trackingResult",
            `<p style="color:#f87171;">
                ${gpEscape(error.message)}
            </p>`
        );

        gpMessage(error.message, "error");
    }
}


// ==========================================
// VIEW JOURNEY REPORT
// ==========================================

async function viewGatePassJourney(passId = null) {
    const id = passId ||
        document.getElementById("journeyPassId")?.value.trim();

    if (!id) {
        gpMessage("Please enter a Gate Pass ID.", "error");
        return;
    }

    try {
        gpShowResult(
            "journeyResult",
            "<p>Loading journey report...</p>"
        );

        const result = await gpRequest(
            `${API_BASE_URL}/gate-passes/${id}/journey`
        );

        const journey = result.journey;

        const details = journey.gate_pass_details;
        const exit = journey.exit_details;
        const returned = journey.return_details;

        gpShowResult(
            "journeyResult",
            `
                <h3>Gate Pass Journey Report</h3>

                <p><strong>Student:</strong>
                    ${gpEscape(journey.student.student_name)}</p>

                <p><strong>Reason:</strong>
                    ${gpEscape(details.reason)}</p>

                <p><strong>Departure Date:</strong>
                    ${gpEscape(details.departure_date)}</p>

                <p><strong>Departure Time:</strong>
                    ${gpEscape(details.departure_time)}</p>

                <p><strong>Expected Return:</strong>
                    ${gpEscape(details.expected_return_time || "-")}</p>

                <p><strong>Approval Status:</strong>
                    ${gpEscape(details.approval_status)}</p>

                <p><strong>Review Note:</strong>
                    ${gpEscape(details.review_note || "-")}</p>

                <hr>

                <p><strong>Exit Recorded:</strong>
                    ${exit.exit_recorded ? "Yes" : "No"}</p>

                <p><strong>Exit Time:</strong>
                    ${gpEscape(exit.exit_time || "-")}</p>

                <p><strong>Return Recorded:</strong>
                    ${returned.return_recorded ? "Yes" : "No"}</p>

                <p><strong>Return Time:</strong>
                    ${gpEscape(returned.return_time || "-")}</p>

                <p><strong>Journey Status:</strong>
                    ${gpEscape(journey.journey_status)}</p>

                <p><strong>Total Time Outside:</strong>
                    ${gpEscape(journey.total_time_outside_minutes ?? "-")}
                    minutes</p>
            `
        );

        gpMessage(
            result.message || "Journey report loaded."
        );

    } catch (error) {
        gpShowResult(
            "journeyResult",
            `<p style="color:#f87171;">
                ${gpEscape(error.message)}
            </p>`
        );

        gpMessage(error.message, "error");
    }
}


// ==========================================
// LOAD LATE RETURNS
// ==========================================

async function loadLateReturns() {
    const tableBody =
        document.getElementById("lateReturnTableBody");

    try {
        const result = await gpRequest(
            `${API_BASE_URL}/gate-passes/late-returns`
        );

        const records = result.late_returns || [];

        gpSetText(
            "lateReturnCount",
            result.total_late_returns ?? records.length
        );

        if (!tableBody) return;

        if (records.length === 0) {
            tableBody.innerHTML = `
                <tr>
                    <td colspan="6">No late returns found.</td>
                </tr>
            `;
            return;
        }

        tableBody.innerHTML = records.map(item => `
            <tr>
                <td>${gpEscape(item.gate_pass_id)}</td>
                <td>${gpEscape(item.student_name)}</td>
                <td>${gpEscape(item.reason)}</td>
                <td>${gpEscape(item.expected_return_time || "-")}</td>
                <td>${gpEscape(item.exit_time || "-")}</td>
                <td>${gpEscape(item.late_by_minutes)} minutes</td>
            </tr>
        `).join("");

    } catch (error) {
        gpMessage(error.message, "error");

        if (tableBody) {
            tableBody.innerHTML = `
                <tr>
                    <td colspan="6">${gpEscape(error.message)}</td>
                </tr>
            `;
        }
    }
}


// ==========================================
// TABLE BUTTON EVENTS
// ==========================================

if (gatePassBody) {
    gatePassBody.addEventListener("click", async event => {
        const button = event.target.closest(
            "button[data-action]"
        );

        if (!button) return;

        const action = button.dataset.action;
        const passId = button.dataset.id;

        if (action === "approve" || action === "reject") {
            await decideGatePass(
                passId,
                action === "approve" ? "approved" : "rejected"
            );
        }

        if (action === "qr") {
            const input =
                document.getElementById("qrPassId");

            if (input) {
                input.value = passId;
            }

            await generateGatePassQR(passId);
        }

        if (action === "journey") {
            const input =
                document.getElementById("journeyPassId");

            if (input) {
                input.value = passId;
            }

            await viewGatePassJourney(passId);
        }
    });
}


// ==========================================
// BUTTON EVENTS
// ==========================================

document.getElementById("refreshGatePassesBtn")
    ?.addEventListener("click", loadGatePasses);

document.getElementById("gatePassSearch")
    ?.addEventListener("input", renderGatePasses);

document.getElementById("gatePassFilter")
    ?.addEventListener("change", renderGatePasses);

document.getElementById("generateQrBtn")
    ?.addEventListener("click", () => {
        const id =
            document.getElementById("qrPassId")?.value.trim();

        if (!id) {
            gpMessage("Please enter a Gate Pass ID.", "error");
            return;
        }

        generateGatePassQR(id);
    });

document.getElementById("verifyQrBtn")
    ?.addEventListener("click", verifyGatePassQR);

document.getElementById("locationCheckBtn")
    ?.addEventListener("click", checkCampusLocation);

document.getElementById("recordExitBtn")
    ?.addEventListener("click", () => {
        recordGatePassMovement("exit");
    });

document.getElementById("recordReturnBtn")
    ?.addEventListener("click", () => {
        recordGatePassMovement("return");
    });

document.getElementById("viewJourneyBtn")
    ?.addEventListener("click", () => {
        viewGatePassJourney();
    });

document.getElementById("refreshLateReturnsBtn")
    ?.addEventListener("click", loadLateReturns);


// ==========================================
// INITIALIZE GATE PASS PAGE
// ==========================================

document.addEventListener("DOMContentLoaded", async () => {
    if (!gatePassToken) {
        gpMessage(
            "Please log in to access Gate Pass features.",
            "error"
        );
        return;
    }

    configureGatePassSections();

    await loadGatePasses();
    await loadLateReturns();

    console.log("Gate Pass JavaScript Loaded Successfully!");
});
