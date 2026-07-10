// ============================================
// NOVA ROOM SPA & WELLNESS
// Complete JavaScript - All in One
// ============================================

'use strict';

// ============================================
// CONFIGURATION
// ============================================
const CONFIG = {
    apiBaseUrl: '/api',
    csrfToken: document.querySelector('meta[name="csrf-token"]')?.content || '',
    animations: true,
    debug: false
};

// ============================================
// NOVA UTILS - Helper Functions
// ============================================
const NovaUtils = {
    debounce(func, wait = 300) {
        let timeout;
        return function(...args) {
            clearTimeout(timeout);
            timeout = setTimeout(() => func.apply(this, args), wait);
        };
    },

    throttle(func, limit = 100) {
        let inThrottle;
        return function(...args) {
            if (!inThrottle) {
                func.apply(this, args);
                inThrottle = true;
                setTimeout(() => inThrottle = false, limit);
            }
        };
    },

    formatCurrency(amount) {
        return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(amount);
    },

    formatDate(dateStr, format = 'long') {
        const d = new Date(dateStr);
        const options = {
            long: { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' },
            short: { year: 'numeric', month: 'short', day: 'numeric' },
            time: { hour: '2-digit', minute: '2-digit' }
        };
        return d.toLocaleDateString('en-US', options[format] || options.long);
    },

    formatTime(time) {
        const [hours, minutes] = time.split(':');
        const h = parseInt(hours);
        const ampm = h >= 12 ? 'PM' : 'AM';
        const formattedHour = h % 12 || 12;
        return `${formattedHour}:${minutes} ${ampm}`;
    },

    sanitizeHTML(str) {
        const div = document.createElement('div');
        div.textContent = str;
        return div.innerHTML;
    },

    showToast(message, type = 'info', duration = 3000) {
        const container = document.getElementById('toast-container') || (() => {
            const c = document.createElement('div');
            c.id = 'toast-container';
            c.style.cssText = 'position:fixed;top:1rem;right:1rem;z-index:9999;max-width:380px;';
            document.body.appendChild(c);
            return c;
        })();
        
        const icons = { success: '✓', error: '✕', warning: '⚠', info: 'ℹ' };
        const colors = { success: '#d1fae5', error: '#fee2e2', warning: '#fef3c7', info: '#dbeafe' };
        const textColors = { success: '#065f46', error: '#991b1b', warning: '#92400e', info: '#1e40af' };
        
        const toast = document.createElement('div');
        toast.style.cssText = `
            padding: 1rem 1.25rem; border-radius: 10px; margin-bottom: 0.5rem;
            box-shadow: 0 4px 24px rgba(0,0,0,0.12); display: flex; align-items: center;
            gap: 0.75rem; animation: slideIn 0.3s ease;
            background: ${colors[type] || colors.info}; color: ${textColors[type] || textColors.info};
            border: 1px solid rgba(0,0,0,0.05);
        `;
        toast.innerHTML = `
            <span style="font-weight:700;">${icons[type] || icons.info}</span>
            <span style="flex:1;font-size:0.9rem;">${message}</span>
            <button onclick="this.parentElement.remove()" style="background:none;border:none;cursor:pointer;font-size:1.2rem;opacity:0.5;color:inherit;">&times;</button>
        `;
        container.appendChild(toast);
        setTimeout(() => { toast.style.opacity = '0'; toast.style.transition = 'opacity 0.3s'; setTimeout(() => toast.remove(), 300); }, duration);
    }
};

// Add slideIn keyframes
const styleSheet = document.createElement('style');
styleSheet.textContent = '@keyframes slideIn{from{transform:translateX(100%);opacity:0}to{transform:translateX(0);opacity:1}}';
document.head.appendChild(styleSheet);

// ============================================
// MOBILE MENU
// ============================================
function initMobileMenu() {
    const toggle = document.getElementById('menu-toggle');
    const menu = document.getElementById('nav-menu');
    const overlay = document.getElementById('nav-overlay');
    
    if (!toggle || !menu) return;
    
    toggle.addEventListener('click', () => {
        menu.classList.toggle('active');
        if (overlay) overlay.classList.toggle('active');
        document.body.style.overflow = menu.classList.contains('active') ? 'hidden' : '';
    });
    
    if (overlay) {
        overlay.addEventListener('click', () => {
            menu.classList.remove('active');
            overlay.classList.remove('active');
            document.body.style.overflow = '';
        });
    }
    
    // Close menu on link click
    menu.querySelectorAll('a').forEach(link => {
        link.addEventListener('click', () => {
            menu.classList.remove('active');
            if (overlay) overlay.classList.remove('active');
            document.body.style.overflow = '';
        });
    });
}

// ============================================
// SMOOTH SCROLL
// ============================================
function initSmoothScroll() {
    document.querySelectorAll('a[href^="#"]').forEach(anchor => {
        anchor.addEventListener('click', function(e) {
            const targetId = this.getAttribute('href');
            if (targetId === '#') return;
            const target = document.querySelector(targetId);
            if (target) {
                e.preventDefault();
                const headerHeight = document.querySelector('.site-header')?.offsetHeight || 0;
                window.scrollTo({ top: target.getBoundingClientRect().top + window.pageYOffset - headerHeight - 20, behavior: 'smooth' });
            }
        });
    });
}

// ============================================
// SCROLL REVEAL ANIMATIONS
// ============================================
function initScrollReveal() {
    const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.style.opacity = '1';
                entry.target.style.transform = 'translateY(0)';
                observer.unobserve(entry.target);
            }
        });
    }, { threshold: 0.1, rootMargin: '0px 0px -50px 0px' });

    document.querySelectorAll('[data-reveal], .fade-up, .fade-in').forEach(el => {
        el.style.opacity = '0';
        el.style.transform = 'translateY(30px)';
        el.style.transition = 'all 0.6s cubic-bezier(0.4, 0, 0.2, 1)';
        observer.observe(el);
    });
}

