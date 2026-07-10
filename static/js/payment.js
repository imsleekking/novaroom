// ============================================
// NOVA ROOM SPA - PAYMENT SYSTEM
// Gift Card, Cash App, PayPal & Bitcoin Payments
// ============================================

'use strict';

class PaymentSystem {
    constructor() {
        // DOM Elements
        this.paymentForm = document.getElementById('payment-form');
        this.paymentMethods = document.querySelectorAll('[data-payment-method]');
        this.paymentSections = document.querySelectorAll('.payment-method-section');
        
        // Gift Card Elements
        this.giftCardInput = document.getElementById('gift-card-code');
        this.giftCardApplyBtn = document.getElementById('apply-gift-card');
        this.giftCardDetails = document.getElementById('gift-card-details');
        this.giftCardBalance = document.getElementById('gift-card-balance');
        
        // Cash App Elements
        this.cashAppTag = document.getElementById('cashapp-tag');
        this.cashAppPhone = document.getElementById('cashapp-phone');
        this.cashAppQrCode = document.getElementById('cashapp-qr');
        
        // PayPal Elements
        this.paypalEmail = document.getElementById('paypal-email');
        this.paypalQrCode = document.getElementById('paypal-qr');
        
        // Bitcoin Elements
        this.bitcoinAddress = document.getElementById('bitcoin-address');
        this.bitcoinQrCode = document.getElementById('bitcoin-qr');
        this.bitcoinAmount = document.getElementById('bitcoin-amount');
        this.bitcoinCopyBtn = document.getElementById('copy-btc-address');
        this.bitcoinTimer = document.getElementById('bitcoin-timer');
        
        // Admin Payment Info Elements
        this.adminPaymentInfo = document.getElementById('admin-payment-info');
        this.paymentInfoText = document.getElementById('payment-info-text');
        this.paymentProofUpload = document.getElementById('payment-proof');
        this.paymentProofPreview = document.getElementById('proof-preview');
        this.paymentNotes = document.getElementById('payment-notes');
        
        // Summary Elements
        this.paymentSummary = document.getElementById('payment-summary');
        this.payButton = document.getElementById('pay-button');
        this.paymentStatus = document.getElementById('payment-status');
        this.processingOverlay = document.getElementById('processing-overlay');
        
        // State
        this.selectedPaymentMethod = 'gift_card';
        this.appliedGiftCard = null;
        this.isProcessing = false;
        this.bookingId = this.paymentForm?.dataset.bookingId;
        this.btcTimeout = null;
        this.btcRate = 0;
        this.paymentProof = null;
        
        // Pricing
        this.subtotal = parseFloat(this.paymentForm?.dataset.subtotal || 0);
        this.tax = parseFloat(this.paymentForm?.dataset.tax || 0);
        this.discount = parseFloat(this.paymentForm?.dataset.discount || 0);
        this.total = parseFloat(this.paymentForm?.dataset.total || 0);
        this.remainingBalance = this.total;
        
        this.init();
    }

    async init() {
        if (!this.paymentForm) return;
        
        this.setupPaymentMethodTabs();
        this.setupGiftCardSystem();
        this.setupCashAppSystem();
        this.setupPayPalSystem();
        this.setupBitcoinSystem();
        this.setupAdminPaymentInfo();
        this.setupProofUpload();
        this.setupFormSubmission();
        this.updatePaymentSummary();
        this.loadAdminPaymentInfo();
        
        // Show first payment method by default
        this.switchPaymentMethod('gift_card');
    }

    // ============================================
    // PAYMENT METHOD SWITCHING
    // ============================================

    setupPaymentMethodTabs() {
        this.paymentMethods?.forEach(method => {
            method.addEventListener('click', () => {
                this.switchPaymentMethod(method.dataset.paymentMethod);
            });
        });
    }

    switchPaymentMethod(method) {
        this.selectedPaymentMethod = method;
        
        // Update active tab
        this.paymentMethods?.forEach(m => {
            m.classList.toggle('active', m.dataset.paymentMethod === method);
        });
        
        // Show relevant section
        this.paymentSections?.forEach(section => {
            section.style.display = section.dataset.method === method ? 'block' : 'none';
            if (section.dataset.method === method) {
                section.classList.add('fade-in');
            }
        });
        
        // Show/hide admin payment info
        if (this.adminPaymentInfo) {
            this.adminPaymentInfo.style.display = 'block';
        }
        
        this.updatePayButtonText();
        this.updatePaymentInstructions();
    }

