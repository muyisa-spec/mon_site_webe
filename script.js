const STORAGE_KEYS = {
    EMERGENCIES: 'emergencies',
    THEME: 'theme',
    ACTION_HISTORY: 'actionHistory',
    AUTH: 'auth'
};

const PASSWORDS = {
    user: 'user123',
    admin: 'admin123'
};

document.addEventListener('DOMContentLoaded', function() {
    initTheme();
    
    const page = window.location.pathname.split('/').pop() || 'login.html';
    
    if (page !== 'login.html') {
        const auth = JSON.parse(sessionStorage.getItem(STORAGE_KEYS.AUTH) || 'null');
        if (!auth) {
            window.location.href = 'login.html';
            return;
        }
        
        if (page === 'admin.html' && auth.role !== 'admin') {
            window.location.href = 'index.html';
            return;
        }
        
        if (page === 'index.html') initUserPage();
        else if (page === 'admin.html') initAdminPage();
    } else {
        initLoginPage();
    }
});

function initTheme() {
    const savedTheme = localStorage.getItem(STORAGE_KEYS.THEME) || 'light';
    document.documentElement.setAttribute('data-theme', savedTheme);
    
    const themeToggle = document.getElementById('themeToggle');
    if (themeToggle) {
        themeToggle.textContent = savedTheme === 'light' ? '🌙' : '☀️';
        themeToggle.addEventListener('click', function() {
            const current = document.documentElement.getAttribute('data-theme');
            const newTheme = current === 'light' ? 'dark' : 'light';
            document.documentElement.setAttribute('data-theme', newTheme);
            localStorage.setItem(STORAGE_KEYS.THEME, newTheme);
            this.textContent = newTheme === 'light' ? '🌙' : '☀️';
        });
    }
}

function initLoginPage() {
    document.getElementById('loginForm').addEventListener('submit', function(e) {
        e.preventDefault();
        
        const password = document.getElementById('password').value;
        const isAdmin = document.getElementById('isAdmin').checked;
        
        if (!isAdmin && password === PASSWORDS.user) {
            sessionStorage.setItem(STORAGE_KEYS.AUTH, JSON.stringify({
                role: 'user',
                timestamp: new Date().toISOString()
            }));
            window.location.href = 'index.html';
        }
        else if (isAdmin && password === PASSWORDS.admin) {
            sessionStorage.setItem(STORAGE_KEYS.AUTH, JSON.stringify({
                role: 'admin',
                timestamp: new Date().toISOString()
            }));
            window.location.href = 'admin.html';
        }
        else {
            document.getElementById('loginError').style.display = 'block';
        }
    });
}

document.addEventListener('click', function(e) {
    if (e.target.id === 'logoutBtn') {
        sessionStorage.removeItem(STORAGE_KEYS.AUTH);
        window.location.href = 'login.html';
    }
});

function initUserPage() {
    initMap();
    initGeolocation();
    initPhotoUpload();
    document.getElementById('emergencyForm').addEventListener('submit', handleEmergencySubmit);
}

let userMap;
function initMap() {
    const mapElement = document.getElementById('map');
    if (!mapElement || typeof L === 'undefined') return;
    userMap = L.map('map').setView([0, 0], 2);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png').addTo(userMap);
}

function initGeolocation() {
    const gpsEl = document.getElementById('gpsCoordinates');
    if (!gpsEl || !navigator.geolocation) {
        gpsEl.textContent = 'Non supporté';
        return;
    }
    
    function updatePosition(position) {
        const lat = position.coords.latitude;
        const lng = position.coords.longitude;
        gpsEl.textContent = `${lat.toFixed(6)}, ${lng.toFixed(6)}`;
        gpsEl.dataset.lat = lat;
        gpsEl.dataset.lng = lng;
        
        if (userMap) {
            userMap.setView([lat, lng], 15);
            L.marker([lat, lng]).addTo(userMap).bindPopup('Vous').openPopup();
        }
    }
    
    navigator.geolocation.getCurrentPosition(updatePosition, () => {
        gpsEl.textContent = 'Position non disponible';
    });
    
    document.getElementById('refreshGps')?.addEventListener('click', () => {
        navigator.geolocation.getCurrentPosition(updatePosition);
    });
}

function initPhotoUpload() {
    const photoInput = document.getElementById('photo');
    const preview = document.getElementById('photoPreview');
    
    photoInput?.addEventListener('change', function(e) {
        const file = e.target.files[0];
        if (!file) return;
        
        if (!file.type.startsWith('image/')) {
            showNotification('Image uniquement', 'error');
            this.value = '';
            return;
        }
        
        if (file.size > 5 * 1024 * 1024) {
            showNotification('Max 5 Mo', 'error');
            this.value = '';
            return;
        }
        
        const reader = new FileReader();
        reader.onload = function(e) {
            preview.style.backgroundImage = `url('${e.target.result}')`;
            preview.classList.add('active');
            preview.dataset.image = e.target.result;
            
            const removeBtn = document.createElement('button');
            removeBtn.className = 'remove-photo';
            removeBtn.innerHTML = '×';
            removeBtn.onclick = function(ev) {
                ev.preventDefault();
                photoInput.value = '';
                preview.classList.remove('active');
                this.remove();
            };
            
            const oldBtn = preview.querySelector('.remove-photo');
            if (oldBtn) oldBtn.remove();
            preview.appendChild(removeBtn);
        };
        reader.readAsDataURL(file);
    });
}

