// ============================================
// NOVA ROOM SPA - ADMIN PANEL
// Complete Administration System
// ============================================

'use strict';

class AdminPanel {
    constructor() {
        // DOM Elements
        this.sidebar = document.getElementById('admin-sidebar');
        this.sidebarToggle = document.getElementById('sidebar-toggle');
        this.sidebarOverlay = document.getElementById('sidebar-overlay');
        this.contentArea = document.getElementById('admin-content');
        this.searchInput = document.getElementById('admin-search');
        this.notificationPanel = document.getElementById('notification-panel');
        this.notificationToggle = document.getElementById('notification-toggle');
        
        // State
        this.isSidebarOpen = window.innerWidth > 991;
        this.isNotificationOpen = false;
        this.currentPage = null;
        this.unsavedChanges = false;
        
        // Configuration
        this.autoSaveInterval = 60000; // 1 minute
        this.debounceTime = 300;
        
        this.init();
    }

    init() {
        this.setupSidebar();
        this.setupNavigation();
        this.setupSearch();
        this.setupNotifications();
        this.setupAutoSave();
        this.setupKeyboardShortcuts();
        this.loadUserSettings();
        this.initCharts();
        this.handleUnsavedChanges();
        
        // Log admin access
        this.logActivity('Admin panel accessed');
    }

    // ============================================
    // SIDEBAR
    // ============================================

    setupSidebar() {
        this.sidebarToggle?.addEventListener('click', () => this.toggleSidebar());
        this.sidebarOverlay?.addEventListener('click', () => this.closeSidebar());
        
        // Handle window resize
        window.addEventListener('resize', NovaUtils.debounce(() => {
            if (window.innerWidth > 991) {
                this.openSidebar();
            } else {
                this.closeSidebar();
            }
        }, 250));

        // Active menu item
        this.highlightActiveMenuItem();
    }

    toggleSidebar() {
        if (this.isSidebarOpen) {
            this.closeSidebar();
        } else {
            this.openSidebar();
        }
    }

    openSidebar() {
        this.isSidebarOpen = true;
        this.sidebar?.classList.add('active');
        this.sidebarOverlay?.classList.add('active');
        document.body.classList.add('sidebar-open');
    }

    closeSidebar() {
        this.isSidebarOpen = false;
        this.sidebar?.classList.remove('active');
        this.sidebarOverlay?.classList.remove('active');
        document.body.classList.remove('sidebar-open');
    }

    highlightActiveMenuItem() {
        const currentPath = window.location.pathname;
        const menuItems = document.querySelectorAll('.sidebar-menu a');
        
        menuItems.forEach(item => {
            if (item.getAttribute('href') === currentPath) {
                item.classList.add('active');
                // Expand parent menu if exists
                const parentMenu = item.closest('.has-submenu');
                if (parentMenu) {
                    parentMenu.classList.add('open');
                }
            }
        });
    }

    // ============================================
    // NAVIGATION
    // ============================================

    setupNavigation() {
        // Submenu toggles
        document.querySelectorAll('.has-submenu > a').forEach(link => {
            link.addEventListener('click', (e) => {
                e.preventDefault();
                const parent = link.parentElement;
                parent.classList.toggle('open');
                
                // Collapse other submenus
                document.querySelectorAll('.has-submenu').forEach(item => {
                    if (item !== parent) {
                        item.classList.remove('open');
                    }
                });
            });
        });

        // AJAX page loading (SPA-like)
        document.querySelectorAll('[data-ajax-load]').forEach(link => {
            link.addEventListener('click', (e) => {
                e.preventDefault();
                const url = link.getAttribute('href');
                this.loadPage(url);
            });
        });

        // Handle browser back/forward
        window.addEventListener('popstate', (e) => {
            if (e.state?.url) {
                this.loadPage(e.state.url, false);
            }
        });
    }

