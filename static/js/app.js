// Navigation state
let currentView = 'dashboard';
let currentProgram = null;
let currentYear = null;
let programChart = null;
let studentsChart = null;

// API Service
const API = {
    async request(endpoint, options = {}) {
        const response = await fetch(endpoint, {
            ...options,
            headers: { 'Content-Type': 'application/json', ...options.headers }
        });
        if (response.status === 401) {
            sessionStorage.clear();
            location.reload();
            throw new Error('Unauthorized');
        }
        return response;
    },
    
    async login(username, password) {
        const response = await this.request('/api/auth/login', {
            method: 'POST',
            body: JSON.stringify({ username, password })
        });
        return response.json();
    },
    
    async logout() {
        const response = await this.request('/api/auth/logout', { method: 'POST' });
        return response.json();
    },
    
    async getPrograms() {
        const response = await this.request('/api/programs');
        return response.json();
    },
    
    async getSubjectsByProgramAndYear(programId, yearLevel) {
        const response = await this.request(`/api/subjects?program_id=${programId}&year_level=${yearLevel}`);
        return response.json();
    },
    
    async getStudents(programId = null) {
        let url = '/api/students';
        if (programId) url += `?program_id=${programId}`;
        const response = await this.request(url);
        return response.json();
    }
};

// Navigation functions
function navigateTo(view, programId = null, programCode = null, programName = null, year = null) {
    console.log('Navigating to:', view, programId, year);
    currentView = view;
    
    if (view === 'dashboard') {
        currentProgram = null;
        currentYear = null;
        loadDashboard();
    } else if (view === 'programs') {
        currentProgram = null;
        currentYear = null;
        loadPrograms();
    } else if (view === 'years') {
        currentProgram = { id: programId, code: programCode, name: programName };
        currentYear = null;
        loadYears();
    } else if (view === 'subjects') {
        currentProgram = { id: programId, code: programCode, name: programName };
        currentYear = year;
        loadSubjects();
    } else if (view === 'students') {
        loadStudents();
    } else if (view === 'enrollments') {  // Add this
        loadEnrollments();
    }
    
    updateBreadcrumb();
}
function updateBreadcrumb() {
    const breadcrumb = document.getElementById('breadcrumbOl');
    let html = '<li class="breadcrumb-item"><a onclick="navigateTo(\'dashboard\')">Dashboard</a></li>';
    
    if (currentView === 'enrollments') {
        html += '<li class="breadcrumb-item active">Enrollments</li>';
    } else if (currentView !== 'dashboard' && currentView !== 'students') {
        html += '<li class="breadcrumb-item"><a onclick="navigateTo(\'programs\')">Programs</a></li>';
        
        if (currentProgram) {
            html += `<li class="breadcrumb-item"><a onclick="navigateTo('years', '${currentProgram.id}', '${currentProgram.code}', '${currentProgram.name}')">${currentProgram.code}</a></li>`;
        }
        
        if (currentYear) {
            const yearNames = {1: '1st', 2: '2nd', 3: '3rd', 4: '4th'};
            html += `<li class="breadcrumb-item active">${yearNames[currentYear]} Year</li>`;
        }
    } else if (currentView === 'students') {
        html += '<li class="breadcrumb-item active">Students</li>';
    }
    
    breadcrumb.innerHTML = html;
}
// Load Dashboard
async function loadDashboard() {
    console.log('Loading dashboard...');
    const contentArea = document.getElementById('contentArea');
    contentArea.innerHTML = '<div class="text-center mt-5"><div class="spinner-border text-primary"></div><p class="mt-2">Loading dashboard...</p></div>';
    
    try {
        // Fetch data
        const [programs, students] = await Promise.all([
            API.getPrograms(),
            API.getStudents()
        ]);
        
        console.log('Programs loaded:', programs.length);
        console.log('Students loaded:', students.length);
        
        // Calculate stats
        const totalPrograms = programs.length;
        const totalStudents = students.length;
        
        // Count subjects per program
        let totalSubjects = 0;
        const subjectsPerProgram = {};
        programs.forEach(prog => {
            subjectsPerProgram[prog.id] = prog.subject_count || 0;
            totalSubjects += prog.subject_count || 0;
        });
        
        // Count students per program
        const studentsPerProgram = {};
        students.forEach(student => {
            if (student.program_id) {
                studentsPerProgram[student.program_id] = (studentsPerProgram[student.program_id] || 0) + 1;
            }
        });
        
        // Build HTML
        let html = `
            <!-- Statistics Cards -->
            <div class="row mb-4">
                <div class="col-md-3 mb-3">
                    <div class="card text-white bg-primary stat-card">
                        <div class="card-body">
                            <h5 class="card-title">Total Programs</h5>
                            <h2 class="display-4">${totalPrograms}</h2>
                            <i class="fas fa-graduation-cap fa-2x"></i>
                        </div>
                    </div>
                </div>
                <div class="col-md-3 mb-3">
                    <div class="card text-white bg-success stat-card">
                        <div class="card-body">
                            <h5 class="card-title">Total Students</h5>
                            <h2 class="display-4">${totalStudents}</h2>
                            <i class="fas fa-users fa-2x"></i>
                        </div>
                    </div>
                </div>
                <div class="col-md-3 mb-3">
                    <div class="card text-white bg-info stat-card">
                        <div class="card-body">
                            <h5 class="card-title">Total Subjects</h5>
                            <h2 class="display-4">${totalSubjects}</h2>
                            <i class="fas fa-book fa-2x"></i>
                        </div>
                    </div>
                </div>
                <div class="col-md-3 mb-3">
                    <div class="card text-white bg-warning stat-card">
                        <div class="card-body">
                            <h5 class="card-title">Programs</h5>
                            <h2 class="display-4">${totalPrograms}</h2>
                            <i class="fas fa-building fa-2x"></i>
                        </div>
                    </div>
                </div>
            </div>
            
            <!-- Charts Row -->
            <div class="row mb-4">
                <div class="col-md-6 mb-3">
                    <div class="card">
                        <div class="card-header">
                            <h5><i class="fas fa-chart-pie"></i> Subjects per Program</h5>
                        </div>
                        <div class="card-body">
                            <canvas id="programChartCanvas" height="250"></canvas>
                        </div>
                    </div>
                </div>
                <div class="col-md-6 mb-3">
                    <div class="card">
                        <div class="card-header">
                            <h5><i class="fas fa-chart-bar"></i> Students per Program</h5>
                        </div>
                        <div class="card-body">
                            <canvas id="studentsChartCanvas" height="250"></canvas>
                        </div>
                    </div>
                </div>
            </div>
            
            <!-- Programs Overview -->
            <div class="card">
                <div class="card-header">
                    <h5><i class="fas fa-list"></i> Programs Overview</h5>
                </div>
                <div class="card-body">
                    <div class="row" id="programsOverview"></div>
                </div>
            </div>
        `;
        
        contentArea.innerHTML = html;
        
        // Create charts
        setTimeout(() => {
            createProgramChart(programs, subjectsPerProgram);
            createStudentsChart(programs, studentsPerProgram);
        }, 100);
        
        // Load programs overview
        const overviewDiv = document.getElementById('programsOverview');
        if (overviewDiv) {
            let overviewHtml = '';
            programs.forEach(prog => {
                overviewHtml += `
                    <div class="col-md-4 mb-3">
                        <div class="card h-100">
                            <div class="card-body">
                                <h5 class="card-title text-primary">${escapeHtml(prog.code)}</h5>
                                <p class="card-text">${escapeHtml(prog.name)}</p>
                                <p class="card-text">
                                    <small class="text-muted">
                                        <i class="fas fa-book"></i> ${prog.subject_count || 0} subjects<br>
                                        <i class="fas fa-users"></i> ${studentsPerProgram[prog.id] || 0} students
                                    </small>
                                </p>
                                <button class="btn btn-sm btn-primary" onclick="navigateTo('years', '${prog.id}', '${escapeHtml(prog.code)}', '${escapeHtml(prog.name)}')">
                                    View Curriculum <i class="fas fa-arrow-right"></i>
                                </button>
                            </div>
                        </div>
                    </div>
                `;
            });
            overviewDiv.innerHTML = overviewHtml;
        }
        
    } catch (error) {
        console.error('Dashboard error:', error);
        contentArea.innerHTML = `
            <div class="alert alert-danger">
                <h4>Error Loading Dashboard</h4>
                <p>${error.message}</p>
                <hr>
                <button class="btn btn-primary" onclick="location.reload()">Refresh Page</button>
            </div>
        `;
    }
}

