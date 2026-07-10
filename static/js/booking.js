// ============================================
// NOVA ROOM SPA - BOOKING SYSTEM
// Advanced Booking & Appointment Management
// ============================================

'use strict';

class AdvancedBookingSystem {
    constructor() {
        // DOM Elements
        this.bookingForm = document.getElementById('booking-form');
        this.serviceGrid = document.getElementById('services-grid');
        this.datePicker = document.getElementById('booking-date');
        this.timeSlots = document.getElementById('time-slots');
        this.staffSelect = document.getElementById('staff-select');
        this.bookingTypeBtns = document.querySelectorAll('[data-booking-type]');
        this.addressSection = document.getElementById('address-section');
        this.summaryPanel = document.getElementById('booking-summary');
        this.priceBreakdown = document.getElementById('price-breakdown');
        this.promoCodeInput = document.getElementById('promo-code');
        this.promoApplyBtn = document.getElementById('apply-promo');
        this.progressBar = document.getElementById('booking-progress');
        this.stepContents = document.querySelectorAll('.booking-step');
        this.prevStepBtn = document.getElementById('prev-step');
        this.nextStepBtn = document.getElementById('next-step');
        
        // State
        this.currentStep = 1;
        this.totalSteps = 3;
        this.selectedService = null;
        this.selectedDate = null;
        this.selectedTime = null;
        this.selectedStaff = null;
        this.bookingType = 'in_store';
        this.promoCode = null;
        this.discount = 0;
        this.isLoading = false;
        
        // Configuration
        this.taxRate = 0.0825;
        this.homeServiceFee = 50;
        this.weekendSurcharge = 20;
        
        this.init();
    }

    init() {
        if (!this.bookingForm) return;
        
        this.setupEventListeners();
        this.initializeServiceSelection();
        this.setupDatePicker();
        this.updateProgress();
        this.loadUserPreferences();
    }