    async loadPage(url, pushState = true) {
        if (this.unsavedChanges) {
            const confirmed = await this.confirmNavigation();
            if (!confirmed) return;
        }
        
        this.showLoader();
        
        try {
            const response = await fetch(url, {
                headers: {
                    'X-Requested-With': 'XMLHttpRequest'
                }
            });
            
            if (response.ok) {
                const html = await response.text();
                const parser = new DOMParser();
                const doc = parser.parseFromString(html, 'text/html');
                
                // Update content
                const newContent = doc.getElementById('admin-content');
                if (this.contentArea && newContent) {
                    this.contentArea.innerHTML = newContent.innerHTML;
                }
                
                // Update title
                document.title = doc.title;
                
                // Update URL
                if (pushState) {
                    history.pushState({ url: url }, '', url);
                }
                
                // Reinitialize components
                this.reinitializeComponents();
                
                // Scroll to top
                window.scrollTo({ top: 0, behavior: 'smooth' });
                
                // Update active menu
                this.highlightActiveMenuItem();
                
                // Close sidebar on mobile
                if (window.innerWidth <= 991) {
                    this.closeSidebar();
                }
            } else {
                NovaUtils.showToast('Failed to load page', 'error');
            }
        } catch (error) {
            console.error('Navigation error:', error);
            NovaUtils.showToast('Connection error', 'error');
        } finally {
            this.hideLoader();
        }
    }

    reinitializeComponents() {
        // Reinitialize form validators
        document.querySelectorAll('form[data-validate]').forEach(form => {
            new FormValidator(form);
        });
        
        // Reinitialize charts
        this.initCharts();
        
        // Reinitialize data tables
        this.initDataTables();
        
        // Reinitialize image uploads
        this.initImageUploads();
    }

    // ============================================
    // SEARCH
    // ============================================

    setupSearch() {
        if (!this.searchInput) return;
        
        this.searchInput.addEventListener('input', NovaUtils.debounce((e) => {
            this.performSearch(e.target.value);
        }, this.debounceTime));
    }

    async performSearch(query) {
        if (query.length < 2) return;
        
        try {
            const response = await fetch(`/admin/api/search?q=${encodeURIComponent(query)}`);
            const data = await response.json();
            
            this.displaySearchResults(data.results);
        } catch (error) {
            console.error('Search error:', error);
        }
    }

    displaySearchResults(results) {
        let resultsContainer = document.getElementById('search-results-dropdown');
        
        if (!resultsContainer) {
            resultsContainer = document.createElement('div');
            resultsContainer.id = 'search-results-dropdown';
            resultsContainer.className = 'search-results-dropdown';
            this.searchInput.parentElement.appendChild(resultsContainer);
        }
        
        if (!results || results.length === 0) {
            resultsContainer.innerHTML = `
                <div class="search-no-results">
                    <p>No results found</p>
                </div>
            `;
        } else {
            resultsContainer.innerHTML = results.map(result => `
                <a href="${result.url}" class="search-result-item">
                    <span class="result-icon">${result.icon || '📄'}</span>
                    <div class="result-info">
                        <strong>${result.title}</strong>
                        <small>${result.type}</small>
                    </div>
                </a>
            `).join('');
        }
        
        resultsContainer.style.display = 'block';
        
        // Hide on click outside
        const hideResults = (e) => {
            if (!e.target.closest('.search-container')) {
                resultsContainer.style.display = 'none';
                document.removeEventListener('click', hideResults);
            }
        };
        document.addEventListener('click', hideResults);
    }

    // ============================================
    // NOTIFICATIONS
    // ============================================

    setupNotifications() {
        this.notificationToggle?.addEventListener('click', () => this.toggleNotificationPanel());
        
        // Close button
        document.getElementById('close-notifications')?.addEventListener('click', () => {
            this.closeNotificationPanel();
        });
        
        // Mark all as read
        document.getElementById('mark-all-read')?.addEventListener('click', () => {
            this.markAllNotificationsRead();
        });
        
        // Poll for new notifications
        setInterval(() => this.fetchNotifications(), 30000);
        this.fetchNotifications();
    }

    toggleNotificationPanel() {
        if (this.isNotificationOpen) {
            this.closeNotificationPanel();
        } else {
            this.openNotificationPanel();
        }
    }

    openNotificationPanel() {
        this.isNotificationOpen = true;
        this.notificationPanel?.classList.add('active');
    }

    closeNotificationPanel() {
        this.isNotificationOpen = false;
        this.notificationPanel?.classList.remove('active');
    }

    async fetchNotifications() {
        try {
            const response = await fetch('/api/notifications?unread=true');
            const data = await response.json();
            
            if (data.notifications) {
                this.renderNotifications(data.notifications);
                this.updateNotificationBadge(data.unread_count);
            }
        } catch (error) {
            console.error('Notification fetch error:', error);
        }
    }

