// --- State Management ---
let trips = JSON.parse(localStorage.getItem('wanderBudget_trips')) || [];
let currentTripId = localStorage.getItem('wanderBudget_currentTripId') || null;
let chartInstance = null;

// --- DOM Elements ---
const DOM = {
    appContent: document.getElementById('app-content'),
    mainDashboard: document.getElementById('main-dashboard'),
    emptyState: document.getElementById('empty-state'),
    tripSelector: document.getElementById('trip-selector'),
    // Modals
    tripModal: document.getElementById('trip-modal'),
    expenseModal: document.getElementById('expense-modal'),
    closeModals: document.querySelectorAll('.close-modal'),
    // Forms
    tripForm: document.getElementById('trip-form'),
    expenseForm: document.getElementById('expense-form'),
    // Dashboard Stats
    dName: document.getElementById('display-trip-name'),
    dDest: document.getElementById('display-destination'),
    dDates: document.getElementById('display-dates'),
    dTravelers: document.getElementById('display-travelers'),
    sBudget: document.getElementById('stat-budget'),
    sSpent: document.getElementById('stat-spent'),
    sRem: document.getElementById('stat-remaining'),
    sCpp: document.getElementById('stat-cpp'),
    barProg: document.getElementById('budget-progress'),
    sDaily: document.getElementById('stat-daily-avg'),
    sStatus: document.getElementById('stat-status-badge'),
    cardRem: document.getElementById('card-remaining'),
    // Expenses
    expList: document.getElementById('expense-list'),
    searchExp: document.getElementById('search-expense'),
    filterCat: document.getElementById('filter-category'),
    sortExp: document.getElementById('sort-expense'),
    // Theme
    btnTheme: document.getElementById('btn-theme'),
    // Notepad
    notepadPanel: document.getElementById('notepad-panel'),
    notepadContent: document.getElementById('notepad-content'),
    btnNotepad: document.getElementById('btn-notepad'),
    btnCloseNotepad: document.getElementById('btn-close-notepad'),
    notepadStatus: document.getElementById('notepad-status')
};

// --- Initialization ---
function init() {
    loadTheme();
    populateTripSelector();
    
    if (trips.length === 0) {
        showEmptyState();
    } else {
        if (!currentTripId || !trips.find(t => t.id === currentTripId)) {
            currentTripId = trips[0].id;
            saveState();
        }
        DOM.tripSelector.value = currentTripId;
        renderDashboard();
    }
    setupEventListeners();
}

// --- LocalStorage Helpers ---
function saveState() {
    localStorage.setItem('wanderBudget_trips', JSON.stringify(trips));
    localStorage.setItem('wanderBudget_currentTripId', currentTripId);
}

// --- Core Functions ---
function getActiveTrip() {
    return trips.find(t => t.id === currentTripId);
}

function showEmptyState() {
    DOM.mainDashboard.style.display = 'none';
    DOM.emptyState.style.display = 'block';
}

function showDashboard() {
    DOM.emptyState.style.display = 'none';
    DOM.mainDashboard.style.display = 'block';
}

function populateTripSelector() {
    DOM.tripSelector.innerHTML = '';
    trips.forEach(trip => {
        const opt = document.createElement('option');
        opt.value = trip.id;
        opt.textContent = trip.name;
        DOM.tripSelector.appendChild(opt);
    });
}

function calculateStats(trip) {
    const totalSpent = trip.expenses.reduce((sum, exp) => sum + Number(exp.amount), 0);
    const remaining = trip.budget - totalSpent;
    const cpp = totalSpent / trip.travelers;
    const pctUsed = (totalSpent / trip.budget) * 100;
    
    // Daily Average
    const start = new Date(trip.startDate);
    const end = new Date(trip.endDate);
    const days = Math.max(1, Math.ceil((end - start) / (1000 * 60 * 60 * 24)));
    const dailyAvg = totalSpent / days;

    return { totalSpent, remaining, cpp, pctUsed, dailyAvg };
}