function createProgramChart(programs, subjectsPerProgram) {
    const canvas = document.getElementById('programChartCanvas');
    if (!canvas) {
        console.log('Program chart canvas not found');
        return;
    }
    
    // Destroy existing chart
    if (programChart) {
        programChart.destroy();
    }
    
    const ctx = canvas.getContext('2d');
    const labels = programs.map(p => p.code);
    const data = programs.map(p => subjectsPerProgram[p.id] || 0);
    
    // Check if there's data to display
    if (data.every(d => d === 0)) {
        ctx.fillStyle = '#f0f0f0';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = '#999';
        ctx.font = '14px Arial';
        ctx.fillText('No subject data available', canvas.width/2 - 80, canvas.height/2);
        return;
    }
    
    try {
        programChart = new Chart(ctx, {
            type: 'pie',
            data: {
                labels: labels,
                datasets: [{
                    data: data,
                    backgroundColor: ['#4f46e5', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#06b6d4', '#84cc16']
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: true,
                plugins: {
                    legend: { position: 'bottom' }
                }
            }
        });
        console.log('Program chart created');
    } catch (error) {
        console.error('Error creating program chart:', error);
    }
}

function createStudentsChart(programs, studentsPerProgram) {
    const canvas = document.getElementById('studentsChartCanvas');
    if (!canvas) {
        console.log('Students chart canvas not found');
        return;
    }
    
    // Destroy existing chart
    if (studentsChart) {
        studentsChart.destroy();
    }
    
    const ctx = canvas.getContext('2d');
    const labels = programs.map(p => p.code);
    const data = programs.map(p => studentsPerProgram[p.id] || 0);
    
    // Check if there's data to display
    if (data.every(d => d === 0)) {
        ctx.fillStyle = '#f0f0f0';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = '#999';
        ctx.font = '14px Arial';
        ctx.fillText('No student data available', canvas.width/2 - 80, canvas.height/2);
        return;
    }
    
    try {
        studentsChart = new Chart(ctx, {
            type: 'bar',
            data: {
                labels: labels,
                datasets: [{
                    label: 'Number of Students',
                    data: data,
                    backgroundColor: '#4f46e5',
                    borderRadius: 5
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: true,
                scales: {
                    y: {
                        beginAtZero: true,
                        ticks: { stepSize: 1, precision: 0 }
                    }
                },
                plugins: {
                    legend: { position: 'top' }
                }
            }
        });
        console.log('Students chart created');
    } catch (error) {
        console.error('Error creating students chart:', error);
    }
}

// Load Programs View
// Load Programs View with Management Controls
async function loadPrograms() {
    const contentArea = document.getElementById('contentArea');
    contentArea.innerHTML = '<div class="text-center mt-5"><div class="spinner-border text-primary"></div><p class="mt-2">Loading programs...</p></div>';
    
    try {
        const programs = await API.getPrograms();
        const students = await API.getStudents();
        
        // Count students per program
        const studentsPerProgram = {};
        students.forEach(student => {
            if (student.program_id) {
                studentsPerProgram[student.program_id] = (studentsPerProgram[student.program_id] || 0) + 1;
            }
        });
        
        let html = `
            <!-- Management Header -->
            <div class="card mb-4">
                <div class="card-header bg-primary text-white">
                    <div class="d-flex justify-content-between align-items-center">
                        <h4 class="mb-0"><i class="fas fa-graduation-cap"></i> Program Management</h4>
                        <div>
                            <button class="btn btn-success btn-sm me-2" onclick="showImportModal('programs')">
                                <i class="fas fa-file-import"></i> Import Programs
                            </button>
                            <button class="btn btn-light btn-sm" onclick="openProgramModal()">
                                <i class="fas fa-plus"></i> Add New Program
                            </button>
                        </div>
                    </div>
                </div>
                <div class="card-body">
                    <p class="text-muted mb-0">Manage academic programs. Click on a program to view and manage its curriculum by year level.</p>
                </div>
            </div>
        `;
        
        if (programs.length === 0) {
            html += `
                <div class="alert alert-info">
                    <i class="fas fa-info-circle me-2"></i>
                    No programs found. Click "Add New Program" to create one or "Import Programs" to bulk import.
                </div>
            `;
            contentArea.innerHTML = html;
            return;
        }
        
        html += `<div class="row">`;
        
        programs.forEach(program => {
            html += `
                <div class="col-md-6 col-lg-4 mb-4">
                    <div class="card h-100 program-card" style="cursor: pointer;" onclick="navigateTo('years', '${program.id}', '${escapeHtml(program.code)}', '${escapeHtml(program.name)}')">
                        <div class="card-body">
                            <div class="d-flex justify-content-between align-items-start">
                                <h3 class="card-title text-primary">${escapeHtml(program.code)}</h3>
                                <div>
                                    <span class="badge bg-success me-1">${studentsPerProgram[program.id] || 0} Students</span>
                                    <button class="btn btn-sm btn-outline-primary" onclick="event.stopPropagation(); editProgram('${program.id}')">
                                        <i class="fas fa-edit"></i>
                                    </button>
                                    <button class="btn btn-sm btn-outline-danger" onclick="event.stopPropagation(); deleteProgram('${program.id}')">
                                        <i class="fas fa-trash"></i>
                                    </button>
                                </div>
                            </div>
                            <p class="card-text mt-2">${escapeHtml(program.name)}</p>
                            <p class="card-text small text-muted">${escapeHtml(program.description) || 'No description available'}</p>
                            <hr>
                            <div class="d-flex justify-content-between">
                                <span><i class="fas fa-calendar-alt"></i> ${program.duration_years || 4} years</span>
                                <span class="text-primary">Click to manage curriculum →</span>
                            </div>
                        </div>
                    </div>
                </div>
            `;
        });
        
        html += `</div>`;
        
        // Add Program Modal HTML if not already in the page
        if (!document.getElementById('programModalContent')) {
            html += `
                <!-- Program Modal -->
                <div class="modal fade" id="programModal" tabindex="-1">
                    <div class="modal-dialog">
                        <div class="modal-content">
                            <div class="modal-header bg-primary text-white">
                                <h5 class="modal-title" id="programModalTitle">Add Program</h5>
                                <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>
                            </div>
                            <div class="modal-body">
                                <form id="programForm">
                                    <div class="mb-3">
                                        <label class="form-label">Program Code *</label>
                                        <input type="text" class="form-control" id="programCode" required>
                                    </div>
                                    <div class="mb-3">
                                        <label class="form-label">Program Name *</label>
                                        <input type="text" class="form-control" id="programName" required>
                                    </div>
                                    <div class="mb-3">
                                        <label class="form-label">College/Department</label>
                                        <input type="text" class="form-control" id="programCollege">
                                    </div>
                                    <div class="mb-3">
                                        <label class="form-label">Dean/Director</label>
                                        <input type="text" class="form-control" id="programDean">
                                    </div>
                                    <div class="mb-3">
                                        <label class="form-label">Duration (Years)</label>
                                        <input type="number" class="form-control" id="programDuration" value="4">
                                    </div>
                                    <div class="mb-3">
                                        <label class="form-label">Description</label>
                                        <textarea class="form-control" id="programDescription" rows="3"></textarea>
                                    </div>
                                    <input type="hidden" id="programEditId">
                                </form>
                            </div>
                            <div class="modal-footer">
                                <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Cancel</button>
                                <button type="button" class="btn btn-primary" onclick="saveProgram()">Save Program</button>
                            </div>
                        </div>
                    </div>
                </div>
            `;
        }
        
        contentArea.innerHTML = html;
        
    } catch (error) {
        contentArea.innerHTML = '<div class="alert alert-danger">Error loading programs</div>';
    }
}

// Load Years View
// Load Years View with Subject Management
function loadYears() {
    const contentArea = document.getElementById('contentArea');
    const years = [
        { level: 1, name: '1st Year', icon: 'fa-star', color: '#4f46e5' },
        { level: 2, name: '2nd Year', icon: 'fa-chart-line', color: '#10b981' },
        { level: 3, name: '3rd Year', icon: 'fa-microchip', color: '#f59e0b' },
        { level: 4, name: '4th Year', icon: 'fa-trophy', color: '#ef4444' }
    ];
    
    let html = `
    <!-- Management Header -->
    <div class="card mb-4">
        <div class="card-header bg-primary text-white">
            <div class="d-flex justify-content-between align-items-center">
                <h4 class="mb-0">
                    <i class="fas fa-graduation-cap"></i> 
                    ${escapeHtml(currentProgram.code)} - ${escapeHtml(currentProgram.name)}
                </h4>
                <div>
                    <button class="btn btn-success btn-sm me-2" onclick="showImportModal('subjects')">
                        <i class="fas fa-file-import"></i> Import Subjects
                    </button>
                    <button class="btn btn-light btn-sm me-2" onclick="openSubjectModal()">
                        <i class="fas fa-plus"></i> Add Subject
                    </button>
                    <button class="btn btn-outline-light btn-sm" onclick="navigateTo('programs')">
                        <i class="fas fa-arrow-left"></i> Back to Programs
                    </button>
                </div>
            </div>
        </div>
        <div class="card-body">
            <p class="text-muted mb-0">Select a year level to view and manage subjects.</p>
        </div>
    </div>
    <div class="row">
`;
    
    years.forEach(year => {
        html += `
            <div class="col-md-3 mb-4">
                <div class="card text-center year-card" style="cursor: pointer; background: linear-gradient(135deg, ${year.color} 0%, ${year.color}cc 100%); color: white;" onclick="navigateTo('subjects', '${currentProgram.id}', '${currentProgram.code}', '${currentProgram.name}', ${year.level})">
                    <div class="card-body">
                        <i class="fas ${year.icon} fa-3x mb-3"></i>
                        <h2>${year.name}</h2>
                        <p class="mb-0">Click to manage subjects</p>
                        <i class="fas fa-arrow-right mt-2"></i>
                    </div>
                </div>
            </div>
        `;
    });
    
    html += `</div>`;
    contentArea.innerHTML = html;
}

// Load Subjects View
// Load Subjects View with Subject Management
// Load Subjects View with Subject Management
async function loadSubjects() {
    const contentArea = document.getElementById('contentArea');
    contentArea.innerHTML = '<div class="text-center mt-5"><div class="spinner-border text-primary"></div><p class="mt-2">Loading subjects...</p></div>';
    
    try {
        // Fetch subjects for this program and year
        const response = await fetch(`/api/subjects?program_id=${currentProgram.id}&year_level=${currentYear}`);
        const subjects = await response.json();
        
        console.log('Loaded subjects:', subjects); // Debug - check what's returned
        
        const yearNames = {1: '1st', 2: '2nd', 3: '3rd', 4: '4th'};
        
        let html = `
            <!-- Management Header -->
            <div class="card mb-4">
                <div class="card-header bg-primary text-white">
                    <div class="d-flex justify-content-between align-items-center">
                        <h4 class="mb-0">
                            <i class="fas fa-book"></i> 
                            ${escapeHtml(currentProgram.code)} - ${yearNames[currentYear]} Year Subjects
                        </h4>
                        <div>
                            <button class="btn btn-success btn-sm me-2" onclick="showImportModal('subjects')">
                                <i class="fas fa-file-import"></i> Import Subjects
                            </button>
                            <button class="btn btn-light btn-sm me-2" onclick="openSubjectModal()">
                                <i class="fas fa-plus"></i> Add Subject
                            </button>
                            <button class="btn btn-outline-light btn-sm" onclick="navigateTo('years', '${currentProgram.id}', '${currentProgram.code}', '${currentProgram.name}')">
                                <i class="fas fa-arrow-left"></i> Back to Years
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        `;
        
        if (!subjects || subjects.length === 0) {
            html += `
                <div class="card">
                    <div class="card-body">
                        <div class="alert alert-info">
                            <i class="fas fa-info-circle me-2"></i>
                            No subjects found for ${yearNames[currentYear]} Year. Click "Add Subject" to create one.
                        </div>
                    </div>
                </div>
            `;
            contentArea.innerHTML = html;
            return;
        }
        
        html += `
            <div class="card">
                <div class="card-body">
                    <div class="table-responsive">
                        <table class="table table-hover">
                            <thead class="table-light">
                                <tr>
                                    <th>Code</th>
                                    <th>Subject Name</th>
                                    <th>Units</th>
                                    <th>Semester</th>
                                    <th>Type</th>
                                    <th>Actions</th>
                                 </thead>
                                <tbody>
        `;
        
        subjects.forEach(subject => {
            html += `
                 <tr>
                    <td><strong>${escapeHtml(subject.code)}</strong></td>
                    <td>${escapeHtml(subject.name)}</td>
                    <td>${subject.units}</td>
                    <td>${subject.semester === 1 ? '1st Sem' : '2nd Sem'}</td>
                    <td>${subject.is_elective ? '<span class="badge bg-warning">Elective</span>' : '<span class="badge bg-primary">Core</span>'}</td>
                    <td>
                        <button class="btn btn-sm btn-outline-primary me-1" onclick="editSubject('${subject.id}')">
                            <i class="fas fa-edit"></i> Edit
                        </button>
                        <button class="btn btn-sm btn-outline-danger" onclick="deleteSubject('${subject.id}')">
                            <i class="fas fa-trash"></i> Delete
                        </button>
                    </td>
                </tr>
            `;
        });
        
        html += `
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            `;
        
        contentArea.innerHTML = html;
        
    } catch (error) {
        console.error('Error loading subjects:', error);
        contentArea.innerHTML = '<div class="alert alert-danger">Error loading subjects</div>';
    }
}

// Show subject details modal
async function showSubjectDetails(subjectId) {
    try {
        const response = await fetch(`/api/subjects/${subjectId}`);
        const subject = await response.json();
        
        const modalBody = document.getElementById('subjectModalBody');
        modalBody.innerHTML = `
            <h4>${escapeHtml(subject.code)} - ${escapeHtml(subject.name)}</h4>
            <hr>
            <p><strong>Description:</strong> ${escapeHtml(subject.description) || 'No description available'}</p>
            <p><strong>Units:</strong> ${subject.units}</p>
            <p><strong>Year Level:</strong> ${subject.year_level}${getOrdinal(subject.year_level)} Year</p>
            <p><strong>Semester:</strong> ${subject.semester === 1 ? '1st Semester' : '2nd Semester'}</p>
            <p><strong>Type:</strong> ${subject.is_elective ? 'Elective' : 'Core Subject'}</p>
            <p><strong>Program:</strong> ${escapeHtml(subject.program_code)} - ${escapeHtml(subject.program_name)}</p>
        `;
        
        new bootstrap.Modal(document.getElementById('subjectModal')).show();
    } catch (error) {
        alert('Error loading subject details');
    }
}

function getOrdinal(n) {
    const s = ['th', 'st', 'nd', 'rd'];
    const v = n % 100;
    return s[(v - 20) % 10] || s[v] || s[0];
}

function escapeHtml(text) {
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// Login/Logout handlers
document.getElementById('loginForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const username = document.getElementById('username').value;
    const password = document.getElementById('password').value;
    
    try {
        const result = await API.login(username, password);
        if (result.success) {
            document.getElementById('loginScreen').style.display = 'none';
            document.getElementById('appContainer').style.display = 'block';
            loadDashboard();
        } else {
            const errorDiv = document.getElementById('loginError');
            errorDiv.textContent = result.message;
            errorDiv.classList.remove('d-none');
        }
    } catch (error) {
        const errorDiv = document.getElementById('loginError');
        errorDiv.textContent = 'Login failed. Please try again.';
        errorDiv.classList.remove('d-none');
    }
});

document.getElementById('logoutBtn')?.addEventListener('click', async () => {
    await API.logout();
    document.getElementById('loginScreen').style.display = 'flex';
    document.getElementById('appContainer').style.display = 'none';
    document.getElementById('loginForm').reset();
});

// Check auth on load
document.addEventListener('DOMContentLoaded', async () => {
    try {
        const response = await fetch('/api/auth/check');
        const data = await response.json();
        if (data.authenticated) {
            document.getElementById('loginScreen').style.display = 'none';
            document.getElementById('appContainer').style.display = 'block';
            loadDashboard();
        }
    } catch (error) {
        console.error('Auth check failed:', error);
    }
});


// Enrollment Functions
let currentStudent = null;
let currentTerm = null;
let availableSubjects = [];
let enrolledSubjects = [];

async function loadEnrollmentData() {
    try {
        const students = await API.getStudents();
        const terms = await fetch('/api/terms').then(r => r.json());
        
        const studentSelect = document.getElementById('enrollmentStudentSelect');
        const termSelect = document.getElementById('enrollmentTermSelect');
        
        if (studentSelect) {
            studentSelect.innerHTML = '<option value="">Choose a student...</option>' + 
                students.map(s => `<option value="${s.id}">${s.name} (${s.id}) - ${s.program_code || 'No Program'}</option>`).join('');
        }
        
        if (termSelect) {
            const activeTerm = terms.find(t => t.is_active);
            termSelect.innerHTML = terms.map(t => `<option value="${t.id}" ${activeTerm && t.id === activeTerm.id ? 'selected' : ''}>${t.name} ${t.year} ${t.is_active ? '(Active)' : ''}</option>`).join('');
        }
    } catch (error) {
        console.error('Error loading enrollment data:', error);
    }
}

async function loadStudentEnrollments() {
    const studentId = document.getElementById('enrollmentStudentSelect').value;
    const termId = document.getElementById('enrollmentTermSelect').value;
    
    if (!studentId || !termId) {
        document.getElementById('enrollmentSection').style.display = 'none';
        return;
    }
    
    currentStudent = studentId;
    currentTerm = termId;
    
    // Get student info
    const students = await API.getStudents();
    const student = students.find(s => s.id === studentId);
    
    document.getElementById('studentInfoDisplay').textContent = `${student.name} (${student.id})`;
    document.getElementById('studentProgramDisplay').textContent = student.program_code || 'Not assigned';
    document.getElementById('studentYearDisplay').textContent = student.year_level || 'Not assigned';
    
    document.getElementById('enrollmentSection').style.display = 'block';
    
    await refreshEnrollmentData();
}

async function refreshEnrollmentData() {
    if (!currentStudent || !currentTerm) return;
    
    // Load available subjects
    const response = await fetch(`/api/enrollments/available-subjects?student_id=${currentStudent}&term_id=${currentTerm}`);
    availableSubjects = await response.json();
    
    // Load enrolled subjects
    const enrolledResponse = await fetch(`/api/enrollments/student/${currentStudent}?term_id=${currentTerm}`);
    enrolledSubjects = await enrolledResponse.json();
    
    const showAllYears = document.getElementById('showAllYearsCheckbox').checked;
    const yearFilter = document.getElementById('subjectYearFilter').value;
    
    // Filter available subjects
    let filtered = availableSubjects;
    if (!showAllYears) {
        // Get student's year
        const students = await API.getStudents();
        const student = students.find(s => s.id === currentStudent);
        const yearMap = {"1st Year": 1, "2nd Year": 2, "3rd Year": 3, "4th Year": 4};
        const studentYear = yearMap[student.year_level] || 1;
        filtered = filtered.filter(s => s.year_level === studentYear);
    }
    
    if (yearFilter !== 'all') {
        filtered = filtered.filter(s => s.year_level == yearFilter);
    }
    
    // Display available subjects
    const availableBody = document.getElementById('availableSubjectsBody');
    if (filtered.length === 0) {
        availableBody.innerHTML = '<tr><td colspan="7" class="text-center">No available subjects</td></tr>';
    } else {
        availableBody.innerHTML = filtered.map(s => `
            <tr>
                <td><strong>${escapeHtml(s.code)}</strong></td>
                <td>${escapeHtml(s.name)}</td>
                <td>${s.year_level}${getOrdinal(s.year_level)} Year</td>
                <td>${s.semester === 1 ? '1st Sem' : '2nd Sem'}</td>
                <td>${s.units}</td>
                <td>
                    ${s.is_enrolled ? '<span class="badge bg-secondary">Already Enrolled</span>' : 
                      s.is_regular_year ? '<span class="badge bg-success">Regular</span>' : 
                      '<span class="badge bg-warning">Irregular</span>'}
                </td>
                <td>
                    ${!s.is_enrolled ? 
                        `<button class="btn btn-sm btn-primary" onclick="enrollStudent('${s.id}')">
                            <i class="fas fa-plus"></i> Enroll
                        </button>` : 
                        '<span class="text-muted">Enrolled</span>'}
                </td>
            </tr>
        `).join('');
    }
    
    // Display enrolled subjects
    const enrolledBody = document.getElementById('enrolledSubjectsBody');
    if (enrolledSubjects.length === 0) {
        enrolledBody.innerHTML = '<tr><td colspan="7" class="text-center">No enrolled subjects</td></tr>';
    } else {
        enrolledBody.innerHTML = enrolledSubjects.map(e => `
            <tr>
                <td><strong>${escapeHtml(e.subject_code)}</strong></td>
                <td>${escapeHtml(e.subject_name)}</td>
                <td>${e.year_level}${getOrdinal(e.year_level)} Year</td>
                <td>${e.semester === 1 ? '1st Sem' : '2nd Sem'}</td>
                <td>${e.units}</td>
                <td><span class="badge bg-success">${e.status}</span></td>
                <td>
                    <button class="btn btn-sm btn-danger" onclick="dropEnrollment(${e.id})">
                        <i class="fas fa-times"></i> Drop
                    </button>
                </td>
            </tr>
        `).join('');
    }
}

async function enrollStudent(subjectId) {
    if (!confirm('Enroll student in this subject?')) return;
    
    try {
        const response = await fetch('/api/enrollments', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                student_id: currentStudent,
                subject_id: subjectId,
                term_id: currentTerm
            })
        });
        
        const result = await response.json();
        if (result.success) {
            await refreshEnrollmentData();
            alert('Student enrolled successfully!');
        } else {
            alert(result.error || 'Enrollment failed');
        }
    } catch (error) {
        alert('Error enrolling student');
    }
}

async function dropEnrollment(enrollmentId) {
    if (!confirm('Drop this enrollment? This action cannot be undone.')) return;
    
    try {
        const response = await fetch(`/api/enrollments/${enrollmentId}`, {
            method: 'DELETE'
        });
        
        const result = await response.json();
        if (result.success) {
            await refreshEnrollmentData();
            alert('Enrollment dropped successfully!');
        } else {
            alert(result.error || 'Failed to drop enrollment');
        }
    } catch (error) {
        alert('Error dropping enrollment');
    }
}

function downloadEnrollmentSample() {
    window.location.href = '/api/enrollments/sample';
}

// Event listeners for enrollment
document.getElementById('enrollmentStudentSelect')?.addEventListener('change', loadStudentEnrollments);
document.getElementById('enrollmentTermSelect')?.addEventListener('change', loadStudentEnrollments);
document.getElementById('showAllYearsCheckbox')?.addEventListener('change', refreshEnrollmentData);
document.getElementById('subjectYearFilter')?.addEventListener('change', refreshEnrollmentData);

function showImportModal(type) {
    currentImportType = type;
    const modalTitle = document.getElementById('importModalTitle');
    const requirements = document.getElementById('importRequirements');
    
    const requirementsMap = {
        'programs': {
            title: 'Import Programs',
            columns: ['code*', 'name*', 'college', 'dean', 'description', 'duration_years']
        },
        'subjects': {
            title: 'Import Subjects',
            columns: ['program_code*', 'code*', 'name*', 'year_level*', 'semester', 'units', 'description', 'is_elective']
        },
        'students': {
            title: 'Import Students',
            columns: ['id*', 'name*', 'email', 'phone', 'program_code', 'year_level', 'address']
        },
        'enrollments': {
            title: 'Import Enrollments',
            columns: ['student_id*', 'subject_code*', 'notes']
        }
    };
    
    const info = requirementsMap[type];
    if (info) {
        modalTitle.textContent = info.title;
        requirements.innerHTML = `
            <li class="fw-bold">Required columns (*):</li>
            ${info.columns.map(col => `<li>${col}</li>`).join('')}
            <li class="mt-2 text-muted">Supports CSV, Excel (.xlsx, .xls) files</li>
        `;
    }
    
    // Clear previous file and results
    document.getElementById('importFile').value = '';
    document.getElementById('importResult').style.display = 'none';
    document.getElementById('importResult').innerHTML = '';
    document.getElementById('importProgress').style.display = 'none';
    
    // Set download button handler
    document.getElementById('downloadSampleBtn').onclick = () => downloadSample(type);
    
    // Show modal
    const modal = new bootstrap.Modal(document.getElementById('importModal'));
    modal.show();
}

// Sidebar navigation handlers
function setupSidebarNavigation() {
    const sidebarLinks = document.querySelectorAll('#sidebarNav .nav-link');
    
    sidebarLinks.forEach(link => {
        link.addEventListener('click', function(e) {
            e.preventDefault();
            const tab = this.getAttribute('data-tab');
            
            // Update active state
            sidebarLinks.forEach(l => l.classList.remove('active'));
            this.classList.add('active');
            
            // Navigate
            if (tab === 'dashboard') {
                navigateTo('dashboard');
            } else if (tab === 'programs') {
                navigateTo('programs');
            } else if (tab === 'students') {
                navigateTo('students');
            } else if (tab === 'enrollments') {
                navigateTo('enrollments');
            }
        });
    });
}

// Call this after the app loads
document.addEventListener('DOMContentLoaded', async () => {
    setupSidebarNavigation();
    
    try {
        const response = await fetch('/api/auth/check');
        const data = await response.json();
        if (data.authenticated) {
            document.getElementById('loginScreen').style.display = 'none';
            document.getElementById('appContainer').style.display = 'block';
            navigateTo('dashboard');
        }
    } catch (error) {
        console.error('Auth check failed:', error);
    }
});


// Load Students View
// Load Students View with Filter and Search - FIXED VERSION
let currentStudentFilter = {
    search: '',
    program_id: '',
    year_level: ''
};

// Store debounce timer
let searchDebounceTimer = null;

// Load Students View with Import Button
async function loadStudents() {
    const contentArea = document.getElementById('contentArea');
    contentArea.innerHTML = '<div class="text-center mt-5"><div class="spinner-border text-primary"></div><p class="mt-2">Loading students...</p></div>';
    
    try {
        const students = await API.getStudents();
        const programs = await API.getPrograms();
        
        // Apply filters
        let filteredStudents = [...students];
        
        // Search filter
        if (currentStudentFilter.search) {
            const searchTerm = currentStudentFilter.search.toLowerCase();
            filteredStudents = filteredStudents.filter(s => 
                s.id.toLowerCase().includes(searchTerm) ||
                s.name.toLowerCase().includes(searchTerm) ||
                (s.email && s.email.toLowerCase().includes(searchTerm)) ||
                (s.program_code && s.program_code.toLowerCase().includes(searchTerm))
            );
        }
        
        // Program filter
        if (currentStudentFilter.program_id) {
            filteredStudents = filteredStudents.filter(s => s.program_id === currentStudentFilter.program_id);
        }
        
        // Year level filter
        if (currentStudentFilter.year_level) {
            filteredStudents = filteredStudents.filter(s => s.year_level === currentStudentFilter.year_level);
        }
        
        const totalStudents = students.length;
        const filteredCount = filteredStudents.length;
        
        let html = `
            <!-- Statistics Cards -->
            <div class="row mb-4">
                <div class="col-md-4">
                    <div class="card text-white bg-primary stat-card">
                        <div class="card-body">
                            <h5 class="card-title">Total Students</h5>
                            <h2 class="display-4">${totalStudents}</h2>
                            <i class="fas fa-users fa-2x"></i>
                        </div>
                    </div>
                </div>
                <div class="col-md-4">
                    <div class="card text-white bg-info stat-card">
                        <div class="card-body">
                            <h5 class="card-title">Filtered Students</h5>
                            <h2 class="display-4">${filteredCount}</h2>
                            <i class="fas fa-filter fa-2x"></i>
                        </div>
                    </div>
                </div>
                <div class="col-md-4">
                    <div class="card text-white bg-success stat-card">
                        <div class="card-body">
                            <h5 class="card-title">Programs</h5>
                            <h2 class="display-4">${programs.length}</h2>
                            <i class="fas fa-graduation-cap fa-2x"></i>
                        </div>
                    </div>
                </div>
            </div>
            
            <!-- Filter Card -->
            <div class="card mb-4" id="filterCard">
                <div class="card-header bg-primary text-white">
                    <h5 class="mb-0"><i class="fas fa-filter"></i> Filter & Search Students</h5>
                </div>
                <div class="card-body">
                    <div class="row">
                        <div class="col-md-4 mb-3">
                            <label class="form-label">Search</label>
                            <div class="input-group">
                                <span class="input-group-text"><i class="fas fa-search"></i></span>
                                <input type="text" class="form-control" id="searchStudentInput" 
                                       placeholder="Search by ID, Name, Email, or Program..." 
                                       value="${escapeHtml(currentStudentFilter.search)}">
                            </div>
                            <small class="text-muted">Search across all student fields</small>
                        </div>
                        
                        <div class="col-md-3 mb-3">
                            <label class="form-label">Filter by Program</label>
                            <select class="form-select" id="filterProgramSelect">
                                <option value="">All Programs</option>
                                ${programs.map(p => `<option value="${p.id}" ${currentStudentFilter.program_id === p.id ? 'selected' : ''}>${p.code} - ${p.name}</option>`).join('')}
                            </select>
                        </div>
                        
                        <div class="col-md-3 mb-3">
                            <label class="form-label">Filter by Year Level</label>
                            <select class="form-select" id="filterYearSelect">
                                <option value="">All Years</option>
                                <option value="1st Year" ${currentStudentFilter.year_level === '1st Year' ? 'selected' : ''}>1st Year</option>
                                <option value="2nd Year" ${currentStudentFilter.year_level === '2nd Year' ? 'selected' : ''}>2nd Year</option>
                                <option value="3rd Year" ${currentStudentFilter.year_level === '3rd Year' ? 'selected' : ''}>3rd Year</option>
                                <option value="4th Year" ${currentStudentFilter.year_level === '4th Year' ? 'selected' : ''}>4th Year</option>
                            </select>
                        </div>
                        
                        <div class="col-md-2 mb-3 d-flex align-items-end">
                            <div class="w-100">
                                <button class="btn btn-primary w-100" onclick="clearFilters()">
                                    <i class="fas fa-times"></i> Clear Filters
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
            
            <!-- Students Table -->
            <div class="card">
                <div class="card-header bg-primary text-white d-flex justify-content-between align-items-center">
                    <h5 class="mb-0"><i class="fas fa-users"></i> Student List</h5>
                    <div>
                        <button class="btn btn-success btn-sm me-2" onclick="showImportModal('students')">
                            <i class="fas fa-file-import"></i> Import CSV
                        </button>
                        <button class="btn btn-light btn-sm" onclick="openStudentModal()">
                            <i class="fas fa-plus"></i> Add Student
                        </button>
                    </div>
                </div>
                <div class="card-body">
                    ${filteredCount === 0 ? `
                        <div class="alert alert-info">
                            <i class="fas fa-info-circle me-2"></i>
                            No students found. Click "Import CSV" to import students or "Add Student" to add one manually.
                        </div>
                    ` : `
                        <div class="table-responsive">
                            <table class="table table-hover">
                                <thead class="table-light">
                                    <tr>
                                        <th style="cursor: pointer;" onclick="sortStudents('id')">ID <i class="fas fa-sort"></i></th>
                                        <th style="cursor: pointer;" onclick="sortStudents('name')">Name <i class="fas fa-sort"></i></th>
                                        <th>Email</th>
                                        <th>Phone</th>
                                        <th style="cursor: pointer;" onclick="sortStudents('program')">Program <i class="fas fa-sort"></i></th>
                                        <th style="cursor: pointer;" onclick="sortStudents('year')">Year Level <i class="fas fa-sort"></i></th>
                                        <th>Actions</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    ${
                                        filteredStudents.map(s => `
                                            <tr>
                                                <td><strong>${escapeHtml(s.id)}</strong></td>
                                                <td>${escapeHtml(s.name)}</td>
                                                <td>${escapeHtml(s.email || '-')}</td>
                                                <td>${escapeHtml(s.phone || '-')}</td>
                                                <td><span class="badge bg-primary">${escapeHtml(s.program_code || 'No Program')}</span></td>
                                                <td><span class="badge bg-secondary">${escapeHtml(s.year_level || '-')}</span></td>
                                                <td>
                                                    <button class="btn btn-sm btn-outline-primary me-1" onclick="editStudent('${s.id}')">
                                                        <i class="fas fa-edit"></i> Edit
                                                    </button>
                                                    <button class="btn btn-sm btn-outline-danger me-1" onclick="deleteStudent('${s.id}')">
                                                        <i class="fas fa-trash"></i> Delete
                                                    </button>
                                                    <button class="btn btn-sm btn-outline-info" onclick="viewStudentEnrollments('${s.id}')">
                                                        <i class="fas fa-book"></i> Enrollments
                                                    </button>
                                                </td>
                                            </tr>
                                        `).join('')
                                    }
                                </tbody>
                            </table>
                        </div>
                        <div class="mt-3 text-end">
                            <button class="btn btn-outline-success btn-sm" onclick="exportStudentsToCSV()">
                                <i class="fas fa-download"></i> Export to CSV
                            </button>
                        </div>
                    `}
                </div>
            </div>
        `;
        
        contentArea.innerHTML = html;
        
        // Attach event listeners
        const searchInput = document.getElementById('searchStudentInput');
        const programSelect = document.getElementById('filterProgramSelect');
        const yearSelect = document.getElementById('filterYearSelect');
        
        if (searchInput) {
            searchInput.addEventListener('input', function(e) {
                if (window.searchDebounce) clearTimeout(window.searchDebounce);
                window.searchDebounce = setTimeout(() => {
                    currentStudentFilter.search = e.target.value;
                    loadStudents();
                }, 300);
            });
        }
        
        if (programSelect) {
            programSelect.addEventListener('change', function(e) {
                currentStudentFilter.program_id = e.target.value;
                loadStudents();
            });
        }
        
        if (yearSelect) {
            yearSelect.addEventListener('change', function(e) {
                currentStudentFilter.year_level = e.target.value;
                loadStudents();
            });
        }
        
    } catch (error) {
        console.error('Error loading students:', error);
        contentArea.innerHTML = '<div class="alert alert-danger">Error loading students</div>';
    }
}

// Function to update only the results table (not the entire filter UI)
async function updateStudentResults() {
    const tableContainer = document.getElementById('studentsTableContainer');
    if (!tableContainer) return;
    
    // Show loading indicator
    tableContainer.innerHTML = '<div class="text-center py-5"><div class="spinner-border text-primary"></div><p class="mt-2">Updating results...</p></div>';
    
    try {
        const students = await API.getStudents();
        const programs = await API.getPrograms();
        
        // Apply filters
        let filteredStudents = [...students];
        
        // Search filter
        if (currentStudentFilter.search) {
            const searchTerm = currentStudentFilter.search.toLowerCase();
            filteredStudents = filteredStudents.filter(s => 
                s.id.toLowerCase().includes(searchTerm) ||
                s.name.toLowerCase().includes(searchTerm) ||
                (s.email && s.email.toLowerCase().includes(searchTerm)) ||
                (s.program_code && s.program_code.toLowerCase().includes(searchTerm))
            );
        }
        
        // Program filter
        if (currentStudentFilter.program_id) {
            filteredStudents = filteredStudents.filter(s => s.program_id === currentStudentFilter.program_id);
        }
        
        // Year level filter
        if (currentStudentFilter.year_level) {
            filteredStudents = filteredStudents.filter(s => s.year_level === currentStudentFilter.year_level);
        }
        
        const filteredCount = filteredStudents.length;
        
        let html = '';
        
        if (filteredCount === 0) {
            html = `
                <div class="card">
                    <div class="card-body">
                        <div class="alert alert-info">
                            <i class="fas fa-info-circle me-2"></i>
                            No students found matching your filters. Try adjusting your search criteria.
                        </div>
                    </div>
                </div>
            `;
        } else {
            html = `
                <div class="card">
                    <div class="card-header bg-primary text-white d-flex justify-content-between align-items-center">
                        <h5 class="mb-0"><i class="fas fa-users"></i> Student List (${filteredCount} students)</h5>
                        <div>
                            <button class="btn btn-success btn-sm me-2" onclick="showImportModal('students')">
                                <i class="fas fa-file-import"></i> Import CSV
                            </button>
                            <button class="btn btn-light btn-sm" onclick="openStudentModal()">
                                <i class="fas fa-plus"></i> Add Student
                            </button>
                        </div>
                    </div>
                    <div class="card-body">
                        <div class="table-responsive">
                            <table class="table table-hover">
                                <thead class="table-light">
                                    <tr>
                                        <th style="cursor: pointer;" onclick="sortStudents('id')">
                                            ID <i class="fas fa-sort"></i>
                                        </th>
                                        <th style="cursor: pointer;" onclick="sortStudents('name')">
                                            Name <i class="fas fa-sort"></i>
                                        </th>
                                        <th>Email</th>
                                        <th>Phone</th>
                                        <th style="cursor: pointer;" onclick="sortStudents('program')">
                                            Program <i class="fas fa-sort"></i>
                                        </th>
                                        <th style="cursor: pointer;" onclick="sortStudents('year')">
                                            Year Level <i class="fas fa-sort"></i>
                                        </th>
                                        <th>Actions</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    ${filteredStudents.map(s => `
                                        <tr>
                                            <td><strong>${escapeHtml(s.id)}</strong></td>
                                            <td>${escapeHtml(s.name)}</td>
                                            <td>${escapeHtml(s.email || '-')}</td>
                                            <td>${escapeHtml(s.phone || '-')}</td>
                                            <td><span class="badge bg-primary">${escapeHtml(s.program_code || 'No Program')}</span></td>
                                            <td><span class="badge bg-secondary">${escapeHtml(s.year_level || '-')}</span></td>
                                            <td>
                                                <button class="btn btn-sm btn-outline-primary me-1" onclick="editStudent('${s.id}')">
                                                    <i class="fas fa-edit"></i>
                                                </button>
                                                <button class="btn btn-sm btn-outline-danger me-1" onclick="deleteStudent('${s.id}')">
                                                    <i class="fas fa-trash"></i>
                                                </button>
                                                <button class="btn btn-sm btn-outline-info" onclick="viewStudentEnrollments('${s.id}')">
                                                    <i class="fas fa-book"></i>
                                                </button>
                                            </td>
                                        </tr>
                                    `).join('')}
                                </tbody>
                            </table>
                        </div>
                        
                        <div class="mt-3 text-end">
                            <button class="btn btn-outline-success btn-sm" onclick="exportStudentsToCSV()">
                                <i class="fas fa-download"></i> Export to CSV
                            </button>
                        </div>
                    </div>
                </div>
            `;
        }
        
        tableContainer.innerHTML = html;
        
        // Update statistics cards without reloading the whole page
        updateStatisticsCards(students.length, filteredCount, programs.length);
        
    } catch (error) {
        console.error('Error updating results:', error);
        tableContainer.innerHTML = '<div class="alert alert-danger">Error updating results</div>';
    }
}

// Update statistics cards separately
function updateStatisticsCards(totalStudents, filteredCount, totalPrograms) {
    const statsCards = document.querySelector('.row.mb-4');
    if (statsCards) {
        statsCards.innerHTML = `
            <div class="col-md-4">
                <div class="card text-white bg-primary">
                    <div class="card-body">
                        <h5 class="card-title">Total Students</h5>
                        <h2 class="display-4">${totalStudents}</h2>
                        <i class="fas fa-users fa-2x"></i>
                    </div>
                </div>
            </div>
            <div class="col-md-4">
                <div class="card text-white bg-info">
                    <div class="card-body">
                        <h5 class="card-title">Filtered Students</h5>
                        <h2 class="display-4">${filteredCount}</h2>
                        <i class="fas fa-filter fa-2x"></i>
                    </div>
                </div>
            </div>
            <div class="col-md-4">
                <div class="card text-white bg-success">
                    <div class="card-body">
                        <h5 class="card-title">Programs</h5>
                        <h2 class="display-4">${totalPrograms}</h2>
                        <i class="fas fa-graduation-cap fa-2x"></i>
                    </div>
                </div>
            </div>
        `;
    }
}

// Sort function for students
let currentSortField = 'name';
let currentSortDirection = 'asc';

function sortStudents(field) {
    // Toggle direction if same field
    if (currentSortField === field) {
        currentSortDirection = currentSortDirection === 'asc' ? 'desc' : 'asc';
    } else {
        currentSortField = field;
        currentSortDirection = 'asc';
    }
    
    // Get the table body
    const tbody = document.querySelector('#studentsTableContainer tbody');
    if (!tbody) return;
    
    const rows = Array.from(tbody.querySelectorAll('tr'));
    
    rows.sort((a, b) => {
        let aVal, bVal;
        
        switch(field) {
            case 'id':
                aVal = a.cells[0].innerText;
                bVal = b.cells[0].innerText;
                break;
            case 'name':
                aVal = a.cells[1].innerText;
                bVal = b.cells[1].innerText;
                break;
            case 'program':
                aVal = a.cells[4].innerText;
                bVal = b.cells[4].innerText;
                break;
            case 'year':
                aVal = a.cells[5].innerText;
                bVal = b.cells[5].innerText;
                break;
            default:
                return 0;
        }
        
        // Handle numeric comparison for ID
        if (field === 'id') {
            const aNum = parseInt(aVal) || 0;
            const bNum = parseInt(bVal) || 0;
            return currentSortDirection === 'asc' ? aNum - bNum : bNum - aNum;
        }
        
        // String comparison
        const comparison = aVal.localeCompare(bVal);
        return currentSortDirection === 'asc' ? comparison : -comparison;
    });
    
    // Reorder the rows
    rows.forEach(row => tbody.appendChild(row));
    
    // Update sort icons
    updateSortIcons(field);
}

function updateSortIcons(activeField) {
    const headers = document.querySelectorAll('#studentsTableContainer th');
    headers.forEach(header => {
        const icon = header.querySelector('i');
        if (icon) {
            icon.className = 'fas fa-sort';
        }
    });
    
    // Find the active header and update its icon
    const activeHeader = Array.from(headers).find(h => 
        h.innerText.toLowerCase().includes(activeField)
    );
    
    if (activeHeader) {
        const icon = activeHeader.querySelector('i');
        if (icon) {
            icon.className = currentSortDirection === 'asc' ? 'fas fa-sort-up' : 'fas fa-sort-down';
        }
    }
}

// Clear all filters
function clearFilters() {
    currentStudentFilter = {
        search: '',
        program_id: '',
        year_level: ''
    };
    
    // Clear input values without reloading the page
    const searchInput = document.getElementById('searchStudentInput');
    const programSelect = document.getElementById('filterProgramSelect');
    const yearSelect = document.getElementById('filterYearSelect');
    
    if (searchInput) searchInput.value = '';
    if (programSelect) programSelect.value = '';
    if (yearSelect) yearSelect.value = '';
    
    updateStudentResults();
}

// Load Enrollments View
async function loadEnrollments() {
    const contentArea = document.getElementById('contentArea');
    
    let html = `
        <div class="card">
            <div class="card-header bg-primary text-white">
                <h4 class="mb-0"><i class="fas fa-user-graduate"></i> Student Enrollment</h4>
            </div>
            <div class="card-body">
                <!-- Import Section -->
                <div class="row mb-4">
                    <div class="col-md-12">
                        <div class="card border-success">
                            <div class="card-header bg-success text-white">
                                <h5 class="mb-0"><i class="fas fa-file-import"></i> Bulk Import Enrollment</h5>
                            </div>
                            <div class="card-body">
                                <p>Import a CSV file with student enrollments. The system will automatically enroll students based on:</p>
                                <ul>
                                    <li><strong>Specific subjects</strong> - If subject_code is provided</li>
                                    <li><strong>Program + Year</strong> - Enrolls in all subjects for that program and year</li>
                                    <li><strong>Auto-detect</strong> - Uses student's current program and year level</li>
                                </ul>
                                <div>
                                    <button class="btn btn-success" onclick="showImportModal('enrollments')">
                                        <i class="fas fa-file-import me-2"></i>Import Enrollment CSV
                                    </button>
                                    <button class="btn btn-outline-success ms-2" onclick="downloadEnrollmentSample()">
                                        <i class="fas fa-download me-2"></i>Download Sample
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
                
                <!-- Manual Enrollment Section -->
                <div class="row">
                    <div class="col-md-12">
                        <div class="card border-primary">
                            <div class="card-header bg-primary text-white">
                                <h5 class="mb-0"><i class="fas fa-user-plus"></i> Manual Enrollment</h5>
                            </div>
                            <div class="card-body">
                                <div class="row mb-3">
                                    <div class="col-md-6">
                                        <label class="form-label">Select Student</label>
                                        <select class="form-select" id="enrollmentStudentSelect">
                                            <option value="">Choose a student...</option>
                                        </select>
                                    </div>
                                    <div class="col-md-6">
                                        <label class="form-label">Select Academic Term</label>
                                        <select class="form-select" id="enrollmentTermSelect">
                                            <option value="">Choose term...</option>
                                        </select>
                                    </div>
                                </div>
                                
                                <div id="enrollmentSection" style="display: none;">
                                    <div class="alert alert-info">
                                        <i class="fas fa-info-circle me-2"></i>
                                        <strong>Student:</strong> <span id="studentInfoDisplay"></span>
                                        <span class="ms-3"><strong>Program:</strong> <span id="studentProgramDisplay"></span></span>
                                        <span class="ms-3"><strong>Year Level:</strong> <span id="studentYearDisplay"></span></span>
                                    </div>
                                    
                                    <div class="row mb-3">
                                        <div class="col-md-6">
                                            <label class="form-label">Filter by Year Level</label>
                                            <select class="form-select" id="subjectYearFilter">
                                                <option value="all">All Years</option>
                                                <option value="1">1st Year</option>
                                                <option value="2">2nd Year</option>
                                                <option value="3">3rd Year</option>
                                                <option value="4">4th Year</option>
                                            </select>
                                        </div>
                                        <div class="col-md-6">
                                            <div class="form-check">
                                                <input class="form-check-input" type="checkbox" id="showAllYearsCheckbox">
                                                <label class="form-check-label">
                                                    Allow enrollment in subjects from any year (for irregular students)
                                                </label>
                                            </div>
                                        </div>
                                    </div>
                                    
                                    <h5 class="mb-3">Available Subjects</h5>
                                    <div class="table-container mb-4">
                                        <table class="table table-hover">
                                            <thead class="table-light">
                                                <tr><th>Code</th><th>Subject Name</th><th>Year</th><th>Semester</th><th>Units</th><th>Status</th><th>Action</th></tr>
                                            </thead>
                                            <tbody id="availableSubjectsBody"></tbody>
                                        </table>
                                    </div>
                                    
                                    <h5 class="mb-3">Currently Enrolled Subjects</h5>
                                    <div class="table-container">
                                        <table class="table table-hover">
                                            <thead class="table-light">
                                                <tr><th>Code</th><th>Subject Name</th><th>Year</th><th>Semester</th><th>Units</th><th>Status</th><th>Action</th></tr>
                                            </thead>
                                            <tbody id="enrolledSubjectsBody"></tbody>
                                        </table>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    `;
    
    contentArea.innerHTML = html;
    
    // Load data for dropdowns
    await loadEnrollmentData();
}


// Global variable to track current import type
let currentImportType = '';

// Show Import Modal
function showImportModal(type) {
    currentImportType = type;
    const modalTitle = document.getElementById('importModalTitle');
    const requirements = document.getElementById('importRequirements');
    
    const requirementsMap = {
        'programs': {
            title: 'Import Programs',
            columns: ['code*', 'name*', 'college', 'dean', 'description']
        },
        'subjects': {
            title: 'Import Subjects',
            columns: ['program_code*', 'code*', 'name*', 'year_level*', 'semester', 'units', 'description']
        },
        'students': {
            title: 'Import Students',
            columns: ['id*', 'name*', 'email', 'phone', 'program_code', 'year_level', 'address']
        },
        'enrollments': {
            title: 'Import Enrollments',
            columns: ['student_id*', 'program_code', 'year_level', 'subject_code', 'notes'],
            description: 'Enroll students based on program/year or specific subjects'
        }
    };
    
    const info = requirementsMap[type];
    if (info) {
        modalTitle.textContent = info.title;
        requirements.innerHTML = `
            <li class="fw-bold">Required columns (*):</li>
            ${info.columns.map(col => `<li>${col}</li>`).join('')}
            <li class="mt-2 text-muted">${info.description || 'Supports CSV, Excel (.xlsx, .xls) files'}</li>
            ${type === 'enrollments' ? `
                <li class="mt-2"><strong>How it works:</strong></li>
                <li>• If <strong>subject_code</strong> is provided: enrolls in that specific subject</li>
                <li>• If <strong>program_code + year_level</strong> are provided: enrolls in all subjects for that program and year</li>
                <li>• If neither: enrolls in all subjects for student's current program and year level</li>
            ` : ''}
        `;
    }
    
    // Clear previous file and results
    document.getElementById('importFile').value = '';
    document.getElementById('importResult').style.display = 'none';
    document.getElementById('importResult').innerHTML = '';
    document.getElementById('importProgress').style.display = 'none';
    
    // Set download button handler
    document.getElementById('downloadSampleBtn').onclick = () => downloadSample(type);
    
    // Show modal
    const modal = new bootstrap.Modal(document.getElementById('importModal'));
    modal.show();
}

// Download sample CSV
function downloadSample(type) {
    let url = '';
    if (type === 'programs') url = '/api/import/sample/programs';
    else if (type === 'subjects') url = '/api/import/sample/subjects';
    else if (type === 'students') url = '/api/import/sample/students';
    else if (type === 'enrollments') url = '/api/enrollments/sample';
    
    if (url) {
        window.location.href = url;
    }
}

// Import Data function
async function importData() {
    const fileInput = document.getElementById('importFile');
    const file = fileInput.files[0];
    
    if (!file) {
        alert('Please select a file to import');
        return;
    }
    
    const formData = new FormData();
    formData.append('file', file);
    
    // Show progress
    document.getElementById('importProgress').style.display = 'block';
    document.getElementById('importBtn').disabled = true;
    document.getElementById('importResult').style.display = 'none';
    
    let endpoint = '';
    if (currentImportType === 'programs') endpoint = '/api/import/programs';
    else if (currentImportType === 'subjects') endpoint = '/api/import/subjects';
    else if (currentImportType === 'students') endpoint = '/api/import/students';
    else if (currentImportType === 'enrollments') endpoint = '/api/enrollments/import';
    
    try {
        const response = await fetch(endpoint, {
            method: 'POST',
            body: formData
        });
        
        const result = await response.json();
        
        // Hide progress
        document.getElementById('importProgress').style.display = 'none';
        document.getElementById('importBtn').disabled = false;
        
        // Show result
        const resultDiv = document.getElementById('importResult');
        if (result.success) {
            resultDiv.innerHTML = `
                <div class="alert alert-success">
                    <i class="fas fa-check-circle me-2"></i>
                    <strong>${result.message}</strong>
                    <br>Successfully imported: ${result.success_count}
                    <br>Failed: ${result.error_count}
                    ${result.errors && result.errors.length > 0 ? '<br><br><strong>Errors:</strong><br>' + result.errors.map(e => `• ${e}`).join('<br>') : ''}
                </div>
            `;
            
            // Reload the current view after successful import
            setTimeout(() => {
                if (currentImportType === 'programs') {
                    if (typeof loadPrograms === 'function') loadPrograms();
                    if (typeof loadDashboard === 'function') loadDashboard();
                } else if (currentImportType === 'subjects') {
                    if (typeof loadPrograms === 'function') loadPrograms();
                } else if (currentImportType === 'students') {
                    if (typeof loadStudents === 'function') loadStudents();
                    if (typeof loadDashboard === 'function') loadDashboard();
                } else if (currentImportType === 'enrollments') {
                    if (typeof loadEnrollments === 'function') loadEnrollments();
                    if (typeof loadDashboard === 'function') loadDashboard();
                }
            }, 1000);
        } else {
            resultDiv.innerHTML = `
                <div class="alert alert-danger">
                    <i class="fas fa-exclamation-triangle me-2"></i>
                    <strong>Import failed:</strong> ${result.error || result.message}
                </div>
            `;
        }
        
        resultDiv.style.display = 'block';
        
    } catch (error) {
        document.getElementById('importProgress').style.display = 'none';
        document.getElementById('importBtn').disabled = false;
        document.getElementById('importResult').innerHTML = `
            <div class="alert alert-danger">
                <i class="fas fa-exclamation-triangle me-2"></i>
                <strong>Error:</strong> ${error.message}
            </div>
        `;
        document.getElementById('importResult').style.display = 'block';
    }
}

// Download enrollment sample
function downloadEnrollmentSample() {
    window.location.href = '/api/enrollments/sample';
}

// Make sure import button handler is attached
document.addEventListener('DOMContentLoaded', function() {
    const importBtn = document.getElementById('importBtn');
    if (importBtn) {
        importBtn.addEventListener('click', importData);
    }
});

// Program CRUD Functions
function openProgramModal(program = null) {
    const modal = new bootstrap.Modal(document.getElementById('programModal'));
    
    if (program) {
        document.getElementById('programModalTitle').textContent = 'Edit Program';
        document.getElementById('programCode').value = program.code;
        document.getElementById('programName').value = program.name;
        document.getElementById('programCollege').value = program.college || '';
        document.getElementById('programDean').value = program.dean || '';
        document.getElementById('programDuration').value = program.duration_years || 4;
        document.getElementById('programDescription').value = program.description || '';
        document.getElementById('programEditId').value = program.id;
    } else {
        document.getElementById('programModalTitle').textContent = 'Add Program';
        document.getElementById('programForm').reset();
        document.getElementById('programDuration').value = 4;
        document.getElementById('programEditId').value = '';
    }
    
    modal.show();
}

async function saveProgram() {
    const data = {
        code: document.getElementById('programCode').value,
        name: document.getElementById('programName').value,
        college: document.getElementById('programCollege').value,
        dean: document.getElementById('programDean').value,
        duration_years: parseInt(document.getElementById('programDuration').value),
        description: document.getElementById('programDescription').value
    };
    
    const id = document.getElementById('programEditId').value;
    
    if (!data.code || !data.name) {
        alert('Program Code and Name are required!');
        return;
    }
    
    try {
        const url = id ? `/api/programs/${id}` : '/api/programs';
        const method = id ? 'PUT' : 'POST';
        
        const response = await fetch(url, {
            method: method,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        });
        
        const result = await response.json();
        
        if (response.ok) {
            bootstrap.Modal.getInstance(document.getElementById('programModal')).hide();
            loadPrograms();
            loadDashboard();
        } else {
            alert(result.error || 'Error saving program');
        }
    } catch (error) {
        alert('Error saving program: ' + error.message);
    }
}

async function editProgram(programId) {
    const programs = await API.getPrograms();
    const program = programs.find(p => p.id === programId);
    if (program) openProgramModal(program);
}

async function deleteProgram(programId) {
    if (confirm('Are you sure you want to delete this program? This will also delete all subjects under it.')) {
        try {
            const response = await fetch(`/api/programs/${programId}`, { method: 'DELETE' });
            const result = await response.json();
            
            if (response.ok) {
                loadPrograms();
                loadDashboard();
            } else {
                alert(result.error || 'Error deleting program');
            }
        } catch (error) {
            alert('Error deleting program');
        }
    }
}

// Subject CRUD Functions
async function openSubjectModal(subject = null) {
    // Load programs and courses for dropdowns
    const programs = await API.getPrograms();
    
    // If we're in a specific program context, pre-select it
    const programSelect = document.getElementById('subjectProgramSelect');
    const courseSelect = document.getElementById('subjectCourseSelect');
    
    if (programSelect) {
        programSelect.innerHTML = '<option value="">Select Program</option>' + 
            programs.map(p => `<option value="${p.id}" ${currentProgram && currentProgram.id === p.id ? 'selected' : ''}>${p.code} - ${p.name}</option>`).join('');
        
        // Load courses for selected program
        if (currentProgram) {
            const courses = await fetch(`/api/courses?program_id=${currentProgram.id}`).then(r => r.json());
            courseSelect.innerHTML = '<option value="">Select Course</option>' + 
                courses.map(c => `<option value="${c.id}">${c.code} - ${c.name}</option>`).join('');
        }
    }
    
    // Create modal if it doesn't exist
    if (!document.getElementById('subjectModal')) {
        addSubjectModalToDOM();
    }
    
    const modal = new bootstrap.Modal(document.getElementById('subjectModal'));
    
    if (subject) {
        document.getElementById('subjectModalTitle').textContent = 'Edit Subject';
        document.getElementById('subjectCode').value = subject.code;
        document.getElementById('subjectName').value = subject.name;
        document.getElementById('subjectDescription').value = subject.description || '';
        document.getElementById('subjectUnits').value = subject.units;
        document.getElementById('subjectYearLevel').value = subject.year_level;
        document.getElementById('subjectSemester').value = subject.semester;
        document.getElementById('subjectIsElective').value = subject.is_elective ? '1' : '0';
        document.getElementById('subjectEditId').value = subject.id;
    } else {
        document.getElementById('subjectModalTitle').textContent = 'Add Subject';
        document.getElementById('subjectForm').reset();
        document.getElementById('subjectYearLevel').value = currentYear || 1;
        document.getElementById('subjectUnits').value = 3;
        document.getElementById('subjectIsElective').value = '0';
        document.getElementById('subjectEditId').value = '';
    }
    
    modal.show();
}

async function saveSubject() {
    const data = {
        program_id: document.getElementById('subjectProgramSelect').value,
        code: document.getElementById('subjectCode').value,
        name: document.getElementById('subjectName').value,
        description: document.getElementById('subjectDescription').value,
        units: parseInt(document.getElementById('subjectUnits').value),
        year_level: parseInt(document.getElementById('subjectYearLevel').value),
        semester: parseInt(document.getElementById('subjectSemester').value),
        is_elective: parseInt(document.getElementById('subjectIsElective').value)
    };
    
    const id = document.getElementById('subjectEditId').value;
    
    if (!data.program_id || !data.code || !data.name) {
        alert('Program, Subject Code, and Name are required!');
        return;
    }
    
    try {
        const url = id ? `/api/subjects/${id}` : '/api/subjects';
        const method = id ? 'PUT' : 'POST';
        
        const response = await fetch(url, {
            method: method,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        });
        
        const result = await response.json();
        
        if (response.ok) {
            bootstrap.Modal.getInstance(document.getElementById('subjectModal')).hide();
            // Refresh the current view
            if (currentProgram && currentYear) {
                loadSubjects();
            } else {
                loadPrograms();
            }
        } else {
            alert(result.error || 'Error saving subject');
        }
    } catch (error) {
        alert('Error saving subject: ' + error.message);
    }
}

async function editSubject(subjectId) {
    const response = await fetch(`/api/subjects/${subjectId}`);
    const subject = await response.json();
    if (subject) openSubjectModal(subject);
}

async function deleteSubject(subjectId) {
    if (confirm('Are you sure you want to delete this subject? This will also delete all enrollments for this subject.')) {
        try {
            const response = await fetch(`/api/subjects/${subjectId}`, { method: 'DELETE' });
            const result = await response.json();
            
            if (response.ok) {
                loadSubjects();
            } else {
                alert(result.error || 'Error deleting subject');
            }
        } catch (error) {
            alert('Error deleting subject');
        }
    }
}

// Add Subject Modal to DOM if not exists
function addSubjectModalToDOM() {
    const modalHTML = `
        <div class="modal fade" id="subjectModal" tabindex="-1">
            <div class="modal-dialog modal-lg">
                <div class="modal-content">
                    <div class="modal-header bg-primary text-white">
                        <h5 class="modal-title" id="subjectModalTitle">Add Subject</h5>
                        <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>
                    </div>
                    <div class="modal-body">
                        <form id="subjectForm">
                            <div class="mb-3">
                                <label class="form-label">Program *</label>
                                <select class="form-select" id="subjectProgramSelect" required></select>
                            </div>
                            <div class="row">
                                <div class="col-md-6">
                                    <div class="mb-3">
                                        <label class="form-label">Subject Code *</label>
                                        <input type="text" class="form-control" id="subjectCode" required>
                                    </div>
                                </div>
                                <div class="col-md-6">
                                    <div class="mb-3">
                                        <label class="form-label">Subject Name *</label>
                                        <input type="text" class="form-control" id="subjectName" required>
                                    </div>
                                </div>
                            </div>
                            <div class="mb-3">
                                <label class="form-label">Description</label>
                                <textarea class="form-control" id="subjectDescription" rows="2"></textarea>
                            </div>
                            <div class="row">
                                <div class="col-md-3">
                                    <div class="mb-3">
                                        <label class="form-label">Units</label>
                                        <input type="number" class="form-control" id="subjectUnits" value="3">
                                    </div>
                                </div>
                                <div class="col-md-3">
                                    <div class="mb-3">
                                        <label class="form-label">Year Level</label>
                                        <select class="form-select" id="subjectYearLevel">
                                            <option value="1">1st Year</option>
                                            <option value="2">2nd Year</option>
                                            <option value="3">3rd Year</option>
                                            <option value="4">4th Year</option>
                                        </select>
                                    </div>
                                </div>
                                <div class="col-md-3">
                                    <div class="mb-3">
                                        <label class="form-label">Semester</label>
                                        <select class="form-select" id="subjectSemester">
                                            <option value="1">1st Semester</option>
                                            <option value="2">2nd Semester</option>
                                        </select>
                                    </div>
                                </div>
                                <div class="col-md-3">
                                    <div class="mb-3">
                                        <label class="form-label">Type</label>
                                        <select class="form-select" id="subjectIsElective">
                                            <option value="0">Core Subject</option>
                                            <option value="1">Elective</option>
                                        </select>
                                    </div>
                                </div>
                            </div>
                            <input type="hidden" id="subjectEditId">
                        </form>
                    </div>
                    <div class="modal-footer">
                        <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Cancel</button>
                        <button type="button" class="btn btn-primary" onclick="saveSubject()">Save Subject</button>
                    </div>
                </div>
            </div>
        </div>
    `;
    
    document.body.insertAdjacentHTML('beforeend', modalHTML);
}

// Enrollment Variables
let selectedStudentId = null;
let studentSearchDebounce = null;

// Student Search Function
async function searchStudents() {
    const searchTerm = document.getElementById('studentSearchInput').value;
    const resultsDiv = document.getElementById('studentSearchResults');
    
    if (!searchTerm || searchTerm.length < 2) {
        resultsDiv.innerHTML = '';
        return;
    }
    
    try {
        const students = await API.getStudents();
        const filtered = students.filter(s => 
            s.id.toLowerCase().includes(searchTerm.toLowerCase()) ||
            s.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
            (s.program_code && s.program_code.toLowerCase().includes(searchTerm.toLowerCase()))
        );
        
        if (filtered.length === 0) {
            resultsDiv.innerHTML = '<div class="alert alert-warning">No students found</div>';
            return;
        }
        
        resultsDiv.innerHTML = `
            <div class="list-group">
                ${filtered.map(s => `
                    <a href="#" class="list-group-item list-group-item-action" onclick="selectStudent('${s.id}'); return false;">
                        <div class="d-flex justify-content-between align-items-center">
                            <div>
                                <strong>${escapeHtml(s.name)}</strong><br>
                                <small>ID: ${escapeHtml(s.id)} | Program: ${escapeHtml(s.program_code || 'No Program')} | Year: ${escapeHtml(s.year_level || '-')}</small>
                            </div>
                            <i class="fas fa-arrow-right text-primary"></i>
                        </div>
                    </a>
                `).join('')}
            </div>
        `;
    } catch (error) {
        console.error('Error searching students:', error);
    }
}

// Select Student
async function selectStudent(studentId) {
    selectedStudentId = studentId;
    
    try {
        // Get student info
        const studentResponse = await fetch(`/api/enrollments/student/${studentId}`);
        const student = await studentResponse.json();
        
        // Get available subjects
        const subjectsResponse = await fetch(`/api/enrollments/subjects/${studentId}`);
        const subjects = await subjectsResponse.json();
        
        // Get enrolled subjects
        const enrolledResponse = await fetch(`/api/enrollments/student/${studentId}/enrolled`);
        const enrolledSubjects = await enrolledResponse.json();
        
        // Update UI
        document.getElementById('selectedStudentName').textContent = student.name;
        document.getElementById('selectedStudentId').textContent = student.id;
        document.getElementById('selectedStudentProgram').textContent = student.program_code || 'Not Assigned';
        document.getElementById('selectedStudentYear').textContent = student.year_level || 'Not Assigned';
        document.getElementById('selectedStudentInfo').style.display = 'block';
        document.getElementById('studentSearchResults').innerHTML = '';
        document.getElementById('studentSearchInput').value = student.name;
        
        // Display regular subjects
        displaySubjects(subjects.regular_subjects, 'regularSubjectsList', true);
        
        // Display other year subjects
        displaySubjects(subjects.other_year_subjects, 'otherSubjectsList', false);
        
        // Display enrolled subjects
        displayEnrolledSubjects(enrolledSubjects);
        
    } catch (error) {
        console.error('Error selecting student:', error);
        alert('Error loading student data');
    }
}

// Display Subjects
function displaySubjects(subjects, containerId, isRegular) {
    const container = document.getElementById(containerId);
    
    if (!subjects || subjects.length === 0) {
        container.innerHTML = '<div class="alert alert-info">No subjects available</div>';
        return;
    }
    
    container.innerHTML = `
        <div class="table-responsive">
            <table class="table table-hover">
                <thead class="table-light">
                    <tr>
                        <th>Code</th>
                        <th>Subject Name</th>
                        <th>Units</th>
                        <th>Semester</th>
                        <th>Type</th>
                        <th>Action</th>
                    </tr>
                </thead>
                <tbody>
                    ${subjects.map(s => `
                        <tr>
                            <td><strong>${escapeHtml(s.code)}</strong></td>
                            <td>${escapeHtml(s.name)}</td>
                            <td>${s.units}</td>
                            <td>${s.semester === 1 ? '1st Sem' : '2nd Sem'}</td>
                            <td>${s.is_elective ? '<span class="badge bg-warning">Elective</span>' : '<span class="badge bg-primary">Core</span>'}</td>
                            <td>
                                ${s.is_enrolled ? 
                                    '<span class="badge bg-success">Enrolled</span>' : 
                                    `<button class="btn btn-sm btn-primary" onclick="enrollStudent('${s.id}')">
                                        <i class="fas fa-plus"></i> Enroll
                                    </button>`
                                }
                            </td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
        </div>
    `;
}

// Display Enrolled Subjects
function displayEnrolledSubjects(enrolledSubjects) {
    const container = document.getElementById('enrolledSubjectsList');
    
    if (!enrolledSubjects || enrolledSubjects.length === 0) {
        container.innerHTML = '<div class="alert alert-info">No enrolled subjects yet</div>';
        return;
    }
    
    container.innerHTML = `
        <div class="table-responsive">
            <table class="table table-hover">
                <thead class="table-light">
                    <tr>
                        <th>Code</th>
                        <th>Subject Name</th>
                        <th>Units</th>
                        <th>Year</th>
                        <th>Semester</th>
                        <th>Status</th>
                        <th>Action</th>
                    </tr>
                </thead>
                <tbody>
                    ${enrolledSubjects.map(e => `
                        <tr>
                            <td><strong>${escapeHtml(e.code)}</strong></td>
                            <td>${escapeHtml(e.subject_name)}</td>
                            <td>${e.units}</td>
                            <td>${e.year_level}${getOrdinal(e.year_level)} Year</td>
                            <td>${e.semester === 1 ? '1st Sem' : '2nd Sem'}</td>
                            <td><span class="badge bg-success">${e.status}</span></td>
                            <td>
                                <button class="btn btn-sm btn-danger" onclick="dropEnrollment(${e.id})">
                                    <i class="fas fa-times"></i> Drop
                                </button>
                            </td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
        </div>
    `;
}

// Enroll Student in Subject
async function enrollStudent(subjectId) {
    if (!selectedStudentId) {
        alert('Please select a student first');
        return;
    }
    
    if (!confirm('Enroll this student in the selected subject?')) return;
    
    try {
        const response = await fetch('/api/enrollments', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                student_id: selectedStudentId,
                subject_id: subjectId
            })
        });
        
        const result = await response.json();
        
        if (response.ok) {
            alert('Student enrolled successfully!');
            // Refresh the data
            await selectStudent(selectedStudentId);
        } else {
            alert(result.error || 'Enrollment failed');
        }
    } catch (error) {
        alert('Error enrolling student');
    }
}

// Drop Enrollment
async function dropEnrollment(enrollmentId) {
    if (!confirm('Drop this enrollment? This action cannot be undone.')) return;
    
    try {
        const response = await fetch(`/api/enrollments/${enrollmentId}`, {
            method: 'DELETE'
        });
        
        const result = await response.json();
        
        if (response.ok) {
            alert('Enrollment dropped successfully!');
            // Refresh the data
            await selectStudent(selectedStudentId);
        } else {
            alert(result.error || 'Failed to drop enrollment');
        }
    } catch (error) {
        alert('Error dropping enrollment');
    }
}

// Download Enrollment Sample
function downloadEnrollmentSample() {
    window.location.href = '/api/enrollments/sample';
}

// Attach search event listener
document.addEventListener('DOMContentLoaded', function() {
    const searchInput = document.getElementById('studentSearchInput');
    if (searchInput) {
        searchInput.addEventListener('input', function() {
            if (studentSearchDebounce) clearTimeout(studentSearchDebounce);
            studentSearchDebounce = setTimeout(searchStudents, 300);
        });
    }
});


// Load Enrollments View
async function loadEnrollments() {
    const contentArea = document.getElementById('contentArea');
    
    const html = `
        <div class="card">
            <div class="card-header bg-primary text-white">
                <h4 class="mb-0"><i class="fas fa-user-graduate"></i> Student Enrollment</h4>
            </div>
            <div class="card-body">
                <!-- Bulk Import Section -->
                <div class="row mb-4">
                    <div class="col-md-12">
                        <div class="card border-success">
                            <div class="card-header bg-success text-white">
                                <h5 class="mb-0"><i class="fas fa-file-import"></i> Bulk Import Enrollment</h5>
                            </div>
                            <div class="card-body">
                                <p>Import a CSV file with student enrollments. File should have columns: <strong>student_id, subject_code</strong></p>
                                <div>
                                    <button class="btn btn-success" onclick="showImportModal('enrollments')">
                                        <i class="fas fa-file-import me-2"></i>Import Enrollment CSV
                                    </button>
                                    <button class="btn btn-outline-success ms-2" onclick="downloadEnrollmentSample()">
                                        <i class="fas fa-download me-2"></i>Download Sample
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
                
                <!-- Manual Enrollment Section -->
                <div class="row">
                    <div class="col-md-12">
                        <div class="card border-primary">
                            <div class="card-header bg-primary text-white">
                                <h5 class="mb-0"><i class="fas fa-user-plus"></i> Manual Enrollment</h5>
                            </div>
                            <div class="card-body">
                                <!-- Student Search -->
                                <div class="row mb-4">
                                    <div class="col-md-12">
                                        <label class="form-label fw-bold">Select Student</label>
                                        <div class="input-group">
                                            <span class="input-group-text"><i class="fas fa-search"></i></span>
                                            <input type="text" class="form-control" id="studentSearchInput" 
                                                   placeholder="Search by ID, Name, or Program...">
                                        </div>
                                        <div id="studentSearchResults" class="mt-2" style="max-height: 300px; overflow-y: auto;"></div>
                                    </div>
                                </div>
                                
                                <!-- Selected Student Info -->
                                <div id="selectedStudentInfo" style="display: none;">
                                    <div class="alert alert-info">
                                        <i class="fas fa-user-graduate me-2"></i>
                                        <strong>Selected Student:</strong> <span id="selectedStudentName"></span> 
                                        (<span id="selectedStudentId"></span>)
                                        <br>
                                        <strong>Program:</strong> <span id="selectedStudentProgram"></span>
                                        <strong class="ms-3">Year Level:</strong> <span id="selectedStudentYear"></span>
                                    </div>
                                    
                                    <ul class="nav nav-tabs mt-3" id="subjectTabs" role="tablist">
                                        <li class="nav-item" role="presentation">
                                            <button class="nav-link active" id="regular-tab" data-bs-toggle="tab" data-bs-target="#regular" type="button" role="tab">
                                                <i class="fas fa-star"></i> Regular Year Subjects
                                            </button>
                                        </li>
                                        <li class="nav-item" role="presentation">
                                            <button class="nav-link" id="other-tab" data-bs-toggle="tab" data-bs-target="#other" type="button" role="tab">
                                                <i class="fas fa-exchange-alt"></i> Other Year Subjects (Irregular)
                                            </button>
                                        </li>
                                    </ul>
                                    
                                    <div class="tab-content mt-3" id="subjectTabContent">
                                        <div class="tab-pane fade show active" id="regular" role="tabpanel">
                                            <div id="regularSubjectsList"></div>
                                        </div>
                                        <div class="tab-pane fade" id="other" role="tabpanel">
                                            <div id="otherSubjectsList"></div>
                                        </div>
                                    </div>
                                    
                                    <div class="mt-4">
                                        <h5>Currently Enrolled Subjects</h5>
                                        <div id="enrolledSubjectsList"></div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    `;
    
    contentArea.innerHTML = html;
    
    // Set up search event listener after content is loaded
    const searchInput = document.getElementById('studentSearchInput');
    if (searchInput) {
        searchInput.addEventListener('input', function() {
            if (window.searchDebounce) clearTimeout(window.searchDebounce);
            window.searchDebounce = setTimeout(searchStudents, 300);
        });
    }
    
    // Load initial student data for search
    await loadAllStudentsForSearch();
}

// Load all students for search
async function loadAllStudentsForSearch() {
    try {
        const students = await API.getStudents();
        window.allStudents = students;
    } catch (error) {
        console.error('Error loading students for search:', error);
    }
}

// Search students
async function searchStudents() {
    const searchTerm = document.getElementById('studentSearchInput')?.value;
    const resultsDiv = document.getElementById('studentSearchResults');
    
    if (!resultsDiv) return;
    
    if (!searchTerm || searchTerm.length < 2) {
        resultsDiv.innerHTML = '';
        return;
    }
    
    const students = window.allStudents || [];
    const filtered = students.filter(s => 
        s.id.toLowerCase().includes(searchTerm.toLowerCase()) ||
        s.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (s.program_code && s.program_code.toLowerCase().includes(searchTerm.toLowerCase()))
    );
    
    if (filtered.length === 0) {
        resultsDiv.innerHTML = '<div class="alert alert-warning">No students found</div>';
        return;
    }
    
    resultsDiv.innerHTML = `
        <div class="list-group">
            ${filtered.map(s => `
                <a href="#" class="list-group-item list-group-item-action" onclick="selectStudent('${s.id}'); return false;">
                    <div class="d-flex justify-content-between align-items-center">
                        <div>
                            <strong>${escapeHtml(s.name)}</strong><br>
                            <small>ID: ${escapeHtml(s.id)} | Program: ${escapeHtml(s.program_code || 'No Program')} | Year: ${escapeHtml(s.year_level || '-')}</small>
                        </div>
                        <i class="fas fa-arrow-right text-primary"></i>
                    </div>
                </a>
            `).join('')}
        </div>
    `;
}

// Select student for enrollment
async function selectStudent(studentId) {
    window.selectedStudentId = studentId;
    
    try {
        // Get student info
        const studentResponse = await fetch(`/api/enrollments/student/${studentId}`);
        const student = await studentResponse.json();
        
        // Get available subjects
        const subjectsResponse = await fetch(`/api/enrollments/subjects/${studentId}`);
        const subjects = await subjectsResponse.json();
        
        // Get enrolled subjects
        const enrolledResponse = await fetch(`/api/enrollments/student/${studentId}/enrolled`);
        const enrolledSubjects = await enrolledResponse.json();
        
        // Update UI
        document.getElementById('selectedStudentName').textContent = student.name;
        document.getElementById('selectedStudentId').textContent = student.id;
        document.getElementById('selectedStudentProgram').textContent = student.program_code || 'Not Assigned';
        document.getElementById('selectedStudentYear').textContent = student.year_level || 'Not Assigned';
        document.getElementById('selectedStudentInfo').style.display = 'block';
        
        // Clear search results
        document.getElementById('studentSearchResults').innerHTML = '';
        document.getElementById('studentSearchInput').value = student.name;
        
        // Display regular subjects
        displaySubjectsList(subjects.regular_subjects, 'regularSubjectsList', true);
        
        // Display other year subjects
        displaySubjectsList(subjects.other_year_subjects, 'otherSubjectsList', false);
        
        // Display enrolled subjects
        displayEnrolledSubjectsList(enrolledSubjects);
        
    } catch (error) {
        console.error('Error selecting student:', error);
        alert('Error loading student data');
    }
}

// Display subjects list
function displaySubjectsList(subjects, containerId, isRegular) {
    const container = document.getElementById(containerId);
    
    if (!container) return;
    
    if (!subjects || subjects.length === 0) {
        container.innerHTML = '<div class="alert alert-info">No subjects available</div>';
        return;
    }
    
    container.innerHTML = `
        <div class="table-responsive">
            <table class="table table-hover">
                <thead class="table-light">
                    <tr>
                        <th>Code</th>
                        <th>Subject Name</th>
                        <th>Units</th>
                        <th>Semester</th>
                        <th>Type</th>
                        <th>Action</th>
                    </tr>
                </thead>
                <tbody>
                    ${subjects.map(s => `
                        <tr>
                            <td><strong>${escapeHtml(s.code)}</strong></td>
                            <td>${escapeHtml(s.name)}</td>
                            <td>${s.units}</td>
                            <td>${s.semester === 1 ? '1st Sem' : '2nd Sem'}</td>
                            <td>${s.is_elective ? '<span class="badge bg-warning">Elective</span>' : '<span class="badge bg-primary">Core</span>'}</td>
                            <td>
                                ${s.is_enrolled ? 
                                    '<span class="badge bg-success">Enrolled</span>' : 
                                    `<button class="btn btn-sm btn-primary" onclick="enrollStudentInSubject('${s.id}')">
                                        <i class="fas fa-plus"></i> Enroll
                                    </button>`
                                }
                            </td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
        </div>
    `;
}

// Display enrolled subjects list
function displayEnrolledSubjectsList(enrolledSubjects) {
    const container = document.getElementById('enrolledSubjectsList');
    
    if (!container) return;
    
    if (!enrolledSubjects || enrolledSubjects.length === 0) {
        container.innerHTML = '<div class="alert alert-info">No enrolled subjects yet</div>';
        return;
    }
    
    container.innerHTML = `
        <div class="table-responsive">
            <table class="table table-hover">
                <thead class="table-light">
                    <tr>
                        <th>Code</th>
                        <th>Subject Name</th>
                        <th>Units</th>
                        <th>Year</th>
                        <th>Semester</th>
                        <th>Status</th>
                        <th>Action</th>
                    </tr>
                </thead>
                <tbody>
                    ${enrolledSubjects.map(e => `
                        <tr>
                            <td><strong>${escapeHtml(e.code)}</strong></td>
                            <td>${escapeHtml(e.subject_name)}</td>
                            <td>${e.units}</td>
                            <td>${e.year_level}${getOrdinal(e.year_level)} Year</td>
                            <td>${e.semester === 1 ? '1st Sem' : '2nd Sem'}</td>
                            <td><span class="badge bg-success">${e.status}</span></td>
                            <td>
                                <button class="btn btn-sm btn-danger" onclick="dropEnrollmentRecord(${e.id})">
                                    <i class="fas fa-times"></i> Drop
                                </button>
                            </td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
        </div>
    `;
}

// Enroll student in subject
async function enrollStudentInSubject(subjectId) {
    if (!window.selectedStudentId) {
        alert('Please select a student first');
        return;
    }
    
    if (!confirm('Enroll this student in the selected subject?')) return;
    
    try {
        const response = await fetch('/api/enrollments', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                student_id: window.selectedStudentId,
                subject_id: subjectId
            })
        });
        
        const result = await response.json();
        
        if (response.ok) {
            alert('Student enrolled successfully!');
            // Refresh the data
            await selectStudent(window.selectedStudentId);
        } else {
            alert(result.error || 'Enrollment failed');
        }
    } catch (error) {
        alert('Error enrolling student');
    }
}

