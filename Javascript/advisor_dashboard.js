// ==================== ADVISOR DASHBOARD ====================
console.log('📊 Advisor Dashboard Loading...');

let currentAdvisorId = null;

// ==================== PASSWORD RESET REQUEST FUNCTIONS ====================

// Load reset requests - FIXED VERSION with Generate Code button
async function loadResetRequests() {
    console.log('📋 Loading reset requests...');
    try {
        const response = await fetch('/TESDA-ATTENDANCE/php/get_reset_requests.php');
        const data = await response.json();
        
        console.log('📦 Reset Requests API Response:', data);
        
        const tbody = document.getElementById('reset-requests-list');
        const pendingCount = document.getElementById('pending-count');
        
        if (!tbody) {
            console.error('reset-requests-list element not found!');
            return;
        }
        
        if (!data.success) {
            tbody.innerHTML = `<tr><td colspan="5" class="loading-text">Error: ${data.message}</td></tr>`;
            return;
        }
        
        // Update pending count badge
        if (data.requests && data.requests.length > 0) {
            const pendingRequests = data.requests.filter(r => r.status === 'pending');
            if (pendingCount) pendingCount.textContent = pendingRequests.length;
        } else {
            if (pendingCount) pendingCount.textContent = '0';
        }
        
        // Check if there are no requests
        if (!data.requests || data.requests.length === 0) {
            tbody.innerHTML = '<tr><td colspan="5" class="loading-text">No reset requests found.</td></tr>';
            console.log('No requests found');
            return;
        }
        
        // Build the table HTML
        let html = '';
        for (const request of data.requests) {
            // Set status badge color
            let statusBadge = '';
            let statusClass = '';
            if (request.status === 'pending') {
                statusClass = 'status-badge-pending';
                statusBadge = '<span class="status-badge-pending">Pending</span>';
            } else if (request.status === 'approved') {
                statusClass = 'status-badge-approved';
                statusBadge = '<span class="status-badge-approved">Approved</span>';
            } else if (request.status === 'expired') {
                statusClass = 'status-badge-expired';
                statusBadge = '<span class="status-badge-expired">Expired</span>';
            } else if (request.status === 'denied') {
                statusClass = 'status-badge-denied';
                statusBadge = '<span class="status-badge-expired">Denied</span>';
            } else if (request.status === 'used') {
                statusClass = 'status-badge-used';
                statusBadge = '<span class="status-badge-used">Used</span>';
            } else {
                statusBadge = '<span class="status-badge-pending">Pending</span>';
            }
            
            // Escape special characters in student name
            const studentName = request.student_name.replace(/'/g, "\\'").replace(/"/g, '&quot;');
            
            html += `
                <tr id="request-row-${request.id}">
                    <td>${request.student_name}</td>
                    <td>${request.email}</td>
                    <td>${formatDate(request.requested_at)}</td>
                    <td>${statusBadge}</td>
                    <td>
            `;
            
            // Only show action buttons for pending requests
            if (request.status === 'pending') {
                html += `
                    <button class="btn-generate" onclick="generateResetCode(${request.id}, '${studentName}', '${request.email}')">
                        <i class="fas fa-key"></i> Generate Code
                    </button>
                    <button class="btn-deny" onclick="denyResetRequest(${request.id})">
                        <i class="fas fa-times"></i> Deny
                    </button>
                `;
            } else if (request.status === 'approved') {
                html += `<span style="color: #4caf50;"><i class="fas fa-check"></i> Code Generated</span>`;
            } else if (request.status === 'denied') {
                html += `<span style="color: #f44336;"><i class="fas fa-times"></i> Request Denied</span>`;
            } else if (request.status === 'used') {
                html += `<span style="color: #9e9e9e;"><i class="fas fa-check-double"></i> Code Used</span>`;
            } else if (request.status === 'expired') {
                html += `<span style="color: #ff9800;"><i class="fas fa-clock"></i> Expired</span>`;
            } else {
                html += '—';
            }
            
            html += `
                    </td>
                </tr>
            `;
        }
        
        tbody.innerHTML = html;
        console.log('✅ Reset requests loaded:', data.requests.length);
        
    } catch (error) {
        console.error('Error loading reset requests:', error);
        const tbody = document.getElementById('reset-requests-list');
        if (tbody) {
            tbody.innerHTML = '<tr><td colspan="5" class="loading-text">Error loading requests. Please refresh.</td></tr>';
        }
    }
}