async function handleEmergencySubmit(e) {
    e.preventDefault();
    
    const preview = document.getElementById('photoPreview');
    const fullName = document.getElementById('fullName').value.trim();
    const type = document.getElementById('emergencyType').value;
    const address = document.getElementById('address').value.trim();
    const city = document.getElementById('city').value.trim();
    const commune = document.getElementById('commune').value.trim();
    const quartier = document.getElementById('quartier').value.trim();
    const cellule = document.getElementById('cellule').value.trim();
    const description = document.getElementById('description').value.trim();
    const gpsEl = document.getElementById('gpsCoordinates');
    
    if (!preview.classList.contains('active')) {
        showNotification('Photo obligatoire', 'error'); return;
    }
    if (!fullName || !type || !address || !city || !commune || !quartier || !cellule) {
        showNotification('Tous les champs requis', 'error'); return;
    }
    if (description.length < 10) {
        showNotification('Description trop courte', 'error'); return;
    }
    
    const emergency = {
        id: Date.now().toString(),
        fullName, type,
        address: { full: address, city, commune, quartier, cellule },
        description,
        photo: preview.dataset.image,
        gps: (gpsEl.dataset.lat && gpsEl.dataset.lng) ? {
            lat: parseFloat(gpsEl.dataset.lat),
            lng: parseFloat(gpsEl.dataset.lng)
        } : null,
        timestamp: new Date().toISOString(),
        status: 'En attente'
    };
    
    const emergencies = JSON.parse(localStorage.getItem(STORAGE_KEYS.EMERGENCIES) || '[]');
    emergencies.push(emergency);
    localStorage.setItem(STORAGE_KEYS.EMERGENCIES, JSON.stringify(emergencies));
    
    showNotification('Urgence signalée!', 'success');
    playNotificationSound();
    e.target.reset();
    preview.classList.remove('active');
}

function initAdminPage() {
    loadEmergencies();
    initAdminControls();
    updateStats();
    loadHistory();
}

function initAdminControls() {
    document.getElementById('searchInput')?.addEventListener('input', loadEmergencies);
    document.getElementById('filterType')?.addEventListener('change', loadEmergencies);
    document.getElementById('filterStatus')?.addEventListener('change', loadEmergencies);
    document.getElementById('exportCsv')?.addEventListener('click', exportToCSV);
    document.getElementById('exportJson')?.addEventListener('click', exportToJSON);
    document.getElementById('clearAll')?.addEventListener('click', clearAll);
}

function loadEmergencies() {
    let emergencies = JSON.parse(localStorage.getItem(STORAGE_KEYS.EMERGENCIES) || '[]');
    
    const type = document.getElementById('filterType')?.value;
    const status = document.getElementById('filterStatus')?.value;
    const search = document.getElementById('searchInput')?.value.toLowerCase();
    
    emergencies = emergencies.filter(e => {
        if (type && type !== 'all' && e.type !== type) return false;
        if (status && status !== 'all' && e.status !== status) return false;
        if (search) {
            return e.fullName.toLowerCase().includes(search) ||
                   e.address.city.toLowerCase().includes(search);
        }
        return true;
    });
    
    const tbody = document.getElementById('emergenciesList');
    if (emergencies.length === 0) {
        tbody.innerHTML = '<tr><td colspan="8" style="text-align: center;">Aucune urgence</td></tr>';
        return;
    }
    
    tbody.innerHTML = emergencies.sort((a,b) => new Date(b.timestamp) - new Date(a.timestamp))
        .map(e => createRow(e)).join('');
    
    updateStats(emergencies);
}

function createRow(e) {
    const date = new Date(e.timestamp).toLocaleString('fr-FR');
    const statusClass = {
        'En attente': 'en-attente',
        'En cours': 'en-cours',
        'Résolue': 'resolue'
    }[e.status] || '';
    
    return `
        <tr>
            <td>${date}</td>
            <td><img src="${e.photo}" style="width:50px;height:50px;object-fit:cover;border-radius:5px;cursor:pointer" onclick="openPhoto('${e.photo}')"></td>
            <td>${e.fullName}</td>
            <td>${e.type}</td>
            <td>${e.address.full}, ${e.address.city}</td>
            <td>${e.gps ? `<button onclick="showMap(${e.gps.lat},${e.gps.lng})" class="btn-small">🗺️</button>` : '❌'}</td>
            <td><span class="status-badge ${statusClass}">${e.status}</span></td>
            <td>
                <select onchange="changeStatus('${e.id}', this.value)" class="btn-small">
                    <option ${e.status === 'En attente' ? 'selected' : ''}>En attente</option>
                    <option ${e.status === 'En cours' ? 'selected' : ''}>En cours</option>
                    <option ${e.status === 'Résolue' ? 'selected' : ''}>Résolue</option>
                </select>
                <button onclick="deleteEmergency('${e.id}')" class="btn-small btn-delete">🗑️</button>
            </td>
        </tr>
    `;
}