// Drop enrollment
async function dropEnrollmentRecord(enrollmentId) {
    if (!confirm('Drop this enrollment? This action cannot be undone.')) return;
    
    try {
        const response = await fetch(`/api/enrollments/${enrollmentId}`, {
            method: 'DELETE'
        });
        
        const result = await response.json();
        
        if (response.ok) {
            alert('Enrollment dropped successfully!');
            // Refresh the data
            await selectStudent(window.selectedStudentId);
        } else {
            alert(result.error || 'Failed to drop enrollment');
        }
    } catch (error) {
        alert('Error dropping enrollment');
    }
}

// Download enrollment sample
function downloadEnrollmentSample() {
    window.location.href = '/api/enrollments/sample';
}

// Helper function to get ordinal
function getOrdinal(n) {
    const s = ['th', 'st', 'nd', 'rd'];
    const v = n % 100;
    return s[(v - 20) % 10] || s[v] || s[0];
}

// Escape HTML helper
function escapeHtml(text) {
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}


// Open Student Modal for Add/Edit
async function openStudentModal(student = null) {
    // Load programs for dropdown
    const programs = await API.getPrograms();
    const programSelect = document.getElementById('studentProgramId');
    
    if (programSelect) {
        programSelect.innerHTML = '<option value="">Select Program</option>' + 
            programs.map(p => `<option value="${p.id}">${p.code} - ${p.name}</option>`).join('');
    }
    
    const modalTitle = document.getElementById('studentModalTitle');
    const studentIdInput = document.getElementById('studentId');
    const studentNameInput = document.getElementById('studentName');
    const studentEmailInput = document.getElementById('studentEmail');
    const studentPhoneInput = document.getElementById('studentPhone');
    const studentYearInput = document.getElementById('studentYearLevel');
    const studentAddressInput = document.getElementById('studentAddress');
    const studentPasswordInput = document.getElementById('studentPassword');
    const studentEditId = document.getElementById('studentEditId');
    
    if (student) {
        // Edit mode
        modalTitle.textContent = 'Edit Student';
        studentIdInput.value = student.id;
        studentIdInput.disabled = true;  // ID cannot be changed
        studentNameInput.value = student.name;
        studentEmailInput.value = student.email || '';
        studentPhoneInput.value = student.phone || '';
        studentYearInput.value = student.year_level || '1st Year';
        studentAddressInput.value = student.address || '';
        studentPasswordInput.value = student.password || 'student123';
        studentEditId.value = student.id;
    } else {
        // Add mode
        modalTitle.textContent = 'Add Student';
        document.getElementById('studentForm').reset();
        studentIdInput.disabled = false;
        studentPasswordInput.value = 'student123';
        studentEditId.value = '';
    }
    
    const modal = new bootstrap.Modal(document.getElementById('studentModal'));
    modal.show();
}

