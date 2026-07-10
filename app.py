# ============================================
# NOVA ROOM SPA & WELLNESS
# Complete Production Flask Application
# Emerald Green & Gold Theme
# ============================================

import os
import uuid
import secrets
import logging
from datetime import datetime, timedelta, date
from functools import wraps
from logging.handlers import RotatingFileHandler

from flask import (
    Flask, render_template, request, redirect, url_for,
    session, flash, jsonify, abort
)
from flask_sqlalchemy import SQLAlchemy
from flask_login import (
    LoginManager, UserMixin, login_user, login_required,
    logout_user, current_user
)
from flask_migrate import Migrate
from flask_wtf.csrf import CSRFProtect, CSRFError
from flask_limiter import Limiter
from flask_limiter.util import get_remote_address
from flask_talisman import Talisman
from flask_caching import Cache
from werkzeug.utils import secure_filename
from werkzeug.security import generate_password_hash, check_password_hash
from sqlalchemy import func

try:
    from dotenv import load_dotenv
    load_dotenv()
except ImportError:
    pass

# ============================================
# APP INITIALIZATION
# ============================================

app = Flask(__name__)

class Config:
    SECRET_KEY = os.environ.get('SECRET_KEY', secrets.token_hex(32))
    SQLALCHEMY_DATABASE_URI = os.environ.get('DATABASE_URL', 'sqlite:///novaroom.db')
    SQLALCHEMY_TRACK_MODIFICATIONS = False
    
    UPLOAD_FOLDER = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'static', 'uploads')
    MAX_CONTENT_LENGTH = 16 * 1024 * 1024
    ALLOWED_EXTENSIONS = {'png', 'jpg', 'jpeg', 'gif', 'webp', 'svg', 'pdf'}
    
    COMPANY_NAME = 'Nova Room Spa & Wellness'
    COMPANY_PHONE = '+1 (512) 563-7928'
    COMPANY_EMAIL = 'imsleekfaith@gmail.com'
    COMPANY_ADDRESS = 'Texas, USA'
    TAX_RATE = 0.0825
    
    PERMANENT_SESSION_LIFETIME = timedelta(days=7)
    SESSION_COOKIE_SECURE = False
    SESSION_COOKIE_HTTPONLY = True

app.config.from_object(Config)

for folder in ['services', 'gallery', 'blog', 'avatars', 'payments']:
    os.makedirs(os.path.join(app.config['UPLOAD_FOLDER'], folder), exist_ok=True)

db = SQLAlchemy(app)
migrate = Migrate(app, db)
login_manager = LoginManager(app)
login_manager.login_view = 'login'
login_manager.login_message = 'Please log in to access this page.'
login_manager.login_message_category = 'info'
csrf = CSRFProtect(app)
cache = Cache(app, config={'CACHE_TYPE': 'simple'})

limiter = Limiter(key_func=get_remote_address, default_limits=["200 per day", "50 per hour"], storage_uri="memory://")
limiter.init_app(app)

Talisman(app, force_https=False, content_security_policy=None)

if not os.path.exists('logs'):
    os.makedirs('logs')
file_handler = RotatingFileHandler('logs/novaroom.log', maxBytes=10240, backupCount=10)
file_handler.setFormatter(logging.Formatter('%(asctime)s %(levelname)s: %(message)s'))
file_handler.setLevel(logging.INFO)
app.logger.addHandler(file_handler)
app.logger.setLevel(logging.INFO)

# ============================================
# DATABASE MODELS
# ============================================