window.changeStatus = function(id, newStatus) {
    const emergencies = JSON.parse(localStorage.getItem(STORAGE_KEYS.EMERGENCIES) || '[]');
    const index = emergencies.findIndex(e => e.id === id);
    if (index !== -1) {
        emergencies[index].status = newStatus;
        localStorage.setItem(STORAGE_KEYS.EMERGENCIES, JSON.stringify(emergencies));
        addToHistory(`Statut changé: ${emergencies[index].fullName} → ${newStatus}`);
        loadEmergencies();
    }
};

window.deleteEmergency = function(id) {
    if (!confirm('Supprimer ?')) return;
    const emergencies = JSON.parse(localStorage.getItem(STORAGE_KEYS.EMERGENCIES) || '[]');
    const e = emergencies.find(e => e.id === id);
    const filtered = emergencies.filter(e => e.id !== id);
    localStorage.setItem(STORAGE_KEYS.EMERGENCIES, JSON.stringify(filtered));
    addToHistory(`Urgence supprimée: ${e?.fullName}`);
    loadEmergencies();
};

window.openPhoto = function(src) {
    const modal = document.getElementById('photoModal');
    document.getElementById('modalImage').src = src;
    modal.style.display = 'block';
};

window.showMap = function(lat, lng) {
    const modal = document.getElementById('mapModal');
    modal.style.display = 'block';
    setTimeout(() => {
        if (window.modalMap) window.modalMap.remove();
        window.modalMap = L.map('modalMap').setView([lat, lng], 15);
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png').addTo(window.modalMap);
        L.marker([lat, lng]).addTo(window.modalMap);
    }, 100);
};

document.addEventListener('click', function(e) {
    if (e.target.classList.contains('close-modal') || e.target.classList.contains('modal')) {
        document.querySelectorAll('.modal').forEach(m => m.style.display = 'none');
    }
});

function showNotification(msg, type = 'success') {
    const n = document.getElementById('notification');
    if (!n) return;
    n.querySelector('.notification-message').textContent = msg;
    n.querySelector('.notification-icon').textContent = type === 'success' ? '✅' : '❌';
    n.style.borderLeftColor = type === 'success' ? '#4CAF50' : '#f44336';
    n.classList.add('show');
    setTimeout(() => n.classList.remove('show'), 3000);
}

function playNotificationSound() {
    document.getElementById('notificationSound')?.play().catch(() => {});
}

function updateStats(emergencies = null) {
    const all = emergencies || JSON.parse(localStorage.getItem(STORAGE_KEYS.EMERGENCIES) || '[]');
    document.getElementById('totalEmergencies').textContent = all.length;
    document.getElementById('pendingCount').textContent = all.filter(e => e.status === 'En attente').length;
    document.getElementById('inProgressCount').textContent = all.filter(e => e.status === 'En cours').length;
    document.getElementById('resolvedCount').textContent = all.filter(e => e.status === 'Résolue').length;
}

function addToHistory(action) {
    const history = JSON.parse(localStorage.getItem(STORAGE_KEYS.ACTION_HISTORY) || '[]');
    history.unshift({ time: new Date().toISOString(), action });
    if (history.length > 50) history.pop();
    localStorage.setItem(STORAGE_KEYS.ACTION_HISTORY, JSON.stringify(history));
    loadHistory();
}

function loadHistory() {
    const list = document.getElementById('actionHistory');
    if (!list) return;
    const history = JSON.parse(localStorage.getItem(STORAGE_KEYS.ACTION_HISTORY) || '[]');
    list.innerHTML = history.map(h => {
        const d = new Date(h.time).toLocaleString('fr-FR');
        return `<div class="history-item"><span class="history-time">[${d}]</span> ${h.action}</div>`;
    }).join('') || '<div>Aucun historique</div>';
}

function exportToCSV() {
    const emergencies = JSON.parse(localStorage.getItem(STORAGE_KEYS.EMERGENCIES) || '[]');
    if (!emergencies.length) return alert('Aucune donnée');
    
    const csv = ['Date;Nom;Type;Adresse;Statut'];
    emergencies.forEach(e => {
        csv.push(`"${new Date(e.timestamp).toLocaleString('fr-FR')}";"${e.fullName}";"${e.type}";"${e.address.full}";"${e.status}"`);
    });
    
    const blob = new Blob(['\uFEFF' + csv.join('\n')], { type: 'text/csv' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = 'urgences.csv';
    link.click();
}

function exportToJSON() {
    const emergencies = localStorage.getItem(STORAGE_KEYS.EMERGENCIES) || '[]';
    const blob = new Blob([emergencies], { type: 'application/json' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = 'urgences.json';
    link.click();
}

function clearAll() {
    if (!confirm('⚠️ Supprimer TOUTES les urgences ?')) return;
    localStorage.removeItem(STORAGE_KEYS.EMERGENCIES);
    addToHistory('Toutes les urgences supprimées');
    loadEmergencies();
    updateStats();
}