// Generate reset code function
async function generateResetCode(requestId, studentName, studentEmail) {
    console.log('🔑 Generating code for:', studentName);
    
    try {
        const response = await fetch('/TESDA-ATTENDANCE/php/approve_password_reset.php', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ 
                request_id: requestId, 
                action: 'generate' 
            })
        });
        
        const data = await response.json();
        console.log('Generate response:', data);
        
        if (data.success && data.reset_code) {
            // Show the reset code modal
            document.getElementById('resetCodeDisplay').textContent = data.reset_code;
            document.getElementById('codeStudentName').textContent = data.student_name;
            document.getElementById('codeStudentEmail').textContent = data.student_email;
            document.getElementById('showResetCodeModal').style.display = 'flex';
            
            // Reload the lists
            loadResetRequests();
            loadNotifications();
        } else {
            showMessage(data.message || 'Error generating code', 'error');
        }
    } catch (error) {
        console.error('Error generating code:', error);
        showMessage('Error generating reset code', 'error');
    }
}

// Close code modal
function closeCodeModal() {
    const modal = document.getElementById('showResetCodeModal');
    if (modal) {
        modal.style.display = 'none';
    }
    const messageDiv = document.getElementById('codeMessage');
    if (messageDiv) {
        messageDiv.style.display = 'none';
        messageDiv.className = 'code-message';
    }
}

// Copy reset code to clipboard
async function copyResetCode() {
    const code = document.getElementById('resetCodeDisplay').textContent;
    const messageDiv = document.getElementById('codeMessage');
    
    try {
        await navigator.clipboard.writeText(code);
        messageDiv.textContent = '✓ Code copied to clipboard! Share it with the student.';
        messageDiv.className = 'code-message success';
        messageDiv.style.display = 'block';
        
        setTimeout(() => {
            messageDiv.style.display = 'none';
        }, 3000);
    } catch (err) {
        // Fallback for older browsers
        const textarea = document.createElement('textarea');
        textarea.value = code;
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
        
        messageDiv.textContent = '✓ Code copied to clipboard! Share it with the student.';
        messageDiv.className = 'code-message success';
        messageDiv.style.display = 'block';
        
        setTimeout(() => {
            messageDiv.style.display = 'none';
        }, 3000);
    }
}

// Close modal when clicking outside
window.addEventListener('click', function(e) {
    const modal = document.getElementById('showResetCodeModal');
    if (e.target === modal) {
        closeCodeModal();
    }

});

// Clean up old requests (keep only pending)
async function cleanupResetRequests() {
    const confirmed = confirm('This will remove all EXPIRED, USED, and DENIED reset requests.\n\nPending requests will be kept.\n\nAre you sure?');
    
    if (!confirmed) return;
    
    try {
        const response = await fetch('/TESDA-ATTENDANCE/php/cleanup_reset_requests.php', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' }
        });
        
        const data = await response.json();
        
        if (data.success) {
            showMessage(data.message, 'success');
            // Reload the requests list
            loadResetRequests();
        } else {
            showMessage(data.message || 'Error cleaning up requests', 'error');
        }
    } catch (error) {
        console.error('Error cleaning up:', error);
        showMessage('Error cleaning up requests', 'error');
    }
}
// Global variables for current request
let currentRequestId = null;
let currentStudentName = '';
let currentStudentEmail = '';

// Open reset modal
function openResetModal(requestId, studentName, studentEmail) {
    currentRequestId = requestId;
    currentStudentName = studentName;
    currentStudentEmail = studentEmail;
    
    const modal = document.getElementById('resetPasswordModal');
    const studentNameSpan = document.getElementById('resetStudentName');
    
    if (studentNameSpan) studentNameSpan.textContent = studentName;
    if (modal) modal.style.display = 'flex';
}

// Close reset modal
function closeResetModal() {
    const modal = document.getElementById('resetPasswordModal');
    const modalMessage = document.getElementById('resetModalMessage');
    
    if (modal) modal.style.display = 'none';
    if (modalMessage) {
        modalMessage.style.display = 'none';
        modalMessage.className = 'modal-message';
    }
    currentRequestId = null;
}