class User(UserMixin, db.Model):
    __tablename__ = 'users'
    id = db.Column(db.Integer, primary_key=True)
    email = db.Column(db.String(120), unique=True, nullable=False, index=True)
    username = db.Column(db.String(80), unique=True, nullable=False, index=True)
    password_hash = db.Column(db.String(256), nullable=False)
    first_name = db.Column(db.String(50), default='')
    last_name = db.Column(db.String(50), default='')
    phone = db.Column(db.String(20), default='')
    role = db.Column(db.String(20), default='customer', index=True)
    is_active = db.Column(db.Boolean, default=True)
    is_vip = db.Column(db.Boolean, default=False)
    ceo_access = db.Column(db.Boolean, default=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    last_login = db.Column(db.DateTime)
    bookings = db.relationship('Booking', backref='client', lazy='dynamic', foreign_keys='Booking.user_id')
    
    def set_password(self, password):
        self.password_hash = generate_password_hash(password, method='pbkdf2:sha256')
    def check_password(self, password):
        return check_password_hash(self.password_hash, password)
    @property
    def full_name(self):
        if self.first_name and self.last_name: return f"{self.first_name} {self.last_name}"
        return self.username
    @property
    def is_admin(self): return self.role in ['admin', 'ceo']

class Service(db.Model):
    __tablename__ = 'services'
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(200), nullable=False)
    slug = db.Column(db.String(200), unique=True, nullable=False, index=True)
    category = db.Column(db.String(100), index=True)
    description = db.Column(db.Text)
    short_description = db.Column(db.String(300))
    price = db.Column(db.Float, nullable=False)
    home_service_price = db.Column(db.Float)
    duration = db.Column(db.Integer)
    image = db.Column(db.String(500))
    is_active = db.Column(db.Boolean, default=True, index=True)
    is_featured = db.Column(db.Boolean, default=False)
    is_home_service = db.Column(db.Boolean, default=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    bookings = db.relationship('Booking', backref='service', lazy='dynamic')
    
    def get_final_price(self, is_home_service=False):
        if is_home_service and self.home_service_price: return self.home_service_price
        return self.price

class Booking(db.Model):
    __tablename__ = 'bookings'
    id = db.Column(db.Integer, primary_key=True)
    booking_number = db.Column(db.String(20), unique=True, nullable=False, index=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False, index=True)
    service_id = db.Column(db.Integer, db.ForeignKey('services.id'), nullable=False)
    booking_date = db.Column(db.Date, nullable=False, index=True)
    booking_time = db.Column(db.Time, nullable=False)
    duration = db.Column(db.Integer)
    booking_type = db.Column(db.String(20), default='in_store')
    status = db.Column(db.String(20), default='pending', index=True)
    address = db.Column(db.String(500))
    city = db.Column(db.String(100))
    state = db.Column(db.String(100))
    special_requests = db.Column(db.Text)
    is_ceo_request = db.Column(db.Boolean, default=False)
    subtotal = db.Column(db.Float)
    tax = db.Column(db.Float)
    total = db.Column(db.Float)
    payment_method = db.Column(db.String(50))
    payment_status = db.Column(db.String(20), default='pending')
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    
    def generate_booking_number(self):
        self.booking_number = f'NR{datetime.utcnow().strftime("%y%m%d")}{secrets.token_hex(3).upper()}'
        return self.booking_number
    @property
    def can_cancel(self):
        return self.booking_date and self.booking_date > date.today() + timedelta(hours=24) and self.status in ['pending', 'confirmed']

class Payment(db.Model):
    __tablename__ = 'payments'
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False, index=True)
    booking_id = db.Column(db.Integer, db.ForeignKey('bookings.id'), unique=True)
    amount = db.Column(db.Float, nullable=False)
    payment_method = db.Column(db.String(50))
    status = db.Column(db.String(20), default='pending', index=True)
    payment_proof = db.Column(db.String(500))
    notes = db.Column(db.Text)
    gift_card_code = db.Column(db.String(50))
    gift_card_applied = db.Column(db.Float, default=0)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    payer = db.relationship('User', backref='payments')

class ChatMessage(db.Model):
    __tablename__ = 'chat_messages'
    id = db.Column(db.Integer, primary_key=True)
    sender_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)
    receiver_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)
    booking_id = db.Column(db.Integer, db.ForeignKey('bookings.id'))
    message = db.Column(db.Text, nullable=False)
    is_read = db.Column(db.Boolean, default=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    sender = db.relationship('User', foreign_keys=[sender_id], backref='sent_messages')
    receiver = db.relationship('User', foreign_keys=[receiver_id], backref='received_messages')

class Review(db.Model):
    __tablename__ = 'reviews'
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)
    booking_id = db.Column(db.Integer, db.ForeignKey('bookings.id'), nullable=False)
    service_id = db.Column(db.Integer, db.ForeignKey('services.id'), nullable=False)
    rating = db.Column(db.Integer, nullable=False)
    content = db.Column(db.Text)
    is_approved = db.Column(db.Boolean, default=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

class BlogPost(db.Model):
    __tablename__ = 'blog_posts'
    id = db.Column(db.Integer, primary_key=True)
    title = db.Column(db.String(300), nullable=False)
    slug = db.Column(db.String(300), unique=True, nullable=False, index=True)
    content = db.Column(db.Text)
    excerpt = db.Column(db.String(500))
    featured_image = db.Column(db.String(500))
    category = db.Column(db.String(100), index=True)
    status = db.Column(db.String(20), default='published', index=True)
    view_count = db.Column(db.Integer, default=0)
    read_time = db.Column(db.Integer, default=5)
    published_at = db.Column(db.DateTime, default=datetime.utcnow)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

class FAQ(db.Model):
    __tablename__ = 'faqs'
    id = db.Column(db.Integer, primary_key=True)
    question = db.Column(db.String(500), nullable=False)
    answer = db.Column(db.Text, nullable=False)
    category = db.Column(db.String(100), index=True)
    order = db.Column(db.Integer, default=0)
    is_active = db.Column(db.Boolean, default=True)

class GalleryImage(db.Model):
    __tablename__ = 'gallery_images'
    id = db.Column(db.Integer, primary_key=True)
    title = db.Column(db.String(200))
    filename = db.Column(db.String(500), nullable=False)
    category = db.Column(db.String(100), index=True)
    is_active = db.Column(db.Boolean, default=True)
    sort_order = db.Column(db.Integer, default=0)

class Testimonial(db.Model):
    __tablename__ = 'testimonials'
    id = db.Column(db.Integer, primary_key=True)
    client_name = db.Column(db.String(200), nullable=False)
    client_title = db.Column(db.String(200))
    content = db.Column(db.Text, nullable=False)
    rating = db.Column(db.Integer, default=5)
    is_active = db.Column(db.Boolean, default=True)
    is_featured = db.Column(db.Boolean, default=False)

class TeamMember(db.Model):
    __tablename__ = 'team_members'
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(200), nullable=False)
    title = db.Column(db.String(200))
    bio = db.Column(db.Text)
    image = db.Column(db.String(500))
    is_active = db.Column(db.Boolean, default=True)