    renderNotifications(notifications) {
        const list = document.getElementById('notifications-list');
        if (!list) return;
        
        if (notifications.length === 0) {
            list.innerHTML = `
                <div class="empty-notifications">
                    <i class="icon-bell-off"></i>
                    <p>No new notifications</p>
                </div>
            `;
            return;
        }
        
        list.innerHTML = notifications.map(notif => `
            <div class="notification-item ${notif.is_read ? '' : 'unread'}" 
                 data-id="${notif.id}"
                 onclick="window.adminPanel.markNotificationRead(${notif.id}, '${notif.link || ''}')">
                <div class="notification-icon ${notif.type}">
                    <i class="icon-${notif.icon || 'bell'}"></i>
                </div>
                <div class="notification-content">
                    <strong>${notif.title}</strong>
                    <p>${notif.message}</p>
                    <small>${NovaUtils.formatDate(notif.created_at, 'time')}</small>
                </div>
            </div>
        `).join('');
    }

    updateNotificationBadge(count) {
        const badge = this.notificationToggle?.querySelector('.badge');
        if (badge) {
            if (count > 0) {
                badge.textContent = count > 99 ? '99+' : count;
                badge.style.display = 'flex';
            } else {
                badge.style.display = 'none';
            }
        }
    }

    async markNotificationRead(id, link) {
        try {
            await fetch(`/api/notifications/${id}/read`, {
                method: 'POST',
                headers: { 'X-CSRFToken': CONFIG.csrfToken }
            });
            
            if (link) {
                window.location.href = link;
            }
        } catch (error) {
            console.error('Mark notification error:', error);
        }
    }

    async markAllNotificationsRead() {
        try {
            await fetch('/api/notifications/read-all', {
                method: 'POST',
                headers: { 'X-CSRFToken': CONFIG.csrfToken }
            });
            
            this.updateNotificationBadge(0);
            this.closeNotificationPanel();
            NovaUtils.showToast('All notifications marked as read', 'success');
        } catch (error) {
            console.error('Mark all read error:', error);
        }
    }

    // ============================================
    // AUTO SAVE
    // ============================================

    setupAutoSave() {
        // Auto-save forms
        setInterval(() => {
            const form = document.querySelector('form[data-auto-save]');
            if (form && this.unsavedChanges) {
                this.autoSaveForm(form);
            }
        }, this.autoSaveInterval);
        
        // Track changes
        document.addEventListener('change', (e) => {
            if (e.target.closest('form[data-auto-save]')) {
                this.unsavedChanges = true;
            }
        });
        
        document.addEventListener('input', (e) => {
            if (e.target.closest('form[data-auto-save]')) {
                this.unsavedChanges = true;
            }
        });
    }

    async autoSaveForm(form) {
        const formData = new FormData(form);
        formData.append('auto_save', 'true');
        
        try {
            const response = await fetch(form.action, {
                method: 'POST',
                headers: { 'X-CSRFToken': CONFIG.csrfToken },
                body: formData
            });
            
            if (response.ok) {
                this.unsavedChanges = false;
                NovaUtils.showToast('Draft saved automatically', 'info');
            }
        } catch (error) {
            console.error('Auto-save error:', error);
        }
    }

    // ============================================
    // KEYBOARD SHORTCUTS
    // ============================================

    setupKeyboardShortcuts() {
        document.addEventListener('keydown', (e) => {
            // Don't trigger shortcuts when typing in inputs
            if (e.target.matches('input, textarea, [contenteditable]')) return;
            
            switch (e.key) {
                case 'b':
                    if (e.ctrlKey || e.metaKey) {
                        e.preventDefault();
                        this.toggleSidebar();
                    }
                    break;
                    
                case 'n':
                    if (e.ctrlKey || e.metaKey) {
                        e.preventDefault();
                        this.toggleNotificationPanel();
                    }
                    break;
                    
                case 's':
                    if (e.ctrlKey || e.metaKey) {
                        e.preventDefault();
                        const form = document.querySelector('form');
                        if (form) form.requestSubmit();
                    }
                    break;
                    
                case 'Escape':
                    this.closeSidebar();
                    this.closeNotificationPanel();
                    break;
            }
        });
    }

    // ============================================
    // CHARTS & ANALYTICS
    // ============================================

    initCharts() {
        // Revenue chart
        const revenueChart = document.getElementById('revenue-chart');
        if (revenueChart && typeof Chart !== 'undefined') {
            this.createRevenueChart(revenueChart);
        }
        
        // Bookings chart
        const bookingsChart = document.getElementById('bookings-chart');
        if (bookingsChart && typeof Chart !== 'undefined') {
            this.createBookingsChart(bookingsChart);
        }
        
        // Services pie chart
        const servicesChart = document.getElementById('services-chart');
        if (servicesChart && typeof Chart !== 'undefined') {
            this.createServicesChart(servicesChart);
        }
    }