// Approve reset request
async function approveResetRequest() {
    if (!currentRequestId) return;
    
    const modalMessage = document.getElementById('resetModalMessage');
    if (modalMessage) modalMessage.style.display = 'none';
    
    try {
        const response = await fetch('/TESDA-ATTENDANCE/php/approve_password_reset.php', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ 
                request_id: currentRequestId, 
                action: 'approve' 
            })
        });
        
        const data = await response.json();
        
        if (modalMessage) {
            if (data.success) {
                modalMessage.textContent = data.message;
                modalMessage.className = 'modal-message success';
                modalMessage.style.display = 'block';
                
                // Reload requests after 2 seconds
                setTimeout(() => {
                    closeResetModal();
                    loadResetRequests();
                    loadNotifications();
                }, 2000);
            } else {
                modalMessage.textContent = data.message;
                modalMessage.className = 'modal-message error';
                modalMessage.style.display = 'block';
            }
        }
    } catch (error) {
        console.error('Error approving request:', error);
        if (modalMessage) {
            modalMessage.textContent = 'Error processing request. Please try again.';
            modalMessage.className = 'modal-message error';
            modalMessage.style.display = 'block';
        }
    }
}

// Deny reset request
async function denyResetRequest(requestId) {
    if (!confirm('Are you sure you want to deny this reset request?')) return;
    
    try {
        const response = await fetch('/TESDA-ATTENDANCE/php/approve_password_reset.php', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ 
                request_id: requestId, 
                action: 'deny' 
            })
        });
        
        const data = await response.json();
        
        if (data.success) {
            showMessage('Reset request denied', 'success');
            loadResetRequests();
            loadNotifications();
        } else {
            showMessage('Error: ' + data.message, 'error');
        }
    } catch (error) {
        console.error('Error denying request:', error);
        showMessage('Error processing request', 'error');
    }
}

// Load notifications for bell dropdown - FIXED VERSION
async function loadNotifications() {
    console.log('🔔 Loading notifications...');
    try {
        const response = await fetch('/TESDA-ATTENDANCE/php/get_notifications.php');
        const data = await response.json();
        
        console.log('📦 Notifications API Response:', data);
        
        const notificationList = document.getElementById('notificationList');
        const notificationCount = document.getElementById('notificationCount');
        const pendingBadge = document.getElementById('pendingBadge');
        
        if (!notificationList) {
            console.error('notificationList element not found!');
            return;
        }
        
        if (!data.success) {
            notificationList.innerHTML = '<div class="notification-item">Error loading notifications</div>';
            return;
        }
        
        const unreadCount = data.notifications ? data.notifications.length : 0;
        console.log('Unread count:', unreadCount);
        
        if (notificationCount) notificationCount.textContent = unreadCount;
        if (pendingBadge) pendingBadge.textContent = unreadCount;
        
        if (!data.notifications || data.notifications.length === 0) {
            notificationList.innerHTML = '<div class="notification-item">No pending reset requests</div>';
            return;
        }
        
        let html = '';
        for (const notif of data.notifications) {
            html += `
                <div class="notification-item" onclick="viewResetRequest(${notif.request_id})">
                    <div class="student-name">${notif.student_name}</div>
                    <div class="request-date">${formatDate(notif.requested_at)}</div>
                    <div class="request-message">Requested password reset</div>
                </div>
            `;
        }
        
        notificationList.innerHTML = html;
        console.log('✅ Notifications loaded:', data.notifications.length);
        
    } catch (error) {
        console.error('Error loading notifications:', error);
        const notificationList = document.getElementById('notificationList');
        if (notificationList) {
            notificationList.innerHTML = '<div class="notification-item">Error loading notifications</div>';
        }
    }
}
// View reset request from notification
function viewResetRequest(requestId) {
    // Switch to reset requests tab
    document.querySelectorAll('.nav-tab').forEach(tab => {
        tab.classList.remove('active');
        if (tab.getAttribute('data-tab') === 'reset-requests') {
            tab.classList.add('active');
        }
    });
    
    document.querySelectorAll('.content-section').forEach(section => {
        section.classList.remove('active-section');
    });
    
    const resetSection = document.getElementById('reset-requests-section');
    if (resetSection) resetSection.classList.add('active-section');
    
    // Highlight the specific request
    setTimeout(() => {
        const row = document.getElementById(`request-row-${requestId}`);
        if (row) {
            row.style.backgroundColor = '#fff3cd';
            row.scrollIntoView({ behavior: 'smooth', block: 'center' });
            setTimeout(() => {
                row.style.backgroundColor = '';
            }, 3000);
        }
    }, 100);
}