// Save Student (Add or Edit)
async function saveStudent() {
    const studentId = document.getElementById('studentId').value;
    const name = document.getElementById('studentName').value;
    const email = document.getElementById('studentEmail').value;
    const phone = document.getElementById('studentPhone').value;
    const programId = document.getElementById('studentProgramId').value;
    const yearLevel = document.getElementById('studentYearLevel').value;
    const address = document.getElementById('studentAddress').value;
    const password = document.getElementById('studentPassword').value;
    const editId = document.getElementById('studentEditId').value;
    
    if (!studentId || !name) {
        alert('Student ID and Name are required!');
        return;
    }
    
    const data = {
        id: studentId,
        name: name,
        email: email,
        phone: phone,
        program_id: programId || null,
        year_level: yearLevel,
        address: address,
        password: password
    };
    
    try {
        let url = '/api/students';
        let method = 'POST';
        
        if (editId) {
            // Update existing student
            url = `/api/students/${editId}`;
            method = 'PUT';
        }
        
        const response = await fetch(url, {
            method: method,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        });
        
        const result = await response.json();
        
        if (response.ok) {
            bootstrap.Modal.getInstance(document.getElementById('studentModal')).hide();
            loadStudents(); // Refresh the student list
            loadDashboard(); // Update dashboard stats
            alert(editId ? 'Student updated successfully!' : 'Student added successfully!');
        } else {
            alert(result.error || 'Error saving student');
        }
    } catch (error) {
        console.error('Error saving student:', error);
        alert('Error saving student');
    }
}