class ContactMessage(db.Model):
    __tablename__ = 'contact_messages'
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(200), nullable=False)
    email = db.Column(db.String(120), nullable=False)
    phone = db.Column(db.String(20))
    subject = db.Column(db.String(300))
    message = db.Column(db.Text, nullable=False)
    is_read = db.Column(db.Boolean, default=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

class GiftCard(db.Model):
    __tablename__ = 'gift_cards'
    id = db.Column(db.Integer, primary_key=True)
    code = db.Column(db.String(50), unique=True, nullable=False, index=True)
    amount = db.Column(db.Float, nullable=False)
    balance = db.Column(db.Float)
    recipient_name = db.Column(db.String(200))
    is_active = db.Column(db.Boolean, default=True)
    purchased_at = db.Column(db.DateTime, default=datetime.utcnow)

class Membership(db.Model):
    __tablename__ = 'memberships'
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False, index=True)
    plan_name = db.Column(db.String(100))
    plan_type = db.Column(db.String(50))
    status = db.Column(db.String(20), default='active')
    start_date = db.Column(db.DateTime, default=datetime.utcnow)
    end_date = db.Column(db.DateTime)
    user = db.relationship('User', backref='membership')

class Setting(db.Model):
    __tablename__ = 'settings'
    id = db.Column(db.Integer, primary_key=True)
    key = db.Column(db.String(100), unique=True, nullable=False, index=True)
    value = db.Column(db.Text)

# ============================================
# USER LOADER & CONTEXT PROCESSORS
# ============================================

@login_manager.user_loader
def load_user(user_id):
    return User.query.get(int(user_id))

@app.context_processor
def inject_globals():
    return {
        'company': {
            'name': app.config['COMPANY_NAME'],
            'phone': app.config['COMPANY_PHONE'],
            'email': app.config['COMPANY_EMAIL'],
            'address': app.config['COMPANY_ADDRESS'],
        },
        'current_year': datetime.utcnow().year,
    }

# ============================================
# HELPERS
# ============================================

def allowed_file(filename):
    return '.' in filename and filename.rsplit('.', 1)[1].lower() in app.config['ALLOWED_EXTENSIONS']

def save_uploaded_file(file, folder='gallery'):
    if file and allowed_file(file.filename):
        filename = secure_filename(f"{uuid.uuid4().hex}_{file.filename}")
        filepath = os.path.join(app.config['UPLOAD_FOLDER'], folder, filename)
        os.makedirs(os.path.dirname(filepath), exist_ok=True)
        file.save(filepath)
        return f'/static/uploads/{folder}/{filename}'
    return None

def admin_required(f):
    @wraps(f)
    def decorated_function(*args, **kwargs):
        if not current_user.is_authenticated or not current_user.is_admin:
            abort(403)
        return f(*args, **kwargs)
    return decorated_function

# ============================================
# PUBLIC ROUTES
# ============================================

@app.route('/')
def home():
    featured_services = Service.query.filter_by(is_active=True, is_featured=True).limit(8).all()
    testimonials = Testimonial.query.filter_by(is_active=True, is_featured=True).limit(6).all()
    team_members = TeamMember.query.filter_by(is_active=True).limit(4).all()
    blog_posts = BlogPost.query.filter_by(status='published').order_by(BlogPost.published_at.desc()).limit(3).all()
    return render_template('index.html', featured_services=featured_services, testimonials=testimonials, team_members=team_members, blog_posts=blog_posts)

@app.route('/about')
def about():
    team = TeamMember.query.filter_by(is_active=True).all()
    testimonials = Testimonial.query.filter_by(is_active=True).limit(10).all()
    return render_template('about.html', team=team, testimonials=testimonials)

@app.route('/services')
def services():
    page = request.args.get('page', 1, type=int)
    category = request.args.get('category')
    query = Service.query.filter_by(is_active=True)
    if category: query = query.filter_by(category=category)
    services_list = query.order_by(Service.category, Service.name).paginate(page=page, per_page=12)
    categories = db.session.query(Service.category).distinct().all()
    return render_template('services.html', services=services_list, categories=categories, current_category=category)

@app.route('/service/<slug>')
def service_detail(slug):
    service = Service.query.filter_by(slug=slug, is_active=True).first_or_404()
    related = Service.query.filter(Service.category == service.category, Service.id != service.id, Service.is_active == True).limit(4).all()
    reviews = Review.query.filter_by(service_id=service.id, is_approved=True).order_by(Review.created_at.desc()).limit(10).all()
    return render_template('service_detail.html', service=service, related=related, reviews=reviews)