    createRevenueChart(canvas) {
        const ctx = canvas.getContext('2d');
        
        new Chart(ctx, {
            type: 'line',
            data: {
                labels: JSON.parse(canvas.dataset.labels || '[]'),
                datasets: [{
                    label: 'Revenue',
                    data: JSON.parse(canvas.dataset.values || '[]'),
                    borderColor: '#c9a84c',
                    backgroundColor: 'rgba(201,168,76,0.1)',
                    borderWidth: 2,
                    tension: 0.4,
                    fill: true,
                    pointBackgroundColor: '#c9a84c',
                    pointBorderColor: '#fff',
                    pointBorderWidth: 2,
                    pointRadius: 4,
                    pointHoverRadius: 6
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { display: false },
                    tooltip: {
                        backgroundColor: '#1a1a2e',
                        titleFont: { family: 'Inter' },
                        bodyFont: { family: 'Inter' },
                        callbacks: {
                            label: (context) => `$${context.parsed.y.toLocaleString()}`
                        }
                    }
                },
                scales: {
                    x: {
                        grid: { display: false },
                        ticks: { font: { family: 'Inter' } }
                    },
                    y: {
                        beginAtZero: true,
                        ticks: {
                            font: { family: 'Inter' },
                            callback: (value) => `$${value.toLocaleString()}`
                        }
                    }
                }
            }
        });
    }

    createBookingsChart(canvas) {
        const ctx = canvas.getContext('2d');
        
        new Chart(ctx, {
            type: 'bar',
            data: {
                labels: JSON.parse(canvas.dataset.labels || '[]'),
                datasets: [{
                    label: 'Bookings',
                    data: JSON.parse(canvas.dataset.values || '[]'),
                    backgroundColor: [
                        'rgba(201,168,76,0.8)',
                        'rgba(52,152,219,0.8)',
                        'rgba(46,204,113,0.8)',
                        'rgba(155,89,182,0.8)',
                        'rgba(230,126,34,0.8)'
                    ],
                    borderWidth: 0,
                    borderRadius: 8
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { display: false }
                },
                scales: {
                    x: {
                        grid: { display: false }
                    },
                    y: {
                        beginAtZero: true,
                        ticks: { stepSize: 1 }
                    }
                }
            }
        });
    }

    createServicesChart(canvas) {
        const ctx = canvas.getContext('2d');
        
        new Chart(ctx, {
            type: 'doughnut',
            data: {
                labels: JSON.parse(canvas.dataset.labels || '[]'),
                datasets: [{
                    data: JSON.parse(canvas.dataset.values || '[]'),
                    backgroundColor: [
                        '#c9a84c',
                        '#e2c97e',
                        '#a68a3e',
                        '#f0d78c',
                        '#8b7355'
                    ],
                    borderWidth: 2,
                    borderColor: '#fff'
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        position: 'bottom',
                        labels: {
                            padding: 20,
                            usePointStyle: true,
                            font: { family: 'Inter' }
                        }
                    }
                },
                cutout: '60%'
            }
        });
    }

    // ============================================
    // DATA TABLES
    // ============================================

    initDataTables() {
        document.querySelectorAll('.data-table').forEach(table => {
            this.enhanceTable(table);
        });
    }

    enhanceTable(table) {
        // Add search
        const searchInput = table.parentElement.querySelector('.table-search');
        if (searchInput) {
            searchInput.addEventListener('input', NovaUtils.debounce((e) => {
                this.filterTable(table, e.target.value);
            }, 300));
        }
        
        // Add sorting
        table.querySelectorAll('th[data-sort]').forEach(th => {
            th.addEventListener('click', () => {
                this.sortTable(table, th.dataset.sort, th.dataset.order || 'asc');
                th.dataset.order = th.dataset.order === 'asc' ? 'desc' : 'asc';
            });
        });
        
        // Add pagination
        this.setupTablePagination(table);
        
        // Add bulk actions
        this.setupBulkActions(table);
    }

    filterTable(table, query) {
        const rows = table.querySelectorAll('tbody tr');
        const searchTerm = query.toLowerCase();
        
        rows.forEach(row => {
            const text = row.textContent.toLowerCase();
            row.style.display = text.includes(searchTerm) ? '' : 'none';
        });
    }

    sortTable(table, column, order) {
        const tbody = table.querySelector('tbody');
        const rows = Array.from(tbody.querySelectorAll('tr'));
        const index = Array.from(table.querySelectorAll('th')).findIndex(th => th.dataset.sort === column);
        
        rows.sort((a, b) => {
            const aVal = a.children[index].textContent.trim();
            const bVal = b.children[index].textContent.trim();
            
            // Try numeric sort
            const aNum = parseFloat(aVal.replace(/[^0-9.-]/g, ''));
            const bNum = parseFloat(bVal.replace(/[^0-9.-]/g, ''));
            
            if (!isNaN(aNum) && !isNaN(bNum)) {
                return order === 'asc' ? aNum - bNum : bNum - aNum;
            }
            
            // String sort
            return order === 'asc' ? 
                aVal.localeCompare(bVal) : 
                bVal.localeCompare(aVal);
        });
        
        rows.forEach(row => tbody.appendChild(row));
    }

    setupTablePagination(table) {
        const rowsPerPage = 10;
        const rows = table.querySelectorAll('tbody tr');
        const totalPages = Math.ceil(rows.length / rowsPerPage);
        
        if (totalPages <= 1) return;
        
        let currentPage = 1;
        
        const showPage = (page) => {
            currentPage = page;
            const start = (page - 1) * rowsPerPage;
            const end = start + rowsPerPage;
            
            rows.forEach((row, i) => {
                row.style.display = i >= start && i < end ? '' : 'none';
            });
            
            this.updatePaginationControls(table, currentPage, totalPages);
        };
        
        // Create pagination controls
        const paginationContainer = document.createElement('div');
        paginationContainer.className = 'table-pagination';
        paginationContainer.innerHTML = `
            <button class="page-btn" data-page="prev" ${currentPage === 1 ? 'disabled' : ''}>
                Previous
            </button>
            <span class="page-info">Page ${currentPage} of ${totalPages}</span>
            <button class="page-btn" data-page="next" ${currentPage === totalPages ? 'disabled' : ''}>
                Next
            </button>
        `;
        
        table.parentElement.appendChild(paginationContainer);
        
        paginationContainer.addEventListener('click', (e) => {
            const btn = e.target.closest('.page-btn');
            if (!btn || btn.disabled) return;
            
            if (btn.dataset.page === 'prev' && currentPage > 1) {
                showPage(currentPage - 1);
            } else if (btn.dataset.page === 'next' && currentPage < totalPages) {
                showPage(currentPage + 1);
            }
        });
        
        showPage(1);
    }

    updatePaginationControls(table, currentPage, totalPages) {
        const container = table.parentElement.querySelector('.table-pagination');
        if (!container) return;
        
        const prevBtn = container.querySelector('[data-page="prev"]');
        const nextBtn = container.querySelector('[data-page="next"]');
        const info = container.querySelector('.page-info');
        
        if (prevBtn) prevBtn.disabled = currentPage === 1;
        if (nextBtn) nextBtn.disabled = currentPage === totalPages;
        if (info) info.textContent = `Page ${currentPage} of ${totalPages}`;
    }

    setupBulkActions(table) {
        const selectAll = table.querySelector('thead input[type="checkbox"]');
        const checkboxes = table.querySelectorAll('tbody input[type="checkbox"]');
        const bulkActionsBar = document.getElementById('bulk-actions-bar');
        
        if (!selectAll || !bulkActionsBar) return;
        
        selectAll.addEventListener('change', () => {
            checkboxes.forEach(cb => cb.checked = selectAll.checked);
            this.toggleBulkActions(bulkActionsBar, checkboxes);
        });
        
        checkboxes.forEach(cb => {
            cb.addEventListener('change', () => {
                this.toggleBulkActions(bulkActionsBar, checkboxes);
            });
        });
    }

    toggleBulkActions(bar, checkboxes) {
        const checkedCount = Array.from(checkboxes).filter(cb => cb.checked).length;
        
        if (checkedCount > 0) {
            bar.classList.add('active');
            bar.querySelector('.selected-count').textContent = checkedCount;
        } else {
            bar.classList.remove('active');
        }
    }

    // ============================================
    // IMAGE UPLOAD
    // ============================================

    initImageUploads() {
        document.querySelectorAll('.image-upload').forEach(uploadZone => {
            const input = uploadZone.querySelector('input[type="file"]');
            const preview = uploadZone.querySelector('.image-preview');
            
            uploadZone.addEventListener('click', () => input?.click());
            
            uploadZone.addEventListener('dragover', (e) => {
                e.preventDefault();
                uploadZone.classList.add('dragover');
            });
            
            uploadZone.addEventListener('dragleave', () => {
                uploadZone.classList.remove('dragover');
            });
            
            uploadZone.addEventListener('drop', (e) => {
                e.preventDefault();
                uploadZone.classList.remove('dragover');
                const file = e.dataTransfer.files[0];
                if (file) this.handleImageUpload(file, preview, input);
            });
            
            input?.addEventListener('change', (e) => {
                const file = e.target.files[0];
                if (file) this.handleImageUpload(file, preview, input);
            });
        });
    }

    handleImageUpload(file, preview, input) {
        if (!file.type.startsWith('image/')) {
            NovaUtils.showToast('Please upload an image file', 'error');
            return;
        }
        
        if (file.size > 5 * 1024 * 1024) {
            NovaUtils.showToast('Image must be less than 5MB', 'error');
            return;
        }
        
        const reader = new FileReader();
        reader.onload = (e) => {
            if (preview) {
                preview.innerHTML = `<img src="${e.target.result}" alt="Preview">`;
                preview.parentElement.classList.add('has-image');
            }
        };
        reader.readAsDataURL(file);
    }

    // ============================================
    // UTILITY FUNCTIONS
    // ============================================

    showLoader() {
        const loader = document.getElementById('admin-loader');
        if (loader) loader.style.display = 'flex';
    }

    hideLoader() {
        const loader = document.getElementById('admin-loader');
        if (loader) loader.style.display = 'none';
    }

    async confirmNavigation() {
        return new Promise((resolve) => {
            const confirmed = confirm('You have unsaved changes. Are you sure you want to leave?');
            resolve(confirmed);
        });
    }

    handleUnsavedChanges() {
        window.addEventListener('beforeunload', (e) => {
            if (this.unsavedChanges) {
                e.preventDefault();
                e.returnValue = '';
            }
        });
    }

    loadUserSettings() {
        const settings = NovaUtils.storage.get('admin_settings', {});
        
        // Apply theme
        if (settings.theme) {
            document.body.classList.add(`theme-${settings.theme}`);
        }
        
        // Apply sidebar state
        if (settings.sidebarCollapsed && window.innerWidth > 991) {
            document.body.classList.add('sidebar-collapsed');
        }
    }

    saveUserSettings(settings) {
        const current = NovaUtils.storage.get('admin_settings', {});
        NovaUtils.storage.set('admin_settings', { ...current, ...settings });
    }

    async logActivity(action, details = {}) {
        try {
            await fetch('/api/admin/log', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-CSRFToken': CONFIG.csrfToken
                },
                body: JSON.stringify({
                    action: action,
                    details: details,
                    timestamp: new Date().toISOString(),
                    url: window.location.pathname
                })
            });
        } catch (error) {
            console.error('Activity log error:', error);
        }
    }