// Edit Student
async function editStudent(studentId) {
    try {
        const response = await fetch(`/api/students/${studentId}`);
        const student = await response.json();
        if (student && !student.error) {
            openStudentModal(student);
        } else {
            alert('Student not found');
        }
    } catch (error) {
        console.error('Error loading student:', error);
        alert('Error loading student data');
    }
}

// Delete Student
async function deleteStudent(studentId) {
    if (!confirm(`Are you sure you want to delete student ${studentId}? This will also delete all enrollments.`)) {
        return;
    }
    
    try {
        const response = await fetch(`/api/students/${studentId}`, {
            method: 'DELETE'
        });
        
        const result = await response.json();
        
        if (response.ok) {
            loadStudents(); // Refresh the student list
            loadDashboard(); // Update dashboard stats
            alert('Student deleted successfully!');
        } else {
            alert(result.error || 'Error deleting student');
        }
    } catch (error) {
        console.error('Error deleting student:', error);
        alert('Error deleting student');
    }
}

// View Student Enrollments
async function viewStudentEnrollments(studentId) {
    try {
        const response = await fetch(`/api/enrollments/student/${studentId}`);
        const enrollments = await response.json();
        
        if (!enrollments || enrollments.length === 0) {
            alert('No enrollments found for this student.');
            return;
        }
        
        // Create a simple modal to show enrollments
        let modalHtml = `
            <div class="modal fade" id="enrollmentsModal" tabindex="-1">
                <div class="modal-dialog modal-lg">
                    <div class="modal-content">
                        <div class="modal-header bg-primary text-white">
                            <h5 class="modal-title">Student Enrollments</h5>
                            <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>
                        </div>
                        <div class="modal-body">
                            <div class="table-responsive">
                                <table class="table table-hover">
                                    <thead class="table-light">
                                        <tr>
                                            <th>Code</th>
                                            <th>Subject Name</th>
                                            <th>Year</th>
                                            <th>Semester</th>
                                            <th>Units</th>
                                            <th>Status</th>
                                            <th>Grade</th>
                                        </thead>
                                        <tbody>
                                            ${enrollments.map(e => `
                                                <tr>
                                                    <td><strong>${escapeHtml(e.code)}</strong></td>
                                                    <td>${escapeHtml(e.subject_name)}</td>
                                                    <td>${e.year_level}${getOrdinal(e.year_level)} Year</td>
                                                    <td>${e.semester === 1 ? '1st Sem' : '2nd Sem'}</td>
                                                    <td>${e.units}</td>
                                                    <td><span class="badge bg-success">${e.status}</span></td>
                                                    <td>${e.grade || 'No Grade'}</td>
                                                 </tr>
                                            `).join('')}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                            <div class="modal-footer">
                                <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Close</button>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        `;
        
        // Remove existing modal if any
        const existingModal = document.getElementById('enrollmentsModal');
        if (existingModal) existingModal.remove();
        
        document.body.insertAdjacentHTML('beforeend', modalHtml);
        const modal = new bootstrap.Modal(document.getElementById('enrollmentsModal'));
        modal.show();
        
    } catch (error) {
        console.error('Error loading enrollments:', error);
        alert('Error loading enrollments');
    }
}

