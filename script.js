
/* =========================================
   DAYZERO — PRODUCTIVITY APPLICATION
   Vanilla JavaScript
========================================= */


/* =========================================
   01. DOM ELEMENTS
========================================= */

const $ = (selector) => document.querySelector(selector);

const taskForm = $("#taskForm");
const taskInput = $("#taskInput");
const taskPriority = $("#taskPriority");
const taskDeadline = $("#taskDeadline");

const taskList = $("#taskList");
const allTasksList = $("#allTasksList");
const emptyState = $("#emptyState");

const searchInput = $("#searchInput");
const sortTasks = $("#sortTasks");

const editModal = $("#editModal");
const editForm = $("#editForm");
const editTaskInput = $("#editTaskInput");
const editPriority = $("#editPriority");
const editDeadline = $("#editDeadline");

const toast = $("#toast");


/* =========================================
   02. APPLICATION STATE
========================================= */

const STORAGE_KEY = "dayzero_tasks_v1";
const STREAK_KEY = "dayzero_activity_v1";

let tasks = loadTasks();
let activityDates = loadActivity();

let currentFilter = "all";
let currentView = "overview";
let editingTaskId = null;
let toastTimeout = null;


/* =========================================
   03. STORAGE FUNCTIONS
========================================= */

function loadTasks() {

    try {

        const saved = localStorage.getItem(STORAGE_KEY);

        if (!saved) return [];

        const parsed = JSON.parse(saved);

        if (!Array.isArray(parsed)) return [];

        return parsed.filter((task) =>
            task &&
            typeof task.id === "string" &&
            typeof task.text === "string" &&
            ["high", "medium", "low"].includes(task.priority) &&
            typeof task.completed === "boolean"
        );

    } catch (error) {

        console.error("Could not load tasks:", error);

        return [];

    }

}


function loadActivity() {

    try {

        const saved = JSON.parse(
            localStorage.getItem(STREAK_KEY) || "[]"
        );

        return Array.isArray(saved) ? saved : [];

    } catch {

        return [];

    }

}


function saveTasks() {

    try {

        localStorage.setItem(
            STORAGE_KEY,
            JSON.stringify(tasks)
        );

        return true;

    } catch (error) {

        console.error("Storage error:", error);

        showToast("Could not save changes.");

        return false;

    }

}


function saveActivity() {

    try {

        localStorage.setItem(
            STREAK_KEY,
            JSON.stringify(activityDates)
        );

    } catch (error) {

        console.error("Could not save activity:", error);

    }

}


/* =========================================
   04. DATE UTILITIES
========================================= */

function localDateString(date = new Date()) {

    const year = date.getFullYear();

    const month = String(
        date.getMonth() + 1
    ).padStart(2, "0");

    const day = String(
        date.getDate()
    ).padStart(2, "0");

    return `${year}-${month}-${day}`;

}


function formatDate(dateString) {

    if (!dateString) return "No deadline";

    const [year, month, day] = dateString.split("-").map(Number);

    const date = new Date(year, month - 1, day);

    return date.toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short"
    });

}


function formatToday() {

    const today = new Date();

    $("#headerDate").textContent =
        today.toLocaleDateString("en-IN", {
            weekday: "long",
            day: "numeric",
            month: "long",
            year: "numeric"
        });

    $("#heroDay").textContent =
        today.toLocaleDateString("en-IN", {
            weekday: "long"
        }).toUpperCase();

}


function isOverdue(task) {

    return (
        task.deadline &&
        task.deadline < localDateString() &&
        !task.completed
    );

}


/* =========================================
   05. SAFE HTML
========================================= */

function escapeHTML(value) {

    return String(value).replace(/[&<>"']/g, (char) => {

        const entities = {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        };

        return entities[char];

    });

}


/* =========================================
   06. TOAST NOTIFICATIONS
========================================= */

function showToast(message) {

    clearTimeout(toastTimeout);

    toast.textContent = message;

    toast.classList.add("show");

    toastTimeout = setTimeout(() => {

        toast.classList.remove("show");

    }, 2600);

}


/* =========================================
   07. ACTIVITY TRACKING
========================================= */

function recordActivity() {

    const today = localDateString();

    if (!activityDates.includes(today)) {

        activityDates.push(today);

        saveActivity();

    }

}