// Mark all notifications as read
async function markAllNotificationsRead() {
    try {
        const response = await fetch('/TESDA-ATTENDANCE/php/mark_notifications_read.php', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' }
        });
        
        const data = await response.json();
        
        if (data.success) {
            const notificationCount = document.getElementById('notificationCount');
            if (notificationCount) notificationCount.textContent = '0';
            loadNotifications();
        }
    } catch (error) {
        console.error('Error marking notifications read:', error);
    }
}

// Toggle notification dropdown
function initNotificationBell() {
    const bell = document.getElementById('notificationBell');
    const dropdown = document.getElementById('notificationDropdown');
    
    if (bell) {
        bell.addEventListener('click', function(e) {
            e.stopPropagation();
            if (dropdown) {
                const isVisible = dropdown.style.display === 'block';
                dropdown.style.display = isVisible ? 'none' : 'block';
                if (!isVisible) {
                    loadNotifications();
                }
            }
        });
    }
    
    // Close dropdown when clicking outside
    document.addEventListener('click', function() {
        if (dropdown) dropdown.style.display = 'none';
    });
}

// ==================== AUTHENTICATION ====================

// Check login and advisor status
async function checkLogin() {
    try {
        const response = await fetch('/TESDA-ATTENDANCE/php/get_session.php');
        const data = await response.json();
        
        console.log('Session data:', data);
        
        if (!data.logged_in) {
            window.location.href = '/TESDA-ATTENDANCE/html/IDLE_home.html';
            return;
        }
        
        // Verify this is actually an advisor session
        if (!data.is_advisor && data.user_type !== 'admin' && data.user_type !== 'advisor') {
            console.error('Session corrupted: Not an advisor session');
            window.location.href = '/TESDA-ATTENDANCE/html/IDLE_home.html';
            return;
        }
        
        // Check if user is an advisor (additional verification)
        const advisorCheck = await fetch('/TESDA-ATTENDANCE/php/check_advisor.php');
        const advisorData = await advisorCheck.json();
        
        console.log('Advisor check:', advisorData);
        
        if (!advisorData.is_advisor) {
            window.location.href = '/TESDA-ATTENDANCE/html/Homepage.html';
            return;
        }
        
        currentAdvisorId = advisorData.advisor_id;
        const headerTitle = document.querySelector('.admin-header h1');
        if (headerTitle) headerTitle.innerHTML += ` - ${advisorData.advisor_name}`;
        
        // Load all data
        loadStudents();
        loadPatternTable();
        loadStudentSelect();
        loadResetRequests();
        loadNotifications();
        
    } catch (error) {
        console.error('Login check error:', error);
        window.location.href = '/TESDA-ATTENDANCE/html/IDLE_home.html';
    }
}

// ==================== STUDENT MANAGEMENT ====================

// Load students under this advisor
async function loadStudents() {
    try {
        const response = await fetch('/TESDA-ATTENDANCE/php/get_advisor_students.php');
        
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        const data = await response.json();
        console.log('Students data:', data);
        
        if (data.success) {
            const tbody = document.getElementById('students-list');
            const totalStudentsEl = document.getElementById('total-students');
            const totalHoursEl = document.getElementById('total-hours');
            
            if (totalStudentsEl) totalStudentsEl.textContent = data.students.length;
            
            let totalCompleted = 0;
            let html = '';
            
            if (data.students.length === 0) {
                html = '<tr><td colspan="7" class="loading-text">No students assigned to you yet.</td></tr>';
            } else {
                data.students.forEach(student => {
                    totalCompleted += student.completed_hours;
                    html += `
                        <tr id="student-row-${student.id}">
                            <td>${student.full_name}</td>
                            <td>${student.school || '—'}</td>
                            <td>${student.position || '—'}</td>
                            <td class="required-hours-cell">
                                <span class="hours-display">${student.required_hours}</span>
                                <input type="number" class="hours-input" value="${student.required_hours}" style="display:none;" min="0" max="1000">
                            </td>
                            <td>${Math.floor(student.completed_hours)} hrs</td>
                            <td>${Math.floor(student.remaining_hours)} hrs</td>
                            <td>
                                <button class="edit-btn" onclick="editHours(${student.id})">
                                    <i class="fas fa-edit"></i> Edit
                                </button>
                                <button class="save-btn" onclick="saveHours(${student.id})" style="display:none;">
                                    <i class="fas fa-save"></i> Save
                                </button>
                                <button class="cancel-btn" onclick="cancelEdit(${student.id})" style="display:none;">
                                    <i class="fas fa-times"></i> Cancel
                                </button>
                            </td>
                        </tr>
                    `;
                });
            }
            
            if (totalHoursEl) totalHoursEl.textContent = Math.floor(totalCompleted);
            if (tbody) tbody.innerHTML = html;
        } else {
            showMessage('Error loading students: ' + (data.message || 'Unknown error'), 'error');
        }
    } catch (error) {
        console.error('Error loading students:', error);
        showMessage('Error loading students: ' + error.message, 'error');
        const studentsList = document.getElementById('students-list');
        if (studentsList) studentsList.innerHTML = '<tr><td colspan="7" class="loading-text">Error loading students. Please refresh the page.</td></tr>';
    }
}