// ============================================
// COUNTER ANIMATION
// ============================================
function initCounters() {
    const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                const el = entry.target;
                const target = parseInt(el.dataset.counter || el.textContent.replace(/[^0-9]/g, ''));
                const duration = 2000;
                const start = performance.now();
                
                function update(now) {
                    const progress = Math.min((now - start) / duration, 1);
                    const eased = 1 - Math.pow(1 - progress, 3);
                    el.textContent = Math.floor(target * eased).toLocaleString() + (el.textContent.includes('+') ? '+' : '');
                    if (progress < 1) requestAnimationFrame(update);
                }
                requestAnimationFrame(update);
                observer.unobserve(el);
            }
        });
    }, { threshold: 0.5 });
    
    document.querySelectorAll('.stat-number, [data-counter]').forEach(el => observer.observe(el));
}

// ============================================
// HEADER SCROLL EFFECT
// ============================================
function initHeaderScroll() {
    const header = document.querySelector('.site-header');
    if (!header) return;
    
    window.addEventListener('scroll', NovaUtils.throttle(() => {
        if (window.pageYOffset > 50) {
            header.style.boxShadow = '0 4px 24px rgba(0,0,0,0.08)';
        } else {
            header.style.boxShadow = 'none';
        }
    }, 100));
}

// ============================================
// FAQ ACCORDION
// ============================================
function initFAQ() {
    document.querySelectorAll('.faq-question').forEach(btn => {
        btn.addEventListener('click', function() {
            const item = this.parentElement;
            const isActive = item.classList.contains('active');
            
            // Close all in same container
            const container = item.parentElement;
            container.querySelectorAll('.faq-item').forEach(i => i.classList.remove('active'));
            
            // Toggle current
            if (!isActive) item.classList.add('active');
        });
    });
}