function calculateStreak() {

    const dates = new Set(activityDates);

    let streak = 0;

    const today = new Date();

    const yesterday = new Date();

    yesterday.setDate(today.getDate() - 1);

    const todayKey = localDateString(today);
    const yesterdayKey = localDateString(yesterday);

    let currentDate = dates.has(todayKey)
        ? today
        : dates.has(yesterdayKey)
            ? yesterday
            : null;

    if (!currentDate) return 0;

    while (dates.has(localDateString(currentDate))) {

        streak++;

        currentDate = new Date(
            currentDate.getFullYear(),
            currentDate.getMonth(),
            currentDate.getDate() - 1
        );

    }

    return streak;

}


/* =========================================
   08. CREATE TASK
========================================= */

taskForm.addEventListener("submit", (event) => {

    event.preventDefault();

    const text = taskInput.value.trim();

    if (!text) {

        showToast("Give your task a name first.");

        return;

    }

    const newTask = {

        id: crypto.randomUUID
            ? crypto.randomUUID()
            : `${Date.now()}-${Math.random()}`,

        text: text,

        priority: taskPriority.value,

        deadline: taskDeadline.value,

        completed: false,

        createdAt: new Date().toISOString(),

        completedAt: null

    };


    tasks.unshift(newTask);

    if (!saveTasks()) {

        tasks.shift();

        return;

    }

    taskForm.reset();

    currentFilter = "all";

    updateFilterButtons();

    renderEverything();

    taskInput.focus();

    showToast("New task added. Make it happen.");

});


/* =========================================
   09. FILTER AND SORT
========================================= */

function getVisibleTasks() {

    let result = [...tasks];

    // FILTER

    if (currentFilter === "pending") {

        result = result.filter((task) =>
            !task.completed
        );

    }

    if (currentFilter === "completed") {

        result = result.filter((task) =>
            task.completed
        );

    }


    // SEARCH

    const search = searchInput.value
        .trim()
        .toLowerCase();

    if (search) {

        result = result.filter((task) =>
            task.text.toLowerCase().includes(search)
        );

    }


    // SORT

    const priorityOrder = {
        high: 1,
        medium: 2,
        low: 3
    };

    const sortValue = sortTasks.value;

    result.sort((a, b) => {

        if (a.completed !== b.completed) {

            return Number(a.completed) - Number(b.completed);

        }

        if (sortValue === "priority") {

            return priorityOrder[a.priority] -
                priorityOrder[b.priority];

        }

        if (sortValue === "newest") {

            return new Date(b.createdAt) -
                new Date(a.createdAt);

        }

        if (sortValue === "oldest") {

            return new Date(a.createdAt) -
                new Date(b.createdAt);

        }

        if (sortValue === "deadline") {

            return (
                (a.deadline || "9999-12-31").localeCompare(
                    b.deadline || "9999-12-31"
                )
            );

        }

        return 0;

    });

    return result;

}


/* =========================================
   10. TASK HTML GENERATOR
========================================= */

function createTaskHTML(task) {

    const overdue = isOverdue(task);

    const deadlineLabel = task.deadline
        ? formatDate(task.deadline)
        : "No deadline";

    const createdDate = new Date(task.createdAt)
        .toLocaleDateString("en-IN", {
            day: "numeric",
            month: "short"
        });

    return `

        <article class="task-item ${task.completed ? "is-completed" : ""}">

            <input
                class="task-checkbox"
                type="checkbox"
                data-action="toggle"
                data-id="${escapeHTML(task.id)}"
                ${task.completed ? "checked" : ""}
                aria-label="Mark ${escapeHTML(task.text)} as complete"
            >

            <div class="task-main">

                <h3 class="task-name">
                    ${escapeHTML(task.text)}
                </h3>

                <div class="task-meta">

                    <span>ADDED ${escapeHTML(createdDate)}</span>

                    <span class="${overdue ? "overdue" : ""}">
                        ${overdue ? "OVERDUE · " : "DUE · "}
                        ${escapeHTML(deadlineLabel)}
                    </span>

                </div>

            </div>

            <span class="priority-tag priority-${task.priority}">
                ${task.priority.toUpperCase()}
            </span>

            <div class="task-actions">

                <button
                    class="task-action"
                    data-action="edit"
                    data-id="${escapeHTML(task.id)}"
                    aria-label="Edit task"
                    title="Edit task"
                >✎</button>

                <button
                    class="task-action"
                    data-action="delete"
                    data-id="${escapeHTML(task.id)}"
                    aria-label="Delete task"
                    title="Delete task"
                >×</button>

            </div>

        </article>

    `;

}