// Edit hours function
function editHours(studentId) {
    const row = document.getElementById(`student-row-${studentId}`);
    if (!row) return;
    
    const displaySpan = row.querySelector('.hours-display');
    const input = row.querySelector('.hours-input');
    const editBtn = row.querySelector('.edit-btn');
    const saveBtn = row.querySelector('.save-btn');
    const cancelBtn = row.querySelector('.cancel-btn');
    
    if (displaySpan) displaySpan.style.display = 'none';
    if (input) input.style.display = 'inline-block';
    if (editBtn) editBtn.style.display = 'none';
    if (saveBtn) saveBtn.style.display = 'inline-block';
    if (cancelBtn) cancelBtn.style.display = 'inline-block';
}

// Cancel edit
function cancelEdit(studentId) {
    const row = document.getElementById(`student-row-${studentId}`);
    if (!row) return;
    
    const displaySpan = row.querySelector('.hours-display');
    const input = row.querySelector('.hours-input');
    const editBtn = row.querySelector('.edit-btn');
    const saveBtn = row.querySelector('.save-btn');
    const cancelBtn = row.querySelector('.cancel-btn');
    
    if (input && displaySpan) input.value = displaySpan.textContent;
    
    if (displaySpan) displaySpan.style.display = 'inline-block';
    if (input) input.style.display = 'none';
    if (editBtn) editBtn.style.display = 'inline-block';
    if (saveBtn) saveBtn.style.display = 'none';
    if (cancelBtn) cancelBtn.style.display = 'none';
}

// Save hours function
async function saveHours(studentId) {
    const row = document.getElementById(`student-row-${studentId}`);
    if (!row) return;
    
    const input = row.querySelector('.hours-input');
    const newHours = parseInt(input ? input.value : 0);
    
    if (isNaN(newHours) || newHours < 0) {
        showMessage('Please enter a valid number of hours', 'error');
        return;
    }
    
    const saveBtn = row.querySelector('.save-btn');
    const cancelBtn = row.querySelector('.cancel-btn');
    const originalText = saveBtn ? saveBtn.innerHTML : '';
    
    if (saveBtn) {
        saveBtn.disabled = true;
        saveBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Saving...';
    }
    if (cancelBtn) cancelBtn.disabled = true;
    
    try {
        const response = await fetch('/TESDA-ATTENDANCE/php/update_student_hours.php', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ student_id: studentId, required_hours: newHours })
        });
        
        const data = await response.json();
        console.log('Save response:', data);
        
        if (data.success) {
            showMessage('Hours updated successfully!', 'success');
            loadStudents();
        } else {
            showMessage('Error: ' + data.message, 'error');
            cancelEdit(studentId);
        }
    } catch (error) {
        console.error('Error saving hours:', error);
        showMessage('Error saving hours: ' + error.message, 'error');
        cancelEdit(studentId);
    } finally {
        if (saveBtn) {
            saveBtn.disabled = false;
            saveBtn.innerHTML = originalText;
        }
        if (cancelBtn) cancelBtn.disabled = false;
    }
}

// ==================== PATTERN TABLE ====================