// Helper function for ordinal numbers
function getOrdinal(n) {
    const s = ['th', 'st', 'nd', 'rd'];
    const v = n % 100;
    return s[(v - 20) % 10] || s[v] || s[0];
}

// Open Subject Modal for Add/Edit
async function openSubjectModal(subject = null) {
    // Load programs for dropdown
    const programs = await API.getPrograms();
    const programSelect = document.getElementById('subjectProgramSelect');
    
    if (programSelect) {
        programSelect.innerHTML = '<option value="">Select Program</option>' + 
            programs.map(p => `<option value="${p.id}">${p.code} - ${p.name}</option>`).join('');
        
        // If we're in a specific program context, pre-select it
        if (currentProgram && currentProgram.id) {
            programSelect.value = currentProgram.id;
        }
    }
    
    const modalTitle = document.getElementById('subjectModalTitle');
    const subjectCode = document.getElementById('subjectCode');
    const subjectName = document.getElementById('subjectName');
    const subjectDescription = document.getElementById('subjectDescription');
    const subjectYearLevel = document.getElementById('subjectYearLevel');
    const subjectSemester = document.getElementById('subjectSemester');
    const subjectUnits = document.getElementById('subjectUnits');
    const subjectIsElective = document.getElementById('subjectIsElective');
    const subjectEditId = document.getElementById('subjectEditId');
    
    if (subject) {
        // Edit mode
        modalTitle.textContent = 'Edit Subject';
        subjectCode.value = subject.code;
        subjectName.value = subject.name;
        subjectDescription.value = subject.description || '';
        subjectYearLevel.value = subject.year_level;
        subjectSemester.value = subject.semester;
        subjectUnits.value = subject.units;
        subjectIsElective.value = subject.is_elective;
        subjectEditId.value = subject.id;
        
        // Disable program selection in edit mode (can't change program)
        programSelect.disabled = true;
    } else {
        // Add mode
        modalTitle.textContent = 'Add Subject';
        document.getElementById('subjectForm').reset();
        subjectYearLevel.value = currentYear || 1;
        subjectUnits.value = 3;
        subjectIsElective.value = '0';
        subjectEditId.value = '';
        programSelect.disabled = false;
    }
    
    const modal = new bootstrap.Modal(document.getElementById('subjectModal'));
    modal.show();
}