function renderDashboard() {
    const trip = getActiveTrip();
    if (!trip) return showEmptyState();
    showDashboard();

    const stats = calculateStats(trip);

    // Update Header
    DOM.dName.textContent = trip.name;
    DOM.dDest.textContent = trip.destination;
    DOM.dDates.textContent = `${trip.startDate} to ${trip.endDate}`;
    DOM.dTravelers.textContent = trip.travelers;

    // Formatter
    const formatCurrency = (val) => '₹' + parseFloat(val).toFixed(2);

    // Update Stats
    DOM.sBudget.textContent = formatCurrency(trip.budget);
    DOM.sSpent.textContent = formatCurrency(stats.totalSpent);
    DOM.sRem.textContent = formatCurrency(stats.remaining);
    DOM.sCpp.textContent = formatCurrency(stats.cpp);
    DOM.sDaily.textContent = formatCurrency(stats.dailyAvg);

    // Progress Bar & Status Logic
    DOM.barProg.style.width = `${Math.min(stats.pctUsed, 100)}%`;
    
    if (stats.pctUsed < 75) {
        DOM.barProg.style.backgroundColor = 'var(--safe)';
        DOM.sStatus.textContent = 'Safe';
        DOM.sStatus.className = 'badge safe';
        DOM.cardRem.style.borderColor = 'var(--glass-border)';
    } else if (stats.pctUsed <= 100) {
        DOM.barProg.style.backgroundColor = 'var(--warning)';
        DOM.sStatus.textContent = 'Warning';
        DOM.sStatus.className = 'badge warning';
        DOM.cardRem.style.borderColor = 'var(--warning)';
    } else {
        DOM.barProg.style.backgroundColor = 'var(--danger)';
        DOM.sStatus.textContent = 'Over Budget';
        DOM.sStatus.className = 'badge danger';
        DOM.cardRem.style.borderColor = 'var(--danger)';
    }

    renderExpenses();
    renderChart(trip);
    loadNotepad();
}

// --- Expenses List & Filtering ---
function renderExpenses() {
    const trip = getActiveTrip();
    if (!trip) return;

    let filtered = [...trip.expenses];
    const term = DOM.searchExp.value.toLowerCase();
    const cat = DOM.filterCat.value;
    const sort = DOM.sortExp.value;

    // Filter
    if (term) filtered = filtered.filter(e => e.name.toLowerCase().includes(term));
    if (cat !== 'All') filtered = filtered.filter(e => e.category === cat);

    // Sort
    if (sort === 'newest') filtered.sort((a, b) => new Date(b.date) - new Date(a.date));
    if (sort === 'oldest') filtered.sort((a, b) => new Date(a.date) - new Date(b.date));
    if (sort === 'highest') filtered.sort((a, b) => b.amount - a.amount);
    if (sort === 'lowest') filtered.sort((a, b) => a.amount - b.amount);

    // Render
    DOM.expList.innerHTML = '';
    if (filtered.length === 0) {
        DOM.expList.innerHTML = '<p style="text-align:center; color:var(--text-muted);">No expenses found.</p>';
        return;
    }

    filtered.forEach(exp => {
        const div = document.createElement('div');
        div.className = 'expense-item';
        div.innerHTML = `
            <div class="expense-info">
                <h4>${exp.name}</h4>
                <div class="expense-meta">
                    <span class="badge" style="background:var(--primary)">${exp.category}</span>
                    <i class="fa-solid fa-calendar" style="margin-left: 8px;"></i> ${exp.date}
                </div>
            </div>
            <div style="display:flex; align-items:center;">
                <div class="expense-amount">₹${parseFloat(exp.amount).toFixed(2)}</div>
                <div class="expense-actions">
                    <button class="btn icon-btn" onclick="editExpense('${exp.id}')"><i class="fa-solid fa-pen" style="color:var(--warning)"></i></button>
                    <button class="btn icon-btn" onclick="deleteExpense('${exp.id}')"><i class="fa-solid fa-trash" style="color:var(--danger)"></i></button>
                </div>
            </div>
        `;
        DOM.expList.appendChild(div);
    });
}

// --- Chart.js Integration ---
function renderChart(trip) {
    const ctx = document.getElementById('expenseChart').getContext('2d');
    
    // Aggregate by category
    const categoryTotals = {};
    trip.expenses.forEach(e => {
        categoryTotals[e.category] = (categoryTotals[e.category] || 0) + Number(e.amount);
    });

    const labels = Object.keys(categoryTotals);
    const data = Object.values(categoryTotals);

    if (chartInstance) chartInstance.destroy();

    const isDarkMode = document.body.classList.contains('dark-mode');
    const textColor = isDarkMode ? '#f8f9fa' : '#2b2d42';

    chartInstance = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: labels.length ? labels : ['No Data'],
            datasets: [{
                data: data.length ? data : [1],
                backgroundColor: data.length ? 
                    ['#4cc9f0', '#4361ee', '#f72585', '#7209b7', '#3a0ca3', '#f39c12'] : 
                    ['#e0e0e0'],
                borderWidth: 0
            }]
        },
        options: {
            responsive: true,
            plugins: {
                legend: { position: 'bottom', labels: { color: textColor } }
            }
        }
    });
}