/* =========================================
   11. RENDER TASKS
========================================= */

function renderTasks() {

    const visibleTasks = getVisibleTasks();

    // Overview shows up to six tasks.

    const overviewTasks = visibleTasks.slice(0, 6);

    taskList.innerHTML = overviewTasks
        .map(createTaskHTML)
        .join("");

    // All tasks page shows every matching task.

    allTasksList.innerHTML = visibleTasks.length
        ? visibleTasks.map(createTaskHTML).join("")
        : `<div class="empty-state" style="display:block">
                <h3>No tasks found.</h3>
                <p>Try changing your filters or search.</p>
           </div>`;

    emptyState.style.display =
        visibleTasks.length === 0 ? "block" : "none";

    $("#taskFooterCount").textContent =
        `${visibleTasks.length} TASKS SHOWN`;

    $("#allTaskTotal").textContent =
        `${visibleTasks.length} RECORDS`;

}


/* =========================================
   12. TASK ACTIONS
========================================= */

function handleTaskAction(event) {

    const target = event.target.closest("[data-action]");

    if (!target) return;

    const id = target.dataset.id;

    const action = target.dataset.action;

    const task = tasks.find((item) => item.id === id);

    if (!task) return;


    // COMPLETE / UNCOMPLETE

    if (action === "toggle") {

        const wasCompleted = task.completed;

        task.completed = target.checked;

        task.completedAt = target.checked
            ? new Date().toISOString()
            : null;

        if (target.checked) {

            recordActivity();

            showToast("Task completed. Keep going.");

        } else {

            showToast("Task moved back to pending.");

        }

        if (!saveTasks()) {

            task.completed = wasCompleted;

            renderEverything();

            return;

        }

        renderEverything();

    }


    // DELETE

    if (action === "delete") {

        const originalIndex = tasks.indexOf(task);

        tasks.splice(originalIndex, 1);

        if (!saveTasks()) {

            tasks.splice(originalIndex, 0, task);

            renderEverything();

            return;

        }

        renderEverything();

        showToast("Task deleted.");

    }


    // EDIT

    if (action === "edit") {

        openEditModal(task);

    }

}


taskList.addEventListener("click", handleTaskAction);
allTasksList.addEventListener("click", handleTaskAction);

taskList.addEventListener("change", handleTaskAction);
allTasksList.addEventListener("change", handleTaskAction);


/* =========================================
   13. EDIT TASK MODAL
========================================= */

function openEditModal(task) {

    editingTaskId = task.id;

    editTaskInput.value = task.text;

    editPriority.value = task.priority;

    editDeadline.value = task.deadline || "";

    editModal.classList.add("open");

    editModal.setAttribute("aria-hidden", "false");

    editTaskInput.focus();

}


function closeEditModal() {

    editModal.classList.remove("open");

    editModal.setAttribute("aria-hidden", "true");

    editingTaskId = null;

}


$("#closeModal").addEventListener("click", closeEditModal);

$("#cancelEdit").addEventListener("click", closeEditModal);

editModal.addEventListener("click", (event) => {

    if (event.target === editModal) {

        closeEditModal();

    }

});


document.addEventListener("keydown", (event) => {

    if (event.key === "Escape") {

        closeEditModal();

    }

});


editForm.addEventListener("submit", (event) => {

    event.preventDefault();

    const task = tasks.find((item) =>
        item.id === editingTaskId
    );

    if (!task) return;

    const oldValues = {
        text: task.text,
        priority: task.priority,
        deadline: task.deadline
    };

    const newText = editTaskInput.value.trim();

    if (!newText) {

        showToast("Task description cannot be empty.");

        return;

    }

    task.text = newText;

    task.priority = editPriority.value;

    task.deadline = editDeadline.value;

    if (!saveTasks()) {

        Object.assign(task, oldValues);

        renderEverything();

        return;

    }

    closeEditModal();

    renderEverything();

    showToast("Task updated successfully.");

});