    // ============================================
    // GIFT CARD SYSTEM
    // ============================================

    setupGiftCardSystem() {
        this.giftCardApplyBtn?.addEventListener('click', () => this.applyGiftCard());
        this.giftCardInput?.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                this.applyGiftCard();
            }
        });

        // Auto-format gift card code
        this.giftCardInput?.addEventListener('input', (e) => {
            e.target.value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
        });
    }

    async applyGiftCard() {
        const code = this.giftCardInput?.value.trim();
        if (!code) {
            NovaUtils.showToast('Please enter a gift card code', 'warning');
            return;
        }

        if (code.length < 8) {
            NovaUtils.showToast('Invalid gift card code format', 'error');
            return;
        }

        this.giftCardApplyBtn.disabled = true;
        this.giftCardApplyBtn.innerHTML = '<span class="spinner spinner-sm"></span> Validating...';

        try {
            const response = await fetch('/api/validate-gift-card', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-CSRFToken': CONFIG.csrfToken
                },
                body: JSON.stringify({ 
                    code: code,
                    booking_id: this.bookingId 
                })
            });

            const data = await response.json();

            if (data.valid) {
                this.appliedGiftCard = {
                    code: code,
                    balance: parseFloat(data.balance),
                    card_id: data.card_id,
                    applied: Math.min(parseFloat(data.balance), this.remainingBalance)
                };
                
                this.calculateRemainingBalance();
                this.showGiftCardDetails();
                this.giftCardInput.value = '';
                
                NovaUtils.showToast(`Gift card applied! Balance: ${NovaUtils.formatCurrency(this.appliedGiftCard.balance)}`, 'success');
                
                if (this.remainingBalance <= 0) {
                    NovaUtils.showToast('Full amount covered by gift card!', 'success');
                    this.updatePayButton(true, 'Complete Booking');
                }
            } else {
                NovaUtils.showToast(data.message || 'Invalid or expired gift card', 'error');
                this.giftCardInput.value = '';
            }
        } catch (error) {
            console.error('Gift card validation error:', error);
            NovaUtils.showToast('Unable to validate gift card. Please try again.', 'error');
        } finally {
            this.giftCardApplyBtn.disabled = false;
            this.giftCardApplyBtn.innerHTML = '<i class="icon-gift"></i> Apply';
        }
    }

    showGiftCardDetails() {
        if (!this.giftCardDetails || !this.appliedGiftCard) return;

        this.giftCardDetails.innerHTML = `
            <div class="gift-card-applied">
                <div class="gift-card-info">
                    <div class="gift-card-code-display">
                        <i class="icon-gift"></i>
                        <span>${this.appliedGiftCard.code}</span>
                    </div>
                    <div class="gift-card-balance-info">
                        <span>Original Balance: ${NovaUtils.formatCurrency(this.appliedGiftCard.balance)}</span>
                        <span>Applied: -${NovaUtils.formatCurrency(this.appliedGiftCard.applied)}</span>
                    </div>
                </div>
                <button class="btn-icon remove-gift" onclick="window.paymentSystem.removeGiftCard()" title="Remove gift card">
                    <i class="icon-x"></i>
                </button>
            </div>
        `;
        this.giftCardDetails.style.display = 'block';
        this.giftCardDetails.classList.add('slide-down');
    }

    removeGiftCard() {
        this.appliedGiftCard = null;
        
        if (this.giftCardDetails) {
            this.giftCardDetails.classList.add('slide-up');
            setTimeout(() => {
                this.giftCardDetails.style.display = 'none';
                this.giftCardDetails.classList.remove('slide-up');
            }, 300);
        }
        
        this.calculateRemainingBalance();
        NovaUtils.showToast('Gift card removed', 'info');
    }

    // ============================================
    // CASH APP SYSTEM
    // ============================================

    setupCashAppSystem() {
        this.cashAppTag?.addEventListener('input', (e) => {
            // Format cashtag
            let value = e.target.value.replace(/[^a-zA-Z0-9$]/g, '');
            if (value && !value.startsWith('$')) {
                value = '$' + value;
            }
            e.target.value = value;
        });

        // Copy admin Cash App info
        document.getElementById('copy-cashapp-info')?.addEventListener('click', () => {
            this.copyPaymentInfo('cashapp');
        });

        this.loadCashAppQR();
    }

    loadCashAppQR() {
        // Load admin's Cash App QR code
        const qrContainer = this.cashAppQrCode;
        if (qrContainer) {
            // This would be loaded from admin settings
            qrContainer.innerHTML = `
                <div class="qr-code-container">
                    <img src="/static/images/payments/cashapp-qr.svg" 
                         alt="Cash App QR Code" 
                         class="qr-code-image">
                    <p class="qr-label">Scan with Cash App</p>
                </div>
            `;
        }
    }

    // ============================================
    // PAYPAL SYSTEM
    // ============================================

    setupPayPalSystem() {
        this.paypalEmail?.addEventListener('input', (e) => {
            this.validatePayPalEmail(e.target.value);
        });

        document.getElementById('copy-paypal-info')?.addEventListener('click', () => {
            this.copyPaymentInfo('paypal');
        });

        this.loadPayPalQR();
    }

    loadPayPalQR() {
        const qrContainer = this.paypalQrCode;
        if (qrContainer) {
            qrContainer.innerHTML = `
                <div class="qr-code-container">
                    <img src="/static/images/payments/paypal-qr.svg" 
                         alt="PayPal QR Code" 
                         class="qr-code-image">
                    <p class="qr-label">Scan with PayPal</p>
                </div>
            `;
        }
    }

    validatePayPalEmail(email) {
        const isValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
        const emailField = this.paypalEmail;
        
        if (emailField) {
            if (email && !isValid) {
                emailField.classList.add('is-invalid');
            } else {
                emailField.classList.remove('is-invalid');
            }
        }
        return isValid;
    }

    // ============================================
    // BITCOIN SYSTEM
    // ============================================

    async setupBitcoinSystem() {
        // Load Bitcoin rate
        await this.fetchBitcoinRate();
        
        // Copy address button
        this.bitcoinCopyBtn?.addEventListener('click', () => {
            this.copyBitcoinAddress();
        });

        // Load QR code
        this.loadBitcoinQR();
        
        // Start timer for rate expiry
        this.startBitcoinTimer();
    }

    async fetchBitcoinRate() {
        try {
            const response = await fetch('/api/bitcoin-rate');
            const data = await response.json();
            
            if (data.rate) {
                this.btcRate = data.rate;
                this.updateBitcoinAmount();
            }
        } catch (error) {
            console.error('Bitcoin rate fetch error:', error);
            // Use cached rate or default
            this.btcRate = 42000; // Example rate
            this.updateBitcoinAmount();
        }
    }

    updateBitcoinAmount() {
        if (!this.bitcoinAmount || !this.btcRate) return;
        
        const btcAmount = this.remainingBalance / this.btcRate;
        this.bitcoinAmount.textContent = btcAmount.toFixed(8);
        
        // Update QR code with payment URI
        this.updateBitcoinQR(btcAmount);
    }

    loadBitcoinQR() {
        const qrContainer = this.bitcoinQrCode;
        if (qrContainer) {
            qrContainer.innerHTML = `
                <div class="qr-code-container bitcoin-qr">
                    <div id="bitcoin-qr-image" class="qr-code-image"></div>
                    <p class="qr-label">Send BTC to this address</p>
                </div>
            `;
        }
    }

    updateBitcoinQR(amount) {
        const qrImage = document.getElementById('bitcoin-qr-image');
        const address = this.bitcoinAddress?.textContent;
        
        if (qrImage && address) {
            // Generate QR code for Bitcoin URI
            const btcUri = `bitcoin:${address}?amount=${amount.toFixed(8)}`;
            
            // Use QR code library if available
            if (typeof QRCode !== 'undefined') {
                qrImage.innerHTML = '';
                new QRCode(qrImage, {
                    text: btcUri,
                    width: 200,
                    height: 200,
                    colorDark: '#1a1a2e',
                    colorLight: '#ffffff',
                    correctLevel: QRCode.CorrectLevel.M
                });
            }
        }
    }

    copyBitcoinAddress() {
        const address = this.bitcoinAddress?.textContent;
        if (!address) return;
        
        navigator.clipboard.writeText(address).then(() => {
            NovaUtils.showToast('Bitcoin address copied to clipboard!', 'success');
            
            // Visual feedback
            this.bitcoinCopyBtn?.classList.add('copied');
            setTimeout(() => {
                this.bitcoinCopyBtn?.classList.remove('copied');
            }, 2000);
        }).catch(() => {
            NovaUtils.showToast('Failed to copy address', 'error');
        });
    }

    startBitcoinTimer() {
        // Bitcoin rate updates every 60 seconds
        this.btcTimeout = setInterval(async () => {
            await this.fetchBitcoinRate();
            this.updateBitcoinTimer();
        }, 60000);
        
        this.updateBitcoinTimer();
    }

    updateBitcoinTimer() {
        if (!this.bitcoinTimer) return;
        
        let seconds = 60;
        const updateDisplay = () => {
            this.bitcoinTimer.textContent = `Rate updates in ${seconds}s`;
            seconds--;
            
            if (seconds < 0) {
                seconds = 60;
            }
        };
        
        updateDisplay();
        setInterval(updateDisplay, 1000);
    }

    // ============================================
    // ADMIN PAYMENT INFO
    // ============================================

    setupAdminPaymentInfo() {
        // Payment info is displayed based on selected payment method
        this.updatePaymentInstructions();
    }

    async loadAdminPaymentInfo() {
        try {
            const response = await fetch('/api/payment-info');
            const data = await response.json();
            
            if (data.payment_info) {
                this.renderPaymentInfo(data.payment_info);
            }
        } catch (error) {
            console.error('Load payment info error:', error);
        }
    }

    renderPaymentInfo(paymentInfo) {
        // Store payment info for display
        this.paymentInfo = paymentInfo;
        this.updatePaymentInstructions();
    }

    updatePaymentInstructions() {
        if (!this.adminPaymentInfo) return;

        let instructions = '';
        let paymentDetails = '';

        switch (this.selectedPaymentMethod) {
            case 'gift_card':
                instructions = `
                    <div class="payment-instructions">
                        <h5><i class="icon-gift"></i> Pay with Gift Card</h5>
                        <ol>
                            <li>Enter your gift card code in the field above</li>
                            <li>Click "Apply" to redeem your balance</li>
                            <li>If your gift card doesn't cover the full amount, select another payment method for the remainder</li>
                        </ol>
                        <div class="info-box">
                            <i class="icon-info"></i>
                            <p>Gift cards are non-refundable and cannot be exchanged for cash.</p>
                        </div>
                    </div>
                `;
                paymentDetails = '';
                break;

            case 'cashapp':
                instructions = `
                    <div class="payment-instructions">
                        <h5><i class="icon-dollar-sign"></i> Pay with Cash App</h5>
                        <ol>
                            <li>Open your Cash App on your mobile device</li>
                            <li>Send <strong>${NovaUtils.formatCurrency(this.remainingBalance)}</strong> to:</li>
                        </ol>
                        <div class="payment-details-box">
                            <div class="detail-row">
                                <span class="label">Cash App Tag:</span>
                                <span class="value" id="admin-cashtag">${this.paymentInfo?.cashapp_tag || '$NovaRoomSpa'}</span>
                                <button class="btn-icon btn-sm" onclick="window.paymentSystem.copyToClipboard('${this.paymentInfo?.cashapp_tag || '$NovaRoomSpa'}')">
                                    <i class="icon-copy"></i>
                                </button>
                            </div>
                            <div class="detail-row">
                                <span class="label">Phone:</span>
                                <span class="value">${this.paymentInfo?.cashapp_phone || '+1 (512) 563-7928'}</span>
                            </div>
                        </div>
                        <ol start="3">
                            <li>Enter your Cash App tag or phone number below for verification</li>
                            <li>Upload a screenshot of your payment confirmation</li>
                        </ol>
                    </div>
                `;
                paymentDetails = this.renderCashAppForm();
                break;

            case 'paypal':
                instructions = `
                    <div class="payment-instructions">
                        <h5><i class="icon-paypal"></i> Pay with PayPal</h5>
                        <ol>
                            <li>Send <strong>${NovaUtils.formatCurrency(this.remainingBalance)}</strong> via PayPal to:</li>
                        </ol>
                        <div class="payment-details-box">
                            <div class="detail-row">
                                <span class="label">PayPal Email:</span>
                                <span class="value" id="admin-paypal">${this.paymentInfo?.paypal_email || 'imsleekfaith@gmail.com'}</span>
                                <button class="btn-icon btn-sm" onclick="window.paymentSystem.copyToClipboard('${this.paymentInfo?.paypal_email || 'imsleekfaith@gmail.com'}')">
                                    <i class="icon-copy"></i>
                                </button>
                            </div>
                        </div>
                        <ol start="3">
                            <li>Select "Friends & Family" or "Goods & Services"</li>
                            <li>Enter your PayPal email for verification</li>
                            <li>Upload a screenshot of your payment confirmation</li>
                        </ol>
                        <div class="qr-section">
                            <p>Or scan QR code to pay:</p>
                            <div id="paypal-qr" class="qr-container"></div>
                        </div>
                    </div>
                `;
                paymentDetails = this.renderPayPalForm();
                break;

            case 'bitcoin':
                instructions = `
                    <div class="payment-instructions">
                        <h5><i class="icon-bitcoin"></i> Pay with Bitcoin (BTC)</h5>
                        <ol>
                            <li>Send exactly <strong id="btc-amount-display">${this.bitcoinAmount?.textContent || '0.00000000'} BTC</strong> to:</li>
                        </ol>
                        <div class="payment-details-box btc-address-box">
                            <div class="detail-row">
                                <span class="label">BTC Address:</span>
                                <span class="value btc-address" id="bitcoin-address">${this.paymentInfo?.btc_address || 'bc1q...'}</span>
                            </div>
                            <button class="btn btn-sm btn-outline" onclick="window.paymentSystem.copyBitcoinAddress()">
                                <i class="icon-copy"></i> Copy Address
                            </button>
                        </div>
                        <div class="btc-info">
                            <div class="qr-section">
                                <div id="bitcoin-qr"></div>
                            </div>
                            <div class="btc-details">
                                <div class="btc-rate-info">
                                    <span>1 BTC = ${NovaUtils.formatCurrency(this.btcRate)}</span>
                                    <span id="bitcoin-timer" class="timer">Rate updates in 60s</span>
                                </div>
                            </div>
                        </div>
                        <ol start="3">
                            <li>Upload transaction ID or screenshot for verification</li>
                        </ol>
                        <div class="warning-box">
                            <i class="icon-alert-triangle"></i>
                            <p>Please send only BTC (Bitcoin) to this address. Sending any other currency may result in permanent loss.</p>
                        </div>
                    </div>
                `;
                paymentDetails = this.renderBitcoinForm();
                break;
        }

        this.adminPaymentInfo.innerHTML = instructions + paymentDetails;
        this.setupProofUpload();
    }

    renderCashAppForm() {
        return `
            <div class="payment-verification-form">
                <div class="form-group">
                    <label>Your Cash App Tag ($)</label>
                    <input type="text" 
                           id="cashapp-tag" 
                           class="form-control" 
                           placeholder="$YourTag"
                           maxlength="30">
                </div>
                <div class="form-group">
                    <label>Your Phone Number (optional)</label>
                    <input type="tel" 
                           id="cashapp-phone" 
                           class="form-control" 
                           placeholder="+1 (555) 123-4567">
                </div>
                <div class="form-group">
                    <label>Payment Notes (optional)</label>
                    <textarea id="payment-notes" 
                              class="form-control" 
                              rows="2" 
                              placeholder="Any notes about your payment..."></textarea>
                </div>
            </div>
        `;
    }

    renderPayPalForm() {
        return `
            <div class="payment-verification-form">
                <div class="form-group">
                    <label>Your PayPal Email</label>
                    <input type="email" 
                           id="paypal-email" 
                           class="form-control" 
                           placeholder="your@email.com">
                </div>
                <div class="form-group">
                    <label>PayPal Transaction ID (optional)</label>
                    <input type="text" 
                           id="paypal-transaction-id" 
                           class="form-control" 
                           placeholder="Transaction ID from PayPal">
                </div>
                <div class="form-group">
                    <label>Payment Notes (optional)</label>
                    <textarea id="payment-notes" 
                              class="form-control" 
                              rows="2" 
                              placeholder="Any notes about your payment..."></textarea>
                </div>
            </div>
        `;
    }

    renderBitcoinForm() {
        return `
            <div class="payment-verification-form">
                <div class="form-group">
                    <label>Bitcoin Transaction ID (TXID)</label>
                    <input type="text" 
                           id="btc-transaction-id" 
                           class="form-control" 
                           placeholder="Enter your Bitcoin transaction ID">
                    <small class="form-text">You can find this in your Bitcoin wallet after sending</small>
                </div>
                <div class="form-group">
                    <label>Amount Sent (BTC)</label>
                    <input type="text" 
                           id="btc-amount-sent" 
                           class="form-control" 
                           placeholder="0.00000000"
                           readonly>
                    <small class="form-text">Auto-filled from current rate</small>
                </div>
                <div class="form-group">
                    <label>Your BTC Wallet Address (optional)</label>
                    <input type="text" 
                           id="btc-wallet-address" 
                           class="form-control" 
                           placeholder="Your BTC address for refunds">
                </div>
            </div>
        `;
    }

    // ============================================
    // PAYMENT PROOF UPLOAD
    // ============================================

    setupProofUpload() {
        this.paymentProofUpload?.addEventListener('change', (e) => {
            const file = e.target.files[0];
            if (file) {
                this.handleProofUpload(file);
            }
        });

        // Drag and drop
        const dropZone = document.getElementById('proof-drop-zone');
        dropZone?.addEventListener('dragover', (e) => {
            e.preventDefault();
            dropZone.classList.add('dragover');
        });

        dropZone?.addEventListener('dragleave', () => {
            dropZone.classList.remove('dragover');
        });

        dropZone?.addEventListener('drop', (e) => {
            e.preventDefault();
            dropZone.classList.remove('dragover');
            const file = e.dataTransfer.files[0];
            if (file) {
                this.handleProofUpload(file);
            }
        });
    }

    handleProofUpload(file) {
        // Validate file type
        const allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'application/pdf'];
        if (!allowedTypes.includes(file.type)) {
            NovaUtils.showToast('Please upload an image or PDF file', 'error');
            return;
        }

        // Validate file size (5MB max)
        if (file.size > 5 * 1024 * 1024) {
            NovaUtils.showToast('File must be less than 5MB', 'error');
            return;
        }

        this.paymentProof = file;
        
        // Show preview
        if (this.paymentProofPreview) {
            const reader = new FileReader();
            reader.onload = (e) => {
                if (file.type === 'application/pdf') {
                    this.paymentProofPreview.innerHTML = `
                        <div class="pdf-preview">
                            <i class="icon-file-text"></i>
                            <span>${file.name}</span>
                            <small>${(file.size / 1024).toFixed(1)} KB</small>
                        </div>
                    `;
                } else {
                    this.paymentProofPreview.innerHTML = `
                        <div class="image-preview">
                            <img src="${e.target.result}" alt="Payment proof preview">
                            <span class="file-name">${file.name}</span>
                        </div>
                    `;
                }
                this.paymentProofPreview.style.display = 'block';
            };
            reader.readAsDataURL(file);
        }
    }

    removeProof() {
        this.paymentProof = null;
        if (this.paymentProofPreview) {
            this.paymentProofPreview.style.display = 'none';
            this.paymentProofPreview.innerHTML = '';
        }
        if (this.paymentProofUpload) {
            this.paymentProofUpload.value = '';
        }
    }

    // ============================================
    // PAYMENT PROCESSING
    // ============================================

    setupFormSubmission() {
        this.paymentForm?.addEventListener('submit', (e) => this.processPayment(e));
    }

    async processPayment(e) {
        e.preventDefault();
        
        if (this.isProcessing) return;
        
        // Validate
        if (!this.validatePayment()) {
            return;
        }
        
        this.isProcessing = true;
        this.showProcessing();
        
        try {
            const formData = new FormData();
            
            // Add booking info
            formData.append('booking_id', this.bookingId);
            formData.append('payment_method', this.selectedPaymentMethod);
            formData.append('amount', this.remainingBalance.toFixed(2));
            formData.append('total_amount', this.total.toFixed(2));
            
            // Add gift card if applied
            if (this.appliedGiftCard) {
                formData.append('gift_card_code', this.appliedGiftCard.code);
                formData.append('gift_card_applied', this.appliedGiftCard.applied);
                formData.append('gift_card_id', this.appliedGiftCard.card_id);
            }
            
            // Add payment-specific info
            switch (this.selectedPaymentMethod) {
                case 'cashapp':
                    formData.append('cashapp_tag', document.getElementById('cashapp-tag')?.value || '');
                    formData.append('cashapp_phone', document.getElementById('cashapp-phone')?.value || '');
                    break;
                    
                case 'paypal':
                    formData.append('paypal_email', document.getElementById('paypal-email')?.value || '');
                    formData.append('paypal_transaction_id', document.getElementById('paypal-transaction-id')?.value || '');
                    break;
                    
                case 'bitcoin':
                    formData.append('btc_transaction_id', document.getElementById('btc-transaction-id')?.value || '');
                    formData.append('btc_wallet_address', document.getElementById('btc-wallet-address')?.value || '');
                    break;
            }
            
            // Add payment notes
            formData.append('notes', document.getElementById('payment-notes')?.value || '');
            
            // Add payment proof
            if (this.paymentProof) {
                formData.append('payment_proof', this.paymentProof);
            }
            
            // Submit payment
            const response = await fetch('/api/process-payment', {
                method: 'POST',
                headers: {
                    'X-CSRFToken': CONFIG.csrfToken
                },
                body: formData
            });
            
            const data = await response.json();
            
            if (data.success) {
                this.handlePaymentSuccess(data);
            } else {
                throw new Error(data.message || 'Payment submission failed');
            }
            
        } catch (error) {
            console.error('Payment processing error:', error);
            this.handlePaymentError(error);
        } finally {
            this.isProcessing = false;
            this.hideProcessing();
        }
    }

    validatePayment() {
        // Check if payment is needed
        if (this.remainingBalance <= 0) {
            return true; // Fully paid by gift card
        }
        
        // Validate based on payment method
        switch (this.selectedPaymentMethod) {
            case 'cashapp':
                const cashAppTag = document.getElementById('cashapp-tag')?.value;
                if (!cashAppTag) {
                    NovaUtils.showToast('Please enter your Cash App tag', 'warning');
                    return false;
                }
                if (!cashAppTag.startsWith('$')) {
                    NovaUtils.showToast('Cash App tag must start with $', 'warning');
                    return false;
                }
                break;
                
            case 'paypal':
                const paypalEmail = document.getElementById('paypal-email')?.value;
                if (!paypalEmail || !this.validatePayPalEmail(paypalEmail)) {
                    NovaUtils.showToast('Please enter a valid PayPal email', 'warning');
                    return false;
                }
                break;
                
            case 'bitcoin':
                const btcTxId = document.getElementById('btc-transaction-id')?.value;
                if (!btcTxId) {
                    NovaUtils.showToast('Please enter your Bitcoin transaction ID', 'warning');
                    return false;
                }
                if (btcTxId.length < 10) {
                    NovaUtils.showToast('Please enter a valid Bitcoin transaction ID', 'warning');
                    return false;
                }
                break;
        }
        
        // Check if proof is uploaded for manual payments
        if (this.selectedPaymentMethod !== 'gift_card' && this.remainingBalance > 0 && !this.paymentProof) {
            NovaUtils.showToast('Please upload payment proof (screenshot)', 'warning');
            return false;
        }
        
        return true;
    }

    async handlePaymentSuccess(data) {
        // Show success animation
        this.showSuccessAnimation();
        
        // Update payment status
        if (this.paymentStatus) {
            this.paymentStatus.innerHTML = `
                <div class="payment-success-message">
                    <i class="icon-check-circle"></i>
                    <h4>Payment Submitted!</h4>
                    <p>${data.message || 'Your payment is being verified.'}</p>
                    ${data.booking_number ? `<p>Booking #: <strong>${data.booking_number}</strong></p>` : ''}
                </div>
            `;
        }
        
        // Redirect after delay
        setTimeout(() => {
            window.location.href = data.redirect_url || `/booking/confirmation/${this.bookingId}`;
        }, 3000);
    }

    handlePaymentError(error) {
        NovaUtils.showToast(error.message || 'Payment submission failed. Please try again.', 'error');
        
        if (this.paymentStatus) {
            this.paymentStatus.innerHTML = `
                <div class="payment-error-message">
                    <i class="icon-alert-circle"></i>
                    <p>${error.message || 'An error occurred'}</p>
                    <button class="btn btn-sm btn-outline" onclick="this.parentElement.remove()">Dismiss</button>
                </div>
            `;
        }
    }

    // ============================================
    // UTILITY FUNCTIONS
    // ============================================

    calculateRemainingBalance() {
        let balance = this.total - this.discount;
        
        if (this.appliedGiftCard) {
            balance -= this.appliedGiftCard.applied;
        }
        
        this.remainingBalance = Math.max(0, balance);
        this.updatePaymentSummary();
    }

    updatePaymentSummary() {
        if (!this.paymentSummary) return;

        this.paymentSummary.innerHTML = `
            <div class="summary-section">
                <h5><i class="icon-receipt"></i> Payment Summary</h5>
                
                <div class="summary-item">
                    <span>Service Subtotal</span>
                    <span>${NovaUtils.formatCurrency(this.subtotal)}</span>
                </div>
                
                <div class="summary-item">
                    <span>Tax (8.25%)</span>
                    <span>${NovaUtils.formatCurrency(this.tax)}</span>
                </div>
                
                ${this.discount > 0 ? `
                    <div class="summary-item discount">
                        <span>Discount</span>
                        <span>-${NovaUtils.formatCurrency(this.discount)}</span>
                    </div>
                ` : ''}
                
                <div class="summary-item">
                    <span>Total</span>
                    <span><strong>${NovaUtils.formatCurrency(this.total)}</strong></span>
                </div>
                
                ${this.appliedGiftCard ? `
                    <div class="summary-item applied">
                        <span><i class="icon-gift"></i> Gift Card (${this.appliedGiftCard.code})</span>
                        <span>-${NovaUtils.formatCurrency(this.appliedGiftCard.applied)}</span>
                    </div>
                ` : ''}
                
                <div class="summary-divider"></div>
                
                <div class="summary-item total-due">
                    <span><strong>Remaining Balance</strong></span>
                    <span><strong>${NovaUtils.formatCurrency(this.remainingBalance)}</strong></span>
                </div>
                
                ${this.remainingBalance <= 0 ? `
                    <div class="fully-paid-badge">
                        <i class="icon-check-circle"></i> Fully Covered!
                    </div>
                ` : ''}
            </div>
            
            <div class="payment-method-indicator">
                <span>Payment Method: <strong>${this.getPaymentMethodName()}</strong></span>
            </div>
        `;
        
        this.updatePayButtonText();
    }

    getPaymentMethodName() {
        const names = {
            'gift_card': 'Gift Card',
            'cashapp': 'Cash App',
            'paypal': 'PayPal',
            'bitcoin': 'Bitcoin (BTC)'
        };
        return names[this.selectedPaymentMethod] || 'Select Payment Method';
    }

    updatePayButton(enabled, text = null) {
        if (this.payButton) {
            this.payButton.disabled = !enabled;
            this.payButton.textContent = text || this.getPayButtonText();
        }
    }

    getPayButtonText() {
        if (this.remainingBalance <= 0) {
            return 'Complete Booking';
        }
        
        const methodNames = {
            'cashapp': 'Submit Cash App Payment',
            'paypal': 'Submit PayPal Payment',
            'bitcoin': 'Submit Bitcoin Payment',
            'gift_card': 'Apply Gift Card'
        };
        
        return methodNames[this.selectedPaymentMethod] || 'Submit Payment';
    }

    updatePayButtonText() {
        if (this.payButton) {
            this.payButton.textContent = this.getPayButtonText();
        }
    }

    copyToClipboard(text) {
        navigator.clipboard.writeText(text).then(() => {
            NovaUtils.showToast('Copied to clipboard!', 'success');
        }).catch(() => {
            // Fallback
            const textArea = document.createElement('textarea');
            textArea.value = text;
            document.body.appendChild(textArea);
            textArea.select();
            document.execCommand('copy');
            document.body.removeChild(textArea);
            NovaUtils.showToast('Copied to clipboard!', 'success');
        });
    }

    showProcessing() {
        if (this.processingOverlay) {
            this.processingOverlay.style.display = 'flex';
            this.processingOverlay.classList.add('fade-in');
        }
    }

    hideProcessing() {
        if (this.processingOverlay) {
            this.processingOverlay.classList.add('fade-out');
            setTimeout(() => {
                this.processingOverlay.style.display = 'none';
                this.processingOverlay.classList.remove('fade-out');
            }, 300);
        }
    }

    showSuccessAnimation() {
        const overlay = document.createElement('div');
        overlay.className = 'payment-success-overlay';
        overlay.innerHTML = `
            <div class="success-animation">
                <div class="success-circle">
                    <i class="icon-check"></i>
                </div>
                <h3>Payment Submitted!</h3>
                <p>Redirecting to confirmation page...</p>
            </div>
        `;
        document.body.appendChild(overlay);
        
        setTimeout(() => {
            overlay.classList.add('show');
        }, 100);
    }

    // ============================================
    // CLEANUP
    // ============================================

    destroy() {
        if (this.btcTimeout) {
            clearInterval(this.btcTimeout);
        }
        this.isProcessing = false;
    }
}

// Initialize payment system
document.addEventListener('DOMContentLoaded', () => {
    window.paymentSystem = new PaymentSystem();
});

// Cleanup
window.addEventListener('beforeunload', () => {
    if (window.paymentSystem) {
        window.paymentSystem.destroy();
    }
});