@app.route('/gallery')
def gallery():
    page = request.args.get('page', 1, type=int)
    category = request.args.get('category')
    query = GalleryImage.query.filter_by(is_active=True)
    if category: query = query.filter_by(category=category)
    images = query.order_by(GalleryImage.sort_order).paginate(page=page, per_page=20)
    categories = db.session.query(GalleryImage.category).distinct().all()
    return render_template('gallery.html', images=images, categories=categories)

@app.route('/blog')
def blog():
    page = request.args.get('page', 1, type=int)
    category = request.args.get('category')
    query = BlogPost.query.filter_by(status='published')
    if category: query = query.filter_by(category=category)
    posts = query.order_by(BlogPost.published_at.desc()).paginate(page=page, per_page=9)
    categories = db.session.query(BlogPost.category).distinct().all()
    recent_posts = BlogPost.query.filter_by(status='published').order_by(BlogPost.published_at.desc()).limit(5).all()
    return render_template('blog.html', posts=posts, categories=categories, recent_posts=recent_posts)

@app.route('/blog/<slug>')
def blog_post(slug):
    post = BlogPost.query.filter_by(slug=slug, status='published').first_or_404()
    post.view_count = (post.view_count or 0) + 1
    db.session.commit()
    related = BlogPost.query.filter(BlogPost.category == post.category, BlogPost.id != post.id, BlogPost.status == 'published').limit(3).all()
    return render_template('blog_post.html', post=post, related_posts=related)

@app.route('/contact', methods=['GET', 'POST'])
@limiter.limit("5 per minute")
def contact():
    if request.method == 'POST':
        msg = ContactMessage(name=request.form.get('name',''), email=request.form.get('email',''), phone=request.form.get('phone',''), subject=request.form.get('subject',''), message=request.form.get('message',''))
        db.session.add(msg)
        db.session.commit()
        flash('Thank you for your message! We will get back to you shortly.', 'success')
        return redirect(url_for('contact'))
    return render_template('contact.html')

@app.route('/faq')
def faq():
    categories = db.session.query(FAQ.category).filter(FAQ.is_active == True).distinct().all()
    faqs = FAQ.query.filter_by(is_active=True).order_by(FAQ.category, FAQ.order).all()
    return render_template('faq.html', faqs=faqs, categories=categories)

@app.route('/memberships')
def memberships():
    return render_template('memberships.html')

@app.route('/gift-cards')
def gift_cards():
    return render_template('gift_cards.html')

# ============================================
# BOOKING
# ============================================

@app.route('/book', methods=['GET', 'POST'])
def book():
    if request.method == 'POST':
        try:
            service_id = request.form.get('service_id')
            booking_date_str = request.form.get('booking_date')
            booking_time_str = request.form.get('booking_time')
            booking_type = request.form.get('booking_type', 'in_store')
            if not all([service_id, booking_date_str, booking_time_str]):
                flash('Please fill in all required fields.', 'error')
                return redirect(url_for('book'))
            service = Service.query.get_or_404(int(service_id))
            booking_date = datetime.strptime(booking_date_str, '%Y-%m-%d').date()
            booking_time = datetime.strptime(booking_time_str, '%H:%M').time()
            is_home = booking_type == 'home_service'
            subtotal = service.get_final_price(is_home_service=is_home)
            tax = subtotal * app.config['TAX_RATE']
            total = subtotal + tax
            booking = Booking(user_id=current_user.id if current_user.is_authenticated else 1, service_id=service.id, booking_date=booking_date, booking_time=booking_time, duration=service.duration, booking_type=booking_type, address=request.form.get('address',''), city=request.form.get('city',''), state=request.form.get('state','TX'), special_requests=request.form.get('special_requests',''), is_ceo_request=request.form.get('is_ceo_request')=='on', subtotal=subtotal, tax=tax, total=total, status='pending')
            booking.generate_booking_number()
            db.session.add(booking)
            db.session.commit()
            flash(f'Booking confirmed! Your booking number is {booking.booking_number}', 'success')
            return redirect(url_for('dashboard'))
        except Exception as e:
            app.logger.error(f"Booking error: {str(e)}")
            db.session.rollback()
            flash('An error occurred. Please try again.', 'error')
            return redirect(url_for('book'))
    services = Service.query.filter_by(is_active=True).order_by(Service.category, Service.name).all()
    return render_template('book.html', services=services)

# ============================================
# CUSTOMER CHAT
# ============================================

@app.route('/chat')
@login_required
def customer_chat():
    """Customer chat page"""
    return render_template('chat.html')

@app.route('/api/chat/admin')
@login_required
def get_chat_admin():
    """Get admin user ID for customer chat"""
    admin = User.query.filter_by(role='admin').first()
    if not admin:
        admin = User.query.filter_by(role='ceo').first()
    if admin:
        return jsonify({'admin_id': admin.id})
    return jsonify({'admin_id': None}), 404

