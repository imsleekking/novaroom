// ============================================
// NOVA ROOM SPA - DASHBOARD
// Customer & Staff Dashboard Functionality
// ============================================

'use strict';

class Dashboard {
    constructor() {
        // DOM Elements
        this.dashboardGrid = document.getElementById('dashboard-grid');
        this.statsContainer = document.getElementById('stats-container');
        this.appointmentsList = document.getElementById('appointments-list');
        this.recentActivity = document.getElementById('recent-activity');
        this.upcomingBookings = document.getElementById('upcoming-bookings');
        this.favoriteServices = document.getElementById('favorite-services');
        this.membershipCard = document.getElementById('membership-card');
        this.rewardsPoints = document.getElementById('rewards-points');
        
        // Modals
        this.bookingDetailModal = document.getElementById('booking-detail-modal');
        this.cancelBookingModal = document.getElementById('cancel-booking-modal');
        this.rescheduleModal = document.getElementById('reschedule-modal');
        this.reviewModal = document.getElementById('review-modal');
        
        // State
        this.currentBooking = null;
        this.isLoading = false;
        this.activeTab = 'upcoming';
        
        // Configuration
        this.refreshInterval = 60000; // 1 minute
        this.animationDuration = 300;
        
        this.init();
    }

    init() {
        this.setupEventListeners();
        this.loadDashboardData();
        this.initCalendar();
        this.initCharts();
        this.startAutoRefresh();
        this.setupQuickActions();
        this.initBookingActions();
        this.loadNotifications();
    }

    // ============================================
    // EVENT LISTENERS
    // ============================================

