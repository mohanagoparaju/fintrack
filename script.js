// State Management
let allUsers = JSON.parse(localStorage.getItem('fin_v3_users')) || {};
let currentUser = sessionStorage.getItem('active_session') || null;
let charts = {};

// 1. Auth System
const authBtn = document.getElementById('auth-btn');
const authOverlay = document.getElementById('auth-overlay');
const appContainer = document.getElementById('main-app');

const init = () => {
    if (currentUser && allUsers[currentUser]) {
        unlockApp(currentUser);
    }
};

authBtn.addEventListener('click', () => {
    const user = document.getElementById('username-input').value.trim().toLowerCase();
    const pass = document.getElementById('password-input').value;

    if (!user || !pass) return alert("Please fill all fields");

    if (!allUsers[user]) {
        if (confirm(`User "${user}" not found. Register as new user?`)) {
            allUsers[user] = { password: pass, transactions: [] };
            saveAll();
            login(user);
        }
    } else {
        if (allUsers[user].password === pass) {
            login(user);
        } else {
            document.getElementById('error-msg').style.display = 'block';
        }
    }
});

function login(username) {
    sessionStorage.setItem('active_session', username);
    window.location.reload();
}

function unlockApp(username) {
    authOverlay.classList.add('hidden');
    appContainer.classList.remove('hidden');
    document.getElementById('user-span').innerText = username.toUpperCase();
    initCharts();
    render();
}

function saveAll() {
    localStorage.setItem('fin_v3_users', JSON.stringify(allUsers));
}

// 2. Dashboard Logic
document.getElementById('entry-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const id = document.getElementById('edit-id').value;
    const entry = {
        id: id ? parseInt(id) : Date.now(),
        desc: document.getElementById('desc').value,
        amount: parseFloat(document.getElementById('amount').value),
        type: document.getElementById('type').value,
        cat: document.getElementById('cat').value || 'General',
        date: document.getElementById('date').value
    };

    let userTransactions = allUsers[currentUser].transactions;
    if (id) {
        const idx = userTransactions.findIndex(t => t.id == id);
        userTransactions[idx] = entry;
    } else {
        userTransactions.push(entry);
    }

    saveAll();
    e.target.reset();
    document.getElementById('edit-id').value = '';
    document.getElementById('form-btn').innerText = "Add Transaction";
    render();
});

function render() {
    const search = document.getElementById('search').value.toLowerCase();
    const data = allUsers[currentUser].transactions.filter(t => t.desc.toLowerCase().includes(search));

    const inc = data.filter(t => t.type === 'income').reduce((a, b) => a + b.amount, 0);
    const exp = data.filter(t => t.type === 'expense').reduce((a, b) => a + b.amount, 0);

    document.getElementById('total-inc').innerText = `₹${inc.toLocaleString('en-IN')}`;
    document.getElementById('total-exp').innerText = `₹${exp.toLocaleString('en-IN')}`;
    document.getElementById('total-bal').innerText = `₹${(inc - exp).toLocaleString('en-IN')}`;

    document.getElementById('table-body').innerHTML = data.sort((a,b) => new Date(b.date) - new Date(a.date)).map(t => `
        <tr>
            <td>${t.date}</td>
            <td><b>${t.desc}</b></td>
            <td><span class="badge">${t.cat}</span></td>
            <td class="${t.type === 'income' ? 'text-success' : 'text-danger'}">
                ${t.type === 'income' ? '+' : '-'} ₹${t.amount.toLocaleString('en-IN')}
            </td>
            <td>
                <button onclick="editEntry(${t.id})" style="border:none; background:none; cursor:pointer; color:var(--primary)">Edit</button>
                <button onclick="delEntry(${t.id})" style="border:none; background:none; cursor:pointer; color:var(--danger); margin-left:10px;">Del</button>
            </td>
        </tr>
    `).join('');

    updateCharts(data);
}

// 3. Charts (High Quality)
function initCharts() {
    const opt = { 
        responsive: true, 
        maintainAspectRatio: false,
        plugins: { legend: { position: 'bottom', labels: { usePointStyle: true, padding: 20 } } }
    };

    charts.pie = new Chart(document.getElementById('pieChart'), {
        type: 'doughnut',
        data: { labels: [], datasets: [{ data: [], backgroundColor: ['#6366f1', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6'], cutout: '70%', borderRadius: 10 }] },
        options: opt
    });

    charts.bar = new Chart(document.getElementById('barChart'), {
        type: 'bar',
        data: { labels: ['Income', 'Expense'], datasets: [{ label: 'Total ₹', data: [0, 0], backgroundColor: ['#10b981', '#ef4444'], borderRadius: 8 }] },
        options: opt
    });

    charts.line = new Chart(document.getElementById('lineChart'), {
        type: 'line',
        data: { labels: [], datasets: [{ label: 'Expense Trend', data: [], borderColor: '#6366f1', fill: true, backgroundColor: 'rgba(99, 102, 241, 0.1)', tension: 0.4 }] },
        options: opt
    });
}

function updateCharts(data) {
    if (!charts.pie) return;
    const expenses = data.filter(t => t.type === 'expense');
    
    // Update Pie
    const cats = [...new Set(expenses.map(t => t.cat))];
    charts.pie.data.labels = cats;
    charts.pie.data.datasets[0].data = cats.map(c => expenses.filter(t => t.cat === c).reduce((a,b) => a+b.amount, 0));
    charts.pie.update();

    // Update Bar
    const incTot = data.filter(t => t.type === 'income').reduce((a,b) => a+b.amount, 0);
    const expTot = expenses.reduce((a,b) => a+b.amount, 0);
    charts.bar.data.datasets[0].data = [incTot, expTot];
    charts.bar.update();

    // Update Line
    const sorted = [...expenses].sort((a,b) => new Date(a.date) - new Date(b.date));
    charts.line.data.labels = sorted.map(t => t.date);
    charts.line.data.datasets[0].data = sorted.map(t => t.amount);
    charts.line.update();
}

// 4. Utils
window.delEntry = (id) => {
    if (confirm("Delete this entry?")) {
        allUsers[currentUser].transactions = allUsers[currentUser].transactions.filter(t => t.id !== id);
        saveAll();
        render();
    }
};

window.editEntry = (id) => {
    const t = allUsers[currentUser].transactions.find(t => t.id === id);
    document.getElementById('edit-id').value = t.id;
    document.getElementById('desc').value = t.desc;
    document.getElementById('amount').value = t.amount;
    document.getElementById('type').value = t.type;
    document.getElementById('cat').value = t.cat;
    document.getElementById('date').value = t.date;
    document.getElementById('form-btn').innerText = "Update Transaction";
};

document.getElementById('logout-btn').addEventListener('click', () => {
    sessionStorage.clear();
    location.reload();
});

document.getElementById('mode-toggle').addEventListener('click', () => {
    const html = document.documentElement;
    const next = html.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    html.setAttribute('data-theme', next);
});

document.getElementById('search').addEventListener('input', render);

// Start
init();