/* =========================================
   14. FILTER BUTTONS
========================================= */

function updateFilterButtons() {

    document.querySelectorAll("[data-filter]").forEach((button) => {

        button.classList.toggle(
            "active",
            button.dataset.filter === currentFilter
        );

    });

}


document.querySelectorAll(".filter-button").forEach((button) => {

    button.addEventListener("click", () => {

        currentFilter = button.dataset.filter;

        updateFilterButtons();

        renderTasks();

    });

});


/* =========================================
   15. SEARCH AND SORT EVENTS
========================================= */

searchInput.addEventListener("input", renderTasks);

sortTasks.addEventListener("change", renderTasks);


/* =========================================
   16. DASHBOARD STATISTICS
========================================= */

function updateStatistics() {

    const total = tasks.length;

    const completed = tasks.filter((task) =>
        task.completed
    ).length;

    const pending = total - completed;

    const rate = total === 0
        ? 0
        : Math.round((completed / total) * 100);


    $("#totalTasks").textContent =
        String(total).padStart(2, "0");

    $("#completedTasks").textContent =
        String(completed).padStart(2, "0");

    $("#pendingTasks").textContent =
        String(pending).padStart(2, "0");

    $("#completionRate").textContent =
        `${String(rate).padStart(2, "0")}%`;


    $("#statProgressBar").style.width =
        `${rate}%`;


    $("#progressCircle").style.background =
        `conic-gradient(
            var(--orange) ${rate * 3.6}deg,
            #e3dfd5 ${rate * 3.6}deg
        )`;


    $("#circlePercentage").textContent =
        `${rate}%`;

    $("#circleCount").textContent =
        `${completed} / ${total}`;


    const streak = calculateStreak();

    $("#streakCount").textContent = streak;


    // Sidebar and analytics

    $("#sidebarTaskCount").textContent = total;

    $("#analyticsTotal").textContent = total;

    $("#analyticsCompleted").textContent = completed;

    $("#analyticsRate").textContent = `${rate}%`;

    $("#analyticsStreak").textContent = `${streak} DAYS`;

}


/* =========================================
   17. WEEKLY ANALYTICS
========================================= */

function getLastSevenDays() {

    const days = [];

    for (let i = 6; i >= 0; i--) {

        const date = new Date();

        date.setDate(date.getDate() - i);

        days.push({

            key: localDateString(date),

            label: date.toLocaleDateString("en-IN", {
                weekday: "short"
            }).toUpperCase()

        });

    }

    return days;

}


function renderWeeklyChart(container) {

    const days = getLastSevenDays();

    const values = days.map((day) => {

        return tasks.filter((task) => {

            if (!task.completedAt) return false;

            return localDateString(
                new Date(task.completedAt)
            ) === day.key;

        }).length;

    });

    const maximum = Math.max(...values, 1);

    container.innerHTML = days.map((day, index) => {

        const height = values[index] === 0
            ? 0
            : Math.max(8, (values[index] / maximum) * 100);

        const isToday = day.key === localDateString();

        return `

            <div class="chart-day ${isToday ? "today" : ""}">

                <div class="chart-bar-track">

                    <div
                        class="chart-bar"
                        style="height:${height}%"
                        title="${values[index]} completed"
                    ></div>

                </div>

                <strong>${values[index]}</strong>

                <small>${day.label}</small>

            </div>

        `;

    }).join("");

    return values.reduce((sum, value) => sum + value, 0);

}


function updateAnalytics() {

    const weeklyTotal = renderWeeklyChart(
        $("#weeklyChart")
    );

    renderWeeklyChart(
        $("#analyticsChart")
    );

    $("#weeklyTotal").textContent = weeklyTotal;

}


/* =========================================
   18. NAVIGATION
========================================= */

const viewElements = {

    overview: $("#overviewView"),

    tasks: $("#tasksView"),

    analytics: $("#analyticsView"),

    focus: $("#focusView")

};