@app.route('/api/chat/send', methods=['POST'])
@login_required
def user_chat_send():
    """Customer sends a message to admin"""
    data = request.get_json()
    message = data.get('message', '').strip()
    booking_id = data.get('booking_id')
    if not message:
        return jsonify({'error': 'Missing message'}), 400
    admin = User.query.filter_by(role='admin').first()
    if not admin:
        admin = User.query.filter_by(role='ceo').first()
    if not admin:
        return jsonify({'error': 'No admin available'}), 500
    chat_msg = ChatMessage(sender_id=current_user.id, receiver_id=admin.id, booking_id=booking_id, message=message)
    db.session.add(chat_msg)
    db.session.commit()
    return jsonify({'success': True, 'message': {'id': chat_msg.id, 'message': chat_msg.message, 'created_at': chat_msg.created_at.strftime('%I:%M %p'), 'is_mine': True}})

@app.route('/api/chat/messages/<int:user_id>')
@login_required
def get_chat_messages(user_id):
    """Get messages between current user and another user"""
    messages = ChatMessage.query.filter(
        ((ChatMessage.sender_id == current_user.id) & (ChatMessage.receiver_id == user_id)) |
        ((ChatMessage.sender_id == user_id) & (ChatMessage.receiver_id == current_user.id))
    ).order_by(ChatMessage.created_at).all()
    return jsonify({
        'messages': [{
            'id': m.id, 'message': m.message, 'sender_id': m.sender_id,
            'created_at': m.created_at.strftime('%I:%M %p'), 'is_mine': m.sender_id == current_user.id
        } for m in messages]
    })

# ============================================
# PAYMENT API
# ============================================

@app.route('/api/process-payment', methods=['POST'])
def process_payment():
    try:
        booking_id = request.form.get('booking_id')
        payment_method = request.form.get('payment_method')
        amount = float(request.form.get('amount', 0))
        booking = Booking.query.get_or_404(int(booking_id))
        payment_proof = None
        if 'payment_proof' in request.files:
            file = request.files['payment_proof']
            if file and file.filename and allowed_file(file.filename):
                payment_proof = save_uploaded_file(file, 'payments')
        payment = Payment(user_id=current_user.id if current_user.is_authenticated else booking.user_id, booking_id=booking.id, amount=amount, payment_method=payment_method, status='pending', payment_proof=payment_proof, notes=request.form.get('notes',''))
        gift_card_code = request.form.get('gift_card_code')
        if gift_card_code:
            gift_card = GiftCard.query.filter_by(code=gift_card_code.upper(), is_active=True).first()
            if gift_card:
                applied = float(request.form.get('gift_card_applied', 0))
                gift_card.balance = (gift_card.balance or gift_card.amount) - applied
                if gift_card.balance <= 0: gift_card.is_active = False
                payment.gift_card_code = gift_card_code
                payment.gift_card_applied = applied
        db.session.add(payment)
        booking.payment_method = payment_method
        booking.payment_status = 'pending'
        if payment_proof: booking.payment_proof = payment_proof
        db.session.commit()
        return jsonify({'success': True, 'message': 'Payment submitted successfully!', 'redirect_url': url_for('dashboard'), 'booking_number': booking.booking_number})
    except Exception as e:
        app.logger.error(f"Payment error: {str(e)}")
        db.session.rollback()
        return jsonify({'success': False, 'message': 'Payment failed'}), 500

@app.route('/api/validate-gift-card', methods=['POST'])
def validate_gift_card():
    code = request.json.get('code', '').upper().strip()
    gift_card = GiftCard.query.filter_by(code=code, is_active=True).first()
    if gift_card and (gift_card.balance or gift_card.amount) > 0:
        return jsonify({'valid': True, 'balance': gift_card.balance or gift_card.amount, 'card_id': gift_card.id})
    return jsonify({'valid': False, 'message': 'Invalid or expired gift card'})

@app.route('/api/available-slots')
def available_slots():
    date_str = request.args.get('date')
    service_id = request.args.get('service_id')
    if not date_str or not service_id: return jsonify({'error': 'Missing parameters'}), 400
    booking_date = datetime.strptime(date_str, '%Y-%m-%d').date()
    existing = Booking.query.filter(Booking.booking_date == booking_date, Booking.status.in_(['pending', 'confirmed'])).all()
    slots = []
    for hour in range(9, 17):
        for minute in [0, 30]:
            slot_time = f"{hour:02d}:{minute:02d}"
            if not any(b.booking_time.strftime('%H:%M') == slot_time for b in existing):
                slots.append(slot_time)
    return jsonify({'slots': slots})

# ============================================
# AUTH
# ============================================