// --- CRUD Operations ---
function saveTrip(e) {
    e.preventDefault();
    const id = document.getElementById('trip-id').value || 'trip_' + Date.now();
    const existingTrip = trips.find(t => t.id === id);
    const newTrip = {
        id,
        name: document.getElementById('trip-name').value,
        destination: document.getElementById('trip-destination').value,
        startDate: document.getElementById('trip-start').value,
        endDate: document.getElementById('trip-end').value,
        budget: Number(document.getElementById('trip-budget').value),
        travelers: Number(document.getElementById('trip-travelers').value),
        expenses: id.startsWith('trip_') ? [] : existingTrip.expenses,
        notes: existingTrip ? existingTrip.notes : ''
    };

    if (id.startsWith('trip_') && document.getElementById('trip-id').value === '') {
        trips.push(newTrip);
        currentTripId = id;
    } else {
        const index = trips.findIndex(t => t.id === id);
        trips[index] = newTrip;
    }

    saveState();
    populateTripSelector();
    DOM.tripSelector.value = currentTripId;
    closeModals();
    renderDashboard();
}

function saveExpense(e) {
    e.preventDefault();
    const trip = getActiveTrip();
    const id = document.getElementById('expense-id').value || 'exp_' + Date.now();
    const newExp = {
        id,
        name: document.getElementById('exp-name').value,
        amount: Number(document.getElementById('exp-amount').value),
        category: document.getElementById('exp-category').value,
        date: document.getElementById('exp-date').value,
        notes: document.getElementById('exp-notes').value
    };

    if (document.getElementById('expense-id').value === '') {
        trip.expenses.push(newExp);
    } else {
        const index = trip.expenses.findIndex(e => e.id === id);
        trip.expenses[index] = newExp;
    }

    saveState();
    closeModals();
    renderDashboard();
}

// Global functions for inline onclick handlers
window.deleteExpense = function(expId) {
    if (confirm('Are you sure you want to delete this expense?')) {
        const trip = getActiveTrip();
        trip.expenses = trip.expenses.filter(e => e.id !== expId);
        saveState();
        renderDashboard();
    }
};

window.editExpense = function(expId) {
    const trip = getActiveTrip();
    const exp = trip.expenses.find(e => e.id === expId);
    if (!exp) return;
    
    document.getElementById('expense-modal-title').textContent = 'Edit Expense';
    document.getElementById('expense-id').value = exp.id;
    document.getElementById('exp-name').value = exp.name;
    document.getElementById('exp-amount').value = exp.amount;
    document.getElementById('exp-category').value = exp.category;
    document.getElementById('exp-date').value = exp.date;
    document.getElementById('exp-notes').value = exp.notes || '';
    
    DOM.expenseModal.style.display = 'flex';
};

// --- Theme Management ---
function loadTheme() {
    const theme = localStorage.getItem('wanderBudget_theme') || 'light';
    if (theme === 'dark') {
        document.body.classList.add('dark-mode');
        DOM.btnTheme.innerHTML = '<i class="fa-solid fa-sun"></i>';
    }
}

function toggleTheme() {
    document.body.classList.toggle('dark-mode');
    const isDark = document.body.classList.contains('dark-mode');
    localStorage.setItem('wanderBudget_theme', isDark ? 'dark' : 'light');
    DOM.btnTheme.innerHTML = isDark ? '<i class="fa-solid fa-sun"></i>' : '<i class="fa-solid fa-moon"></i>';
    if (getActiveTrip()) renderChart(getActiveTrip()); // Re-render chart for colors
}