    setupEventListeners() {
        // Tab switching
        document.querySelectorAll('.dashboard-tab').forEach(tab => {
            tab.addEventListener('click', (e) => {
                e.preventDefault();
                this.switchTab(tab.dataset.tab);
            });
        });

        // Filter buttons
        document.querySelectorAll('.filter-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                this.filterBookings(btn.dataset.filter);
                this.updateActiveFilter(btn);
            });
        });

        // Search bookings
        const searchInput = document.getElementById('booking-search');
        searchInput?.addEventListener('input', NovaUtils.debounce((e) => {
            this.searchBookings(e.target.value);
        }, 300));

        // Refresh button
        document.getElementById('refresh-dashboard')?.addEventListener('click', () => {
            this.refreshDashboard();
        });

        // Export button
        document.getElementById('export-bookings')?.addEventListener('click', () => {
            this.exportBookings();
        });
    }

    // ============================================
    // DATA LOADING
    // ============================================

    async loadDashboardData() {
        this.showLoader();
        
        try {
            const [stats, bookings, activity, services] = await Promise.all([
                this.fetchStats(),
                this.fetchBookings(),
                this.fetchRecentActivity(),
                this.fetchFavoriteServices()
            ]);
            
            this.renderStats(stats);
            this.renderBookings(bookings);
            this.renderRecentActivity(activity);
            this.renderFavoriteServices(services);
            this.updateMembershipInfo();
            this.updateRewardsPoints();
            
        } catch (error) {
            console.error('Dashboard load error:', error);
            NovaUtils.showToast('Unable to load dashboard data', 'error');
        } finally {
            this.hideLoader();
        }
    }

    async fetchStats() {
        const response = await fetch('/api/dashboard/stats');
        return await response.json();
    }

    async fetchBookings(filter = 'all') {
        const response = await fetch(`/api/dashboard/bookings?filter=${filter}`);
        return await response.json();
    }

    async fetchRecentActivity() {
        const response = await fetch('/api/dashboard/activity');
        return await response.json();
    }

    async fetchFavoriteServices() {
        const response = await fetch('/api/dashboard/favorites');
        return await response.json();
    }

    // ============================================
    // STATS RENDERING
    // ============================================

    renderStats(stats) {
        if (!this.statsContainer) return;
        
        const statsData = [
            {
                label: 'Total Bookings',
                value: stats.total_bookings || 0,
                icon: 'calendar-check',
                color: 'blue',
                change: stats.bookings_change || 0,
                trend: stats.bookings_trend || 'up'
            },
            {
                label: 'Completed',
                value: stats.completed_bookings || 0,
                icon: 'check-circle',
                color: 'green',
                change: stats.completed_change || 0,
                trend: stats.completed_trend || 'up'
            },
            {
                label: 'Upcoming',
                value: stats.upcoming_bookings || 0,
                icon: 'clock',
                color: 'purple',
                change: stats.upcoming_change || 0,
                trend: stats.upcoming_trend || 'up'
            },
            {
                label: 'Total Spent',
                value: NovaUtils.formatCurrency(stats.total_spent || 0),
                icon: 'dollar-sign',
                color: 'orange',
                prefix: '',
                change: stats.spent_change || 0,
                trend: stats.spent_trend || 'up'
            }
        ];

        this.statsContainer.innerHTML = statsData.map(stat => `
            <div class="stat-card fade-up">
                <div class="stat-card-icon ${stat.color}">
                    <i class="icon-${stat.icon}"></i>
                </div>
                <div class="stat-card-content">
                    <span class="stat-card-label">${stat.label}</span>
                    <span class="stat-card-value">${stat.prefix || ''}${stat.value}</span>
                    ${stat.change !== 0 ? `
                        <span class="stat-card-change ${stat.trend === 'up' ? 'positive' : 'negative'}">
                            <i class="icon-arrow-${stat.trend}"></i>
                            ${Math.abs(stat.change)}%
                        </span>
                    ` : ''}
                </div>
            </div>
        `).join('');
        
        // Animate stat cards
        this.animateStatCards();
    }

    animateStatCards() {
        const cards = this.statsContainer?.querySelectorAll('.stat-card');
        cards?.forEach((card, index) => {
            card.style.animationDelay = `${index * 100}ms`;
        });
    }

    // ============================================
    // BOOKINGS RENDERING
    // ============================================

    renderBookings(bookings) {
        if (!this.appointmentsList) return;

        if (!bookings || bookings.length === 0) {
            this.appointmentsList.innerHTML = `
                <div class="empty-state">
                    <div class="empty-icon">
                        <i class="icon-calendar"></i>
                    </div>
                    <h4>No Bookings Found</h4>
                    <p>You don't have any ${this.activeTab} bookings yet.</p>
                    <a href="/book" class="btn btn-primary btn-sm">Book Now</a>
                </div>
            `;
            return;
        }

        this.appointmentsList.innerHTML = bookings.map(booking => `
            <div class="appointment-card fade-up" data-booking-id="${booking.id}">
                <div class="appointment-header">
                    <div class="appointment-date">
                        <span class="date-day">${this.formatDay(booking.booking_date)}</span>
                        <span class="date-month">${this.formatMonth(booking.booking_date)}</span>
                    </div>
                    <div class="appointment-info">
                        <h4>${booking.service_name}</h4>
                        <span class="appointment-time">
                            <i class="icon-clock"></i>
                            ${NovaUtils.formatTime(booking.booking_time)}
                        </span>
                        <span class="appointment-duration">
                            <i class="icon-hourglass"></i>
                            ${booking.duration} min
                        </span>
                    </div>
                    <div class="appointment-status">
                        <span class="status-badge status-${booking.status}">
                            ${booking.status}
                        </span>
                        ${booking.booking_type === 'home_service' ? `
                            <span class="home-service-badge">
                                <i class="icon-home"></i> Home
                            </span>
                        ` : ''}
                    </div>
                </div>
                
                <div class="appointment-body">
                    <div class="appointment-details">
                        ${booking.staff_name ? `
                            <div class="detail-item">
                                <i class="icon-user"></i>
                                <span>Therapist: <strong>${booking.staff_name}</strong></span>
                            </div>
                        ` : ''}
                        ${booking.address ? `
                            <div class="detail-item">
                                <i class="icon-map-pin"></i>
                                <span>${booking.address}</span>
                            </div>
                        ` : ''}
                        <div class="detail-item">
                            <i class="icon-hash"></i>
                            <span>Booking #: <strong>${booking.booking_number}</strong></span>
                        </div>
                        ${booking.special_requests ? `
                            <div class="detail-item special-requests">
                                <i class="icon-message-square"></i>
                                <span>${booking.special_requests}</span>
                            </div>
                        ` : ''}
                    </div>
                    
                    <div class="price-info">
                        <span class="price-label">Total</span>
                        <span class="price-value">${NovaUtils.formatCurrency(booking.total)}</span>
                    </div>
                </div>
                
                <div class="appointment-actions">
                    <button class="btn btn-sm btn-outline" onclick="window.dashboard.viewBooking('${booking.id}')">
                        <i class="icon-eye"></i> View
                    </button>
                    ${booking.can_reschedule ? `
                        <button class="btn btn-sm btn-outline" onclick="window.dashboard.rescheduleBooking('${booking.id}')">
                            <i class="icon-edit"></i> Reschedule
                        </button>
                    ` : ''}
                    ${booking.can_cancel ? `
                        <button class="btn btn-sm btn-outline text-danger" onclick="window.dashboard.cancelBooking('${booking.id}')">
                            <i class="icon-x"></i> Cancel
                        </button>
                    ` : ''}
                    ${booking.can_review ? `
                        <button class="btn btn-sm btn-primary" onclick="window.dashboard.writeReview('${booking.id}')">
                            <i class="icon-star"></i> Review
                        </button>
                    ` : ''}
                </div>
            </div>
        `).join('');
    }

    // ============================================
    // RECENT ACTIVITY
    // ============================================

    renderRecentActivity(activities) {
        if (!this.recentActivity) return;

        if (!activities || activities.length === 0) {
            this.recentActivity.innerHTML = `
                <div class="empty-state small">
                    <p>No recent activity</p>
                </div>
            `;
            return;
        }

        this.recentActivity.innerHTML = `
            <div class="activity-timeline">
                ${activities.map(activity => `
                    <div class="activity-item fade-up">
                        <div class="activity-icon ${activity.type}">
                            <i class="icon-${this.getActivityIcon(activity.type)}"></i>
                        </div>
                        <div class="activity-content">
                            <p>${activity.description}</p>
                            <span class="activity-time">
                                ${this.formatTimeAgo(activity.created_at)}
                            </span>
                        </div>
                    </div>
                `).join('')}
            </div>
        `;
    }

    getActivityIcon(type) {
        const icons = {
            booking: 'calendar-plus',
            payment: 'credit-card',
            review: 'star',
            membership: 'award',
            profile: 'user',
            cancellation: 'calendar-x',
            reschedule: 'calendar-edit'
        };
        return icons[type] || 'circle';
    }

    // ============================================
    // FAVORITE SERVICES
    // ============================================

    renderFavoriteServices(services) {
        if (!this.favoriteServices) return;

        this.favoriteServices.innerHTML = services.map(service => `
            <div class="favorite-service-card" onclick="window.location.href='/service/${service.slug}'">
                <div class="service-image">
                    <img src="${service.image || '/static/images/placeholder-service.svg'}" 
                         alt="${service.name}"
                         loading="lazy">
                </div>
                <div class="service-info">
                    <h5>${service.name}</h5>
                    <div class="service-meta">
                        <span class="service-price">${NovaUtils.formatCurrency(service.price)}</span>
                        <span class="service-duration">
                            <i class="icon-clock"></i> ${service.duration} min
                        </span>
                    </div>
                    <div class="service-rating">
                        ${this.renderStars(service.rating)}
                        <span>(${service.review_count})</span>
                    </div>
                    <button class="btn btn-sm btn-primary btn-block mt-2">
                        Book Again
                    </button>
                </div>
            </div>
        `).join('');
    }

    renderStars(rating) {
        const fullStars = Math.floor(rating);
        const halfStar = rating % 1 >= 0.5;
        const emptyStars = 5 - fullStars - (halfStar ? 1 : 0);
        
        return `
            ${Array(fullStars).fill('<i class="icon-star filled"></i>').join('')}
            ${halfStar ? '<i class="icon-star-half"></i>' : ''}
            ${Array(emptyStars).fill('<i class="icon-star"></i>').join('')}
        `;
    }

    // ============================================
    // CALENDAR
    // ============================================

    initCalendar() {
        const calendarEl = document.getElementById('dashboard-calendar');
        if (!calendarEl) return;

        if (typeof FullCalendar !== 'undefined') {
            this.calendar = new FullCalendar.Calendar(calendarEl, {
                initialView: 'dayGridMonth',
                headerToolbar: {
                    left: 'prev,next today',
                    center: 'title',
                    right: 'dayGridMonth,timeGridWeek'
                },
                events: '/api/dashboard/calendar-events',
                eventClick: (info) => {
                    this.viewBooking(info.event.id);
                },
                eventDidMount: (info) => {
                    info.el.title = info.event.title;
                },
                height: 'auto',
                themeSystem: 'standard'
            });
            this.calendar.render();
        } else {
            // Fallback simple calendar
            this.renderSimpleCalendar(calendarEl);
        }
    }

    renderSimpleCalendar(container) {
        const today = new Date();
        const currentMonth = today.getMonth();
        const currentYear = today.getFullYear();
        
        container.innerHTML = this.generateCalendarHTML(currentYear, currentMonth);
        
        // Navigation
        container.querySelector('.calendar-prev')?.addEventListener('click', () => {
            this.changeMonth(-1);
        });
        container.querySelector('.calendar-next')?.addEventListener('click', () => {
            this.changeMonth(1);
        });
    }

    generateCalendarHTML(year, month) {
        const firstDay = new Date(year, month, 1);
        const lastDay = new Date(year, month + 1, 0);
        const startingDay = firstDay.getDay();
        const monthLength = lastDay.getDate();
        
        let html = `
            <div class="simple-calendar">
                <div class="calendar-header">
                    <button class="calendar-prev">&lt;</button>
                    <h4>${this.getMonthName(month)} ${year}</h4>
                    <button class="calendar-next">&gt;</button>
                </div>
                <div class="calendar-grid">
                    <div class="calendar-day-header">Sun</div>
                    <div class="calendar-day-header">Mon</div>
                    <div class="calendar-day-header">Tue</div>
                    <div class="calendar-day-header">Wed</div>
                    <div class="calendar-day-header">Thu</div>
                    <div class="calendar-day-header">Fri</div>
                    <div class="calendar-day-header">Sat</div>
        `;
        
        // Empty cells before first day
        for (let i = 0; i < startingDay; i++) {
            html += '<div class="calendar-day empty"></div>';
        }
        
        // Days of month
        const today = new Date();
        for (let day = 1; day <= monthLength; day++) {
            const isToday = day === today.getDate() && 
                           month === today.getMonth() && 
                           year === today.getFullYear();
            const hasBooking = this.checkBookingOnDate(year, month, day);
            
            html += `
                <div class="calendar-day ${isToday ? 'today' : ''} ${hasBooking ? 'has-booking' : ''}"
                     data-date="${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}">
                    ${day}
                    ${hasBooking ? '<span class="booking-dot"></span>' : ''}
                </div>
            `;
        }
        
        html += '</div></div>';
        return html;
    }

    checkBookingOnDate(year, month, day) {
        // This would check against loaded booking data
        return false;
    }

    changeMonth(delta) {
        // Implement month navigation
    }

    getMonthName(month) {
        const months = [
            'January', 'February', 'March', 'April', 'May', 'June',
            'July', 'August', 'September', 'October', 'November', 'December'
        ];
        return months[month];
    }

    // ============================================
    // BOOKING ACTIONS
    // ============================================

    async viewBooking(bookingId) {
        this.showLoader();
        
        try {
            const response = await fetch(`/api/bookings/${bookingId}`);
            const booking = await response.json();
            
            this.currentBooking = booking;
            this.renderBookingDetail(booking);
            this.openModal('booking-detail-modal');
            
        } catch (error) {
            console.error('View booking error:', error);
            NovaUtils.showToast('Unable to load booking details', 'error');
        } finally {
            this.hideLoader();
        }
    }

    renderBookingDetail(booking) {
        const modal = document.getElementById('booking-detail-content');
        if (!modal) return;
        
        modal.innerHTML = `
            <div class="booking-detail">
                <div class="detail-header">
                    <h3>Booking #${booking.booking_number}</h3>
                    <span class="status-badge status-${booking.status}">${booking.status}</span>
                </div>
                
                <div class="detail-grid">
                    <div class="detail-section">
                        <h5>Service Details</h5>
                        <p><strong>Service:</strong> ${booking.service_name}</p>
                        <p><strong>Date:</strong> ${NovaUtils.formatDate(booking.booking_date, 'long')}</p>
                        <p><strong>Time:</strong> ${NovaUtils.formatTime(booking.booking_time)}</p>
                        <p><strong>Duration:</strong> ${booking.duration} minutes</p>
                        <p><strong>Type:</strong> ${booking.booking_type === 'home_service' ? 'Home Service' : 'In-Store'}</p>
                    </div>
                    
                    <div class="detail-section">
                        <h5>Payment Details</h5>
                        <p><strong>Subtotal:</strong> ${NovaUtils.formatCurrency(booking.subtotal)}</p>
                        ${booking.discount > 0 ? `<p><strong>Discount:</strong> -${NovaUtils.formatCurrency(booking.discount)}</p>` : ''}
                        <p><strong>Tax:</strong> ${NovaUtils.formatCurrency(booking.tax)}</p>
                        <p><strong>Total:</strong> ${NovaUtils.formatCurrency(booking.total)}</p>
                        <p><strong>Payment Status:</strong> ${booking.payment_status}</p>
                    </div>
                    
                    ${booking.address ? `
                        <div class="detail-section">
                            <h5>Location</h5>
                            <p>${booking.address}</p>
                            ${booking.address_line2 ? `<p>${booking.address_line2}</p>` : ''}
                            <p>${booking.city}, ${booking.state} ${booking.zip_code}</p>
                        </div>
                    ` : ''}
                    
                    ${booking.staff_name ? `
                        <div class="detail-section">
                            <h5>Therapist</h5>
                            <div class="staff-info">
                                <img src="${booking.staff_image || '/static/images/placeholder-team.svg'}" 
                                     alt="${booking.staff_name}"
                                     class="staff-avatar">
                                <div>
                                    <p><strong>${booking.staff_name}</strong></p>
                                    <p class="text-muted">${booking.staff_specialty || ''}</p>
                                </div>
                            </div>
                        </div>
                    ` : ''}
                </div>
                
                ${booking.special_requests ? `
                    <div class="detail-section">
                        <h5>Special Requests</h5>
                        <p>${booking.special_requests}</p>
                    </div>
                ` : ''}
                
                ${booking.notes ? `
                    <div class="detail-section">
                        <h5>Notes</h5>
                        <p>${booking.notes}</p>
                    </div>
                ` : ''}
            </div>
        `;
    }

    async cancelBooking(bookingId) {
        this.currentBooking = bookingId;
        
        const modal = document.getElementById('cancel-booking-modal');
        if (modal) {
            this.openModal('cancel-booking-modal');
        }
    }

    async confirmCancelBooking() {
        if (!this.currentBooking) return;
        
        const reason = document.getElementById('cancel-reason')?.value;
        
        this.showLoader();
        
        try {
            const response = await fetch(`/api/bookings/${this.currentBooking}/cancel`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-CSRFToken': CONFIG.csrfToken
                },
                body: JSON.stringify({ reason })
            });
            
            const data = await response.json();
            
            if (data.success) {
                NovaUtils.showToast('Booking cancelled successfully', 'success');
                this.closeModal('cancel-booking-modal');
                this.refreshDashboard();
            } else {
                NovaUtils.showToast(data.message || 'Unable to cancel booking', 'error');
            }
        } catch (error) {
            console.error('Cancel booking error:', error);
            NovaUtils.showToast('An error occurred', 'error');
        } finally {
            this.hideLoader();
        }
    }

    async rescheduleBooking(bookingId) {
        this.currentBooking = bookingId;
        
        try {
            const response = await fetch(`/api/bookings/${bookingId}`);
            const booking = await response.json();
            
            // Populate reschedule modal
            const modal = document.getElementById('reschedule-modal');
            if (modal) {
                document.getElementById('reschedule-service').textContent = booking.service_name;
                document.getElementById('reschedule-current-date').textContent = 
                    NovaUtils.formatDate(booking.booking_date, 'long');
                document.getElementById('reschedule-current-time').textContent = 
                    NovaUtils.formatTime(booking.booking_time);
                
                this.openModal('reschedule-modal');
            }
        } catch (error) {
            console.error('Reschedule error:', error);
            NovaUtils.showToast('Unable to load booking for reschedule', 'error');
        }
    }

    async confirmReschedule() {
        const newDate = document.getElementById('reschedule-date')?.value;
        const newTime = document.getElementById('reschedule-time')?.value;
        
        if (!newDate || !newTime) {
            NovaUtils.showToast('Please select date and time', 'warning');
            return;
        }
        
        this.showLoader();
        
        try {
            const response = await fetch(`/api/bookings/${this.currentBooking}/reschedule`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-CSRFToken': CONFIG.csrfToken
                },
                body: JSON.stringify({
                    date: newDate,
                    time: newTime
                })
            });
            
            const data = await response.json();
            
            if (data.success) {
                NovaUtils.showToast('Booking rescheduled successfully', 'success');
                this.closeModal('reschedule-modal');
                this.refreshDashboard();
            } else {
                NovaUtils.showToast(data.message || 'Unable to reschedule', 'error');
            }
        } catch (error) {
            console.error('Reschedule error:', error);
            NovaUtils.showToast('An error occurred', 'error');
        } finally {
            this.hideLoader();
        }
    }

    writeReview(bookingId) {
        this.currentBooking = bookingId;
        this.openModal('review-modal');
    }

    async submitReview() {
        const rating = document.querySelector('input[name="rating"]:checked')?.value;
        const title = document.getElementById('review-title')?.value;
        const content = document.getElementById('review-content')?.value;
        
        if (!rating) {
            NovaUtils.showToast('Please select a rating', 'warning');
            return;
        }
        
        this.showLoader();
        
        try {
            const response = await fetch(`/api/bookings/${this.currentBooking}/review`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-CSRFToken': CONFIG.csrfToken
                },
                body: JSON.stringify({ rating, title, content })
            });
            
            const data = await response.json();
            
            if (data.success) {
                NovaUtils.showToast('Review submitted successfully', 'success');
                this.closeModal('review-modal');
                this.refreshDashboard();
            } else {
                NovaUtils.showToast(data.message || 'Unable to submit review', 'error');
            }
        } catch (error) {
            console.error('Review error:', error);
            NovaUtils.showToast('An error occurred', 'error');
        } finally {
            this.hideLoader();
        }
    }

    // ============================================
    // QUICK ACTIONS
    // ============================================

    setupQuickActions() {
        const actions = {
            'quick-book': () => window.location.href = '/book',
            'quick-gift': () => window.location.href = '/gift-cards',
            'quick-membership': () => window.location.href = '/memberships',
            'quick-contact': () => window.location.href = '/contact',
            'quick-chat': () => this.openChat(),
            'quick-profile': () => window.location.href = '/profile'
        };
        
        Object.entries(actions).forEach(([id, action]) => {
            document.getElementById(id)?.addEventListener('click', action);
        });
    }

    openChat() {
        const chatWidget = document.getElementById('chat-widget');
        if (chatWidget) {
            const toggle = chatWidget.querySelector('#chat-toggle');
            toggle?.click();
        }
    }

    // ============================================
    // FILTERING & SEARCHING
    // ============================================

    switchTab(tab) {
        this.activeTab = tab;
        
        document.querySelectorAll('.dashboard-tab').forEach(t => {
            t.classList.toggle('active', t.dataset.tab === tab);
        });
        
        this.filterBookings(tab);
    }

    async filterBookings(filter) {
        const bookings = await this.fetchBookings(filter);
        this.renderBookings(bookings);
    }

    updateActiveFilter(activeBtn) {
        document.querySelectorAll('.filter-btn').forEach(btn => {
            btn.classList.remove('active');
        });
        activeBtn.classList.add('active');
    }

    searchBookings(query) {
        const cards = document.querySelectorAll('.appointment-card');
        const searchTerm = query.toLowerCase();
        
        cards.forEach(card => {
            const text = card.textContent.toLowerCase();
            card.style.display = text.includes(searchTerm) ? '' : 'none';
        });
    }

    // ============================================
    // MEMBERSHIP & REWARDS
    // ============================================

    async updateMembershipInfo() {
        try {
            const response = await fetch('/api/dashboard/membership');
            const data = await response.json();
            
            if (data.membership && this.membershipCard) {
                this.renderMembershipCard(data.membership);
            }
        } catch (error) {
            console.error('Membership fetch error:', error);
        }
    }

    renderMembershipCard(membership) {
        if (!this.membershipCard) return;
        
        const daysLeft = this.getDaysLeft(membership.end_date);
        const progressPercent = this.calculateProgress(membership.start_date, membership.end_date);
        
        this.membershipCard.innerHTML = `
            <div class="membership-header">
                <div class="membership-tier">
                    <span class="tier-badge ${membership.plan_type}">${membership.plan_name}</span>
                </div>
                <div class="membership-status">
                    <span class="status-badge status-active">Active</span>
                </div>
            </div>
            
            <div class="membership-body">
                <div class="membership-progress">
                    <div class="progress-bar">
                        <div class="progress-fill" style="width: ${progressPercent}%"></div>
                    </div>
                    <div class="progress-info">
                        <span>${daysLeft} days remaining</span>
                        <span>${membership.end_date ? NovaUtils.formatDate(membership.end_date, 'short') : ''}</span>
                    </div>
                </div>
                
                <div class="membership-benefits">
                    <h6>Your Benefits</h6>
                    <ul>
                        ${membership.benefits?.map(benefit => `
                            <li><i class="icon-check"></i> ${benefit}</li>
                        `).join('') || ''}
                    </ul>
                </div>
            </div>
            
            <div class="membership-footer">
                <button class="btn btn-sm btn-outline" onclick="window.location.href='/memberships'">
                    Upgrade
                </button>
                ${membership.auto_renew ? `
                    <span class="auto-renew">
                        <i class="icon-refresh-cw"></i> Auto-renewal on
                    </span>
                ` : ''}
            </div>
        `;
    }

    async updateRewardsPoints() {
        try {
            const response = await fetch('/api/dashboard/rewards');
            const data = await response.json();
            
            if (data.points !== undefined && this.rewardsPoints) {
                this.rewardsPoints.innerHTML = `
                    <div class="rewards-card">
                        <div class="rewards-points">
                            <span class="points-value">${data.points.toLocaleString()}</span>
                            <span class="points-label">Rewards Points</span>
                        </div>
                        <div class="rewards-next">
                            <span>${data.points_to_next} points until next reward</span>
                            <div class="mini-progress">
                                <div class="mini-progress-fill" style="width: ${data.progress_percent}%"></div>
                            </div>
                        </div>
                    </div>
                `;
            }
        } catch (error) {
            console.error('Rewards fetch error:', error);
        }
    }

    // ============================================
    // UTILITY FUNCTIONS
    // ============================================

    formatDay(dateStr) {
        const date = new Date(dateStr);
        return date.getDate();
    }

    formatMonth(dateStr) {
        const date = new Date(dateStr);
        return date.toLocaleString('en-US', { month: 'short' });
    }

    formatTimeAgo(dateStr) {
        const now = new Date();
        const date = new Date(dateStr);
        const seconds = Math.floor((now - date) / 1000);
        
        if (seconds < 60) return 'Just now';
        if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
        if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
        if (seconds < 604800) return `${Math.floor(seconds / 86400)}d ago`;
        return NovaUtils.formatDate(dateStr, 'short');
    }

    getDaysLeft(endDate) {
        if (!endDate) return 0;
        const now = new Date();
        const end = new Date(endDate);
        const diff = Math.ceil((end - now) / (1000 * 60 * 60 * 24));
        return Math.max(0, diff);
    }

    calculateProgress(startDate, endDate) {
        if (!startDate || !endDate) return 0;
        const now = new Date();
        const start = new Date(startDate);
        const end = new Date(endDate);
        const total = end - start;
        const elapsed = now - start;
        return Math.min(100, Math.max(0, (elapsed / total) * 100));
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
    // AUTO REFRESH
    // ============================================

    startAutoRefresh() {
        this.refreshTimer = setInterval(() => {
            this.loadDashboardData();
        }, this.refreshInterval);
    }

    stopAutoRefresh() {
        if (this.refreshTimer) {
            clearInterval(this.refreshTimer);
        }
    }

    async refreshDashboard() {
        await this.loadDashboardData();
        NovaUtils.showToast('Dashboard refreshed', 'info');
    }

    // ============================================
    // LOADER MANAGEMENT
    // ============================================

    showLoader() {
        this.isLoading = true;
        const loader = document.getElementById('dashboard-loader');
        if (loader) loader.style.display = 'flex';
    }

    hideLoader() {
        this.isLoading = false;
        const loader = document.getElementById('dashboard-loader');
        if (loader) loader.style.display = 'none';
    }

    // ============================================
    // EXPORT
    // ============================================

    async exportBookings() {
        try {
            const response = await fetch('/api/dashboard/bookings/export');
            const blob = await response.blob();
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `bookings_${new Date().toISOString().split('T')[0]}.csv`;
            a.click();
            window.URL.revokeObjectURL(url);
            NovaUtils.showToast('Bookings exported successfully', 'success');
        } catch (error) {
            console.error('Export error:', error);
            NovaUtils.showToast('Export failed', 'error');
        }
    }

    // ============================================
    // NOTIFICATIONS
    // ============================================

    async loadNotifications() {
        try {
            const response = await fetch('/api/notifications?type=dashboard');
            const data = await response.json();
            
            if (data.notifications) {
                this.displayDashboardNotifications(data.notifications);
            }
        } catch (error) {
            console.error('Notifications error:', error);
        }
    }

    displayDashboardNotifications(notifications) {
        const container = document.getElementById('dashboard-notifications');
        if (!container || notifications.length === 0) return;
        
        container.innerHTML = notifications.map(notif => `
            <div class="dashboard-notification fade-up">
                <i class="icon-${notif.icon || 'bell'}"></i>
                <p>${notif.message}</p>
                ${notif.link ? `<a href="${notif.link}">View</a>` : ''}
                <button class="dismiss-btn" onclick="this.parentElement.remove()">×</button>
            </div>
        `).join('');
    }

    // ============================================
    // CLEANUP
    // ============================================

    destroy() {
        this.stopAutoRefresh();
        if (this.calendar) {
            this.calendar.destroy();
        }
    }
}

// Initialize dashboard
document.addEventListener('DOMContentLoaded', () => {
    window.dashboard = new Dashboard();
});

// Cleanup on page unload
window.addEventListener('beforeunload', () => {
    if (window.dashboard) {
        window.dashboard.destroy();
    }
});