@app.route('/login', methods=['GET', 'POST'])
@limiter.limit("10 per minute")
def login():
    if current_user.is_authenticated: return redirect(url_for('dashboard'))
    if request.method == 'POST':
        user = User.query.filter_by(email=request.form.get('email', '')).first()
        if user and user.check_password(request.form.get('password', '')):
            if not user.is_active:
                flash('Account deactivated.', 'error')
                return redirect(url_for('login'))
            login_user(user, remember=request.form.get('remember') == 'on')
            user.last_login = datetime.utcnow()
            db.session.commit()
            next_page = request.args.get('next')
            if next_page and next_page.startswith('/'): return redirect(next_page)
            return redirect(url_for('dashboard'))
        flash('Invalid email or password.', 'error')
    return render_template('register.html', login_mode=True)

@app.route('/register', methods=['GET', 'POST'])
@limiter.limit("5 per minute")
def register():
    if current_user.is_authenticated: return redirect(url_for('dashboard'))
    if request.method == 'POST':
        email = request.form.get('email', '')
        username = request.form.get('username', '')
        if User.query.filter_by(email=email).first():
            flash('Email already registered.', 'error')
            return redirect(url_for('register'))
        if User.query.filter_by(username=username).first():
            flash('Username already taken.', 'error')
            return redirect(url_for('register'))
        user = User(email=email, username=username, first_name=request.form.get('first_name',''), last_name=request.form.get('last_name',''), phone=request.form.get('phone',''))
        user.set_password(request.form.get('password', ''))
        db.session.add(user)
        db.session.commit()
        flash('Registration successful! Please log in.', 'success')
        return redirect(url_for('login'))
    return render_template('register.html', login_mode=False)

@app.route('/logout')
@login_required
def logout():
    logout_user()
    flash('You have been logged out.', 'info')
    return redirect(url_for('home'))

# ============================================
# DASHBOARD
# ============================================

@app.route('/dashboard')
@login_required
def dashboard():
    if current_user.is_admin: return redirect(url_for('admin_dashboard'))
    return redirect(url_for('customer_dashboard'))

@app.route('/dashboard/customer')
@login_required
def customer_dashboard():
    upcoming = Booking.query.filter(Booking.user_id == current_user.id, Booking.booking_date >= date.today(), Booking.status.in_(['pending', 'confirmed'])).order_by(Booking.booking_date).limit(5).all()
    past = Booking.query.filter(Booking.user_id == current_user.id, Booking.status == 'completed').order_by(Booking.booking_date.desc()).limit(5).all()
    membership = Membership.query.filter_by(user_id=current_user.id, status='active').first()
    return render_template('dashboard.html', upcoming_bookings=upcoming, past_bookings=past, membership=membership)

@app.route('/dashboard/admin')
@login_required
@admin_required
def admin_dashboard():
    total_users = User.query.count()
    total_bookings = Booking.query.count()
    total_revenue = db.session.query(func.sum(Payment.amount)).filter(Payment.status == 'completed').scalar() or 0
    today = date.today()
    today_bookings = Booking.query.filter(Booking.booking_date == today).count()
    recent_bookings = Booking.query.order_by(Booking.created_at.desc()).limit(10).all()
    recent_payments = Payment.query.order_by(Payment.created_at.desc()).limit(10).all()
    chart_labels = [(today - timedelta(days=i)).strftime('%m/%d') for i in range(29, -1, -1)]
    chart_data = [float(db.session.query(func.sum(Payment.amount)).filter(Payment.status == 'completed', func.date(Payment.created_at) == (today - timedelta(days=i))).scalar() or 0) for i in range(29, -1, -1)]
    return render_template('admin_dashboard.html', total_users=total_users, total_bookings=total_bookings, total_revenue=total_revenue, today_bookings=today_bookings, recent_bookings=recent_bookings, recent_payments=recent_payments, chart_labels=chart_labels, chart_data=chart_data)

# ============================================
# ADMIN CHAT
# ============================================

@app.route('/admin/chat')
@login_required
@admin_required
def admin_chat():
    users_with_chats = db.session.query(User).join(ChatMessage, (ChatMessage.sender_id == User.id) | (ChatMessage.receiver_id == User.id)).filter(User.id != current_user.id).distinct().all()
    users_with_bookings = db.session.query(User).join(Booking).filter(Booking.user_id == User.id).distinct().all()
    all_chat_users = list({u.id: u for u in users_with_chats + users_with_bookings}.values())
    return render_template('admin_chat.html', users=all_chat_users)

@app.route('/admin/chat/<int:user_id>')
@login_required
@admin_required
def admin_chat_user(user_id):
    chat_user = User.query.get_or_404(user_id)
    messages = ChatMessage.query.filter(((ChatMessage.sender_id == current_user.id) & (ChatMessage.receiver_id == user_id)) | ((ChatMessage.sender_id == user_id) & (ChatMessage.receiver_id == current_user.id))).order_by(ChatMessage.created_at).all()
    ChatMessage.query.filter_by(sender_id=user_id, receiver_id=current_user.id, is_read=False).update({'is_read': True})
    db.session.commit()
    return jsonify({'user': {'id': chat_user.id, 'name': chat_user.full_name, 'email': chat_user.email}, 'messages': [{'id': m.id, 'message': m.message, 'sender_id': m.sender_id, 'created_at': m.created_at.strftime('%I:%M %p'), 'is_mine': m.sender_id == current_user.id} for m in messages]})