    // ============================================
    // MODAL MANAGEMENT
    // ============================================

    openModal(modalId) {
        const modal = document.getElementById(modalId);
        if (modal) {
            modal.classList.add('active');
            document.body.classList.add('modal-open');
        }
    }

    closeModal(modalId) {
        const modal = document.getElementById(modalId);
        if (modal) {
            modal.classList.remove('active');
            document.body.classList.remove('modal-open');
        }
    }

    // ============================================
    // CONFIRMATION DIALOGS
    // ============================================

    async confirmAction(message, title = 'Are you sure?') {
        return new Promise((resolve) => {
            const confirmed = confirm(`${title}\n\n${message}`);
            resolve(confirmed);
        });
    }

    // ============================================
    // EXPORT FUNCTIONS
    // ============================================

    async exportData(type, format = 'csv') {
        try {
            const response = await fetch(`/admin/export/${type}?format=${format}`, {
                headers: { 'X-CSRFToken': CONFIG.csrfToken }
            });
            
            if (response.ok) {
                const blob = await response.blob();
                const url = window.URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `${type}_export_${new Date().toISOString().split('T')[0]}.${format}`;
                a.click();
                window.URL.revokeObjectURL(url);
                NovaUtils.showToast('Export completed successfully', 'success');
            }
        } catch (error) {
            console.error('Export error:', error);
            NovaUtils.showToast('Export failed', 'error');
        }
    }
}

// Initialize admin panel
document.addEventListener('DOMContentLoaded', () => {
    window.adminPanel = new AdminPanel();
});

// Export for use in inline scripts
window.AdminPanel = AdminPanel;