// --- Exports ---
function exportCSV() {
    const trip = getActiveTrip();
    if (!trip) return;
    
    let csvContent = "data:text/csv;charset=utf-8,";
    csvContent += "Name,Category,Amount,Date,Notes\n";
    
    trip.expenses.forEach(e => {
        csvContent += `"${e.name}","${e.category}",${e.amount},${e.date},"${e.notes || ''}"\n`;
    });
    
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `${trip.name}_expenses.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}

function exportPDF() {
    const element = document.getElementById('app-content');
    const opt = {
        margin: 0.5,
        filename: `${getActiveTrip().name}_Budget_Report.pdf`,
        image: { type: 'jpeg', quality: 0.98 },
        html2canvas: { scale: 2 },
        jsPDF: { unit: 'in', format: 'letter', orientation: 'portrait' }
    };
    html2pdf().set(opt).from(element).save();
}

// --- Event Listeners Setup ---
function closeModals() {
    DOM.tripModal.style.display = 'none';
    DOM.expenseModal.style.display = 'none';
}

function setupEventListeners() {
    // Modals
    const openTripModal = () => {
        DOM.tripForm.reset();
        document.getElementById('trip-id').value = '';
        document.getElementById('trip-modal-title').textContent = 'Create New Trip';
        DOM.tripModal.style.display = 'flex';
    };

    document.getElementById('btn-new-trip').addEventListener('click', openTripModal);
    document.getElementById('btn-empty-new-trip').addEventListener('click', openTripModal);
    
    document.getElementById('btn-edit-trip').addEventListener('click', () => {
        const trip = getActiveTrip();
        document.getElementById('trip-modal-title').textContent = 'Edit Trip';
        document.getElementById('trip-id').value = trip.id;
        document.getElementById('trip-name').value = trip.name;
        document.getElementById('trip-destination').value = trip.destination;
        document.getElementById('trip-start').value = trip.startDate;
        document.getElementById('trip-end').value = trip.endDate;
        document.getElementById('trip-budget').value = trip.budget;
        document.getElementById('trip-travelers').value = trip.travelers;
        DOM.tripModal.style.display = 'flex';
    });

    document.getElementById('btn-delete-trip').addEventListener('click', () => {
        if(confirm('Delete this trip entirely? This cannot be undone.')) {
            trips = trips.filter(t => t.id !== currentTripId);
            currentTripId = trips.length > 0 ? trips[0].id : null;
            saveState();
            init();
        }
    });

    document.getElementById('btn-add-expense').addEventListener('click', () => {
        DOM.expenseForm.reset();
        document.getElementById('expense-id').value = '';
        document.getElementById('expense-modal-title').textContent = 'Add Expense';
        document.getElementById('exp-date').valueAsDate = new Date();
        DOM.expenseModal.style.display = 'flex';
    });

    DOM.closeModals.forEach(btn => btn.addEventListener('click', closeModals));
    
    // Forms
    DOM.tripForm.addEventListener('submit', saveTrip);
    DOM.expenseForm.addEventListener('submit', saveExpense);

    // Dynamic UI Events
    DOM.tripSelector.addEventListener('change', (e) => {
        currentTripId = e.target.value;
        saveState();
        renderDashboard();
    });

    DOM.searchExp.addEventListener('input', renderExpenses);
    DOM.filterCat.addEventListener('change', renderExpenses);
    DOM.sortExp.addEventListener('change', renderExpenses);

    // Theme & Exports
    DOM.btnTheme.addEventListener('click', toggleTheme);
    document.getElementById('btn-export-csv').addEventListener('click', exportCSV);
    document.getElementById('btn-export-pdf').addEventListener('click', exportPDF);

    // Notepad
    DOM.btnNotepad.addEventListener('click', openNotepad);
    DOM.btnCloseNotepad.addEventListener('click', closeNotepad);
    DOM.notepadContent.addEventListener('input', autoSaveNotepad);
}

// --- Notepad Functions ---
function openNotepad() {
    DOM.notepadPanel.classList.add('open');
    loadNotepad();
}

function closeNotepad() {
    DOM.notepadPanel.classList.remove('open');
}

function loadNotepad() {
    const trip = getActiveTrip();
    if (trip) {
        DOM.notepadContent.value = trip.notes || '';
    }
}

let notepadSaveTimeout;
function autoSaveNotepad() {
    clearTimeout(notepadSaveTimeout);
    DOM.notepadStatus.textContent = 'Saving...';
    
    notepadSaveTimeout = setTimeout(() => {
        const trip = getActiveTrip();
        if (trip) {
            trip.notes = DOM.notepadContent.value;
            saveState();
            DOM.notepadStatus.textContent = 'Auto-saved';
        }
    }, 1000);
}

// Bootstrap
init();