@app.route('/admin/chat/send', methods=['POST'])
@login_required
@admin_required
def admin_chat_send():
    data = request.get_json()
    user_id = data.get('user_id')
    message = data.get('message', '').strip()
    if not message or not user_id: return jsonify({'error': 'Missing data'}), 400
    chat_msg = ChatMessage(sender_id=current_user.id, receiver_id=user_id, message=message)
    db.session.add(chat_msg)
    db.session.commit()
    return jsonify({'success': True, 'message': {'id': chat_msg.id, 'message': chat_msg.message, 'sender_id': chat_msg.sender_id, 'created_at': chat_msg.created_at.strftime('%I:%M %p'), 'is_mine': True}})

# ============================================
# ADMIN SERVICES
# ============================================

@app.route('/admin/services/manage', methods=['GET', 'POST'])
@login_required
@admin_required
def admin_manage_services():
    if request.method == 'POST':
        name = request.form.get('name')
        category = request.form.get('category')
        price = float(request.form.get('price', 0))
        duration = int(request.form.get('duration', 60))
        description = request.form.get('description', '')
        short_description = request.form.get('short_description', '')
        is_featured = request.form.get('is_featured') == 'on'
        is_home_service = request.form.get('is_home_service') == 'on'
        home_service_price = float(request.form.get('home_service_price', 0)) if is_home_service else None
        slug = name.lower().replace(' ', '-')
        image_url = request.form.get('image_url', '')
        if 'image_file' in request.files:
            file = request.files['image_file']
            if file and file.filename and allowed_file(file.filename):
                image_url = save_uploaded_file(file, 'services')
        service = Service(name=name, slug=slug, category=category, price=price, duration=duration, description=description, short_description=short_description or f"Premium {name} - {duration} minutes.", is_featured=is_featured, is_home_service=is_home_service, home_service_price=home_service_price, image=image_url, is_active=True)
        db.session.add(service)
        db.session.commit()
        flash(f'Service "{name}" added successfully!', 'success')
        return redirect(url_for('admin_manage_services'))
    services = Service.query.order_by(Service.category, Service.name).all()
    return render_template('admin_services.html', services=services)

@app.route('/admin/services/delete/<int:service_id>')
@login_required
@admin_required
def admin_delete_service(service_id):
    service = Service.query.get_or_404(service_id)
    service.is_active = False
    db.session.commit()
    flash(f'Service "{service.name}" deactivated.', 'info')
    return redirect(url_for('admin_manage_services'))

# ============================================
# ADMIN USERS
# ============================================

@app.route('/admin/users')
@login_required
@admin_required
def admin_users():
    users = User.query.order_by(User.created_at.desc()).all()
    return render_template('admin_users.html', users=users)

# ============================================
# ADMIN PAYMENTS
# ============================================

@app.route('/admin/payments')
@login_required
@admin_required
def admin_payments():
    payments = Payment.query.order_by(Payment.created_at.desc()).limit(50).all()
    settings = {s.key: s.value for s in Setting.query.all()}
    return render_template('admin_payments.html', payments=payments, settings=settings)

@app.route('/admin/payments/settings', methods=['POST'])
@login_required
@admin_required
def admin_payment_settings():
    for key in ['cashapp_tag', 'cashapp_phone', 'paypal_email', 'btc_address']:
        value = request.form.get(key, '')
        setting = Setting.query.filter_by(key=key).first()
        if setting: setting.value = value
        else: db.session.add(Setting(key=key, value=value))
    db.session.commit()
    flash('Payment settings updated!', 'success')
    return redirect(url_for('admin_payments'))

@app.route('/admin/payments/verify/<int:payment_id>')
@login_required
@admin_required
def admin_verify_payment(payment_id):
    payment = Payment.query.get_or_404(payment_id)
    payment.status = 'completed'
    payment.completed_at = datetime.utcnow()
    if payment.booking_ref:
        payment.booking_ref.status = 'confirmed'
        payment.booking_ref.payment_status = 'completed'
    db.session.commit()
    flash('Payment verified!', 'success')
    return redirect(url_for('admin_payments'))

# ============================================
# ERRORS
# ============================================

@app.errorhandler(403)
def forbidden_error(error): return render_template('403.html'), 403
@app.errorhandler(404)
def not_found_error(error): return render_template('404.html'), 404
@app.errorhandler(500)
def internal_error(error):
    db.session.rollback()
    return render_template('404.html'), 500
@app.errorhandler(CSRFError)
def handle_csrf_error(error):
    flash('Security error. Please try again.', 'error')
    return redirect(request.referrer or url_for('home'))

# ============================================
# CLI: flask init-db
# ============================================