// Load pattern table
function loadPatternTable() {
    const pattern = [
        { week: 'Week 1', days: ['Onsite', 'Onsite', 'Onsite', 'Rest', 'WFH', 'WFH'] },
        { week: 'Week 2', days: ['WFH', 'Onsite', 'Onsite', 'Onsite', 'Rest', 'WFH'] },
        { week: 'Week 3', days: ['WFH', 'WFH', 'Onsite', 'Onsite', 'Onsite', 'Rest'] },
        { week: 'Week 4', days: ['Rest', 'WFH', 'WFH', 'Onsite', 'Onsite', 'Onsite'] }
    ];
    
    const tbody = document.getElementById('pattern-table');
    if (!tbody) return;
    
    let html = '';
    pattern.forEach(week => {
        html += '<tr>';
        html += `<td><strong>${week.week}</strong></td>`;
        week.days.forEach(day => {
            let dayClass = '';
            if (day === 'Onsite') dayClass = 'onsite';
            else if (day === 'WFH') dayClass = 'wfh';
            else if (day === 'Rest') dayClass = 'rest';
            html += `<td class="${dayClass}">${day}</td>`;
        });
        html += '</tr>';
    });
    
    tbody.innerHTML = html;
}

// ==================== ATTENDANCE REPORTS ====================

// Verify advisor session
async function verifyAdvisorSession() {
    try {
        const response = await fetch('/TESDA-ATTENDANCE/php/get_session.php');
        const data = await response.json();
        
        console.log('Session verification:', data);
        
        if (!data.logged_in) {
            window.location.href = '/TESDA-ATTENDANCE/html/IDLE_home.html';
            return false;
        }
        
        if (!data.is_advisor && !data.is_admin) {
            console.error('User is not an advisor');
            window.location.href = '/TESDA-ATTENDANCE/html/Homepage.html';
            return false;
        }
        
        return true;
    } catch (error) {
        console.error('Session verification error:', error);
        return false;
    }
}

// Load student select dropdown for reports
async function loadStudentSelect() {
    try {
        const response = await fetch('/TESDA-ATTENDANCE/php/get_advisor_students.php');
        const data = await response.json();
        
        if (data.success) {
            const select = document.getElementById('report-student');
            if (!select) return;
            
            let options = '<option value="">Select a student...</option>';
            data.students.forEach(student => {
                options += `<option value="${student.id}">${student.full_name}</option>`;
            });
            select.innerHTML = options;
        }
    } catch (error) {
        console.error('Error loading students for report:', error);
    }
}

// Load attendance report
async function loadAttendanceReport() {
    const studentId = document.getElementById('report-student')?.value;
    
    if (!studentId) {
        showMessage('Please select a student', 'error');
        return;
    }
    
    try {
        const response = await fetch(`/TESDA-ATTENDANCE/php/get_student_attendance.php?student_id=${studentId}`);
        const data = await response.json();
        
        if (data.success) {
            displayAttendanceReport(data);
        } else {
            showMessage('Error loading report: ' + data.message, 'error');
        }
    } catch (error) {
        console.error('Error loading report:', error);
        showMessage('Error loading report', 'error');
    }
}

// Display attendance report
function displayAttendanceReport(data) {
    const container = document.getElementById('attendance-report');
    if (!container) return;
    
    if (!data.logs || data.logs.length === 0) {
        container.innerHTML = '<p class="loading-text">No attendance records found for this student.</p>';
        return;
    }
    
    let html = `
        <h3>${data.student_name} - Attendance Summary</h3>
        <div class="stats-summary" style="margin-bottom: 20px;">
            <div class="stat-badge">
                <i class="fas fa-calendar-check"></i>
                <span>${data.summary.total_days_worked}</span> Days Worked
            </div>
            <div class="stat-badge">
                <i class="fas fa-clock"></i>
                <span>${data.summary.total_hours_formatted}</span> Total Hours
            </div>
            <div class="stat-badge">
                <i class="fas fa-chart-line"></i>
                <span>${data.summary.attendance_rate}%</span> Attendance Rate
            </div>
            <div class="stat-badge">
                <i class="fas fa-exclamation-triangle"></i>
                <span>${data.summary.late_count}</span> Late Days
            </div>
        </div>
        
        <div class="table-container">
            <table class="report-table">
                <thead>
                    <tr>
                        <th>Date</th>
                        <th>Day</th>
                        <th>Time In</th>
                        <th>Time Out</th>
                        <th>Hours</th>
                        <th>Status</th>
                    </tr>
                </thead>
                <tbody>
    `;
    
    data.logs.forEach(log => {
        let statusClass = '';
        if (log.status === 'Late') statusClass = 'status-late';
        else if (log.status === 'On Time') statusClass = 'status-ontime';
        else if (log.status && log.status.includes('Completed')) statusClass = 'status-completed';
        
        html += `
            <tr>
                <td>${formatDate(log.log_date)}</td>
                <td>${log.day_of_week || '—'}</td>
                <td>${log.time_in_formatted || '—'}</td>
                <td>${log.time_out_formatted || '—'}</td>
                <td>${log.hours_display || '—'}</td>
                <td><span class="status-badge ${statusClass}">${log.status || '—'}</span></td>
            </tr>
        `;
    });
    
    html += `
                </tbody>
            </table>
        </div>
    `;
    
    container.innerHTML = html;
}

