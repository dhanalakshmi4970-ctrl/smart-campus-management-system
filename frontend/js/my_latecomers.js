
// ==========================================
// SMART CAMPUS - STUDENT MY LATECOMER RECORDS
// ==========================================

const myLateToken = localStorage.getItem("access_token");

let myLateUser = {};

try {
    myLateUser = JSON.parse(
        localStorage.getItem("campus_user") || "{}"
    );
} catch (error) {
    myLateUser = {};
}

const myLateRole = String(myLateUser.role || "")
    .trim()
    .toLowerCase();


// ==========================================
// HTML ELEMENTS
// ==========================================

const myLateTableBody = document.getElementById(
    "myLateTableBody"
);

const myLateMessage = document.getElementById(
    "myLateMessage"
);

const myLateSearch = document.getElementById(
    "myLateSearch"
);

const myTotalLatecomers = document.getElementById(
    "myTotalLatecomers"
);

const myTodayLatecomers = document.getElementById(
    "myTodayLatecomers"
);


// ==========================================
// STORE RECORDS
// ==========================================

let myLateRecords = [];


// ==========================================
// DISPLAY MESSAGE
// ==========================================

function showMyLateMessage(message, type = "success") {

    if (!myLateMessage) {
        return;
    }

    myLateMessage.textContent = message;
    myLateMessage.className = type;
    myLateMessage.style.display = "block";
}


// ==========================================
// GET TODAY'S DATE
// ==========================================

function getMyLateToday() {

    const today = new Date();

    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, "0");
    const day = String(today.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
}


// ==========================================
// API HEADERS
// ==========================================

function getMyLateHeaders() {

    return {
        "Authorization": `Bearer ${myLateToken}`,
        "Content-Type": "application/json"
    };
}


// ==========================================
// DISPLAY RECORDS
// ==========================================

function displayMyLateRecords(records) {

    if (!myLateTableBody) {
        return;
    }

    myLateTableBody.innerHTML = "";

    if (!Array.isArray(records) || records.length === 0) {

        const row = document.createElement("tr");
        const cell = document.createElement("td");

        cell.colSpan = 5;
        cell.className = "my-late-empty";
        cell.textContent = "No late arrival records found.";

        row.appendChild(cell);
        myLateTableBody.appendChild(row);

        return;
    }


    records.forEach(record => {

        const row = document.createElement("tr");

        const values = [
            record.id ?? "-",
            record.date ?? "-",
            record.arrival_time ?? "-",
            record.minutes_late != null
                ? `${record.minutes_late} minutes`
                : "-",
            record.reason || "-"
        ];

        values.forEach(value => {

            const cell = document.createElement("td");

            // textContent prevents HTML injection.
            cell.textContent = String(value);

            row.appendChild(cell);

        });

        myLateTableBody.appendChild(row);

    });

}


// ==========================================
// UPDATE STUDENT STATISTICS
// ==========================================

function updateMyLateStats() {

    const today = getMyLateToday();

    const todayRecords = myLateRecords.filter(record => {

        return String(record.date || "").slice(0, 10) === today;

    });

    if (myTotalLatecomers) {
        myTotalLatecomers.textContent = myLateRecords.length;
    }

    if (myTodayLatecomers) {
        myTodayLatecomers.textContent = todayRecords.length;
    }

}


// ==========================================
// LOAD STUDENT'S LATECOMER RECORDS
// ==========================================

async function loadMyLateRecords() {

    if (!myLateToken) {

        showMyLateMessage(
            "Your session has expired. Please log in again.",
            "error"
        );

        window.location.href = "index.html";

        return;
    }


    // Only student accounts should use this page.
    if (myLateRole !== "student") {

        alert(
            "This page is available only for student accounts."
        );

        window.location.href = "latecomers.html";

        return;
    }


    try {

        const response = await fetch(
            `${API_BASE_URL}/latecomers`,
            {
                method: "GET",
                headers: getMyLateHeaders()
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

                alert("Your session has expired. Please log in again.");

                window.location.href = "index.html";

                return;
            }

            throw new Error(
                data.error || "Unable to load your latecomer records."
            );
        }


        if (!Array.isArray(data)) {

            throw new Error(
                "Unexpected response received from the server."
            );

        }


        myLateRecords = data;

        displayMyLateRecords(myLateRecords);

        updateMyLateStats();


        if (myLateRecords.length === 0) {

            showMyLateMessage(
                "You do not have any late arrival records.",
                "success"
            );

        } else {

            myLateMessage.style.display = "none";

        }

    } catch (error) {

        console.error(
            "My latecomer records loading error:",
            error
        );

        showMyLateMessage(
            error.message || "Unable to load records.",
            "error"
        );

    }

}


// ==========================================
// SEARCH MY RECORDS
// ==========================================

if (myLateSearch) {

    myLateSearch.addEventListener("input", function() {

        const searchValue = this.value
            .toLowerCase()
            .trim();

        const filteredRecords = myLateRecords.filter(record => {

            return (

                String(record.date || "")
                    .toLowerCase()
                    .includes(searchValue) ||

                String(record.reason || "")
                    .toLowerCase()
                    .includes(searchValue) ||

                String(record.arrival_time || "")
                    .toLowerCase()
                    .includes(searchValue)

            );

        });

        displayMyLateRecords(filteredRecords);

    });

}


// ==========================================
// INITIALIZE PAGE
// ==========================================

loadMyLateRecords();