function navigateTo(viewName) {

    if (!viewElements[viewName]) return;

    currentView = viewName;

    Object.entries(viewElements).forEach(([name, element]) => {

        element.classList.toggle(
            "active-view",
            name === viewName
        );

    });

    document.querySelectorAll(".side-link").forEach((button) => {

        button.classList.toggle(
            "active",
            button.dataset.view === viewName
        );

    });

    window.scrollTo({
        top: 0,
        behavior: "smooth"
    });

}


document.querySelectorAll(".side-link").forEach((button) => {

    button.addEventListener("click", () => {

        navigateTo(button.dataset.view);

    });

});


$("#viewAllTasks").addEventListener("click", () => {

    navigateTo("tasks");

});


$("#heroAddButton").addEventListener("click", () => {

    navigateTo("overview");

    taskInput.focus();

    taskForm.scrollIntoView({
        behavior: "smooth",
        block: "center"
    });

});


/* =========================================
   19. FOCUS TIMER
========================================= */

const FOCUS_DURATION = 25 * 60;

let timeLeft = FOCUS_DURATION;

let timerInterval = null;

let timerRunning = false;

let timerEndTime = null;

const timerStart = $("#timerStart");
const timerReset = $("#timerReset");

const timerStatus = $("#timerStatus");


function updateTimerDisplay() {

    const minutes = Math.floor(timeLeft / 60);

    const seconds = timeLeft % 60;

    const formatted =
        `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;


    $("#timerDisplay").textContent = formatted;

    $("#focusRoomClock").textContent = formatted;


    const progress = (
        (FOCUS_DURATION - timeLeft) / FOCUS_DURATION
    ) * 100;

    $("#timerProgress").style.width = `${progress}%`;

    $("#focusRoomProgress").style.width = `${progress}%`;

}


function updateTimerButtons() {

    timerStart.textContent = timerRunning
        ? "PAUSE SESSION"
        : "START SESSION ↗";

    $("#focusRoomStart").textContent = timerRunning
        ? "PAUSE SESSION"
        : "START FOCUS ↗";

}


function updateTimerStatus(message) {

    timerStatus.textContent = message;

    $("#focusRoomStatus").textContent =
        message.toUpperCase();

}


function stopTimer() {

    clearInterval(timerInterval);

    timerInterval = null;

    timerRunning = false;

    timerEndTime = null;

    updateTimerButtons();

}


function tickTimer() {

    if (!timerRunning || !timerEndTime) return;

    timeLeft = Math.max(
        0,
        Math.ceil((timerEndTime - Date.now()) / 1000)
    );

    updateTimerDisplay();

    if (timeLeft <= 0) {

        stopTimer();

        updateTimerStatus("Session complete. Excellent work.");

        showToast("25 minutes of focused work completed!");

    }

}


function toggleTimer() {

    if (timerRunning) {

        tickTimer();

        if (!timerRunning) return;

        stopTimer();

        updateTimerStatus("Session paused. Resume when ready.");

        return;

    }

    if (timeLeft <= 0) {

        resetTimer();

    }

    timerRunning = true;

    timerEndTime = Date.now() + timeLeft * 1000;

    timerInterval = setInterval(tickTimer, 250);

    updateTimerButtons();

    updateTimerStatus("Deep work in progress. Stay focused.");

}


function resetTimer() {

    stopTimer();

    timeLeft = FOCUS_DURATION;

    updateTimerDisplay();

    updateTimerStatus("One session. One priority.");

}


timerStart.addEventListener("click", toggleTimer);

$("#focusRoomStart").addEventListener("click", toggleTimer);

timerReset.addEventListener("click", resetTimer);

$("#focusRoomReset").addEventListener("click", resetTimer);


// Keep the timer accurate if the browser tab is inactive.

document.addEventListener("visibilitychange", () => {

    if (!document.hidden && timerRunning) {

        tickTimer();

    }

});


/* =========================================
   20. RENDER EVERYTHING
========================================= */

function renderEverything() {

    renderTasks();

    updateStatistics();

    updateAnalytics();

}


/* =========================================
   21. APPLICATION INITIALIZATION
========================================= */

function initializeApp() {

    formatToday();

    updateTimerDisplay();

    updateTimerButtons();

    updateTimerStatus("One session. One priority.");

    updateFilterButtons();

    renderEverything();

    navigateTo("overview");

}


initializeApp();