// Save Subject (Add or Edit)
// Save Subject (Add or Edit)
// Save Subject (Add or Edit)
async function saveSubject() {
    const programId = document.getElementById('subjectProgramSelect').value;
    const code = document.getElementById('subjectCode').value;
    const name = document.getElementById('subjectName').value;
    const description = document.getElementById('subjectDescription').value;
    const yearLevel = parseInt(document.getElementById('subjectYearLevel').value);
    const semester = parseInt(document.getElementById('subjectSemester').value);
    const units = parseInt(document.getElementById('subjectUnits').value);
    const isElective = parseInt(document.getElementById('subjectIsElective').value);
    const editId = document.getElementById('subjectEditId').value;
    
    if (!programId) {
        alert('Please select a program');
        return;
    }
    
    if (!code || !code.trim()) {
        alert('Subject Code is required');
        return;
    }
    
    if (!name || !name.trim()) {
        alert('Subject Name is required');
        return;
    }
    
    const data = {
        program_id: programId,
        code: code.trim().toUpperCase(),
        name: name.trim(),
        description: description || '',
        year_level: yearLevel,
        semester: semester,
        units: units,
        is_elective: isElective
    };
    
    try {
        let url = '/api/subjects';
        let method = 'POST';
        
        if (editId) {
            url = `/api/subjects/${editId}`;
            method = 'PUT';
        }
        
        const response = await fetch(url, {
            method: method,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        });
        
        const result = await response.json();
        
        if (response.ok) {
            // Close modal
            const modal = bootstrap.Modal.getInstance(document.getElementById('subjectModal'));
            modal.hide();
            
            // IMPORTANT: Set the current year to the year we just added/edited
            if (!currentYear && yearLevel) {
                currentYear = yearLevel;
            }
            
            // Refresh the subjects view
            if (currentProgram && currentYear) {
                await loadSubjects();
            } else if (currentProgram) {
                await loadYears();
            } else {
                await loadPrograms();
            }
            
            alert(editId ? 'Subject updated successfully!' : 'Subject added successfully!');
        } else {
            alert(result.error || 'Error saving subject');
        }
    } catch (error) {
        console.error('Error saving subject:', error);
        alert('Error saving subject: ' + error.message);
    }
}

// Edit Subject
async function editSubject(subjectId) {
    try {
        const response = await fetch(`/api/subjects/${subjectId}`);
        const subject = await response.json();
        if (subject && !subject.error) {
            openSubjectModal(subject);
        } else {
            alert('Subject not found');
        }
    } catch (error) {
        console.error('Error loading subject:', error);
        alert('Error loading subject data');
    }
}

// Delete Subject
async function deleteSubject(subjectId) {
    if (!confirm('Are you sure you want to delete this subject? This will also delete all enrollments for this subject.')) {
        return;
    }
    
    try {
        const response = await fetch(`/api/subjects/${subjectId}`, {
            method: 'DELETE'
        });
        
        const result = await response.json();
        
        if (response.ok) {
            // Refresh the current view
            if (currentProgram && currentYear) {
                loadSubjects();
            } else if (currentProgram) {
                loadYears();
            }
            alert('Subject deleted successfully!');
        } else {
            alert(result.error || 'Error deleting subject');
        }
    } catch (error) {
        console.error('Error deleting subject:', error);
        alert('Error deleting subject');
    }
}