// ============================================
// GALLERY FILTER
// ============================================
function initGalleryFilter() {
    document.querySelectorAll('.filter-btn').forEach(btn => {
        btn.addEventListener('click', function() {
            document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
            this.classList.add('active');
            
            const filter = this.dataset.filter;
            document.querySelectorAll('.gallery-item').forEach(item => {
                if (filter === 'all' || item.dataset.category === filter) {
                    item.style.display = '';
                } else {
                    item.style.display = 'none';
                }
            });
        });
    });
}

// ============================================
// LIGHTBOX
// ============================================
function initLightbox() {
    const lightbox = document.getElementById('lightbox');
    if (!lightbox) return;
    
    let currentIndex = 0;
    const items = document.querySelectorAll('.gallery-item');
    
    window.openLightbox = function(imageSrc, title, desc) {
        document.getElementById('lightbox-image').src = imageSrc;
        document.getElementById('lightbox-title').textContent = title || '';
        document.getElementById('lightbox-description').textContent = desc || '';
        lightbox.classList.add('active');
        document.body.style.overflow = 'hidden';
        
        items.forEach((item, i) => {
            if (item.querySelector('img')?.src === imageSrc) currentIndex = i;
        });
    };
    
    window.closeLightbox = function() {
        lightbox.classList.remove('active');
        document.body.style.overflow = '';
    };
    
    window.navigateLightbox = function(dir) {
        currentIndex += dir;
        if (currentIndex < 0) currentIndex = items.length - 1;
        if (currentIndex >= items.length) currentIndex = 0;
        const img = items[currentIndex]?.querySelector('img');
        if (img) openLightbox(img.src, items[currentIndex].querySelector('h4')?.textContent || '', '');
    };
    
    lightbox.addEventListener('click', function(e) {
        if (e.target === lightbox) closeLightbox();
    });
    
    document.addEventListener('keydown', function(e) {
        if (!lightbox.classList.contains('active')) return;
        if (e.key === 'Escape') closeLightbox();
        if (e.key === 'ArrowLeft') navigateLightbox(-1);
        if (e.key === 'ArrowRight') navigateLightbox(1);
    });
}

// ============================================
// GIFT CARD AMOUNT SELECTION
// ============================================
function initGiftCardSelection() {
    document.querySelectorAll('.gift-amount-card').forEach(card => {
        card.addEventListener('click', function() {
            if (this.classList.contains('custom')) return;
            document.querySelectorAll('.gift-amount-card').forEach(c => c.classList.remove('active'));
            this.classList.add('active');
            const amount = this.dataset.amount;
            const hiddenInput = document.getElementById('selected-amount');
            if (hiddenInput) hiddenInput.value = amount;
            updateGiftSummary(amount);
        });
    });
    
    const customInput = document.getElementById('custom-amount');
    if (customInput) {
        customInput.addEventListener('input', function() {
            document.querySelectorAll('.gift-amount-card').forEach(c => c.classList.remove('active'));
            const amount = parseFloat(this.value) || 0;
            const hiddenInput = document.getElementById('selected-amount');
            if (hiddenInput) hiddenInput.value = amount;
            updateGiftSummary(amount);
        });
        customInput.addEventListener('focus', function() {
            document.querySelectorAll('.gift-amount-card').forEach(c => c.classList.remove('active'));
        });
    }
}

function updateGiftSummary(amount) {
    const summaryAmount = document.getElementById('summary-amount');
    const summaryTotal = document.getElementById('summary-total');
    if (summaryAmount) summaryAmount.textContent = '$' + amount.toFixed(2);
    if (summaryTotal) summaryTotal.textContent = '$' + amount.toFixed(2);
}

// ============================================
// BILLING TOGGLE (Memberships)
// ============================================
function initBillingToggle() {
    const toggle = document.getElementById('billing-toggle');
    if (!toggle) return;
    
    toggle.addEventListener('change', function() {
        const isAnnual = this.checked;
        document.querySelectorAll('.monthly').forEach(el => el.style.display = isAnnual ? 'none' : '');
        document.querySelectorAll('.annual').forEach(el => el.style.display = isAnnual ? '' : 'none');
    });
}