// ==================== SCHEDULE SETTINGS ====================

// Update schedule time
async function updateScheduleTime() {
    const month = document.getElementById('schedule-month')?.value;
    const startTime = document.getElementById('start-time')?.value;
    const endTime = document.getElementById('end-time')?.value;
    
    const updateBtn = document.querySelector('#update-btn');
    if (!updateBtn) return;
    
    const originalText = updateBtn.innerHTML;
    updateBtn.disabled = true;
    updateBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Updating...';
    
    try {
        const response = await fetch('/TESDA-ATTENDANCE/php/update_schedule_time.php', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ 
                month: month, 
                start_time: startTime, 
                end_time: endTime 
            })
        });
        
        const data = await response.json();
        
        if (data.success) {
            showMessage('Schedule time updated successfully!', 'success');
        } else {
            showMessage('Error: ' + data.message, 'error');
            if (data.message.includes('Unauthorized') || data.message.includes('Not logged in')) {
                setTimeout(() => {
                    window.location.href = '/TESDA-ATTENDANCE/html/IDLE_home.html';
                }, 2000);
            }
        }
    } catch (error) {
        console.error('Error updating schedule:', error);
        showMessage('Error updating schedule. Please try again.', 'error');
    } finally {
        updateBtn.disabled = false;
        updateBtn.innerHTML = originalText;
    }
}

// ==================== UTILITY FUNCTIONS ====================

// Format date
function formatDate(dateString) {
    if (!dateString) return '—';
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

// Show message
function showMessage(message, type) {
    const messageDiv = document.getElementById('message');
    if (!messageDiv) return;
    
    messageDiv.textContent = message;
    messageDiv.className = `message ${type}`;
    messageDiv.style.display = 'block';
    
    setTimeout(() => {
        messageDiv.style.display = 'none';
        messageDiv.className = 'message';
    }, 3000);
}

// Navigation tabs
function initNavigation() {
    const tabs = document.querySelectorAll('.nav-tab');
    
    tabs.forEach(tab => {
        tab.addEventListener('click', () => {
            const tabName = tab.getAttribute('data-tab');
            
            // Update active tab
            tabs.forEach(t => t.classList.remove('active'));
            tab.classList.add('active');
            
            // Show corresponding section
            document.querySelectorAll('.content-section').forEach(section => {
                section.classList.remove('active-section');
            });
            
            const targetSection = document.getElementById(`${tabName}-section`);
            if (targetSection) targetSection.classList.add('active-section');
            
            // Load data based on tab
            if (tabName === 'reset-requests') {
                loadResetRequests();
            } else if (tabName === 'students') {
                loadStudents();
            }
        });
    });
}

// Logout function
function logout() {
    if (confirm('Are you sure you want to logout?')) {
        window.location.href = '/TESDA-ATTENDANCE/php/logout.php';
    }
}

// ==================== INITIALIZATION ====================

// Initialize when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    console.log('✅ Advisor Dashboard Initialized');
    checkLogin();
    initNavigation();
    initNotificationBell();
    
    // Auto-refresh notifications every 30 seconds
    setInterval(() => {
        const resetSection = document.getElementById('reset-requests-section');
        if (resetSection && resetSection.classList.contains('active-section')) {
            loadResetRequests();
        }
        loadNotifications();
    }, 30000);
});