    setupEventListeners() {
        // Service selection
        this.serviceGrid?.addEventListener('click', (e) => {
            const serviceCard = e.target.closest('.service-card');
            if (serviceCard) {
                this.selectService(serviceCard);
            }
        });

        // Booking type
        this.bookingTypeBtns?.forEach(btn => {
            btn.addEventListener('click', () => {
                this.setBookingType(btn.dataset.bookingType);
            });
        });

        // Navigation
        this.prevStepBtn?.addEventListener('click', () => this.previousStep());
        this.nextStepBtn?.addEventListener('click', () => this.nextStep());

        // Promo code
        this.promoApplyBtn?.addEventListener('click', () => this.applyPromoCode());
        this.promoCodeInput?.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') this.applyPromoCode();
        });

        // Staff selection
        this.staffSelect?.addEventListener('change', () => {
            this.selectedStaff = this.staffSelect.value;
            this.updateSummary();
        });

        // Form submission
        this.bookingForm.addEventListener('submit', (e) => this.handleSubmit(e));

        // Keyboard navigation
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') this.resetBooking();
        });
    }

    initializeServiceSelection() {
        // Load services from API
        this.fetchServices();
        
        // Category filter
        const categoryFilter = document.getElementById('category-filter');
        categoryFilter?.addEventListener('change', (e) => {
            this.filterServices(e.target.value);
        });

        // Search services
        const serviceSearch = document.getElementById('service-search');
        serviceSearch?.addEventListener('input', NovaUtils.debounce((e) => {
            this.searchServices(e.target.value);
        }, 300));
    }

    async fetchServices() {
        try {
            const response = await fetch('/api/services?active=true');
            const data = await response.json();
            
            if (data.services) {
                this.renderServices(data.services);
            }
        } catch (error) {
            console.error('Fetch services error:', error);
            NovaUtils.showToast('Unable to load services', 'error');
        }
    }

    renderServices(services) {
        if (!this.serviceGrid) return;
        
        this.serviceGrid.innerHTML = services.map(service => `
            <div class="service-card" 
                 data-service-id="${service.id}"
                 data-price="${service.price}"
                 data-home-price="${service.home_service_price || service.price}"
                 data-duration="${service.duration}"
                 data-category="${service.category}">
                <div class="service-image">
                    <img src="${service.image || '/static/images/placeholder-service.svg'}" 
                         alt="${service.name}"
                         loading="lazy">
                    ${service.is_featured ? '<span class="service-badge">Popular</span>' : ''}
                </div>
                <div class="service-content">
                    <span class="service-category">${service.category}</span>
                    <h3 class="service-title">${service.name}</h3>
                    <p class="service-description">${service.short_description || ''}</p>
                    <div class="service-details">
                        <div class="service-price">
                            $${service.price}
                            ${service.home_service_price ? 
                                `<span class="home-price">Home: $${service.home_service_price}</span>` : ''}
                        </div>
                        <div class="service-duration">
                            <i class="icon-clock"></i> ${service.duration} min
                        </div>
                    </div>
                    <button class="btn btn-outline btn-sm select-service-btn">
                        Select Service
                    </button>
                </div>
            </div>
        `).join('');

        // Add click handlers to select buttons
        this.serviceGrid.querySelectorAll('.select-service-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                const card = btn.closest('.service-card');
                this.selectService(card);
            });
        });
    }

    filterServices(category) {
        const cards = this.serviceGrid?.querySelectorAll('.service-card');
        cards?.forEach(card => {
            if (!category || card.dataset.category === category) {
                card.style.display = '';
                card.classList.add('fade-in');
            } else {
                card.style.display = 'none';
            }
        });
    }

    searchServices(query) {
        const cards = this.serviceGrid?.querySelectorAll('.service-card');
        const searchTerm = query.toLowerCase();
        
        cards?.forEach(card => {
            const title = card.querySelector('.service-title')?.textContent.toLowerCase() || '';
            const desc = card.querySelector('.service-description')?.textContent.toLowerCase() || '';
            
            if (title.includes(searchTerm) || desc.includes(searchTerm)) {
                card.style.display = '';
            } else {
                card.style.display = 'none';
            }
        });
    }

    selectService(card) {
        // Remove previous selection
        this.serviceGrid?.querySelectorAll('.service-card').forEach(c => {
            c.classList.remove('selected');
        });

        // Select new service
        card.classList.add('selected');
        
        this.selectedService = {
            id: card.dataset.serviceId,
            name: card.querySelector('.service-title')?.textContent,
            price: parseFloat(card.dataset.price),
            homePrice: parseFloat(card.dataset.homePrice),
            duration: parseInt(card.dataset.duration),
            category: card.dataset.category
        };

        // Scroll to next section
        const summarySection = document.getElementById('summary-section');
        summarySection?.scrollIntoView({ behavior: 'smooth', block: 'center' });

        this.updateSummary();
        this.updateNextButton();
    }

    setupDatePicker() {
        if (!this.datePicker) return;

        // Use flatpickr for enhanced date picking
        if (typeof flatpickr !== 'undefined') {
            flatpickr(this.datePicker, {
                minDate: 'today',
                maxDate: new Date().fp_incr(90),
                disable: [
                    function(date) {
                        return date.getDay() === 0; // Disable Sundays
                    }
                ],
                defaultDate: null,
                onChange: (selectedDates, dateStr) => {
                    this.selectedDate = dateStr;
                    this.fetchTimeSlots();
                    this.updateSummary();
                }
            });
        } else {
            // Fallback to native date picker
            const tomorrow = new Date();
            tomorrow.setDate(tomorrow.getDate() + 1);
            this.datePicker.min = tomorrow.toISOString().split('T')[0];
            
            this.datePicker.addEventListener('change', () => {
                this.selectedDate = this.datePicker.value;
                this.fetchTimeSlots();
                this.updateSummary();
            });
        }
    }

    async fetchTimeSlots() {
        if (!this.selectedDate || !this.selectedService) return;

        this.showTimeSlotLoader();

        try {
            const response = await fetch(
                `/api/available-slots?date=${this.selectedDate}&service_id=${this.selectedService.id}&staff_id=${this.selectedStaff || ''}`
            );
            const data = await response.json();

            if (data.slots) {
                this.renderTimeSlots(data.slots);
            } else {
                this.showNoSlotsAvailable();
            }
        } catch (error) {
            console.error('Fetch time slots error:', error);
            NovaUtils.showToast('Unable to load available times', 'error');
            this.hideTimeSlotLoader();
        }
    }

    renderTimeSlots(slots) {
        if (!this.timeSlots) return;

        const isWeekend = this.isWeekend(this.selectedDate);
        
        this.timeSlots.innerHTML = slots.map(slot => {
            const timeData = this.parseTimeSlot(slot, isWeekend);
            return `
                <button type="button" 
                        class="time-slot-btn" 
                        data-time="${slot}"
                        data-peak="${timeData.isPeak}"
                        ${timeData.isPeak ? 'data-surcharge="true"' : ''}>
                    <span class="time">${timeData.displayTime}</span>
                    <span class="period">${timeData.period}</span>
                    ${timeData.isPeak ? '<span class="peak-badge">Peak</span>' : ''}
                    <span class="availability">${timeData.availability}</span>
                </button>
            `;
        }).join('');

        // Add click handlers
        this.timeSlots.querySelectorAll('.time-slot-btn').forEach(btn => {
            btn.addEventListener('click', () => this.selectTimeSlot(btn));
        });

        this.hideTimeSlotLoader();
    }

    parseTimeSlot(slot, isWeekend) {
        const [hours, minutes] = slot.split(':');
        const h = parseInt(hours);
        const ampm = h >= 12 ? 'PM' : 'AM';
        const displayHour = h % 12 || 12;
        
        return {
            displayTime: `${displayHour}:${minutes}`,
            period: ampm,
            isPeak: (h >= 10 && h <= 14) || (h >= 16 && h <= 18),
            availability: this.getAvailabilityText(h)
        };
    }

    getAvailabilityText(hour) {
        if (hour < 10) return 'Morning';
        if (hour < 14) return 'Afternoon';
        if (hour < 17) return 'Evening';
        return 'Late';
    }

    selectTimeSlot(btn) {
        // Remove previous selection
        this.timeSlots?.querySelectorAll('.time-slot-btn').forEach(b => {
            b.classList.remove('selected');
        });

        // Select new time
        btn.classList.add('selected');
        this.selectedTime = btn.dataset.time;
        
        this.updateSummary();
        this.updateNextButton();
    }

    showTimeSlotLoader() {
        if (this.timeSlots) {
            this.timeSlots.innerHTML = `
                <div class="loading-slots">
                    <div class="spinner"></div>
                    <p>Loading available times...</p>
                </div>
            `;
        }
    }

    hideTimeSlotLoader() {
        const loader = this.timeSlots?.querySelector('.loading-slots');
        if (loader) loader.remove();
    }

    showNoSlotsAvailable() {
        if (this.timeSlots) {
            this.timeSlots.innerHTML = `
                <div class="no-slots">
                    <i class="icon-calendar-x"></i>
                    <p>No available slots for this date</p>
                    <small>Please try another date or service</small>
                </div>
            `;
        }
    }

    setBookingType(type) {
        this.bookingType = type;
        
        // Update buttons
        this.bookingTypeBtns?.forEach(btn => {
            btn.classList.toggle('active', btn.dataset.bookingType === type);
        });

        // Show/hide address section
        if (this.addressSection) {
            if (type === 'home_service') {
                this.addressSection.style.display = 'block';
                this.addressSection.classList.add('slide-down');
            } else {
                this.addressSection.classList.add('slide-up');
                setTimeout(() => {
                    this.addressSection.style.display = 'none';
                    this.addressSection.classList.remove('slide-up');
                }, 300);
            }
        }

        this.updateSummary();
    }

    async applyPromoCode() {
        const code = this.promoCodeInput?.value.trim();
        if (!code) {
            NovaUtils.showToast('Please enter a promo code', 'warning');
            return;
        }

        this.promoApplyBtn.disabled = true;
        this.promoApplyBtn.textContent = 'Checking...';

        try {
            const response = await fetch('/api/validate-promo', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-CSRFToken': CONFIG.csrfToken
                },
                body: JSON.stringify({
                    code: code,
                    service_id: this.selectedService?.id,
                    subtotal: this.calculateSubtotal()
                })
            });

            const data = await response.json();

            if (data.valid) {
                this.promoCode = code;
                this.discount = data.discount;
                NovaUtils.showToast(`Promo code applied! ${data.discount_type === 'percentage' ? data.discount_value + '% off' : '$' + data.discount_value + ' off'}`, 'success');
                this.updateSummary();
            } else {
                NovaUtils.showToast(data.message || 'Invalid promo code', 'error');
                this.promoCodeInput.value = '';
            }
        } catch (error) {
            console.error('Promo code error:', error);
            NovaUtils.showToast('Unable to validate promo code', 'error');
        } finally {
            this.promoApplyBtn.disabled = false;
            this.promoApplyBtn.textContent = 'Apply';
        }
    }

    calculateSubtotal() {
        if (!this.selectedService) return 0;
        
        let price = this.bookingType === 'home_service' ? 
            this.selectedService.homePrice : this.selectedService.price;
        
        // Add home service fee
        if (this.bookingType === 'home_service') {
            price += this.homeServiceFee;
        }
        
        // Add weekend surcharge
        if (this.selectedDate && this.isWeekend(this.selectedDate)) {
            price += this.weekendSurcharge;
        }
        
        return price;
    }

    calculateTotal() {
        const subtotal = this.calculateSubtotal();
        const discount = subtotal * (this.discount / 100);
        const taxable = subtotal - discount;
        const tax = taxable * this.taxRate;
        
        return {
            subtotal: subtotal,
            discount: discount,
            tax: tax,
            total: taxable + tax
        };
    }

    updateSummary() {
        if (!this.summaryPanel) return;

        const pricing = this.calculateTotal();
        
        this.summaryPanel.innerHTML = `
            <div class="summary-section">
                <h4>Booking Summary</h4>
                
                ${this.selectedService ? `
                    <div class="summary-item">
                        <span class="summary-label">Service</span>
                        <span class="summary-value">${this.selectedService.name}</span>
                    </div>
                    <div class="summary-item">
                        <span class="summary-label">Duration</span>
                        <span class="summary-value">${this.selectedService.duration} minutes</span>
                    </div>
                ` : ''}
                
                ${this.selectedDate ? `
                    <div class="summary-item">
                        <span class="summary-label">Date</span>
                        <span class="summary-value">${NovaUtils.formatDate(this.selectedDate, 'long')}</span>
                    </div>
                ` : ''}
                
                ${this.selectedTime ? `
                    <div class="summary-item">
                        <span class="summary-label">Time</span>
                        <span class="summary-value">${NovaUtils.formatTime(this.selectedTime)}</span>
                    </div>
                ` : ''}
                
                <div class="summary-item">
                    <span class="summary-label">Type</span>
                    <span class="summary-value">${this.bookingType === 'home_service' ? 'Home Service' : 'In-Store'}</span>
                </div>
            </div>

            ${pricing.subtotal > 0 ? `
                <div class="price-breakdown">
                    <h4>Price Details</h4>
                    <div class="price-row">
                        <span>Service Price</span>
                        <span>${NovaUtils.formatCurrency(this.selectedService.price)}</span>
                    </div>
                    ${this.bookingType === 'home_service' ? `
                        <div class="price-row">
                            <span>Home Service Fee</span>
                            <span>${NovaUtils.formatCurrency(this.homeServiceFee)}</span>
                        </div>
                    ` : ''}
                    ${this.isWeekend(this.selectedDate) ? `
                        <div class="price-row">
                            <span>Weekend Surcharge</span>
                            <span>${NovaUtils.formatCurrency(this.weekendSurcharge)}</span>
                        </div>
                    ` : ''}
                    <div class="price-row">
                        <span>Subtotal</span>
                        <span>${NovaUtils.formatCurrency(pricing.subtotal)}</span>
                    </div>
                    ${this.discount > 0 ? `
                        <div class="price-row discount">
                            <span>Discount (${this.discount}%)</span>
                            <span>-${NovaUtils.formatCurrency(pricing.discount)}</span>
                        </div>
                    ` : ''}
                    <div class="price-row">
                        <span>Tax (8.25%)</span>
                        <span>${NovaUtils.formatCurrency(pricing.tax)}</span>
                    </div>
                    <div class="price-row total">
                        <strong>Total</strong>
                        <strong>${NovaUtils.formatCurrency(pricing.total)}</strong>
                    </div>
                </div>
            ` : ''}
        `;

        // Store pricing data
        this.summaryPanel.dataset.total = pricing.total;
    }

    updateProgress() {
        if (!this.progressBar) return;
        
        const progress = (this.currentStep / this.totalSteps) * 100;
        this.progressBar.style.width = `${progress}%`;
        this.progressBar.setAttribute('aria-valuenow', progress);

        // Update step indicators
        document.querySelectorAll('.step-indicator').forEach((indicator, index) => {
            const step = index + 1;
            indicator.classList.remove('active', 'completed');
            if (step === this.currentStep) indicator.classList.add('active');
            if (step < this.currentStep) indicator.classList.add('completed');
        });
    }

    nextStep() {
        if (this.currentStep < this.totalSteps && this.validateCurrentStep()) {
            this.currentStep++;
            this.showStep(this.currentStep);
            this.updateProgress();
            window.scrollTo({ top: 0, behavior: 'smooth' });
        }
    }

    previousStep() {
        if (this.currentStep > 1) {
            this.currentStep--;
            this.showStep(this.currentStep);
            this.updateProgress();
            window.scrollTo({ top: 0, behavior: 'smooth' });
        }
    }

    showStep(step) {
        this.stepContents?.forEach(content => {
            content.classList.remove('active');
            if (parseInt(content.dataset.step) === step) {
                content.classList.add('active');
                content.classList.add('fade-in');
            }
        });

        // Update navigation buttons
        if (this.prevStepBtn) {
            this.prevStepBtn.style.display = step === 1 ? 'none' : 'inline-flex';
        }
        if (this.nextStepBtn) {
            if (step === this.totalSteps) {
                this.nextStepBtn.textContent = 'Complete Booking';
                this.nextStepBtn.type = 'submit';
            } else {
                this.nextStepBtn.textContent = 'Continue';
                this.nextStepBtn.type = 'button';
            }
        }
    }

    validateCurrentStep() {
        switch (this.currentStep) {
            case 1:
                if (!this.selectedService) {
                    NovaUtils.showToast('Please select a service', 'warning');
                    return false;
                }
                return true;
                
            case 2:
                if (!this.selectedDate) {
                    NovaUtils.showToast('Please select a date', 'warning');
                    return false;
                }
                if (!this.selectedTime) {
                    NovaUtils.showToast('Please select a time', 'warning');
                    return false;
                }
                if (this.bookingType === 'home_service') {
                    const address = document.getElementById('booking-address')?.value;
                    if (!address) {
                        NovaUtils.showToast('Please enter your address for home service', 'warning');
                        return false;
                    }
                }
                return true;
                
            default:
                return true;
        }
    }

    async handleSubmit(e) {
        e.preventDefault();
        
        if (!this.validateCurrentStep()) return;
        
        if (this.isLoading) return;
        this.isLoading = true;
        
        const submitBtn = this.bookingForm.querySelector('button[type="submit"]');
        submitBtn.disabled = true;
        submitBtn.innerHTML = '<span class="spinner spinner-sm"></span> Processing...';
        
        try {
            const formData = new FormData(this.bookingForm);
            formData.append('service_id', this.selectedService.id);
            formData.append('booking_date', this.selectedDate);
            formData.append('booking_time', this.selectedTime);
            formData.append('booking_type', this.bookingType);
            formData.append('promo_code', this.promoCode || '');
            
            if (this.selectedStaff) {
                formData.append('staff_id', this.selectedStaff);
            }
            
            const response = await fetch('/api/book', {
                method: 'POST',
                headers: {
                    'X-CSRFToken': CONFIG.csrfToken
                },
                body: formData
            });
            
            const data = await response.json();
            
            if (data.success) {
                // Redirect to payment or confirmation
                window.location.href = data.redirect_url;
            } else {
                NovaUtils.showToast(data.message || 'Booking failed', 'error');
                submitBtn.disabled = false;
                submitBtn.textContent = 'Complete Booking';
            }
        } catch (error) {
            console.error('Booking submission error:', error);
            NovaUtils.showToast('Unable to complete booking. Please try again.', 'error');
            submitBtn.disabled = false;
            submitBtn.textContent = 'Complete Booking';
        } finally {
            this.isLoading = false;
        }
    }

    updateNextButton() {
        if (this.nextStepBtn && this.currentStep === 1) {
            this.nextStepBtn.disabled = !this.selectedService;
        }
    }

    isWeekend(dateStr) {
        if (!dateStr) return false;
        const date = new Date(dateStr);
        const day = date.getDay();
        return day === 0 || day === 6;
    }

    loadUserPreferences() {
        const preferences = NovaUtils.storage.get('booking_preferences');
        if (preferences) {
            if (preferences.bookingType) {
                this.setBookingType(preferences.bookingType);
            }
            if (preferences.address) {
                const addressInput = document.getElementById('booking-address');
                if (addressInput) addressInput.value = preferences.address;
            }
        }
    }

    saveUserPreferences() {
        NovaUtils.storage.set('booking_preferences', {
            bookingType: this.bookingType,
            address: document.getElementById('booking-address')?.value
        });
    }

    resetBooking() {
        if (confirm('Are you sure you want to reset your booking?')) {
            this.selectedService = null;
            this.selectedDate = null;
            this.selectedTime = null;
            this.selectedStaff = null;
            this.bookingType = 'in_store';
            this.promoCode = null;
            this.discount = 0;
            this.currentStep = 1;
            
            this.serviceGrid?.querySelectorAll('.service-card').forEach(c => c.classList.remove('selected'));
            this.timeSlots?.querySelectorAll('.time-slot-btn').forEach(b => b.classList.remove('selected'));
            
            this.showStep(1);
            this.updateProgress();
            this.updateSummary();
            
            window.scrollTo({ top: 0, behavior: 'smooth' });
        }
    }
}

// Initialize booking system
document.addEventListener('DOMContentLoaded', () => {
    window.bookingSystem = new AdvancedBookingSystem();
});