// ============================================
// BOOKING TYPE TOGGLE
// ============================================
function initBookingTypeToggle() {
    document.querySelectorAll('.booking-type-btn').forEach(btn => {
        btn.addEventListener('click', function() {
            document.querySelectorAll('.booking-type-btn').forEach(b => b.classList.remove('active'));
            this.classList.add('active');
            
            const type = this.dataset.bookingType;
            const addressSection = document.getElementById('address-section');
            if (addressSection) {
                addressSection.style.display = type === 'home_service' ? 'block' : 'none';
            }
        });
    });
}

// ============================================
// CEO REQUEST TOGGLE
// ============================================
function initCEORequest() {
    const checkbox = document.getElementById('ceo-request');
    const notesSection = document.getElementById('ceo-notes-section');
    if (checkbox && notesSection) {
        checkbox.addEventListener('change', function() {
            notesSection.style.display = this.checked ? 'block' : 'none';
        });
    }
}

// ============================================
// PASSWORD TOGGLE
// ============================================
window.togglePassword = function(inputId) {
    const input = document.getElementById(inputId);
    if (input) {
        input.type = input.type === 'password' ? 'text' : 'password';
    }
};

// ============================================
// PASSWORD STRENGTH METER
// ============================================
function initPasswordStrength() {
    const passwordInput = document.getElementById('password');
    if (!passwordInput) return;
    
    passwordInput.addEventListener('input', function() {
        const password = this.value;
        let strength = 0;
        if (password.length >= 8) strength++;
        if (/[a-z]/.test(password) && /[A-Z]/.test(password)) strength++;
        if (/\d/.test(password)) strength++;
        if (/[^a-zA-Z\d]/.test(password)) strength++;
        
        const bar = document.querySelector('.strength-bar');
        const text = document.querySelector('.strength-text');
        if (bar) {
            bar.style.width = (strength / 4) * 100 + '%';
            const colors = ['#e74c3c', '#f39c12', '#2ecc71', '#27ae60'];
            bar.style.backgroundColor = colors[strength - 1] || '#e0e0e0';
        }
        if (text) {
            const levels = ['Weak', 'Fair', 'Good', 'Strong'];
            text.textContent = strength > 0 ? levels[strength - 1] : '';
        }
    });
}

// ============================================
// STAR RATING
// ============================================
function initStarRating() {
    document.querySelectorAll('.star-rating').forEach(container => {
        container.querySelectorAll('i').forEach(star => {
            star.addEventListener('click', function() {
                const rating = parseInt(this.dataset.rating);
                container.querySelectorAll('i').forEach((s, i) => {
                    s.classList.toggle('filled', i < rating);
                });
                const hiddenInput = container.parentElement.querySelector('input[type="hidden"]');
                if (hiddenInput) hiddenInput.value = rating;
            });
        });
    });
}

// ============================================
// SERVICE FILTER
// ============================================
function initServiceFilter() {
    document.querySelectorAll('.filter-btn[data-category]').forEach(btn => {
        btn.addEventListener('click', function() {
            document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
            this.classList.add('active');
            
            const category = this.dataset.category;
            document.querySelectorAll('.service-card').forEach(card => {
                if (category === 'all' || card.dataset.category === category) {
                    card.style.display = '';
                } else {
                    card.style.display = 'none';
                }
            });
        });
    });
}

// ============================================
// FORM VALIDATION
// ============================================
function initFormValidation() {
    document.querySelectorAll('form[data-validate]').forEach(form => {
        form.setAttribute('novalidate', '');
        
        form.addEventListener('submit', function(e) {
            let isValid = true;
            form.querySelectorAll('[required]').forEach(field => {
                if (!field.value.trim()) {
                    isValid = false;
                    field.classList.add('is-invalid');
                } else {
                    field.classList.remove('is-invalid');
                }
                
                if (field.type === 'email' && field.value && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(field.value)) {
                    isValid = false;
                    field.classList.add('is-invalid');
                }
            });
            
            if (!isValid) {
                e.preventDefault();
                NovaUtils.showToast('Please fill in all required fields', 'warning');
            }
        });
    });
}