@app.cli.command('init-db')
def init_db():
    """Initialize database with sample data"""
    db.create_all()
    
    if not User.query.filter_by(email='admin@novaroom.com').first():
        admin = User(email='admin@novaroom.com', username='admin', first_name='Admin', last_name='User', role='admin', is_active=True)
        admin.set_password('Admin123!')
        db.session.add(admin)
    
    if not User.query.filter_by(email='nora@novaroom.com').first():
        ceo = User(email='nora@novaroom.com', username='norarockefeller', first_name='Nora', last_name='Rockefeller', role='ceo', is_active=True, is_vip=True, ceo_access=True)
        ceo.set_password('Nora2024!')
        db.session.add(ceo)
    
    services_data = [
        {'name': 'Swedish Massage', 'category': 'Massage', 'price': 120, 'duration': 60, 'featured': True, 'image': 'https://i.postimg.cc/TwYLzsWT/c16e7ea1618d8ab36ed4c16a686aaae1.jpg'},
        {'name': 'Deep Tissue Massage', 'category': 'Massage', 'price': 150, 'duration': 90, 'featured': True, 'image': 'https://i.postimg.cc/BbTr2mMJ/7c5d65b2ccda0936960a793340a19507.jpg'},
        {'name': 'Hot Stone Therapy', 'category': 'Massage', 'price': 180, 'duration': 90, 'featured': True, 'image': 'https://i.postimg.cc/3NxXZRZX/1613bbfa28cc0fda8c9dc08be5e8b81c.jpg'},
        {'name': 'Luxury Facial', 'category': 'Facial', 'price': 130, 'duration': 60, 'featured': True, 'image': 'https://i.postimg.cc/v8t2LxGb/189eddad3fc7ae091f8139c71016b711.jpg'},
        {'name': 'Classic Manicure', 'category': 'Nail Care', 'price': 65, 'duration': 45, 'featured': True, 'image': 'https://i.postimg.cc/d09y3CM3/8f48d577b13d54d45ce397470c08526a.jpg'},
        {'name': 'Spa Pedicure', 'category': 'Nail Care', 'price': 85, 'duration': 60, 'featured': True, 'image': 'https://i.postimg.cc/wxCSxR95/3bf67c68f1f98b5f6af2c93c412b014d.jpg'},
        {'name': 'Couples Massage', 'category': 'Massage', 'price': 600, 'duration': 120, 'featured': True, 'image': 'https://i.postimg.cc/qB6y4956/512624f72a307471dff9781d1019f736.jpg'},
        {'name': 'Home Massage Service', 'category': 'Home Service', 'price': 1200, 'duration': 90, 'featured': True, 'home_service': True, 'image': 'https://i.postimg.cc/8CdLQWKf/976f1a6cf8347c5e00884361255d5cd2.jpg'},
    ]
    for svc in services_data:
        if not Service.query.filter_by(name=svc['name']).first():
            s = Service(name=svc['name'], slug=svc['name'].lower().replace(' ','-'), category=svc['category'], description=f"Experience our luxurious {svc['name'].lower()} treatment at Nova Room Spa.", short_description=f"Premium {svc['name'].lower()} - {svc['duration']} minutes.", price=svc['price'], duration=svc['duration'], is_featured=svc.get('featured',False), is_home_service=svc.get('home_service',False), home_service_price=svc['price'] if svc.get('home_service') else None, image=svc.get('image',''), is_active=True)
            db.session.add(s)
    
    faqs_data = [('What should I wear?','Wear comfortable clothing. We provide robes and slippers.','General',1),('How early should I arrive?','Arrive 15 minutes before your appointment.','Booking',2),('Cancellation policy?','24-hour notice required.','Booking',3),('Home services?','Yes! Home massage starts at $1,200.','Services',4),('Payment methods?','Gift Cards, Cash App, PayPal, and Bitcoin.','Payment',5),('Nail services?','Yes! Classic Manicure ($65) and Spa Pedicure ($85).','Services',6)]
    for q,a,c,o in faqs_data:
        if not FAQ.query.filter_by(question=q).first(): db.session.add(FAQ(question=q,answer=a,category=c,order=o,is_active=True))
    
    testimonials_data = [('Sarah M.','VIP Member','Amazing experience! Best spa in Texas.',5),('Michael R.','Regular Client','Outstanding service every time.',5),('Jennifer L.','First Time Visitor','Exceeded all expectations!',5)]
    for n,t,c,r in testimonials_data:
        if not Testimonial.query.filter_by(client_name=n).first(): db.session.add(Testimonial(client_name=n,client_title=t,content=c,rating=r,is_active=True,is_featured=True))
    
    for k,v in [('cashapp_tag','$NovaRoomSpa'),('paypal_email','imsleekfaith@gmail.com'),('site_title','Nova Room Spa & Wellness')]:
        if not Setting.query.filter_by(key=k).first(): db.session.add(Setting(key=k,value=v))
    
    db.session.commit()
    print('='*50)
    print('✅ Database initialized with 8 services!')
    print('📧 Admin: admin@novaroom.com / Admin123!')
    print('👑 CEO: nora@novaroom.com / Nora2024!')
    print('='*50)

if __name__ == '__main__':
    app.run(host='0.0.0.0', port=5250, debug=True)