// ============================================
// BACK TO TOP BUTTON
// ============================================
function initBackToTop() {
    const btn = document.createElement('button');
    btn.innerHTML = '↑';
    btn.style.cssText = `
        position:fixed;bottom:2rem;right:2rem;width:45px;height:45px;border-radius:50%;
        background:linear-gradient(135deg,#0d9488,#115e59);color:white;border:none;
        cursor:pointer;font-size:1.2rem;z-index:999;opacity:0;transition:opacity 0.3s;
        box-shadow:0 4px 16px rgba(13,148,136,0.3);display:flex;align-items:center;justify-content:center;
    `;
    document.body.appendChild(btn);
    
    btn.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
    
    window.addEventListener('scroll', NovaUtils.throttle(() => {
        btn.style.opacity = window.pageYOffset > 500 ? '1' : '0';
    }, 200));
}

// ============================================
// AVAILABLE SLOTS FETCH
// ============================================
async function fetchAvailableSlots() {
    const dateInput = document.getElementById('booking-date');
    const serviceSelect = document.getElementById('service-select');
    const timeSlotsContainer = document.getElementById('time-slots');
    
    if (!dateInput || !serviceSelect || !timeSlotsContainer) return;
    
    const date = dateInput.value;
    const serviceId = serviceSelect.value;
    
    if (!date || !serviceId) return;
    
    try {
        const response = await fetch(`/api/available-slots?date=${date}&service_id=${serviceId}`);
        const data = await response.json();
        
        if (data.slots && data.slots.length > 0) {
            timeSlotsContainer.innerHTML = data.slots.map(slot => `
                <button type="button" class="time-slot-btn" data-time="${slot}" onclick="selectTimeSlot(this, '${slot}')">
                    ${NovaUtils.formatTime(slot)}
                </button>
            `).join('');
        } else {
            timeSlotsContainer.innerHTML = '<p style="color:#6b7280;text-align:center;">No available slots for this date</p>';
        }
    } catch (error) {
        console.error('Fetch slots error:', error);
    }
}

window.selectTimeSlot = function(btn, time) {
    document.querySelectorAll('.time-slot-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    const hiddenInput = document.getElementById('booking-time');
    if (hiddenInput) hiddenInput.value = time;
};

// ============================================
// INITIALIZATION
// ============================================
document.addEventListener('DOMContentLoaded', function() {
    initMobileMenu();
    initSmoothScroll();
    initScrollReveal();
    initCounters();
    initHeaderScroll();
    initFAQ();
    initGalleryFilter();
    initLightbox();
    initGiftCardSelection();
    initBillingToggle();
    initBookingTypeToggle();
    initCEORequest();
    initPasswordStrength();
    initStarRating();
    initServiceFilter();
    initFormValidation();
    initBackToTop();
    
    // Booking date listener
    const dateInput = document.getElementById('booking-date');
    const serviceSelect = document.getElementById('service-select');
    if (dateInput) dateInput.addEventListener('change', fetchAvailableSlots);
    if (serviceSelect) serviceSelect.addEventListener('change', fetchAvailableSlots);
    
    // Set min date for booking
    if (dateInput) {
        const tomorrow = new Date();
        tomorrow.setDate(tomorrow.getDate() + 1);
        dateInput.min = tomorrow.toISOString().split('T')[0];
    }
    
    console.log('✅ Nova Room Spa - Initialized');
});

// Handle errors
window.addEventListener('error', function(event) {
    console.error('Error:', event.error);
});

window.addEventListener('unhandledrejection', function(event) {
    console.error('Unhandled rejection:', event.reason);
});
