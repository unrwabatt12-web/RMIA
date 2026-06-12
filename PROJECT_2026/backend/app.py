"""
AI TB Detection System - Flask Backend
Complete application with MySQL database integration and TB Detection AI model.

UPDATED (AI Medical Assistant):
- /api/chat now powered by Anthropic Claude with TB document context
- tb_knowledge.py loads the 4 Rwanda TB annual-report PDFs at startup
- Falls back gracefully if PDFs or API key are missing
- All other routes (auth, analysis, admin, patients, radiology) are unchanged
"""

import os
from dotenv import load_dotenv
load_dotenv(os.path.join(os.path.dirname(os.path.abspath(__file__)), '.env'))


import smtplib
import dns.resolver
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart

# Silence TensorFlow / Keras before any tf import
os.environ['TF_CPP_MIN_LOG_LEVEL']  = '3'
os.environ['TF_ENABLE_ONEDNN_OPTS'] = '0'
os.environ['KERAS_BACKEND']         = 'tensorflow'
os.environ['KERAS_VERBOSE']         = '0'

from flask import Flask, request, jsonify, send_from_directory
from flask_cors import CORS
from werkzeug.utils import secure_filename
from werkzeug.security import generate_password_hash, check_password_hash
import jwt
import logging
from datetime import datetime, timedelta, timezone
import uuid
from functools import wraps
import time
import collections
import re

# Kigali timezone — UTC+2 (Central Africa Time, no DST)
KIGALI_TZ = timezone(timedelta(hours=2))

# OpenRouter API (for /api/chat) — OpenAI-compatible, uses requests (no extra SDK needed)
import requests as _requests
# OpenRouter: free models, no region blocks, OpenAI-compatible — https://openrouter.ai
OPENROUTER_API_BASE = "https://openrouter.ai/api/v1/chat/completions"
OPENROUTER_AVAILABLE = True

# ── Free model fallback chain ──────────────────────────────────────────────────
# "openrouter/auto" is tried FIRST — it's OpenRouter's own smart router that
# automatically picks the best available free model. If it's 429'd or fails,
# we fall through verified free model IDs (confirmed June 2026).
# All free, no credit card needed. Check https://openrouter.ai/models?q=:free
# Vision-capable models are listed first so image attachments get analysed properly.
# openrouter/auto picks the best available free model automatically.
# All models support text; starred ones (*) also support image vision.
OPENROUTER_MODELS = [
    "openrouter/auto",                               # * auto-router — picks best free model
    "meta-llama/llama-4-maverick:free",              # * Llama 4 Maverick — vision + text
    "meta-llama/llama-4-scout:free",                 # * Llama 4 Scout   — vision + text
    "meta-llama/llama-3.3-70b-instruct:free",        #   Llama 3.3 70B   — text only
    "deepseek/deepseek-chat-v3-0324:free",           #   DeepSeek V3     — text only
    "deepseek/deepseek-r1:free",                     #   DeepSeek R1     — text only
    "mistralai/mistral-small-3.1-24b-instruct:free", #   Mistral Small   — text only
    "nvidia/llama-3.1-nemotron-nano-8b-v1:free",     #   NVIDIA Nemotron — text only (fast)
    "qwen/qwen3-235b-a22b:free",                     #   Qwen3 235B      — text only
]
OPENROUTER_MODEL = OPENROUTER_MODELS[0]  # used in status/log strings

# Per-user chat rate limiting: max 10 requests per 60 seconds
_chat_rate_limit: dict = {}
_CHAT_RATE_WINDOW  = 60   # seconds
_CHAT_RATE_MAX     = 10   # requests per window per user

def _check_chat_rate_limit(user_id: str) -> bool:
    """Return True if the user is within the allowed rate, False if exceeded."""
    now  = time.time()
    hits = _chat_rate_limit.get(str(user_id), [])
    hits = [t for t in hits if now - t < _CHAT_RATE_WINDOW]
    if len(hits) >= _CHAT_RATE_MAX:
        _chat_rate_limit[str(user_id)] = hits
        return False
    hits.append(now)
    _chat_rate_limit[str(user_id)] = hits
    return True

# TB Knowledge Base
try:
    from tb_knowledge import build_tb_system_prompt, TB_KNOWLEDGE_CONTEXT
    TB_KNOWLEDGE_AVAILABLE = bool(TB_KNOWLEDGE_CONTEXT)
except ImportError:
    TB_KNOWLEDGE_AVAILABLE = False

    def build_tb_system_prompt(lang="en"):
        return (
            "You are an AI Medical Assistant for a TB Detection System in Rwanda. "
            "Answer questions about tuberculosis symptoms, diagnosis, treatment, and "
            "analysis results. Be concise, accurate, and compassionate. "
            f"Current language: {lang}."
        )

#  Database import 
try:
    from database import get_db, DatabaseManager
    DATABASE_AVAILABLE = True
except Exception as e:
    DATABASE_AVAILABLE = False

# Model import
try:
    from model import get_model, TBDetectionModel
    MODEL_AVAILABLE = True
except Exception as e:
    MODEL_AVAILABLE = False

# Flask app config
BASE_DIR     = os.path.dirname(os.path.abspath(__file__))
FRONTEND_DIR = os.path.join(BASE_DIR, '..', 'frontend')
UPLOAD_DIR   = os.path.join(FRONTEND_DIR, 'uploads')
PROFILE_DIR  = os.path.join(FRONTEND_DIR, 'public', 'profile')

app = Flask(__name__, static_folder=FRONTEND_DIR, static_url_path='')
CORS(app, resources={
    r"/api/*":      {"origins": "*"},
    r"/uploads/*":  {"origins": "*"},
    r"/profile/*":  {"origins": "*"},
})

app.config['SECRET_KEY']         = os.environ.get('SECRET_KEY', 'your-secret-key-change-in-production')
app.config['UPLOAD_FOLDER']      = UPLOAD_DIR
app.config['MAX_CONTENT_LENGTH'] = 50 * 1024 * 1024
app.config['ALLOWED_EXTENSIONS'] = {'png', 'jpeg', 'jpg', 'bmp', 'gif'}

os.makedirs(app.config['UPLOAD_FOLDER'], exist_ok=True)
os.makedirs(PROFILE_DIR, exist_ok=True)
os.makedirs(os.path.join(BASE_DIR, 'models'), exist_ok=True)

logging.basicConfig(
    level=logging.WARNING,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)
logging.getLogger('werkzeug').setLevel(logging.ERROR)

# Request timing 
@app.before_request
def _start_timer():
    request._start_time = time.time()

@app.after_request
def _record_timing(response):
    if request.path.startswith('/api/'):
        duration = time.time() - getattr(request, '_start_time', time.time())
        _record_response_time(duration)
    return response

try:
    import psutil
    PSUTIL_AVAILABLE = True
except ImportError:
    PSUTIL_AVAILABLE = False

_response_times = collections.deque(maxlen=200)
_app_start_time = time.time()


def _record_response_time(duration_seconds: float):
    _response_times.append(duration_seconds)


def get_system_uptime() -> str:
    boot_ts = psutil.boot_time() if PSUTIL_AVAILABLE else _app_start_time
    elapsed = time.time() - boot_ts
    days    = int(elapsed // 86400)
    hours   = int((elapsed % 86400) // 3600)
    minutes = int((elapsed % 3600) // 60)
    if days > 0:
        return f"{days}d {hours}h {minutes}m"
    elif hours > 0:
        return f"{hours}h {minutes}m"
    return f"{minutes}m"


def get_avg_response_time() -> str:
    if not _response_times:
        return "N/A"
    avg = sum(_response_times) / len(_response_times)
    return f"{avg * 1000:.0f}ms" if avg < 1 else f"{avg:.2f}s"


def _sanitize_for_json(obj):
    if isinstance(obj, dict):
        return {k: _sanitize_for_json(v) for k, v in obj.items()}
    if isinstance(obj, (list, tuple)):
        return [_sanitize_for_json(i) for i in obj]
    if hasattr(obj, 'item'):
        return obj.item()
    return obj


# ── Chat attachment helper: extract text from a base64-encoded PDF ─────────────
def _extract_pdf_text_from_b64(b64_data: str, filename: str = "document.pdf",
                                max_chars: int = 12_000) -> str:
    """
    Decode a base64 PDF and extract plain text using pypdf.
    Returns up to max_chars of cleaned text, or empty string on failure.
    """
    try:
        import base64, io
        from pypdf import PdfReader
        pdf_bytes = base64.b64decode(b64_data)
        reader    = PdfReader(io.BytesIO(pdf_bytes))
        chunks    = []
        for page in reader.pages[:30]:          # max 30 pages per upload
            raw = page.extract_text() or ""
            cleaned = re.sub(r"[ \t]+", " ", raw).strip()
            if cleaned:
                chunks.append(cleaned)
        text = " ".join(chunks)[:max_chars]
        return text
    except ImportError:
        logger.warning("pypdf not installed — PDF attachments cannot be read. Run: pip install pypdf")
        return ""
    except Exception as exc:
        logger.warning(f"  Could not extract text from PDF attachment '{filename}': {exc}")
        return ""


# Global instances
db       = None
ai_model = None


def initialize_app():
    global db, ai_model
    success = True
    print("   TB Detection AI System — Starting Up")
    print("..." * 15 + "\n")
    # ── Database ──────────────────────────────────────────
    if DATABASE_AVAILABLE:
        try:
            db = get_db()
            print("  [OK]  Database        connected")
        except Exception as e:
            print(f"  [!!]  Database        FAILED — {e}")
            success = False
    else:
        print("  [!!]  Database        module unavailable")
        success = False

    # ── AI Model ──────────────────────────────────────────
    if not MODEL_AVAILABLE:
        print("  [!!]  AI Model        module could not be imported")
        print("=" * 15)
        return False

    model_path = os.path.join(BASE_DIR, 'models', 'BEST_TB_MODEL.keras')
    if not os.path.exists(model_path):
        print(f"  [!!]  AI Model        file not found: {model_path}")
        print("..." * 15)
        return False

    try:
        import sys, io
        _stdout = sys.stdout
        sys.stdout = io.StringIO()
        try:
            ai_model = get_model()
        finally:
            sys.stdout = _stdout
        if ai_model and getattr(ai_model, "is_loaded", False):
            print("  [OK]  AI Model        loaded")
        else:
            print("  [!!]  AI Model        loaded but is_loaded=False")
            success = False
    except FileNotFoundError as e:
        print(f"  [!!]  AI Model        {e}")
        print("..." * 15)
        return False
    except Exception as e:
        print(f"  [!!]  AI Model        loading failed — {e}")
        print("..." * 15)
        return False

    # ── OpenRouter / Chat ─────────────────────────────────
    chat_ready = bool(os.environ.get('OPENROUTER_API_KEY', '').strip())
    status = "ready (OpenRouter)" if chat_ready else "not configured (set OPENROUTER_API_KEY in .env)"
    tag = "[OK]" if chat_ready else "[--]"
    print(f"  {tag} Chat  {status}")

    # ── TB Knowledge Base ─────────────────────────────────
    kb_tag = "[OK]" if TB_KNOWLEDGE_AVAILABLE else "[--]"
    kb_status = "loaded" if TB_KNOWLEDGE_AVAILABLE else "not loaded"
    print(f"  {kb_tag}  TB Knowledge    {kb_status}")

    # ── Summary ───────────────────────────────────────────
    if success:
        print("..." * 15 + "\n")
        print("  >> System READY — http://0.0.0.0:5000")
    else:
        print("  >> System started with warnings (see above)")

    return success


#  Helpers
def allowed_file(filename):
    return '.' in filename and \
           filename.rsplit('.', 1)[1].lower() in app.config['ALLOWED_EXTENSIONS']


def generate_id(prefix=''):
    timestamp = datetime.now(KIGALI_TZ).strftime('%Y%m%d%H%M%S')
    unique    = str(uuid.uuid4())[:8]
    return f"{prefix}{timestamp}-{unique}"


def _safe_remove(file_path):
    try:
        if os.path.exists(file_path):
            os.remove(file_path)
    except Exception as e:
        logger.warning(f"  Could not remove file {file_path}: {e}")


# =============================================================================
# EMAIL EXISTENCE VERIFICATION  (SMTP ping — no email sent)
# =============================================================================

# =============================================================================
# NOTIFICATION EMAIL SENDING  (Gmail SMTP via App Password)
# =============================================================================
_MAIL_SENDER    = 'kalisaugustin1@gmail.com'   # Gmail address used to send emails
_MAIL_PASSWORD  = 'xeus qfyb cspj twvy'        # Gmail App Password (16-char)
_MAIL_ADMIN     = 'kalisaugustin12@gmail.com'   # Admin address that receives new-registration alerts
_MAIL_SMTP_HOST = 'smtp.gmail.com'
_MAIL_SMTP_PORT = 587
_HOSPITAL_NAME  = 'TB Detection AI System'

def send_email(to: str, subject: str, html_body: str):
    """
    Send an HTML email via Gmail SMTP (TLS on port 587).
    Returns True on success, or an error string on failure (never raises).
    """
    if not _MAIL_SENDER or not _MAIL_PASSWORD:
        err = 'Email credentials not configured on server (MAIL_SENDER or MAIL_PASSWORD missing).'
        logger.warning(f'send_email: {err}')
        return err
    try:
        msg = MIMEMultipart('alternative')
        msg['Subject'] = subject
        msg['From']    = f'{_HOSPITAL_NAME} <{_MAIL_SENDER}>'
        msg['To']      = to
        msg.attach(MIMEText(html_body, 'html', 'utf-8'))
        with smtplib.SMTP(_MAIL_SMTP_HOST, _MAIL_SMTP_PORT, timeout=15) as s:
            s.ehlo()
            s.starttls()
            s.ehlo()
            s.login(_MAIL_SENDER, _MAIL_PASSWORD)
            s.sendmail(_MAIL_SENDER, [to], msg.as_string())
        logger.info(f'✉️  Email sent → {to} | {subject}')
        return True
    except Exception as exc:
        logger.error(f'send_email FAILED → {to}: {exc}')
        return str(exc)


def _email_html(title: str, greeting: str, body_lines: list, cta_label: str = None, cta_url: str = None) -> str:
    """Minimal responsive HTML email template."""
    cta_block = ''
    if cta_label and cta_url:
        cta_block = f'''
        <tr><td align="center" style="padding:28px 0 8px">
          <a href="{cta_url}" style="background:#0ea5e9;color:#fff;padding:12px 32px;border-radius:8px;
             text-decoration:none;font-weight:700;font-size:15px;display:inline-block">{cta_label}</a>
        </td></tr>'''
    rows = ''.join(f'<tr><td style="padding:6px 0;color:#374151;font-size:15px;line-height:1.7">{l}</td></tr>' for l in body_lines)
    return f"""<!DOCTYPE html><html><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#f1f5f9;font-family:'Segoe UI',Arial,sans-serif">
<table width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:40px 16px">
<table width="560" cellpadding="0" cellspacing="0" style="background:#fff;border-radius:16px;
  box-shadow:0 2px 16px rgba(0,0,0,.08);overflow:hidden;max-width:100%">
  <tr><td style="background:linear-gradient(135deg,#0f1a2e,#0a2444);padding:32px 40px;text-align:center">
    <span style="font-size:22px;font-weight:800;color:#fff">{_HOSPITAL_NAME}</span><br>
    <span style="font-size:13px;color:#38bdf8;letter-spacing:.08em">{title}</span>
  </td></tr>
  <tr><td style="padding:36px 40px 28px">
    <table width="100%" cellpadding="0" cellspacing="0">
      <tr><td style="font-size:17px;font-weight:700;color:#0f172a;padding-bottom:18px">{greeting}</td></tr>
      {rows}
      {cta_block}
    </table>
  </td></tr>
  <tr><td style="background:#f8fafc;padding:18px 40px;text-align:center;
     font-size:12px;color:#94a3b8;border-top:1px solid #e2e8f0">
    © {datetime.now().year} {_HOSPITAL_NAME} · Southern Province, Rwanda
  </td></tr>
</table></td></tr></table></body></html>"""


VERIFIED_EMAIL_DOMAINS = {
    'gmail.com', 'googlemail.com',
    'yahoo.com', 'yahoo.fr', 'yahoo.co.uk',
}

def verify_email_exists(email: str) -> dict:
    """
    Verify that an email address actually exists by performing an SMTP
    handshake with the domain's mail server (no email is sent).

    Returns:
        {'valid': True/False, 'reason': str}
    """
    if not re.match(r'^[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}$', email):
        return {'valid': False, 'reason': 'Invalid email format'}

    domain = email.split('@')[-1].lower()

    # Only allow Gmail / Yahoo domains
    if domain not in VERIFIED_EMAIL_DOMAINS:
        return {
            'valid': False,
            'reason': 'Only Gmail or Yahoo email addresses are accepted. '
                      'Please register with a @gmail.com or @yahoo.com address.'
        }

    # ── Step 1: resolve MX records for the domain ────────────────────────────
    try:
        mx_records = dns.resolver.resolve(domain, 'MX')
        mx_host    = sorted(mx_records, key=lambda r: r.preference)[0].exchange.to_text().rstrip('.')
    except Exception as exc:
        logger.warning(f"MX lookup failed for {domain}: {exc}")
        # Fall back to known hosts so a DNS hiccup doesn't block real users
        fallback_mx = {
            'gmail.com':      'gmail-smtp-in.l.google.com',
            'yahoo.fr':       'mta5.am0.yahoodns.net',
            'yahoo.co.uk':    'mta5.am0.yahoodns.net',
        }
        mx_host = fallback_mx.get(domain)
        if not mx_host:
            return {'valid': True, 'reason': 'MX lookup unavailable — accepted by default'}

    # ── Step 2: SMTP RCPT TO probe ────────────────────────────────────────────
    probe_sender = os.environ.get('SMTP_PROBE_FROM', 'verify@gmail.com')
    try:
        with smtplib.SMTP(timeout=10) as smtp:
            smtp.connect(mx_host, 25)
            smtp.helo('gmail.com')
            smtp.mail(probe_sender)
            code, msg = smtp.rcpt(email)

        msg_str = msg.decode('utf-8', errors='replace') if isinstance(msg, bytes) else str(msg)

        if code == 250:
            return {'valid': True, 'reason': 'Address verified'}
        elif code in (550, 551, 553):
            return {'valid': False, 'reason': 'This email address does not exist. Please check and try again.'}
        elif code in (421, 450, 451, 452):
            # Temporary server issue — accept and let the user through
            logger.warning(f"SMTP temp error {code} for {email}: {msg_str}")
            return {'valid': True, 'reason': f'Server busy (code {code}) — accepted'}
        else:
            logger.warning(f"SMTP unexpected code {code} for {email}: {msg_str}")
            return {'valid': True, 'reason': f'Unrecognised SMTP code {code} — accepted'}

    except smtplib.SMTPConnectError as exc:
        logger.warning(f"SMTP connect failed for {mx_host}: {exc}")
        return {'valid': True, 'reason': 'SMTP unreachable — accepted by default'}
    except smtplib.SMTPServerDisconnected as exc:
        logger.warning(f"SMTP disconnected for {email}: {exc}")
        return {'valid': True, 'reason': 'SMTP disconnected — accepted by default'}
    except OSError as exc:
        logger.warning(f"Network error verifying {email}: {exc}")
        return {'valid': True, 'reason': 'Network error — accepted by default'}
    except Exception as exc:
        logger.warning(f"Email verification error for {email}: {exc}")
        return {'valid': True, 'reason': 'Verification unavailable — accepted by default'}


# Auth decorators
def require_auth(f):
    @wraps(f)
    def decorated(*args, **kwargs):
        auth_header = request.headers.get('Authorization')
        if not auth_header:
            return jsonify({'success': False, 'error': 'No authorization header'}), 401
        try:
            token   = auth_header.replace('Bearer ', '')
            payload = jwt.decode(token, app.config['SECRET_KEY'], algorithms=['HS256'])
            request.user_id    = payload.get('user_id')
            request.user_email = payload.get('email')
            request.user_role  = payload.get('role', 'doctor')
            return f(*args, **kwargs)
        except jwt.ExpiredSignatureError:
            return jsonify({'success': False, 'error': 'Token has expired', 'code': 'TOKEN_EXPIRED'}), 401
        except jwt.InvalidTokenError:
            return jsonify({'success': False, 'error': 'Invalid token', 'code': 'INVALID_TOKEN'}), 401
        except Exception as e:
            logger.error(f"  Auth error: {e}")
            return jsonify({'success': False, 'error': 'Authentication failed'}), 401
    return decorated


def require_admin(f):
    @wraps(f)
    def decorated(*args, **kwargs):
        auth_header = request.headers.get('Authorization')
        if not auth_header:
            return jsonify({'success': False, 'error': 'No authorization header'}), 401
        try:
            token   = auth_header.replace('Bearer ', '')
            payload = jwt.decode(token, app.config['SECRET_KEY'], algorithms=['HS256'])
            user_id = payload.get('user_id')
            if DATABASE_AVAILABLE and db:
                user = db.get_user_by_id(user_id)
                if not user:
                    return jsonify({'success': False, 'error': 'User not found'}), 403
                if user.get('role') != 'admin':
                    return jsonify({'success': False, 'error': 'Admin access required'}), 403
            request.user_id    = user_id
            request.user_email = payload.get('email')
            request.user_role  = 'admin'
            return f(*args, **kwargs)
        except jwt.ExpiredSignatureError:
            return jsonify({'success': False, 'error': 'Token has expired', 'code': 'TOKEN_EXPIRED'}), 401
        except jwt.InvalidTokenError:
            return jsonify({'success': False, 'error': 'Invalid token', 'code': 'INVALID_TOKEN'}), 401
        except Exception as e:
            logger.error(f"  Admin auth error: {e}")
            return jsonify({'success': False, 'error': 'Authentication failed'}), 401
    return decorated


# =============================================================================
# AUTH ROUTES  (unchanged from original)
# =============================================================================

@app.route("/api/auth/register", methods=["POST"])
def register():
    if not DATABASE_AVAILABLE or db is None:
        return jsonify({"success": False, "error": "Database not available"}), 500
    try:
        data = request.get_json(force=True)
        if not data:
            return jsonify({"success": False, "error": "No input data received"}), 400
        username   = data.get("username") or data.get("name")
        email      = data.get("email", '').strip().lower()
        password   = data.get("password")
        role       = data.get("role", "doctor")
        department = data.get("department")
        if not all([username, email, password]):
            missing = [f for f, v in [("username/name", username), ("email", email), ("password", password)] if not v]
            return jsonify({"success": False, "error": f"Missing required fields: {', '.join(missing)}"}), 400
        if not re.match(r'^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$', email):
            return jsonify({"success": False, "error": "Invalid email format"}), 400

        # ── Real email existence check via SMTP ping ──────────────────────────
        verification = verify_email_exists(email)
        if not verification['valid']:
            return jsonify({
                "success": False,
                "error": verification['reason'],
                "code": "EMAIL_NOT_VERIFIED"
            }), 400

        if db.get_user_by_email(email):
            return jsonify({"success": False, "error": "Email already registered"}), 409
        hashed_pw = generate_password_hash(password, method='pbkdf2:sha256')
        user_dict = db.create_user(email=email, password_hash=hashed_pw, name=username,
                                   role=role, department=department, email_verified=True)
        if not user_dict:
            return jsonify({"success": False, "error": "Failed to create user"}), 500

        # -- Email: notify registrant + admin ------------------------------
        import threading
        _reg_username   = username
        _reg_email      = email
        _reg_role       = role
        _reg_department = department
        def _send_registration_emails():
            frontend_url = "http://localhost:3000"
            send_email(
                to=_reg_email,
                subject=f"[{_HOSPITAL_NAME}] Registration Received - Pending Approval",
                html_body=_email_html(
                    title="Registration Pending",
                    greeting=f"Hello {_reg_username},",
                    body_lines=[
                        "Thank you for registering with the <strong>TB Detection AI System</strong>.",
                        f"Your account has been created with the role <strong>{_reg_role.capitalize()}</strong> "
                        "and is currently <strong style='color:#f59e0b'>pending admin approval</strong>.",
                        "You will receive another email once an administrator reviews your request.",
                        "If you did not make this request, please ignore this email.",
                    ],
                ),
            )
            if _MAIL_ADMIN:
                send_email(
                    to=_MAIL_ADMIN,
                    subject=f"[{_HOSPITAL_NAME}] New Registration Request - {_reg_username}",
                    html_body=_email_html(
                        title="New Registration Request",
                        greeting="A new user is awaiting approval.",
                        body_lines=[
                            f"<strong>Name:</strong> {_reg_username}",
                            f"<strong>Email:</strong> {_reg_email}",
                            f"<strong>Role:</strong> {_reg_role.capitalize()}",
                            f"<strong>Department:</strong> {_reg_department or chr(8212)}",
                            "Please log in to the Admin Dashboard to approve or reject this request.",
                        ],
                        cta_label="Open Admin Dashboard",
                        cta_url=f"{frontend_url}/admin",
                    ),
                )
        threading.Thread(target=_send_registration_emails, daemon=True).start()

        return jsonify({"success": True, "message": "User registered successfully",
                        "user_id": user_dict.get('id')}), 201
    except Exception as e:
        logger.error(f"  Registration error: {e}")
        return jsonify({"success": False, "error": "Registration failed"}), 500


@app.route("/api/auth/login", methods=["POST"])
def login():
    if not DATABASE_AVAILABLE or db is None:
        return jsonify({"success": False, "error": "Database not available"}), 500
    try:
        data = request.get_json(force=True)
        if not data:
            return jsonify({"success": False, "error": "No input data received"}), 400
        email    = data.get("email")
        password = data.get("password")
        if not all([email, password]):
            return jsonify({"success": False, "error": "Missing email or password"}), 400
        user_dict = db.get_user_by_email(email)
        if not user_dict:
            return jsonify({"success": False, "error": "Invalid email or password"}), 401
        if not check_password_hash(user_dict['password_hash'], password):
            return jsonify({"success": False, "error": "Invalid email or password"}), 401
        # Block login if email is not from a verified provider
        if not user_dict.get('email_verified', False):
            return jsonify({
                "success": False,
                "error": "Your email address is not verified. Only Gmail or Yahoo accounts are allowed to sign in.",
                "code": "EMAIL_NOT_VERIFIED"
            }), 403
        if not user_dict.get('is_active', True):
            approval = user_dict.get('approval_status', 'approved')
            if approval == 'pending':
                return jsonify({"success": False,
                                "error": "Your account is pending admin approval..."}), 403
            if approval == 'rejected':
                return jsonify({"success": False,
                                "error": "Your registration request was declined."}), 403
            return jsonify({"success": False, "error": "Account is inactive."}), 403
        db.update_user_login(user_dict['id'])
        token = jwt.encode({
            "user_id": user_dict['id'],
            "email":   user_dict['email'],
            "role":    user_dict.get('role', 'doctor'),
            "exp":     datetime.now(KIGALI_TZ) + timedelta(hours=24)
        }, app.config['SECRET_KEY'], algorithm="HS256")
        return jsonify({
            "success": True,
            "message": "Login successful",
            "token":   token,
            "user": {
                "id":                user_dict['id'],
                "email":             user_dict['email'],
                "name":              user_dict.get('name', email.split('@')[0]),
                "role":              user_dict.get('role', 'doctor'),
                "department":        user_dict.get('department'),
                "phone":             user_dict.get('phone', ''),
                "bio":               user_dict.get('bio', ''),
                "avatar":            _resolve_avatar(user_dict.get('avatar', '')),
                "profile_completed": bool(user_dict.get('profile_completed', False)),
            }
        }), 200
    except Exception as e:
        logger.error(f"  Login error: {e}")
        return jsonify({"success": False, "error": "Login failed"}), 500


@app.route("/api/auth/forgot-password", methods=["POST"])
def forgot_password():
    try:
        data = request.get_json(force=True)
        if not data:
            return jsonify({"success": False, "error": "No input data received"}), 400
        email = (data.get("email") or '').strip().lower()
        if not email:
            return jsonify({"success": False, "error": "Email is required"}), 400
        GENERIC_OK = {"success": True, "message": "If an account exists with that email, a reset code has been sent."}
        if not DATABASE_AVAILABLE or not db:
            return jsonify({"success": False, "error": "Password reset service unavailable"}), 503
        user_dict = db.get_user_by_email(email)
        if not user_dict:
            return jsonify(GENERIC_OK), 200
        token = db.create_reset_token(user_dict['id'], email)
        if token:
            return jsonify({**GENERIC_OK, "token": token}), 200
        return jsonify({"success": False, "error": "Failed to generate reset code."}), 500
    except Exception as e:
        logger.error(f"  Forgot password error: {e}")
        return jsonify({"success": False, "error": "Request failed"}), 500


@app.route("/api/auth/complete-profile", methods=["POST"])
@require_auth
def complete_profile():
    if not DATABASE_AVAILABLE or not db:
        return jsonify({"success": False, "error": "Database not available"}), 500
    try:
        data  = request.get_json(force=True) or {}
        phone = (data.get("phone") or "").strip()
        if not phone:
            return jsonify({"success": False, "error": "Phone number is required"}), 400
        digits = phone.replace("+", "").replace(" ", "").replace("-", "")
        if not (len(digits) == 12 and digits.startswith("250")
                and digits[3:5] in ("78", "79", "72", "73")):
            return jsonify({"success": False,
                            "error": "Invalid Rwanda phone number."}), 400
        ok = db.complete_profile(request.user_id, phone)
        if ok:
            user = db.get_user_by_id(request.user_id)
            return jsonify({"success": True, "message": "Profile completed successfully",
                            "user": {"id": user['id'], "email": user['email'],
                                     "name": user.get('name'), "role": user.get('role'),
                                     "department": user.get('department'),
                                     "phone": user.get('phone', ''),
                                     "profile_completed": True}}), 200
        return jsonify({"success": False, "error": "Failed to update profile"}), 500
    except Exception as e:
        logger.error(f"  complete_profile: {e}")
        return jsonify({"success": False, "error": "Profile completion failed"}), 500


@app.route("/api/auth/reset-password", methods=["POST"])
def reset_password():
    if not DATABASE_AVAILABLE or db is None:
        return jsonify({"success": False, "error": "Database not available"}), 500
    try:
        data = request.get_json(force=True)
        if not data:
            return jsonify({"success": False, "error": "No input data received"}), 400
        email        = data.get("email")
        token        = data.get("token") or data.get("code")
        new_password = data.get("newPassword") or data.get("password") or data.get("new_password")
        if not all([email, token, new_password]):
            return jsonify({"success": False, "error": "Missing required fields"}), 400
        if len(new_password) < 6:
            return jsonify({"success": False, "error": "Password must be at least 6 characters"}), 400
        hashed = generate_password_hash(new_password, method='pbkdf2:sha256')
        if db.use_reset_token(email, token, hashed):
            return jsonify({"success": True,
                            "message": "Password reset successful!"}), 200
        return jsonify({"success": False, "error": "Invalid or expired verification code"}), 400
    except Exception as e:
        logger.error(f"  Reset password error: {e}")
        return jsonify({"success": False, "error": "Password reset failed"}), 500


@app.route("/api/auth/validate", methods=["GET"])
@require_auth
def validate_token():
    try:
        if DATABASE_AVAILABLE and db:
            user_dict = db.get_user_by_id(request.user_id)
            if user_dict:
                return jsonify({"success": True, "user": {
                    "id":         user_dict['id'],
                    "email":      user_dict['email'],
                    "name":       user_dict.get('name', user_dict['email'].split('@')[0]),
                    "role":       user_dict.get('role', 'doctor'),
                    "department": user_dict.get('department'),
                    "phone":      user_dict.get('phone', ''),
                    "bio":        user_dict.get('bio', ''),
                    "avatar":     _resolve_avatar(user_dict.get('avatar', '')),
                    "profile_completed": bool(user_dict.get('profile_completed', False)),
                }}), 200
        return jsonify({"success": False, "error": "User not found"}), 404
    except Exception as e:
        return jsonify({"success": False, "error": "Validation failed"}), 500



def _resolve_avatar(avatar: str) -> str:
    """Make avatar URL absolute. Old DB rows may have /profile/... relative paths."""
    if not avatar:
        return ''
    if avatar.startswith('http://') or avatar.startswith('https://'):
        return avatar
    try:
        from flask import request as _req
        return _req.host_url.rstrip('/') + avatar
    except Exception:
        return avatar

# =============================================================================
# PROFILE UPDATE  (/api/auth/profile)
# =============================================================================
# Called by the Settings page in DashboardPage.jsx to update name, email,
# phone, department, bio, and optional avatar image.
# =============================================================================

@app.route("/api/auth/profile", methods=["PUT"])
@require_auth
def update_profile():
    """Update the current user's profile (name, email, phone, department, bio, avatar)."""
    if not DATABASE_AVAILABLE or not db:
        return jsonify({"success": False, "error": "Database not available"}), 500
    try:
        # Support both JSON and multipart/form-data (when avatar is uploaded)
        if request.content_type and 'multipart/form-data' in request.content_type:
            name       = (request.form.get('name')       or '').strip()
            email      = (request.form.get('email')      or '').strip().lower()
            phone      = (request.form.get('phone')      or '').strip()
            department = (request.form.get('department') or '').strip()
            bio        = (request.form.get('bio')        or '').strip()
            avatar_file = request.files.get('avatar')
        else:
            data       = request.get_json(force=True) or {}
            name       = (data.get('name')       or '').strip()
            email      = (data.get('email')      or '').strip().lower()
            phone      = (data.get('phone')      or '').strip()
            department = (data.get('department') or '').strip()
            bio        = (data.get('bio')        or '').strip()
            avatar_file = None

        if not name:
            return jsonify({"success": False, "error": "Name is required"}), 400

        # Validate email format if provided
        if email:
            if not re.match(r'^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$', email):
                return jsonify({"success": False, "error": "Invalid email format"}), 400
            # Ensure no other user already owns this email
            existing = db.get_user_by_email(email)
            if existing and existing['id'] != request.user_id:
                return jsonify({"success": False, "error": "Email already in use by another account"}), 409

        # Handle avatar upload
        avatar_url = None
        if avatar_file and avatar_file.filename:
            ext = avatar_file.filename.rsplit('.', 1)[-1].lower()
            if ext not in {'jpg', 'jpeg', 'png'}:
                return jsonify({"success": False, "error": "Avatar must be an image (jpg/png)"}), 400
            avatar_filename = f"avatar_{request.user_id}_{int(datetime.now().timestamp())}.{ext}"
            # Save to frontend/public/profile/ so Flask serves it at /profile/<file>
            avatar_path = os.path.join(PROFILE_DIR, avatar_filename)
            avatar_file.save(avatar_path)
            base_url = request.host_url.rstrip('/')
            avatar_url = f"{base_url}/profile/{avatar_filename}"

        # Build update dict — only pass fields that have a value
        update_kwargs = {"name": name}
        if email:
            update_kwargs["email"] = email
        if phone is not None:
            update_kwargs["phone"] = phone
        if department is not None:
            update_kwargs["department"] = department
        if bio is not None:
            update_kwargs["bio"] = bio
        if avatar_url:
            update_kwargs["avatar"] = avatar_url

        ok = db.update_user_profile(request.user_id, **update_kwargs)
        if not ok:
            return jsonify({"success": False, "error": "Failed to update profile"}), 500

        user = db.get_user_by_id(request.user_id)
        return jsonify({
            "success": True,
            "message": "Profile updated successfully",
            "user": {
                "id":         user['id'],
                "name":       user.get('name'),
                "email":      user.get('email'),
                "phone":      user.get('phone', ''),
                "department": user.get('department'),
                "bio":        user.get('bio', ''),
                "avatar":     _resolve_avatar(user.get('avatar', '')),
                "role":       user.get('role'),
            }
        }), 200
    except Exception as e:
        logger.error(f"  update_profile error: {e}")
        return jsonify({"success": False, "error": "Profile update failed"}), 500


# =============================================================================
# CHANGE PASSWORD  (/api/auth/change-password)
# =============================================================================
# Called by the Settings page in DashboardPage.jsx.
# Requires current_password verification before accepting new_password.
# =============================================================================

@app.route("/api/auth/change-password", methods=["POST"])
@require_auth
def change_password():
    """Change the current user's password (requires current password)."""
    if not DATABASE_AVAILABLE or not db:
        return jsonify({"success": False, "error": "Database not available"}), 500
    try:
        data             = request.get_json(force=True) or {}
        current_password = data.get("current_password") or data.get("current")
        new_password     = data.get("new_password") or data.get("newPass")

        if not current_password or not new_password:
            return jsonify({"success": False, "error": "current_password and new_password are required"}), 400
        if len(new_password) < 8:
            return jsonify({"success": False, "error": "New password must be at least 8 characters"}), 400

        user = db.get_user_by_id(request.user_id)
        if not user:
            return jsonify({"success": False, "error": "User not found"}), 404

        if not check_password_hash(user['password_hash'], current_password):
            return jsonify({"success": False, "message": "Current password is incorrect"}), 401

        new_hash = generate_password_hash(new_password, method='pbkdf2:sha256')
        ok = db.update_user_password(request.user_id, new_hash)
        if not ok:
            return jsonify({"success": False, "error": "Failed to update password"}), 500

        return jsonify({"success": True, "message": "Password changed successfully"}), 200
    except Exception as e:
        logger.error(f"  change_password error: {e}")
        return jsonify({"success": False, "error": "Password change failed"}), 500


# =============================================================================
# AI MEDICAL ASSISTANT CHAT  (/api/chat)
# =============================================================================
# Uses OpenRouter free models with Rwanda TB knowledge context.
# The frontend chat widget in DashboardPage.jsx calls this endpoint unchanged.
# Set OPENROUTER_API_KEY in your .env file. Free key: https://openrouter.ai
# =============================================================================

@app.route("/api/chat", methods=["POST"])
@require_auth
def ai_chat():
    """
    AI Medical Assistant — powered by Rwanda TB knowledge base via OpenRouter (free).

    Request JSON:
        {
            "messages": [{"role": "user", "content": "What are TB symptoms?"}],
            "lang":     "en",          // "en" | "fr" | "rw"
            "attachments": [           // optional — images or PDFs
                {
                    "name": "xray.jpg",
                    "type": "image/jpeg",      // or image/png, image/webp, application/pdf
                    "data": "<base64 string>"  // raw base64 (no data: prefix)
                }
            ]
        }

    Response JSON:
        { "success": true, "reply": "...", "kb_loaded": true }

    Attachment support:
        - Images (JPEG, PNG, GIF, WEBP): sent as vision multimodal content
          to vision-capable models (Llama 4 Maverick/Scout). The AI will
          describe, interpret, and answer questions about the image.
        - PDFs: text is extracted via pypdf (up to 30 pages / 12,000 chars)
          and injected as a text block so the AI can read and answer from it.
        - Max file size: 10 MB per attachment.

    Requires OPENROUTER_API_KEY in your .env file.
    Free key at: https://openrouter.ai
    """
    api_key = os.environ.get('OPENROUTER_API_KEY', '').strip()
    if not api_key:
        logger.error("/api/chat called but OPENROUTER_API_KEY is not set")
        return jsonify({
            "success": False,
            "error":   "AI chat is not configured on the server. "
                       "Add OPENROUTER_API_KEY to your .env file. "
                       "Free key at https://openrouter.ai"
        }), 503

    # ── Per-user rate limit check ────────────────────────────────────────────
    if not _check_chat_rate_limit(request.user_id):
        logger.warning(f"  Chat rate limit exceeded for user={request.user_id}")
        return jsonify({
            "success": False,
            "error":   "Too many requests — please wait a moment and try again"
        }), 429

    try:
        data        = request.get_json(silent=True) or {}
        messages    = data.get('messages', [])
        lang        = data.get('lang', 'en')
        attachments = data.get('attachments', [])   # [{name, type, data (base64)}]

        if not messages:
            return jsonify({"success": False, "error": "No messages provided"}), 400

        # ── Sanitise conversation history ────────────────────────────────────
        # History messages are plain text. The LAST user message may get
        # attachments appended (images / PDFs) as multimodal content parts.
        clean_messages = []
        raw_valid = [
            m for m in messages
            if m.get('role') in ('user', 'assistant')
            and str(m.get('content', '')).strip()
        ]

        for m in raw_valid:
            clean_messages.append({'role': m['role'], 'content': str(m.get('content', ''))})

        if not clean_messages:
            return jsonify({"success": False, "error": "No valid messages"}), 400

        while clean_messages and clean_messages[0]['role'] != 'user':
            clean_messages.pop(0)

        if not clean_messages:
            return jsonify({"success": False, "error": "Conversation must start with a user message"}), 400

        # ── Attach files to the last user message (multimodal content) ───────
        # OpenRouter supports OpenAI vision format: content can be a list of
        # {type: "text", text: "..."} and {type: "image_url", image_url: {url: "data:..."}}
        # PDFs are sent as text extracted from the filename (model reads the description).
        _ALLOWED_MEDIA  = {'image/jpeg', 'image/png', 'image/gif', 'image/webp', 'application/pdf'}
        _MAX_B64_BYTES  = 10 * 1024 * 1024   # 10 MB base64 limit per file

        if attachments and clean_messages[-1]['role'] == 'user':
            content_parts = []
            attachment_descriptions = []

            for att in attachments:
                media_type = att.get('type', '')
                b64_data   = att.get('data', '')
                file_name  = att.get('name', 'file')

                if media_type not in _ALLOWED_MEDIA or not b64_data:
                    continue
                if len(b64_data) > _MAX_B64_BYTES:
                    logger.warning(f"  Chat attachment too large, skipping: {file_name}")
                    attachment_descriptions.append(f"[File too large to process: {file_name}]")
                    continue

                if media_type.startswith('image/'):
                    # Vision: embed image as data URL
                    content_parts.append({
                        "type": "image_url",
                        "image_url": {
                            "url": f"data:{media_type};base64,{b64_data}",
                            "detail": "high",
                        }
                    })
                    attachment_descriptions.append(f"[Image attached: {file_name}]")
                    logger.info(f"  Chat attachment: image {file_name} ({len(b64_data):,} chars b64)")

                elif media_type == 'application/pdf':
                    # PDF: extract text via pypdf and inject as a text block
                    pdf_text = _extract_pdf_text_from_b64(b64_data, file_name)
                    if pdf_text:
                        content_parts.append({
                            "type": "text",
                            "text": (
                                f"\n--- ATTACHED DOCUMENT: {file_name} ---\n"
                                f"{pdf_text}\n"
                                f"--- END OF DOCUMENT: {file_name} ---\n"
                            )
                        })
                        attachment_descriptions.append(f"[PDF attached: {file_name}]")
                        logger.info(f"  Chat attachment: PDF {file_name} ({len(pdf_text):,} chars extracted)")
                    else:
                        attachment_descriptions.append(f"[PDF attached but could not extract text: {file_name}]")

            # Build the final user message content as a list of parts
            text_content = clean_messages[-1]['content']
            if not text_content.strip() and attachment_descriptions:
                text_content = "Please analyse the attached file(s)."

            final_parts = [{"type": "text", "text": text_content}] + content_parts

            if len(final_parts) > 1:
                # Multimodal message
                clean_messages[-1] = {'role': 'user', 'content': final_parts}
            # else: no valid attachments were processed, keep plain text

        # Build system prompt (includes TB knowledge base)
        system_prompt = build_tb_system_prompt(lang)

        # OpenRouter uses OpenAI-compatible format — system message goes first in messages list
        or_messages = [{"role": "system", "content": system_prompt}] + clean_messages

        # ── Call OpenRouter: cycle through fallback models on 429/404 ───────────
        # Strategy:
        #   • openrouter/auto is tried first — it picks the best available free model
        #   • 429 with Retry-After ≤ 8s → wait and retry SAME model once
        #   • 429 with Retry-After > 8s  → skip to next model immediately (don't wait)
        #   • 404 (model not found)       → skip to next model immediately
        #   • 401                         → fatal, return error
        #   • Other non-OK               → skip to next model
        reply      = None
        last_err   = None
        used_model = OPENROUTER_MODELS[0]

        for model in OPENROUTER_MODELS:
            if reply is not None:
                break
            for attempt in range(2):
                try:
                    resp = _requests.post(
                        OPENROUTER_API_BASE,
                        headers={
                            "Authorization": f"Bearer {api_key}",
                            "Content-Type":  "application/json",
                            "HTTP-Referer":  "https://tb-detection-rwanda.app",
                            "X-Title":       "Rwanda TB Detection System",
                        },
                        json={
                            "model":       model,
                            "messages":    or_messages,
                            "max_tokens":  1024,
                            "temperature": 0.7,
                        },
                        timeout=60,
                    )

                    if resp.status_code == 429:
                        last_err = f"429 on {model}"
                        try:
                            retry_after = float(
                                resp.json().get("error", {}).get("metadata", {})
                                           .get("retry_after_seconds", 99)
                            )
                        except Exception:
                            retry_after = 99
                        if retry_after <= 8 and attempt == 0:
                            logger.warning(f"  [{model}] 429 — waiting {retry_after:.0f}s then retry")
                            time.sleep(retry_after)
                            continue        # retry same model once
                        logger.warning(f"  [{model}] 429 retry_after={retry_after:.0f}s — next model")
                        break               # skip to next model

                    if resp.status_code == 404:
                        last_err = f"404 on {model} (model not available)"
                        logger.warning(f"  [{model}] 404 — not available, next model")
                        break               # skip to next model

                    if resp.status_code == 401:
                        logger.error(f"  OpenRouter auth error — check OPENROUTER_API_KEY")
                        return jsonify({"success": False,
                                        "error": "Invalid OpenRouter API key — contact administrator"}), 503

                    if not resp.ok:
                        last_err = f"HTTP {resp.status_code} on {model}"
                        logger.warning(f"  [{model}] HTTP {resp.status_code}: {resp.text[:150]} — next model")
                        break               # skip to next model

                    resp_json = resp.json()
                    reply = (
                        resp_json.get("choices", [{}])[0]
                                 .get("message", {})
                                 .get("content", "No response generated.")
                    )
                    used_model = model
                    break  # success

                except _requests.exceptions.Timeout:
                    last_err = f"Timeout on {model}"
                    logger.warning(f"  [{model}] timeout — next model")
                    break                   # don't retry timeouts; move on
                except _requests.exceptions.ConnectionError as e:
                    logger.error(f"  OpenRouter connection error: {e}")
                    return jsonify({"success": False,
                                    "error": "Could not reach AI service — check internet connection"}), 503

        if reply is None:
            logger.warning(f"  All OpenRouter models exhausted. Last: {last_err}")
            return jsonify({
                "success": False,
                "error":   "All AI models are currently busy. Please try again in 30 seconds."
            }), 429

        logger.info(
            f"💬 AI Chat (OpenRouter/{used_model}): user={request.user_id}  lang={lang}  "
            f"kb={'yes' if TB_KNOWLEDGE_AVAILABLE else 'no'}"
        )

        return jsonify({
            "success":   True,
            "reply":     reply,
            "kb_loaded": TB_KNOWLEDGE_AVAILABLE,
        }), 200

    except Exception as e:
        logger.error(f"  Chat error: {e}")
        import traceback; traceback.print_exc()
        return jsonify({"success": False,
                        "error": f"AI service error: {str(e)}"}), 500


# =============================================================================
# AI CLINICAL RECOMMENDATION  (/api/chat/clinical-recommendation)
# =============================================================================
# Called automatically after every analysis. Takes the full analysis result
# (triage level, confidence, risk score, prediction, patient info) and asks
# the OpenRouter AI to generate a detailed, context-aware clinical recommendation
# that goes beyond the static generate_recommendation() output.
# =============================================================================

@app.route("/api/chat/clinical-recommendation", methods=["POST"])
@require_auth
def ai_clinical_recommendation():
    """
    Generate an AI-powered clinical recommendation from analysis results.

    Request JSON:
        {
            "analysis": {
                "condition":        "TB Positive" | "Normal",
                "confidence":       95.43,           // percent, 2 dp
                "triage_level":     "Critical" | "Urgent" | "Normal",
                "risk_score":       0.8721,           // 0-1 float
                "tb_probability":   0.9543,
                "normal_probability": 0.0457,
                "recommendation":   "...",            // static fallback text
                "additional_findings": "...",
                "processing_time":  "0.42s"
            },
            "patient": {
                "name":    "...",
                "age":     "...",
                "gender":  "...",
                "hiv_status": "...",
                "clinical_notes": "..."
            },
            "lang": "en"
        }

    Response JSON:
        { "success": true, "recommendation": "...", "source": "ai" }
    """
    api_key = os.environ.get('OPENROUTER_API_KEY', '').strip()
    if not api_key:
        return jsonify({"success": False, "error": "AI not configured"}), 503

    if not _check_chat_rate_limit(request.user_id):
        return jsonify({"success": False, "error": "Rate limit exceeded"}), 429

    try:
        data    = request.get_json(silent=True) or {}
        analysis = data.get('analysis', {})
        patient  = data.get('patient', {})
        lang     = data.get('lang', 'en')

        if not analysis:
            return jsonify({"success": False, "error": "No analysis data provided"}), 400

        # ── Extract analysis fields ───────────────────────────────────────────
        condition       = analysis.get('condition', 'Unknown')
        confidence      = analysis.get('confidence', 0)
        triage_level    = analysis.get('triage_level', 'Unknown')
        risk_score      = analysis.get('risk_score', 0)
        tb_prob         = analysis.get('tb_probability', 0)
        normal_prob     = analysis.get('normal_probability', 0)
        findings        = analysis.get('additional_findings', '')
        static_rec      = analysis.get('recommendation', '')
        processing_time = analysis.get('processing_time', '')

        # ── Patient context ───────────────────────────────────────────────────
        patient_name    = patient.get('name', 'Unknown')
        patient_age     = patient.get('age', 'Not specified')
        patient_gender  = patient.get('gender', 'Not specified')
        hiv_status      = patient.get('hiv_status', 'Unknown')
        clinical_notes  = patient.get('clinical_notes', '')

        # ── Language hint ─────────────────────────────────────────────────────
        lang_hint = {
            "fr": "Respond in French.",
            "rw": "Respond in Kinyarwanda.",
        }.get(lang, "Respond in English.")

        # ── Build the clinical prompt ─────────────────────────────────────────
        is_tb      = "TB Positive" in condition or "Tuberculosis" in condition
        risk_pct   = round(float(risk_score) * 100, 2) if float(risk_score) <= 1 else round(float(risk_score), 2)
        conf_pct   = round(float(confidence), 2)

        triage_urgency = {
            "critical": "CRITICAL — Requires IMMEDIATE action",
            "urgent":   "URGENT — Requires action within 24-48 hours",
            "moderate": "MODERATE — Requires follow-up within 1 week",
            "normal":   "ROUTINE — Standard monitoring",
        }.get(triage_level.lower(), triage_level.upper())

        prompt = f"""You are an expert TB clinician at a Rwanda hospital reviewing an AI chest X-ray analysis.
Generate a structured, detailed clinical recommendation based on these results.

=== AI ANALYSIS RESULTS ===
Condition Detected : {condition}
AI Confidence      : {conf_pct}%
Triage Level       : {triage_level} ({triage_urgency})
TB Probability     : {round(float(tb_prob) * 100, 2) if float(tb_prob) <= 1 else tb_prob}%
Normal Probability : {round(float(normal_prob) * 100, 2) if float(normal_prob) <= 1 else normal_prob}%
Risk Score         : {risk_pct}%
Additional Findings: {findings or 'None noted'}

=== PATIENT CONTEXT ===
Name       : {patient_name}
Age        : {patient_age}
Gender     : {patient_gender}
HIV Status : {hiv_status}
Clinical Notes: {clinical_notes or 'None provided'}

=== YOUR TASK ===
Write a clear, structured clinical recommendation with these EXACTLY FOUR sections:

**1. IMMEDIATE ACTIONS**
List 2-4 specific actions that must be taken now based on the triage level.
Be concrete — name exact tests (GeneXpert MTB/RIF, sputum smear, culture), procedures, and notifications required.

**2. DIAGNOSTIC NEXT STEPS**  
List 2-3 confirmatory tests or evaluations needed. Reference Rwanda health system resources (RBC, MOH protocols).
If TB positive: include drug-resistance screening. If normal: include what symptoms would trigger re-evaluation.

**3. PATIENT MANAGEMENT**
2-3 points on isolation requirements, treatment initiation criteria, follow-up timeline, and patient education.
Reference Rwanda TB treatment guidelines where applicable.

**4. CLINICAL NOTES**
1-2 sentences noting any important caveats — e.g., AI limitations, need for clinical correlation,
or specific considerations based on the patient's HIV status or age.

Keep each section concise but clinically precise. Use medical terminology appropriate for a doctor or nurse.
{lang_hint}"""

        # ── Call OpenRouter with fallback chain ───────────────────────────────
        system_prompt = (
            "You are a senior TB specialist and clinical decision support AI at a Rwanda hospital. "
            "Generate structured, actionable clinical recommendations based on AI chest X-ray analysis results. "
            "Always reference Rwanda TB programme guidelines (MOH/RBC) where applicable. "
            "Be precise, clinically accurate, and concise."
        )

        or_messages = [
            {"role": "system", "content": system_prompt},
            {"role": "user",   "content": prompt},
        ]

        reply      = None
        last_err   = None
        used_model = OPENROUTER_MODELS[0]

        for model in OPENROUTER_MODELS:
            if reply is not None:
                break
            for attempt in range(2):
                try:
                    resp = _requests.post(
                        OPENROUTER_API_BASE,
                        headers={
                            "Authorization": f"Bearer {api_key}",
                            "Content-Type":  "application/json",
                            "HTTP-Referer":  "https://tb-detection-rwanda.app",
                            "X-Title":       "Rwanda TB Detection System",
                        },
                        json={
                            "model":       model,
                            "messages":    or_messages,
                            "max_tokens":  1200,
                            "temperature": 0.3,   # lower temp for clinical precision
                        },
                        timeout=60,
                    )

                    if resp.status_code == 429:
                        last_err = f"429 on {model}"
                        try:
                            retry_after = float(
                                resp.json().get("error", {}).get("metadata", {})
                                           .get("retry_after_seconds", 99)
                            )
                        except Exception:
                            retry_after = 99
                        if retry_after <= 8 and attempt == 0:
                            time.sleep(retry_after)
                            continue
                        break

                    if resp.status_code in (404, 401):
                        break

                    if not resp.ok:
                        last_err = f"HTTP {resp.status_code} on {model}"
                        break

                    resp_json = resp.json()
                    reply = (
                        resp_json.get("choices", [{}])[0]
                                 .get("message", {})
                                 .get("content", "")
                    )
                    used_model = model
                    break

                except _requests.exceptions.Timeout:
                    last_err = f"Timeout on {model}"
                    break
                except _requests.exceptions.ConnectionError as e:
                    return jsonify({"success": False, "error": "Connection error"}), 503

        if not reply:
            logger.warning(f"  Clinical rec AI failed ({last_err}), using static fallback")
            return jsonify({
                "success":        True,
                "recommendation": static_rec,
                "source":         "static",
            }), 200

        logger.info(
            f"🩺 Clinical Rec (OpenRouter/{used_model}): "
            f"user={request.user_id} condition={condition} triage={triage_level}"
        )

        return jsonify({
            "success":        True,
            "recommendation": reply.strip(),
            "source":         "ai",
            "model":          used_model,
        }), 200

    except Exception as e:
        logger.error(f"  clinical-recommendation error: {e}")
        import traceback; traceback.print_exc()
        return jsonify({"success": False, "error": str(e)}), 500


# =============================================================================
# TB ANALYSIS ROUTES  (unchanged)
# =============================================================================

_IMAGE_REJECTION_TYPES = {'invalid_image', 'not_tb_relevant'}


@app.route("/api/analysis/analyze", methods=["POST"])
@require_auth
def analyze():
    if not ai_model or not getattr(ai_model, 'is_loaded', False):
        return jsonify({"success": False,
                        "error": "AI model not loaded. Place BEST_TB_MODEL.keras in backend/models/ and restart."}), 503

    request_start = time.time()
    try:
        if 'image' not in request.files:
            return jsonify({"success": False, "error": "No image file provided"}), 400
        file = request.files['image']
        if file.filename == '':
            return jsonify({"success": False, "error": "Empty filename"}), 400
        if not allowed_file(file.filename):
            return jsonify({"success": False, "error": "File type not allowed."}), 400

        filename        = secure_filename(file.filename)
        unique_filename = f"{generate_id('img_')}_{filename}"
        file_path       = os.path.join(app.config['UPLOAD_FOLDER'], unique_filename)
        file.save(file_path)

        patient_name   = (request.form.get('patient_name') or '').strip() or None
        patient_id     = (request.form.get('patient_id')   or '').strip() or None
        age            = request.form.get('age')
        gender         = request.form.get('gender')
        clinical_notes = request.form.get('clinical_notes', '')

        pred_start = time.time()
        try:
            result = ai_model.predict(file_path)
        except Exception as pred_error:
            logger.error(f"  Prediction error: {pred_error}")
            _safe_remove(file_path)
            return jsonify({"success": False, "error": "AI prediction failed"}), 500

        pred_duration = time.time() - pred_start
        result = _sanitize_for_json(result)

        if result.get('error') is True and result.get('error_type') in _IMAGE_REJECTION_TYPES:
            error_type        = result['error_type']
            is_invalid        = error_type == 'invalid_image'
            display_message   = result.get('display_message', 'Invalid Image')
            detected_modality = result.get('detected_modality', 'Unknown')
            display_subtitle  = result.get('display_subtitle',
                (f'Detected modality: {detected_modality}. Only chest X-rays (PA/AP) are accepted.')
                if is_invalid else
                'Image passed format checks but is not TB-relevant.')
            logger.warning(f"🚫 Image rejected ({error_type}): {unique_filename}")
            _safe_remove(file_path)
            return jsonify({
                "success":           False,
                "error_type":        error_type,
                "display_message":   display_message,
                "display_subtitle":  display_subtitle,
                "detected_modality": detected_modality,
                "error":             result.get('error_message', 'Invalid Image.'),
                "validation_checks": _sanitize_for_json(result.get('validation_checks', {})),
                "recommendation":    result.get('recommended_action',
                                         'Please upload a standard PA or AP chest X-ray.'),
                "timestamp":         datetime.now().isoformat(),
            }), 422

        raw_pt = result.get("processing_time", pred_duration)
        result["processing_time"] = f"{raw_pt:.2f}s" if isinstance(raw_pt, (int, float)) else str(raw_pt)

        analysis_id = generate_id('analysis_')
        _conf       = result.get('confidence', 0.0)
        _prediction = result.get('prediction', 'Unknown')
        _tb_prob    = result.get('tb_probability',
                      round(_conf, 6) if 'TB Positive' in _prediction else round(1 - _conf, 6))
        _norm_prob  = result.get('normal_probability',
                      round(_conf, 6) if 'Normal' in _prediction else round(1 - _conf, 6))
        _risk_score = calculate_risk_score(result)
        analysis_result = {
            "success": True,
            "analysis": {
                "id":                  analysis_id,
                "patient_name":        patient_name,
                "patient_id":          patient_id,
                "age":                 age,
                "gender":              gender,
                "clinical_notes":      clinical_notes,
                "image_path":          unique_filename,
                "condition":           _prediction,
                "confidence":          round(_conf * 100, 4),
                "tb_probability":      _tb_prob,
                "normal_probability":  _norm_prob,
                "triage_level":        determine_triage_level(result),
                "recommendation":      generate_recommendation(result),
                "processing_time":     result.get("processing_time", "N/A"),
                "risk_score":          _risk_score,
                "additional_findings": result.get("findings", "No additional findings."),
                "timestamp":           datetime.now().isoformat(),
                "analyzed_by":         request.user_id,
            }
        }

        if DATABASE_AVAILABLE and db:
            settings          = db.get_all_settings()
            patient_id_clean  = (patient_id or '').strip()
            patient_db_id     = None
            if patient_id_clean and patient_id_clean.upper() not in ('N/A', 'NA', 'UNKNOWN'):
                try:
                    patient_data  = db.get_or_create_patient({
                        'patient_id': patient_id_clean,
                        'name':       patient_name,
                        'age':        int(age) if age else None,
                        'gender':     gender,
                    })
                    patient_db_id = patient_data['id'] if patient_data else None
                except Exception as patient_error:
                    logger.warning(f"  Patient lookup/create failed: {patient_error}")

            try:
                pt_float = float(result["processing_time"].replace('s', '').strip())
            except (ValueError, AttributeError):
                pt_float = 0.0

            saved_analysis = db.create_analysis(
                analysis_id=analysis_id,
                patient_id=patient_db_id,
                patient_id_str=patient_id_clean or None,
                user_id=request.user_id,
                image_filename=filename,
                image_path=unique_filename,
                prediction=_prediction,
                confidence=round(_conf * 100, 4),
                tb_probability=_tb_prob,
                normal_probability=_norm_prob,
                processing_time=pt_float,
                triage_level=analysis_result['analysis']['triage_level'],
                recommendation=analysis_result['analysis']['recommendation'],
                risk_score=str(_risk_score),
                notes=clinical_notes,
            )

            if not saved_analysis:
                logger.error(f"  db.create_analysis() returned None for analysis_id={analysis_id} — DB save failed!")
            else:
                logger.info(f"✅ Analysis stored in DB: {analysis_id} | patient={patient_id_clean} | result={_prediction} | confidence={_conf:.4f}")

            # save analysis_metadata 
            if saved_analysis and saved_analysis.get('id'):
                try:
                    db.save_analysis_metadata(saved_analysis['id'], {
                        'tb_probability':     _tb_prob,
                        'normal_probability': _norm_prob,
                        'risk_score':         _risk_score,
                        'triage_level':       analysis_result['analysis']['triage_level'],
                        'processing_time_s':  pt_float,
                        'image_filename':     filename,
                        'source':             'manual_upload',
                    })
                except Exception as _me:
                    logger.warning(f'  save_analysis_metadata: {_me}')

            # ── update system_settings counters ─────────────────────────
            try:
                _stats = db.get_statistics()
                db.update_setting('total_analyses',    _stats.get('total_analyses', 0), updated_by=request.user_id)
                db.update_setting('tb_positive_count', _stats.get('tb_positive', 0),    updated_by=request.user_id)
                db.update_setting('normal_count',      _stats.get('normal', 0),         updated_by=request.user_id)
                db.update_setting('last_analysis_at',  datetime.now(KIGALI_TZ).isoformat(),   updated_by=request.user_id)
            except Exception as _se:
                logger.warning(f'  update_setting: {_se}')

            if patient_id_clean:
                try:
                    db.update_patient(patient_id_clean, {'status': 'completed', 'last_visit': datetime.now(KIGALI_TZ)})
                except Exception:
                    pass

        return jsonify(analysis_result), 200

    except Exception as e:
        logger.error(f"  Analysis error: {e}")
        import traceback; traceback.print_exc()
        return jsonify({"success": False, "error": "Analysis failed"}), 500


def determine_triage_level(result):
    confidence = result.get("confidence", 0)
    prediction = result.get("prediction", "") or result.get("condition", "")
    if "TB Positive" in prediction or "Tuberculosis" in prediction:
        if confidence >= 0.9: return "Critical"
        if confidence >= 0.7: return "Urgent"
        return "Urgent"   # All TB-positive cases are at least Urgent
    return "Normal"


def generate_recommendation(result):
    """
    Generate a structured static clinical recommendation based on prediction,
    confidence level, triage level, and risk score.
    Used as immediate fallback before the AI chatbot recommendation is fetched.
    """
    confidence  = result.get("confidence", 0)
    prediction  = result.get("prediction", "") or result.get("condition", "")
    triage      = (result.get("triage_level", "") or "").lower()
    risk_score  = float(result.get("risk_score", 0) or 0)
    conf_level  = result.get("confidence_level", "")

    is_tb = "TB Positive" in prediction or "Tuberculosis" in prediction

    if is_tb:
        if confidence >= 0.9 or "critical" in triage:
            return (
                "⚠️ CRITICAL — Immediate Action Required: "
                "Isolate patient immediately and initiate TB infection-control precautions. "
                "Order sputum smear microscopy and GeneXpert MTB/RIF (same day). "
                "Notify the Rwanda RBC TB Programme and initiate contact tracing. "
                "Begin empirical anti-TB therapy if clinical presentation supports diagnosis. "
                "Refer to TB specialist within 24 hours."
            )
        if confidence >= 0.7 or "urgent" in triage:
            return (
                "🔴 URGENT — Confirmatory Testing Required: "
                "Collect sputum specimens for GeneXpert MTB/RIF and culture within 48 hours. "
                "Apply airborne infection precautions. "
                "Assess for drug-resistant TB risk factors (prior TB treatment, HIV status, contact history). "
                "Notify treating clinician for clinical correlation and decision on empirical therapy. "
                "Schedule follow-up within 72 hours."
            )
        # Low-moderate TB confidence
        return (
            "🟡 MODERATE SUSPICION — Further Evaluation Needed: "
            "Perform sputum microscopy and GeneXpert MTB/RIF to confirm or exclude TB. "
            "Review clinical history, symptoms (cough >2 weeks, weight loss, night sweats, fever), "
            "and TB contact or travel history. "
            "Consider chest CT if X-ray findings are inconclusive. "
            "Re-evaluate in 1–2 weeks if initial tests negative."
        )
    else:
        # Normal / no TB detected
        if risk_score > 0.25:
            return (
                "🟡 LOW-MODERATE RISK — Monitoring Recommended: "
                "No TB detected by AI, but residual uncertainty is noted. "
                "If patient has persistent TB symptoms (cough, weight loss, fever, night sweats), "
                "perform clinical examination and order sputum tests. "
                "Repeat chest X-ray in 4–6 weeks if symptoms persist. "
                "Document findings and monitor."
            )
        return (
            "✅ NORMAL — Routine Follow-Up: "
            "No TB indicators detected. Image appears within normal limits. "
            "Continue standard TB screening protocol if patient is in a high-risk group "
            "(HIV positive, household contact of TB case, healthcare worker, or prior TB history). "
            "Educate patient on TB symptoms and when to return for care. "
            "Schedule routine follow-up per facility protocol."
        )


def calculate_risk_score(result):
    """
    Risk score = weighted combination of confidence + triage severity.
    Returned as a 0-1 float so the frontend can multiply by 100 for display.
    """
    confidence = result.get("confidence", 0)
    prediction = result.get("prediction", "") or result.get("condition", "")
    triage     = (result.get("triage_level", "") or "").lower()

    if "TB Positive" in prediction or "Tuberculosis" in prediction:
        # Triage severity multiplier
        if "critical" in triage or "immediate" in triage:
            severity = 1.0
        elif "urgent" in triage:
            severity = 0.85
        else:
            severity = 0.70
        # Weighted: 70% confidence-based + 30% triage-based
        raw = (confidence * 0.70) + (severity * 0.30)
    else:
        # For normal cases risk is low — invert and dampen
        raw = (1 - confidence) * 0.40

    return round(min(max(raw, 0.0), 1.0), 4)


# =============================================================================
# ANALYSIS HISTORY / DELETE / STATISTICS  (unchanged)
# =============================================================================

@app.route("/api/analysis/history", methods=["GET"])
@require_auth
def get_history():
    try:
        user_id   = request.user_id
        user_role = getattr(request, 'user_role', 'doctor')
        limit     = request.args.get('limit', 50, type=int)
        if DATABASE_AVAILABLE and db:
            analyses = db.list_analyses(limit=limit)
            if user_role != 'admin':
                analyses = [a for a in analyses if a.get('user_id') == user_id]
            for a in analyses:
                pt = a.get('processing_time')
                if isinstance(pt, (int, float)):
                    a['processing_time'] = f"{pt:.2f}s"
                elif not isinstance(pt, str):
                    a['processing_time'] = "N/A"
            return jsonify({"success": True, "analyses": analyses, "total": len(analyses)}), 200
        return jsonify({"success": True, "analyses": [], "total": 0}), 200
    except Exception as e:
        logger.error(f"  History error: {e}")
        return jsonify({"success": False, "error": "Failed to load history"}), 500


@app.route("/api/analysis/<string:analysis_id>", methods=["DELETE"])
@require_auth
def delete_analysis(analysis_id):
    if not DATABASE_AVAILABLE or not db:
        return jsonify({"success": False, "error": "Database not available"}), 500
    try:
        user_role = getattr(request, 'user_role', 'doctor')
        user_id   = request.user_id
        analyses  = db.list_analyses(limit=10000)
        target    = next((a for a in analyses if a.get('analysis_id') == analysis_id), None)
        if not target:
            return jsonify({"success": False, "error": "Analysis not found"}), 404
        if user_role != 'admin' and target.get('user_id') != user_id:
            return jsonify({"success": False, "error": "You can only delete your own analyses"}), 403
        owner_id = None if user_role == 'admin' else user_id
        if not db.delete_analysis(analysis_id, user_id=owner_id):
            return jsonify({"success": False, "error": "Failed to delete analysis"}), 500
        image_path = target.get('image_path')
        if image_path:
            _safe_remove(os.path.join(app.config['UPLOAD_FOLDER'], image_path))
        return jsonify({"success": True, "message": "Analysis deleted successfully",
                        "analysis_id": analysis_id}), 200
    except Exception as e:
        logger.error(f"  Delete analysis error: {e}")
        return jsonify({"success": False, "error": "Failed to delete analysis"}), 500


@app.route("/api/analysis/statistics", methods=["GET"])
@require_auth
def get_statistics():
    try:
        if DATABASE_AVAILABLE and db:
            stats         = db.get_statistics()
            age_group_data = db.get_tb_by_age_group()
            stats['totalAnalyses']    = stats.get('total_analyses', 0)
            stats['totalTBPositive']  = stats.get('tb_positive', 0)
            stats['totalNormal']      = stats.get('normal', 0)
            stats['avgConfidence']    = stats.get('average_confidence', 0.0)
            stats['age_group_data']   = age_group_data
            return jsonify({"success": True, "statistics": stats}), 200
        return jsonify({"success": True, "statistics": {
            "total_analyses": 0, "totalAnalyses": 0,
            "tb_positive": 0,    "totalTBPositive": 0,
            "normal": 0,         "totalNormal": 0,
            "average_confidence": 0.0, "avgConfidence": 0.0,
            "age_group_data": {
                "age_groups": ['0-14','15-24','25-34','35-44','45-54','55-64','65+'],
                "female": [0]*7, "male": [0]*7, "both": [0]*7, "total_with_age": 0
            },
        }}), 200
    except Exception as e:
        return jsonify({"success": False, "error": "Failed to load statistics"}), 500


# =============================================================================
# ADMIN ROUTES  (unchanged)
# =============================================================================

@app.route("/api/admin/users", methods=["GET"])
@require_admin
def admin_get_users():
    try:
        if not DATABASE_AVAILABLE or not db:
            return jsonify({"success": False, "error": "Database not available"}), 500
        users = db.list_users()
        for u in users:
            u.pop('password_hash', None)
        return jsonify({"success": True, "users": users, "total": len(users)}), 200
    except Exception as e:
        return jsonify({"success": False, "error": "Failed to load users"}), 500


@app.route("/api/admin/users", methods=["POST"])
@require_admin
def admin_create_user():
    try:
        if not DATABASE_AVAILABLE or not db:
            return jsonify({"success": False, "error": "Database not available"}), 500
        data       = request.get_json(force=True) or {}
        name       = (data.get("name") or "").strip()
        email      = (data.get("email") or "").strip().lower()
        password   = data.get("password") or ""
        role       = data.get("role", "doctor")
        department = data.get("department") or ""
        if not name:
            return jsonify({"success": False, "error": "Full name is required"}), 400
        if not email:
            return jsonify({"success": False, "error": "Email is required"}), 400
        if not password or len(password) < 6:
            return jsonify({"success": False, "error": "Password must be at least 6 characters"}), 400
        if not department:
            return jsonify({"success": False, "error": "Department is required"}), 400
        if not re.match(r'^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$', email):
            return jsonify({"success": False, "error": "Invalid email format"}), 400
        if db.get_user_by_email(email):
            return jsonify({"success": False, "error": "Email already registered"}), 409
        hashed_pw = generate_password_hash(password, method='pbkdf2:sha256')
        user_dict = db.create_user(email=email, password_hash=hashed_pw, name=name, role=role,
                                   department=department, is_active=True, approval_status='approved')
        if not user_dict:
            return jsonify({"success": False, "error": "Failed to create user"}), 500
        return jsonify({"success": True,
                        "message": f"User '{name}' Created successfully",
                        "user_id": user_dict.get('id')}), 201
    except Exception as e:
        return jsonify({"success": False, "error": "Failed to create user"}), 500


@app.route("/api/admin/users/<int:user_id>", methods=["PUT"])
@require_admin
def admin_update_user(user_id):
    try:
        if not DATABASE_AVAILABLE or not db:
            return jsonify({"success": False, "error": "Database not available"}), 500
        data    = request.get_json()
        success = db.update_user(user_id=user_id, name=data.get('name'), email=data.get('email'),
                                 role=data.get('role'), department=data.get('department'),
                                 status=data.get('status'))
        if success:
            return jsonify({"success": True, "message": "User updated successfully"}), 200
        return jsonify({"success": False, "error": "Failed to update user"}), 500
    except Exception as e:
        return jsonify({"success": False, "error": "Failed to update user"}), 500


@app.route("/api/admin/users/<int:user_id>", methods=["DELETE"])
@require_admin
def admin_delete_user(user_id):
    try:
        if not DATABASE_AVAILABLE or not db:
            return jsonify({"success": False, "error": "Database not available"}), 500
        if user_id == request.user_id:
            return jsonify({"success": False, "error": "Cannot delete your own account"}), 400
        if db.delete_user(user_id):
            return jsonify({"success": True, "message": "User deleted successfully"}), 200
        return jsonify({"success": False, "error": "Failed to delete user"}), 500
    except Exception as e:
        return jsonify({"success": False, "error": "Failed to delete user"}), 500


@app.route("/api/admin/users/<int:user_id>/toggle-status", methods=["POST"])
@require_admin
def admin_toggle_user_status(user_id):
    try:
        if not DATABASE_AVAILABLE or not db:
            return jsonify({"success": False, "error": "Database not available"}), 500
        if user_id == request.user_id:
            return jsonify({"success": False, "error": "Cannot modify your own status"}), 400
        if db.toggle_user_status(user_id):
            return jsonify({"success": True, "message": "User status updated successfully"}), 200
        return jsonify({"success": False, "error": "Failed to update user status"}), 500
    except Exception as e:
        return jsonify({"success": False, "error": "Failed to update user status"}), 500


@app.route("/api/admin/users/pending", methods=["GET"])
@require_admin
def admin_get_pending_users():
    try:
        if not DATABASE_AVAILABLE or not db:
            return jsonify({"success": True, "users": []}), 200
        users = db.get_pending_users()
        return jsonify({"success": True, "users": users}), 200
    except Exception as e:
        return jsonify({"success": False, "error": "Failed to load pending users"}), 500


@app.route("/api/admin/users/<int:user_id>/approve", methods=["POST"])
@require_admin
def admin_approve_user(user_id):
    try:
        if not DATABASE_AVAILABLE or not db:
            return jsonify({"success": False, "error": "Database not available"}), 500
        user_to_approve = db.get_user_by_id(user_id)
        if db.approve_user(user_id):
            # Email the user about approval
            import threading
            if user_to_approve:
                _u = user_to_approve
                def _notify_approved():
                    frontend_url = "http://localhost:3000"
                    send_email(
                        to=_u["email"],
                        subject=f"[{_HOSPITAL_NAME}] Your Account Has Been Approved!",
                        html_body=_email_html(
                            title="Account Approved",
                            greeting=f"Hello {_u.get('name', _u['email'])},",
                            body_lines=[
                                "Great news! Your registration request has been "
                                "<strong style='color:#10b981'>approved</strong> by the administrator.",
                                f"You can now log in with your email <strong>{_u['email']}</strong> and the password you chose.",
                                "Welcome to the TB Detection AI System.",
                            ],
                            cta_label="Log In Now",
                            cta_url=f"{frontend_url}",
                        ),
                    )
                threading.Thread(target=_notify_approved, daemon=True).start()
            return jsonify({"success": True, "message": "User approved successfully"}), 200
        return jsonify({"success": False, "error": "User not found or already processed"}), 404
    except Exception as e:
        return jsonify({"success": False, "error": "Failed to approve user"}), 500


@app.route("/api/admin/users/<int:user_id>/reject", methods=["POST"])
@require_admin
def admin_reject_user(user_id):
    try:
        if not DATABASE_AVAILABLE or not db:
            return jsonify({"success": False, "error": "Database not available"}), 500
        user_to_reject = db.get_user_by_id(user_id)
        if db.reject_user(user_id):
            import threading
            if user_to_reject:
                _u = user_to_reject
                def _notify_rejected():
                    send_email(
                        to=_u["email"],
                        subject=f"[{_HOSPITAL_NAME}] Registration Request Update",
                        html_body=_email_html(
                            title="Registration Update",
                            greeting=f"Hello {_u.get('name', _u['email'])},",
                            body_lines=[
                                "We regret to inform you that your registration request "
                                "has been <strong style='color:#ef4444'>declined</strong> by the administrator.",
                                "If you believe this is an error or would like more information, "
                                "please contact your hospital administrator.",
                            ],
                        ),
                    )
                threading.Thread(target=_notify_rejected, daemon=True).start()
            return jsonify({"success": True, "message": "Registration declined"}), 200
        return jsonify({"success": False, "error": "User not found or already processed"}), 404
    except Exception as e:
        return jsonify({"success": False, "error": "Failed to reject user"}), 500


@app.route("/api/admin/analyses", methods=["GET"])
@require_admin
def admin_get_all_analyses():
    try:
        if not DATABASE_AVAILABLE or not db:
            return jsonify({"success": False, "error": "Database not available"}), 500
        limit    = request.args.get('limit', 100, type=int)
        analyses = db.list_analyses(limit=limit)
        return jsonify({"success": True, "analyses": analyses, "total": len(analyses)}), 200
    except Exception as e:
        return jsonify({"success": False, "error": "Failed to load analyses"}), 500


@app.route("/api/admin/system-stats", methods=["GET"])
@require_admin
def admin_get_system_stats():
    try:
        if not DATABASE_AVAILABLE or not db:
            return jsonify({"success": False, "error": "Database not available"}), 500
        stats    = db.get_statistics()
        users    = db.list_users()
        analyses = db.list_analyses(limit=1000)
        active_users   = sum(1 for u in users if u.get('status') == 'active' or u.get('is_active', True))
        today          = datetime.now(KIGALI_TZ).date()
        today_analyses = sum(1 for a in analyses
                             if a.get('created_at') and
                             datetime.fromisoformat(a['created_at']).date() == today)
        model_loaded = ai_model and getattr(ai_model, 'is_loaded', False)
        chat_ready   = bool(os.environ.get('OPENROUTER_API_KEY', '').strip())
        return jsonify({"success": True, "statistics": {
            "totalUsers":      len(users),
            "activeUsers":     active_users,
            "totalAnalyses":   stats.get('total_analyses', 0),
            "tbPositive":      stats.get('tb_positive', 0),
            "normal":          stats.get('normal', 0),
            "avgConfidence":   stats.get('average_confidence', 0.0),
            "todayAnalyses":   today_analyses,
            "systemUptime":    get_system_uptime(),
            "avgResponseTime": get_avg_response_time(),
            "databaseStatus":  "connected" if DATABASE_AVAILABLE else "disconnected",
            "aiModelStatus":   "loaded" if model_loaded else "not loaded",
            "modelName":       ai_model.model_name if model_loaded else "N/A",
            "chatStatus":      f"available (OpenRouter/{OPENROUTER_MODEL} + TB KB)" if (chat_ready and TB_KNOWLEDGE_AVAILABLE)
                               else f"available (OpenRouter/{OPENROUTER_MODEL})" if chat_ready
                               else "not configured (set OPENROUTER_API_KEY)",
            "tbKnowledgeBase": "loaded" if TB_KNOWLEDGE_AVAILABLE else "not loaded",
            "timestamp":       datetime.now().isoformat(),
        }}), 200
    except Exception as e:
        logger.error(f"  Admin system stats: {e}")
        return jsonify({"success": False, "error": "Failed to load system statistics"}), 500


# =============================================================================
# PATIENT ROUTES  (unchanged — all routes preserved)
# =============================================================================

@app.route("/api/patients/lookup", methods=["GET"])
@require_auth
def lookup_patient():
    if not DATABASE_AVAILABLE or not db:
        return jsonify({"success": False, "error": "Database not available"}), 500
    try:
        pid = (request.args.get('patient_id') or '').strip()
        q   = (request.args.get('q')          or '').strip()
        if pid and not q:
            patient = db.get_patient_by_patient_id(pid)
            # Fallback: pid might be a raw numeric DB id (e.g. "2") — look up by id
            if not patient and pid.isdigit():
                row = db._execute(
                    "SELECT * FROM patients WHERE id = %s",
                    (int(pid),), fetch='one')
                if row:
                    patient = db._patient_to_dict(row)
            if not patient:
                return jsonify({"success": False, "error": f"No patient found with ID '{pid}'"}), 404
            return jsonify({"success": True, "patient": patient}), 200
        if not q:
            return jsonify({"success": False, "error": "Provide q= or patient_id="}), 400
        patients = db.search_patients(q)
        if not patients:
            return jsonify({"success": False, "error": f"No patient found matching '{q}'"}), 404
        if len(patients) == 1:
            return jsonify({"success": True, "patient": patients[0], "patients": patients}), 200
        return jsonify({"success": True, "patients": patients}), 200
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 500


@app.route("/api/patients/generate-id", methods=["GET"])
@require_auth
def generate_patient_id():
    try:
        year       = datetime.now(KIGALI_TZ).strftime('%Y')
        unique     = str(uuid.uuid4()).replace('-', '').upper()[:6]
        patient_id = f"PT-{year}{unique}"
        if DATABASE_AVAILABLE and db:
            try:
                while db.get_patient_by_patient_id(patient_id):
                    unique     = str(uuid.uuid4()).replace('-', '').upper()[:6]
                    patient_id = f"PT-{year}{unique}"
            except Exception:
                pass
        return jsonify({"success": True, "patient_id": patient_id}), 200
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 500


@app.route("/api/patients/register", methods=["POST"])
@require_auth
def register_patient():
    if not DATABASE_AVAILABLE or not db:
        return jsonify({"success": False, "error": "Database not available"}), 500
    try:
        data = request.get_json(force=True)
        if not data:
            return jsonify({"success": False, "error": "No data received"}), 400
        patient_id  = (data.get('patient_id')  or '').strip()
        name        = (data.get('name')         or '').strip()
        national_id = (data.get('national_id')  or '').strip()
        if not patient_id:
            return jsonify({"success": False, "error": "patient_id is required"}), 400
        if not name:
            return jsonify({"success": False, "error": "Patient name is required"}), 400
        if not national_id:
            return jsonify({"success": False, "error": "National ID is required"}), 400
        try:
            if db.get_patient_by_patient_id(patient_id):
                return jsonify({"success": False,
                                "error": f"Patient ID '{patient_id}' already exists"}), 409
        except Exception:
            pass
        age = data.get('age')
        try:
            age = int(age) if age not in (None, '', 'null') else None
        except (ValueError, TypeError):
            age = None
        patient_data = {
            "patient_id":      patient_id, "name": name,
            "date_of_birth":   data.get('date_of_birth')   or None,
            "age":             age,
            "gender":          data.get('gender')          or None,
            "phone":           data.get('phone')           or None,
            "email":           data.get('email')           or None,
            "address":         data.get('address')         or None,
            "national_id":     national_id,
            "medical_history": data.get('medical_history') or None,
            "risk_factors":    data.get('risk_factors')    or None,
            "hiv_status":      data.get('hiv_status')      or None,
            "insurance_type":  data.get('insurance_type')  or '',
            "insurance_number": data.get('insurance_number') or '',
            "registered_by":   request.user_id,
            "registered_at":   datetime.now(KIGALI_TZ).isoformat(),
            "status":          "registered",
        }
        saved = db.create_patient(patient_data)
        if not saved:
            return jsonify({"success": False, "error": "Failed to save patient"}), 500
        return jsonify({"success": True, "message": f"Patient {name} registered successfully",
                        "patient_id": patient_id, "patient": saved}), 201
    except Exception as e:
        logger.error(f"  register_patient exception: {e}")
        return jsonify({"success": False, "error": f"Registration failed: {str(e)}"}), 500


@app.route("/api/patients/recent", methods=["GET"])
@require_auth
def get_recent_patients():
    if not DATABASE_AVAILABLE or not db:
        return jsonify({"success": True, "patients": []}), 200
    try:
        limit    = request.args.get('limit', 10, type=int)
        patients = db.list_recent_patients(limit=limit)
        return jsonify({"success": True, "patients": patients}), 200
    except Exception as e:
        return jsonify({"success": True, "patients": []}), 200


@app.route("/api/patients/staff", methods=["GET"])
@require_auth
def get_assignable_staff():
    """
    Returns doctors and nurses only.
    Radiologists are excluded here — they are assigned by doctors/nurses only.
    """
    try:
        if not DATABASE_AVAILABLE or not db:
            return jsonify({"success": False, "error": "Database not available"}), 500
        all_users = db.list_users()
        staff = [{"id": u["id"], "name": u["name"], "role": u["role"],
                  "department": u.get("department") or "", "phone": u.get("phone") or "",
                  "status": u.get("status", "active")}
                 for u in all_users
                 if u.get("role") in ("doctor", "nurse")
                 and u.get("status", "active") == "active"]
        staff.sort(key=lambda x: (x["role"], x["name"]))
        return jsonify({"success": True, "staff": staff, "total": len(staff)}), 200
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 500


@app.route("/api/patients/assign", methods=["POST"])
@require_auth
def assign_patient():
    if not DATABASE_AVAILABLE or not db:
        return jsonify({"success": False, "error": "Database not available"}), 500
    try:
        data             = request.get_json(force=True) or {}

        def _to_int(val):
            """Safely convert val to int. Returns None for None/null/""/non-numeric values."""
            if val is None or val == "":
                return None
            try:
                return int(val)
            except (TypeError, ValueError):
                return None

        patient_id       = (data.get("patient_id") or "").strip()
        assigned_to_id   = _to_int(data.get("assigned_to_id"))
        assigned_to_name = (data.get("assigned_to_name") or "").strip() or None
        assigned_to_role = (data.get("assigned_to_role") or "").strip() or None
        radiologist_id   = _to_int(data.get("radiologist_id"))
        radiologist_name = (data.get("radiologist_name") or "").strip() or None

        if not patient_id:
            logger.warning(
                f"assign_patient 400: missing patient_id. "
                f"Body keys received: {list(data.keys())}"
            )
            return jsonify({"success": False, "error": "patient_id is required"}), 400
        if assigned_to_id is None and radiologist_id is None:
            logger.warning(
                f"assign_patient 400: no assignee for patient='{patient_id}'. "
                f"assigned_to_id={data.get('assigned_to_id')!r}, "
                f"radiologist_id={data.get('radiologist_id')!r}"
            )
            return jsonify({"success": False, "error": "At least one assignee (staff or radiologist) is required"}), 400
        try:
            ok = db.assign_patient(
                patient_id,
                assigned_to_id=assigned_to_id,
                assigned_to_name=assigned_to_name,
                assigned_to_role=assigned_to_role,
                radiologist_id=radiologist_id,
                radiologist_name=radiologist_name,
            )
        except Exception as db_err:
            logger.error(f"assign_patient DB error: {db_err}")
            return jsonify({"success": False, "error": f"Failed to assign patient: {str(db_err)}"}), 500
        if not ok:
            return jsonify({"success": False, "error": f"Patient '{patient_id}' not found or could not be updated"}), 404
        return jsonify({
            "success": True,
            "message": f"Patient assigned (staff={assigned_to_name}, radiologist={radiologist_name})",
            "patient_id": patient_id,
            "assigned_to_id": assigned_to_id,
            "assigned_to_name": assigned_to_name,
            "radiologist_id": radiologist_id,
            "radiologist_name": radiologist_name,
        }), 200
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 500


@app.route("/api/patients/complete/<string:patient_id>", methods=["PUT"])
@require_auth
def complete_patient(patient_id):
    """Mark a patient visit as completed (called by ReceptionistDashboard)."""
    if not DATABASE_AVAILABLE or not db:
        return jsonify({"success": False, "error": "Database not available"}), 500
    try:
        patient_id = patient_id.strip()
        if not patient_id:
            return jsonify({"success": False, "error": "patient_id is required"}), 400

        patient = db.get_patient_by_patient_id(patient_id)
        if not patient:
            return jsonify({"success": False, "error": f"Patient '{patient_id}' not found"}), 404

        update_fields = {
            "status":     "completed",
            "last_visit": datetime.now(KIGALI_TZ),
        }

        db.update_patient(patient_id, update_fields)
        logger.info(
            f"✅ Patient {patient_id} marked as completed by user {request.user_id}"
        )
        return jsonify({
            "success":    True,
            "message":    f"Patient {patient_id} marked as completed",
            "patient_id": patient_id,
            "status":     "completed",
        }), 200
    except Exception as e:
        logger.error(f"complete_patient error: {e}")
        return jsonify({"success": False, "error": str(e)}), 500


@app.route("/api/patients/unassign/<string:patient_id>", methods=["PUT"])
@require_auth
def unassign_patient(patient_id):
    """Remove staff assignment from a patient."""
    if not DATABASE_AVAILABLE or not db:
        return jsonify({"success": False, "error": "Database not available"}), 500
    try:
        patient_id = patient_id.strip()
        if not patient_id:
            return jsonify({"success": False, "error": "patient_id is required"}), 400

        patient = db.get_patient_by_patient_id(patient_id)
        if not patient:
            return jsonify({"success": False, "error": f"Patient '{patient_id}' not found"}), 404

        update_fields = {
            "assigned_to_id":            None,
            "assigned_to_name":          None,
            "assigned_radiologist_id":   None,
            "assigned_radiologist_name": None,
            "status":                    "registered",
        }
        db.update_patient(patient_id, update_fields)
        logger.info(f"Patient {patient_id} unassigned by user {request.user_id}")
        return jsonify({
            "success":    True,
            "message":    f"Patient {patient_id} unassigned",
            "patient_id": patient_id,
        }), 200
    except Exception as e:
        logger.error(f"unassign_patient error: {e}")
        return jsonify({"success": False, "error": str(e)}), 500


@app.route("/api/patients/<string:patient_id>/consultation", methods=["POST"])
@require_auth
def save_consultation(patient_id):
    """
    Save a consultation record for a patient.

    Stores:
      - tb_symptoms, symptom_duration, symptom_notes   → medical_history (JSON)
      - hiv_status                                     → hiv_status column
      - tb_risk_factors, medical_history (free text)   → risk_factors / medical_history
      - vitals                                         → medical_history (JSON)
      - radiologist_id (optional)                      → assign_patient()

    Body JSON:
        tb_symptoms      : list[str]
        symptom_duration : str
        symptom_notes    : str
        hiv_status       : str
        tb_risk_factors  : list[str]
        medical_history  : str  (free-text notes)
        vitals           : {temp, weight, bp, spo2, rr}
        radiologist_id   : int | null
        tb_risk_level    : str  (HIGH / MODERATE / LOW / null)
    """
    if not DATABASE_AVAILABLE or not db:
        return jsonify({"success": False, "error": "Database not available"}), 500
    try:
        patient_id = patient_id.strip()
        if not patient_id:
            return jsonify({"success": False, "error": "patient_id is required"}), 400

        patient = db.get_patient_by_patient_id(patient_id)
        if not patient:
            return jsonify({"success": False, "error": f"Patient '{patient_id}' not found"}), 404

        data = request.get_json(silent=True) or {}

        # ── Build medical_history JSON ────────────────────────────────────
        import json as _json
        consultation_payload = {
            "tb_symptoms":       data.get("tb_symptoms", []),
            "symptom_duration":  data.get("symptom_duration", ""),
            "symptom_notes":     data.get("symptom_notes", ""),
            "vitals":            data.get("vitals", {}),
            "tb_risk_level":     data.get("tb_risk_level", ""),
            "free_text_history": data.get("medical_history", ""),
            "consultation_by":   request.user_id,
            "consultation_at":   datetime.now(KIGALI_TZ).isoformat(),
        }

        # Merge into any existing medical_history JSON (or start fresh)
        existing_mh = patient.get("medical_history") or ""
        try:
            existing_dict = _json.loads(existing_mh) if existing_mh else {}
        except Exception:
            existing_dict = {"legacy_notes": existing_mh}

        existing_dict.update(consultation_payload)
        new_medical_history = _json.dumps(existing_dict, ensure_ascii=False)

        # ── Risk factors ─────────────────────────────────────────────────
        new_risk_factors = data.get("tb_risk_factors", [])
        if isinstance(new_risk_factors, list):
            new_risk_factors = _json.dumps(new_risk_factors)

        # ── HIV status ───────────────────────────────────────────────────
        valid_hiv = {"Positive", "Negative", "Unknown", "Prefer not to say"}
        hiv = data.get("hiv_status", "").strip()
        if hiv not in valid_hiv:
            hiv = "Unknown"

        # ── Update patient record ────────────────────────────────────────
        update_fields = {
            "medical_history": new_medical_history,
            "risk_factors":    new_risk_factors,
            "hiv_status":      hiv,
        }
        db.update_patient(patient_id, update_fields)

        # ── Assign radiologist (optional) ────────────────────────────────
        radiologist_id = data.get("radiologist_id")
        if radiologist_id:
            try:
                rad_id = int(radiologist_id)
                rad    = db.get_user_by_id(rad_id)
                rad_name = rad.get("name", "Radiologist") if rad else "Radiologist"
                db.assign_patient(
                    patient_id,
                    radiologist_id=rad_id,
                    radiologist_name=rad_name,
                )
                logger.info(
                    f"Consultation: patient={patient_id} → radiologist={rad_id} ({rad_name})"
                )
            except Exception as assign_err:
                logger.warning(f"Consultation: radiologist assign failed: {assign_err}")
                # Non-fatal — consultation data was already saved

        logger.info(
            f"✅ Consultation saved: patient={patient_id} by user={request.user_id}"
        )
        return jsonify({
            "success": True,
            "message": f"Consultation saved for {patient.get('name', patient_id)}",
            "patient_id": patient_id,
        }), 200

    except Exception as e:
        logger.error(f"save_consultation error: {e}")
        import traceback; traceback.print_exc()
        return jsonify({"success": False, "error": str(e)}), 500


@app.route("/api/patients/update/<string:patient_id>", methods=["PUT"])
@require_auth
def update_patient_info(patient_id):
    """Update editable patient fields (called by ReceptionistDashboard Update modal)."""
    if not DATABASE_AVAILABLE or not db:
        return jsonify({"success": False, "error": "Database not available"}), 500
    try:
        patient_id = patient_id.strip()
        if not patient_id:
            return jsonify({"success": False, "error": "patient_id is required"}), 400

        patient = db.get_patient_by_patient_id(patient_id)
        if not patient:
            return jsonify({"success": False, "error": f"Patient '{patient_id}' not found"}), 404

        data = request.get_json(silent=True) or {}

        # Only allow safe, user-editable fields
        ALLOWED = {"name", "date_of_birth", "gender", "phone", "email",
                   "address", "national_id", "medical_history", "age",
                   "insurance_type", "insurance_number", "hiv_status"}
        update_fields = {k: v for k, v in data.items() if k in ALLOWED}

        if not update_fields:
            return jsonify({"success": False, "error": "No valid fields to update"}), 400

        # Basic validation
        if "name" in update_fields and not (update_fields["name"] or "").strip():
            return jsonify({"success": False, "error": "Name cannot be empty"}), 400

        ok = db.update_patient(patient_id, update_fields)
        if not ok:
            return jsonify({"success": False, "error": "Update failed or no rows changed"}), 500

        logger.info(f"Patient {patient_id} updated by user {request.user_id}: {list(update_fields.keys())}")
        return jsonify({
            "success":    True,
            "message":    f"Patient {patient_id} updated successfully",
            "patient_id": patient_id,
            "updated_fields": list(update_fields.keys()),
        }), 200
    except Exception as e:
        logger.error(f"update_patient_info error: {e}")
        return jsonify({"success": False, "error": str(e)}), 500


@app.route("/api/patients/today-stats", methods=["GET"])
@require_auth
def get_today_patient_stats():
    if not DATABASE_AVAILABLE or not db:
        return jsonify({"success": True, "stats": {"registered": 0, "checked_in": 0,
                                                    "completed": 0, "pending": 0, "total": 0}}), 200
    try:
        today = datetime.now(KIGALI_TZ).date().isoformat()
        stats = db.get_today_patient_stats(today)
        # Alias checked_in → completed so the ReceptionistDashboard stat cards resolve correctly.
        # The DB counts both 'checked-in' and 'completed' statuses under checked_in; expose both
        # keys so existing consumers (checked_in) and the dashboard (completed) both work.
        stats.setdefault('completed', stats.get('checked_in', 0))
        return jsonify({"success": True, "stats": stats}), 200
    except Exception as e:
        return jsonify({"success": True, "stats": {"registered": 0, "checked_in": 0,
                                                    "completed": 0, "pending": 0, "total": 0}}), 200


@app.route("/api/patients/my-stats", methods=["GET"])
@require_auth
def get_my_assigned_stats():
    if not DATABASE_AVAILABLE or not db:
        return jsonify({"success": True, "stats": {"pending": 0, "finished": 0, "total": 0}}), 200
    try:
        today = datetime.now(KIGALI_TZ).date().isoformat()
        stats = db.get_my_assigned_stats(request.user_id, today)
        return jsonify({"success": True, "stats": stats}), 200
    except Exception as e:
        return jsonify({"success": True, "stats": {"pending": 0, "finished": 0, "total": 0}}), 200


@app.route("/api/patients/my-pending", methods=["GET"])
@require_auth
def get_my_pending_patients():
    if not DATABASE_AVAILABLE or not db:
        return jsonify({"success": True, "patients": []}), 200
    try:
        patients = db.get_my_pending_patients(request.user_id)
        return jsonify({"success": True, "patients": patients}), 200
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 500


@app.route("/api/patients/my-finished", methods=["GET"])
@require_auth
def get_my_finished():
    """Alias for my-finished-today — called by FinishedPatientsModal in DashboardPage."""
    if not DATABASE_AVAILABLE or not db:
        return jsonify({"success": True, "patients": []}), 200
    try:
        patients = db.get_my_finished_today(request.user_id)
        return jsonify({"success": True, "patients": patients}), 200
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 500


@app.route("/api/patients/my-finished-today", methods=["GET"])
@require_auth
def get_my_finished_today():
    if not DATABASE_AVAILABLE or not db:
        return jsonify({"success": True, "patients": []}), 200
    try:
        patients = db.get_my_finished_today(request.user_id)
        return jsonify({"success": True, "patients": patients}), 200
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 500


@app.route("/api/patients/my-monthly", methods=["GET"])
@require_auth
def get_my_monthly():
    if not DATABASE_AVAILABLE or not db:
        return jsonify({"success": True, "patients": []}), 200
    try:
        from_str = (request.args.get("from_date") or "").strip()
        to_str   = (request.args.get("to_date")   or "").strip()
        date_from = None
        date_to   = None
        if from_str:
            try:    date_from = datetime.strptime(from_str, "%Y-%m-%d")
            except: return jsonify({"success": False, "error": "Invalid from_date"}), 400
        if to_str:
            try:    date_to = datetime.strptime(to_str, "%Y-%m-%d") + timedelta(days=1)
            except: return jsonify({"success": False, "error": "Invalid to_date"}), 400
        patients = db.get_my_date_range(request.user_id, date_from, date_to)
        return jsonify({"success": True, "patients": patients}), 200
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 500


# =============================================================================
# MODEL SESSION STATS / PERFORMANCE / RADIOLOGIST / DOCTOR ROUTES  (unchanged)
# =============================================================================

@app.route("/api/model/session-stats", methods=["GET"])
@require_auth
def model_session_stats():
    if not ai_model or not getattr(ai_model, 'is_loaded', False):
        return jsonify({"success": False, "error": "AI model not loaded"}), 503
    stats = ai_model.get_statistics()
    return jsonify({"success": True, "session_stats": {
        "model_name":       stats["model_name"],
        "predictions_made": stats["predictions_made"],
        "tb_positive":      stats["tb_positive_count"],
        "normal":           stats["normal_count"],
        "tb_positive_rate": f"{stats['tb_positive_rate']}%",
        "normal_rate":      f"{stats['normal_rate']}%",
    }}), 200


_net_baseline = {"t": None, "bytes": None}


@app.route("/api/admin/performance", methods=["GET"])
@require_admin
def get_performance_metrics():
    try:
        import psutil
        cpu  = psutil.cpu_percent(interval=0.5)
        mem  = psutil.virtual_memory().percent
        try:    disk = psutil.disk_usage('/').percent
        except: disk = psutil.disk_usage('.').percent
        net_now   = psutil.net_io_counters()
        now       = time.monotonic()
        net_bytes = net_now.bytes_sent + net_now.bytes_recv
        if _net_baseline["t"] is not None:
            elapsed = max(now - _net_baseline["t"], 0.001)
            delta   = net_bytes - _net_baseline["bytes"]
            mbps    = round((delta * 8) / (elapsed * 1_000_000), 3)
        else:
            mbps = 0.0
        _net_baseline["t"]     = now
        _net_baseline["bytes"] = net_bytes
        return jsonify({"success": True, "metrics": {
            "cpu_percent":    round(cpu, 1), "memory_percent": round(mem, 1),
            "disk_percent":   round(disk, 1), "network_mbps": mbps,
        }}), 200
    except ImportError:
        return jsonify({"success": False, "error": "psutil not installed"}), 500
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 500


@app.route("/api/radiologist/patients", methods=["GET"])
@require_auth
def radiologist_patients():
    if not DATABASE_AVAILABLE or not db:
        return jsonify({"success": True, "patients": []}), 200
    try:
        # Returns patients assigned to this radiologist (checks both radiologist_id
        # and assigned_radiologist_id columns). Each patient includes xray_count so
        # the frontend can compute pendingUploadCount = patients where xray_count == 0.
        patients = db.get_all_patients_for_radiologist(radiologist_id=request.user_id)
        return jsonify({"success": True, "patients": patients}), 200
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 500


@app.route("/api/radiologist/doctors", methods=["GET"])
@require_auth
def radiologist_doctors():
    if not DATABASE_AVAILABLE or not db:
        return jsonify({"success": True, "doctors": []}), 200
    try:
        doctors = db.get_doctors_and_nurses()
        return jsonify({"success": True, "doctors": doctors}), 200
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 500


@app.route("/api/radiologist/upload-xray", methods=["POST"])
@require_auth
def radiologist_upload_xray():
    if not DATABASE_AVAILABLE or not db:
        return jsonify({"success": False, "error": "Database unavailable"}), 503
    if 'xray_image' not in request.files:
        return jsonify({"success": False, "error": "No image file provided"}), 400
    file       = request.files['xray_image']
    patient_id = (request.form.get('patient_id') or '').strip()
    if not patient_id:
        return jsonify({"success": False, "error": "patient_id is required"}), 400
    if file.filename == '':
        return jsonify({"success": False, "error": "Empty filename"}), 400
    if not allowed_file(file.filename):
        return jsonify({"success": False, "error": "File type not allowed"}), 400
    try:
        filename = secure_filename(
            f"xray_{patient_id}_{uuid.uuid4().hex[:8]}.{file.filename.rsplit('.', 1)[-1].lower()}"
        )
        filepath = os.path.join(app.config['UPLOAD_FOLDER'], filename)
        file.save(filepath)
        assigned_doctor_id = request.form.get('assigned_doctor_id') or None
        if assigned_doctor_id:
            try: assigned_doctor_id = int(assigned_doctor_id)
            except ValueError: assigned_doctor_id = None
        xray_id = db.insert_xray_assignment(
            patient_id=patient_id, radiologist_id=request.user_id,
            filename=filename, filepath=filepath,
            xray_type=request.form.get('xray_type', 'PA Chest'),
            priority=request.form.get('priority', 'normal'),
            notes=request.form.get('notes', ''),
            assigned_doctor_id=assigned_doctor_id,
        )
        return jsonify({"success": True, "message": "X-ray uploaded successfully",
                        "xray_id": xray_id, "xray_url": f"/uploads/{filename}"}), 201
    except Exception as e:
        logger.error(f"radiologist_upload_xray error: {e}")
        return jsonify({"success": False, "error": str(e)}), 500


@app.route("/api/radiologist/queue", methods=["GET"])
@require_auth
def radiologist_queue():
    if not DATABASE_AVAILABLE or not db:
        return jsonify({"success": True, "queue": [], "stats": {}}), 200
    try:
        queue, stats = db.get_radiologist_queue(request.user_id)
        return jsonify({"success": True, "queue": queue, "stats": stats}), 200
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 500


@app.route("/api/radiologist/today-pending", methods=["GET"])
@require_auth
def radiologist_today_pending():
    """
    Returns patients assigned to this radiologist TODAY who have no X-ray yet.

    Mirrors /api/patients/my-pending (used by DashboardPage PendingPatientsModal)
    but scoped to the radiologist:
      - assigned_radiologist_id = logged-in user
      - updated_at within today (Kigali time)
      - no xray_assignments row yet for this patient+radiologist

    Used by the RadiologistDashboard "Needs X-ray — Today" filter and
    "PENDING X-RAY UPLOAD" stat card.
    """
    if not DATABASE_AVAILABLE or not db:
        return jsonify({"success": True, "patients": []}), 200
    try:
        patients = db.get_today_pending_radiologist_patients(request.user_id)
        return jsonify({"success": True, "patients": patients}), 200
    except Exception as e:
        logger.error(f"radiologist_today_pending error: {e}")
        return jsonify({"success": False, "error": str(e)}), 500


# =============================================================================
# RADIOLOGIST SELF-ASSIGN ROUTES
# Radiologists are assigned to patients by doctors/nurses only (self-assign is disabled)
# by the receptionist.
# =============================================================================

@app.route("/api/users/radiologists", methods=["GET"])
@require_auth
def get_radiologists_list():
    """
    Returns all active radiologists.
    Used by DashboardPage step-3 (Assign Radiologist) and any other component
    that needs to display or select radiologists.
    """
    if not DATABASE_AVAILABLE or not db:
        return jsonify({"success": False, "error": "Database not available"}), 500
    try:
        radiologists = db.get_radiologists()
        return jsonify({"success": True, "radiologists": radiologists, "users": radiologists}), 200
    except Exception as e:
        logger.error(f"get_radiologists_list error: {e}")
        return jsonify({"success": False, "error": str(e)}), 500


@app.route("/api/radiologist/available-patients", methods=["GET"])
@require_auth
def radiologist_available_patients():
    """Disabled: radiologists are assigned by doctors/nurses only."""
    return jsonify({
        "success": False,
        "error": "Self-assignment is not allowed. Patients are assigned to radiologists by doctors or nurses.",
    }), 403


@app.route("/api/radiologist/self-assign", methods=["POST"])
@require_auth
def radiologist_self_assign():
    """Disabled: radiologists are assigned by doctors/nurses only."""
    return jsonify({
        "success": False,
        "error": "Self-assignment is not allowed. Patients are assigned to radiologists by doctors or nurses.",
    }), 403


@app.route("/api/radiologist/xray/<int:xray_id>", methods=["DELETE"])
@require_auth
def radiologist_delete_xray(xray_id):
    if not DATABASE_AVAILABLE or not db:
        return jsonify({"success": False, "error": "Database unavailable"}), 503
    try:
        deleted = db.delete_xray_assignment(xray_id, request.user_id)
        if not deleted:
            return jsonify({"success": False, "error": "Not found or not authorised"}), 404
        return jsonify({"success": True, "message": "Deleted"}), 200
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 500


@app.route("/api/doctor/patient-xrays/<patient_id>", methods=["GET"])
@require_auth
def doctor_patient_xrays(patient_id):
    if not DATABASE_AVAILABLE or not db:
        return jsonify({"success": True, "xrays": []}), 200
    try:
        xrays = db.get_xrays_for_patient(patient_id, doctor_id=request.user_id)
        return jsonify({"success": True, "xrays": xrays}), 200
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 500


@app.route("/api/doctor/xray-inbox", methods=["GET"])
@require_auth
def doctor_xray_inbox():
    if not DATABASE_AVAILABLE or not db:
        return jsonify({"success": True, "inbox": []}), 200
    try:
        inbox = db.get_xray_inbox_for_doctor(request.user_id)
        return jsonify({"success": True, "inbox": inbox}), 200
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 500


@app.route("/api/doctor/pending-xrays-count", methods=["GET"])
@require_auth
def doctor_pending_xrays_count():
    """Return the number of pending (unanalyzed) X-rays assigned to this doctor."""
    if not DATABASE_AVAILABLE or not db:
        return jsonify({"success": True, "count": 0}), 200
    try:
        inbox = db.get_xray_inbox_for_doctor(request.user_id)
        count = sum(
            1 for x in inbox
            if x.get("status") not in ("analyzed", "completed")
        )
        return jsonify({"success": True, "count": count}), 200
    except Exception as e:
        logger.error(f"  doctor_pending_xrays_count error: {e}")
        return jsonify({"success": False, "error": str(e)}), 500


@app.route("/api/notifications/xray-ready", methods=["GET"])
@require_auth
def notifications_xray_ready():
    """
    Return the FULL current list of X-rays with status='uploaded' assigned to
    the logged-in doctor/nurse. Always returns the complete live snapshot so
    the frontend can replace its local list — ensuring analyzed X-rays vanish
    from the bell the moment their status changes to 'analyzed'.
    Response: { success, notifications: [...], count }
    """
    if not DATABASE_AVAILABLE or not db:
        return jsonify({"success": True, "notifications": [], "count": 0}), 200
    try:
        doctor_id = request.user_id

        sql = """
            SELECT
                xa.id              AS xray_id,
                xa.patient_id,
                xa.priority,
                xa.xray_type,
                xa.uploaded_at,
                xa.status,
                xa.notes,
                p.name             AS patient_name
            FROM xray_assignments xa
            LEFT JOIN patients p ON p.patient_id = xa.patient_id
            WHERE (xa.assigned_doctor_id = %s OR xa.assigned_doctor_id IS NULL)
              AND xa.status = 'uploaded'
            ORDER BY xa.uploaded_at DESC
            LIMIT 50
        """

        rows = db._execute(sql, [doctor_id]) or []
        notifications = []
        for r in rows:
            d = dict(r)
            uploaded_at = d.get("uploaded_at")
            notifications.append({
                "xray_id":      d.get("xray_id"),
                "patient_id":   d.get("patient_id"),
                "patient_name": d.get("patient_name") or d.get("patient_id") or "Unknown",
                "priority":     d.get("priority") or "normal",
                "xray_type":    d.get("xray_type") or "Chest X-Ray",
                "uploaded_at":  uploaded_at.isoformat() if hasattr(uploaded_at, "isoformat") else str(uploaded_at or ""),
                "notes":        d.get("notes") or "",
                "status":       d.get("status") or "uploaded",
            })

        return jsonify({
            "success":       True,
            "notifications": notifications,
            "count":         len(notifications),
        }), 200

    except Exception as e:
        logger.error(f"notifications_xray_ready error: {e}")
        return jsonify({"success": False, "error": str(e)}), 500


@app.route("/api/report/send-email", methods=["POST"])
@require_auth
def send_report_email():
    data = request.get_json(force=True) or {}
    to             = (data.get('to') or '').strip()
    report_id      = data.get('report_id', 'N/A')
    patient_id     = data.get('patient_id', 'N/A')
    patient_name   = data.get('patient_name', 'N/A')
    patient_age    = data.get('patient_age', '')
    patient_gender = data.get('patient_gender', '')
    insurance_type = (data.get('insurance_type') or '').lower()
    insurance_num  = data.get('insurance_number', '')
    condition      = data.get('condition', 'N/A')
    confidence     = data.get('confidence', 'N/A')
    risk_pct       = data.get('risk_percentage', 'N/A')
    triage         = data.get('triage_level', 'N/A')
    recommendation = data.get('recommendation', '')
    analyzed_by    = data.get('analyzed_by', 'Medical Staff')
    analyzed_role  = data.get('analyzed_by_role', '')
    analysis_date  = data.get('analysis_date',
                               datetime.now(KIGALI_TZ).strftime('%d %B %Y %H:%M'))
    if not to or '@' not in to:
        return jsonify({'success': False, 'error': 'Valid recipient email is required'}), 400
    is_tb        = 'positive' in (condition or '').lower()
    status_color = '#ef4444' if is_tb else '#10b981'
    triage_color = {'critical':'#ef4444','high':'#f97316','medium':'#f59e0b',
                    'low':'#10b981','normal':'#10b981'}.get((triage or '').lower(),'#6b7280')
    ins_map = {'rama':'RAMA','mmi':'MMI','rssb':'RSSB',
               'mutuelle':'Mutuelle de Sant\u00e9','private':'Private Insurance'}
    insurance_label = ''
    if insurance_type and insurance_type != 'none':
        insurance_label = ins_map.get(insurance_type, insurance_type.upper())
        if insurance_num:
            insurance_label += ' \u2014 ' + insurance_num
    elif insurance_type == 'none':
        insurance_label = 'No Insurance (Out of Pocket)'
    def _r(lbl, val, mono=False):
        vs = 'font-family:monospace;font-size:13px' if mono else 'font-size:14px'
        return ('<tr>'
                '<td style="padding:8px 16px 8px 0;color:#64748b;font-size:13px;white-space:nowrap;vertical-align:top">'
                + lbl + '</td>'
                '<td style="padding:8px 0;color:#0f172a;' + vs + ';font-weight:600">' + str(val) + '</td>'
                '</tr>')
    rows  = _r('Patient Name', patient_name)
    rows += _r('Patient ID', patient_id, True)
    if patient_age:
        rows += _r('Age', str(patient_age) + ' years')
    if patient_gender:
        rows += _r('Gender', patient_gender.capitalize())
    if insurance_label:
        rows += _r('Medical Insurance', insurance_label)
    rows += _r('Analysis Date', analysis_date)
    by_lbl = (analyzed_by + ' (' + analyzed_role.capitalize() + ')') if analyzed_role else analyzed_by
    rows += _r('Analyzed By', by_lbl)
    rec = ''
    if recommendation:
        rec = ('<tr><td colspan="2" style="padding-top:8px">'
               '<div style="background:#f8fafc;border-left:4px solid ' + triage_color + ';'
               'padding:14px 16px;border-radius:0 8px 8px 0">'
               '<p style="margin:0 0 4px;font-size:11px;font-weight:700;text-transform:uppercase;'
               'letter-spacing:.08em;color:' + triage_color + '">Recommendation</p>'
               '<p style="margin:0;font-size:14px;color:#374151;line-height:1.65">' + recommendation + '</p>'
               '</div></td></tr>')
    sc18 = status_color + '18'
    sc40 = status_color + '40'
    yr   = str(datetime.now(KIGALI_TZ).year)
    html = (
        '<!DOCTYPE html><html><head><meta charset="utf-8">'
        '<meta name="viewport" content="width=device-width,initial-scale=1"></head>'
        '<body style="margin:0;padding:0;background:#f1f5f9;font-family:Segoe UI,Arial,sans-serif">'
        '<table width="100%" cellpadding="0" cellspacing="0">'
        '<tr><td align="center" style="padding:40px 16px">'
        '<table width="600" cellpadding="0" cellspacing="0" style="background:#fff;border-radius:16px;'
        'box-shadow:0 2px 20px rgba(0,0,0,.09);overflow:hidden;max-width:100%">'
        '<tr><td style="background:linear-gradient(135deg,#0f1a2e,#0a2444);padding:32px 40px;text-align:center">'
        '<p style="margin:0 0 4px;font-size:24px;font-weight:800;color:#fff">' + _HOSPITAL_NAME + '</p>'
        '<p style="margin:0;font-size:12px;color:#38bdf8;letter-spacing:.12em;text-transform:uppercase">TB Analysis Report</p>'
        '</td></tr>'
        '<tr><td style="background:#0ea5e9;padding:10px 40px;text-align:center">'
        '<p style="margin:0;font-size:12px;color:rgba(255,255,255,.85)">'
        'Report Code: <strong style="font-family:monospace;color:#fff">' + report_id + '</strong>'
        '</p></td></tr>'
        '<tr><td style="padding:32px 40px 0;text-align:center">'
        '<div style="display:inline-block;background:' + sc18 + ';border:2px solid ' + sc40 + ';'
        'border-radius:50px;padding:10px 28px">'
        '<span style="font-size:18px;font-weight:800;color:' + status_color + '">' + str(condition) + '</span>'
        '</div>'
        '<p style="margin:10px 0 0;font-size:13px;color:#64748b">'
        'Confidence: <strong>' + str(confidence) + '%</strong> &nbsp;|&nbsp; '
        'Risk: <strong style="color:' + status_color + '">' + str(risk_pct) + '%</strong> &nbsp;|&nbsp; '
        'Triage: <strong style="color:' + triage_color + '">' + str(triage) + '</strong>'
        '</p></td></tr>'
        '<tr><td style="padding:28px 40px 0">'
        '<p style="margin:0 0 14px;font-size:11px;font-weight:700;text-transform:uppercase;'
        'letter-spacing:.1em;color:#94a3b8;border-bottom:1px solid #e2e8f0;padding-bottom:8px">'
        'Patient Information</p>'
        '<table width="100%" cellpadding="0" cellspacing="0">'
        + rows + rec +
        '</table></td></tr>'
        '<tr><td style="padding:24px 40px 32px">'
        '<div style="background:#fef9ec;border:1px solid #fde68a;border-radius:10px;padding:14px 16px">'
        '<p style="margin:0;font-size:12px;color:#92400e;line-height:1.6">'
        '<strong>&#9888; Medical Disclaimer:</strong> '
        'This report is AI-assisted and supports clinical decision-making only. '
        'It does not replace the judgment of a qualified medical professional. '
        'Please consult your physician for diagnosis and treatment.'
        '</p></div></td></tr>'
        '<tr><td style="background:#f8fafc;border-top:1px solid #e2e8f0;padding:18px 40px;text-align:center">'
        '<p style="margin:0;font-size:12px;color:#94a3b8">'
        '&copy; ' + yr + ' ' + _HOSPITAL_NAME + ' &middot; Southern Province, Rwanda'
        '</p></td></tr>'
        '</table></td></tr></table></body></html>'
    )
    result = send_email(
        to=to,
        subject='[' + _HOSPITAL_NAME + '] TB Report ' + report_id + ' - ' + patient_name,
        html_body=html,
    )
    if result is True:
        logger.info('Report %s emailed to %s', report_id, to)
        return jsonify({'success': True, 'message': 'Report sent to ' + to}), 200
    error_msg = result if isinstance(result, str) else 'Failed to send email. Check server credentials.'
    return jsonify({'success': False, 'error': error_msg}), 500



@app.route("/api/doctor/analyze-xray/<int:xray_id>", methods=["POST"])
@require_auth
def doctor_analyze_xray(xray_id):
    if not ai_model or not getattr(ai_model, 'is_loaded', False):
        return jsonify({"success": False, "error": "AI model not available"}), 503
    if not DATABASE_AVAILABLE or not db:
        return jsonify({"success": False, "error": "Database unavailable"}), 503
    try:
        # Read optional fields sent by the frontend
        req_body       = request.get_json(silent=True) or {}
        clinical_notes = (req_body.get('clinical_notes') or '').strip()
        req_patient_name = (req_body.get('patient_name') or '').strip()

        assignment = db.get_xray_assignment_by_id(xray_id)
        if not assignment:
            return jsonify({"success": False, "error": "X-ray assignment not found"}), 404
        image_path = assignment.get('xray_path')
        if not image_path or not os.path.exists(image_path):
            return jsonify({"success": False, "error": "Image file not found on server"}), 404
        result = ai_model.predict(image_path)
        result = _sanitize_for_json(result)
        if result.get('error') is True and result.get('error_type') in _IMAGE_REJECTION_TYPES:
            error_type        = result['error_type']
            is_invalid        = error_type == 'invalid_image'
            display_message   = result.get('display_message', 'Invalid Image')
            detected_modality = result.get('detected_modality', 'Unknown')
            display_subtitle  = result.get('display_subtitle',
                f'Detected modality: {detected_modality}. Only chest X-rays accepted.'
                if is_invalid else 'Image not TB-relevant.')
            logger.warning(
                f"Image rejected for xray_id={xray_id} "
                f"({error_type}): {detected_modality}"
            )
            return jsonify({
                "success":           False,
                "error_type":        error_type,
                "display_message":   display_message,
                "display_subtitle":  display_subtitle,
                "detected_modality": detected_modality,
                "error":             result.get('error_message', 'Image rejected'),
                "recommendation":    result.get('recommended_action',
                    'Please ensure the uploaded file is a standard PA or AP chest X-ray.'),
            }), 200
        analysis_id_str = generate_id('analysis_')
        try:    pt_float = float(str(result.get('processing_time', 0)).replace('s', '').strip())
        except: pt_float = 0.0
        xray_patient_id_str = (assignment.get('patient_id') or '').strip() or None
        xray_patient_db_id  = None
        if xray_patient_id_str:
            try:
                pt_row = db.get_patient_by_patient_id(xray_patient_id_str)
                if pt_row:
                    xray_patient_db_id = pt_row.get('id')
            except Exception:
                pass
        _xconf      = result.get('confidence', 0)
        _xpred      = result.get('prediction') or result.get('condition', 'Unknown')
        _xtb_prob   = result.get('tb_probability',
                      round(_xconf, 6) if 'TB Positive' in _xpred else round(1 - _xconf, 6))
        _xnorm_prob = result.get('normal_probability',
                      round(_xconf, 6) if 'TB Negative' in _xpred else round(1 - _xconf, 6))
        _xrisk      = calculate_risk_score(result)
        saved = db.create_analysis(
            analysis_id=analysis_id_str, patient_id=xray_patient_db_id,
            patient_id_str=xray_patient_id_str, user_id=request.user_id,
            image_filename=assignment.get('xray_filename', ''),
            image_path=assignment.get('xray_path', assignment.get('xray_filename', '')),
            prediction=_xpred,
            confidence=round(_xconf * 100, 4),
            tb_probability=_xtb_prob,
            normal_probability=_xnorm_prob,
            triage_level=determine_triage_level(result),
            recommendation=generate_recommendation(result),
            processing_time=pt_float,
            risk_score=str(_xrisk),
            notes=clinical_notes,
        )

        if not saved:
            logger.error(f"  db.create_analysis() returned None for xray_id={xray_id} — DB save failed!")
        else:
            logger.info(f"✅ Xray analysis stored in DB: {analysis_id_str} | patient={xray_patient_id_str} | result={_xpred} | confidence={_xconf:.4f}")
        analysis_numeric_id = saved.get('id') if saved else None
        db.mark_xray_analyzed(xray_id, analysis_numeric_id)

        # ── save analysis_metadata 
        if saved and saved.get('id'):
            try:
                db.save_analysis_metadata(saved['id'], {
                    'tb_probability':     _xtb_prob,
                    'normal_probability': _xnorm_prob,
                    'risk_score':         _xrisk,
                    'triage_level':       determine_triage_level(result),
                    'xray_id':            xray_id,
                    'xray_filename':      assignment.get('xray_filename', ''),
                    'processing_time_s':  pt_float,
                    'source':             'radiologist_xray',
                })
            except Exception as _me:
                logger.warning(f'  save_analysis_metadata (xray): {_me}')

        # ── update system_settings counters
        try:
            _xstats = db.get_statistics()
            db.update_setting('total_analyses',    _xstats.get('total_analyses', 0), updated_by=request.user_id)
            db.update_setting('tb_positive_count', _xstats.get('tb_positive', 0),    updated_by=request.user_id)
            db.update_setting('normal_count',      _xstats.get('normal', 0),         updated_by=request.user_id)
            db.update_setting('last_analysis_at',  datetime.now(KIGALI_TZ).isoformat(),    updated_by=request.user_id)
        except Exception as _se:
            logger.warning(f'  update_setting (xray): {_se}')

        if xray_patient_id_str:
            try: db.update_patient(xray_patient_id_str, {'status': 'completed', 'last_visit': datetime.now(KIGALI_TZ)})
            except Exception: pass
        triage_level   = determine_triage_level(result)
        recommendation = generate_recommendation(result)
        additional     = result.get('findings', 'No additional findings.')
        return jsonify({"success": True, "message": "AI analysis completed", "result": {
            **result, "analysis_id": analysis_id_str,
            "condition": _xpred,
            "confidence": round(_xconf * 100, 4), "confidence_percent": f"{_xconf * 100:.1f}%",
            "tb_probability": _xtb_prob,
            "normal_probability": _xnorm_prob,
            "triage_level": triage_level, "recommendation": recommendation,
            "risk_score": _xrisk, "additional_findings": additional,
        }}), 200
    except Exception as e:
        logger.error(f"doctor_analyze_xray error: {e}")
        return jsonify({"success": False, "error": str(e)}), 500


# =============================================================================
# HEALTH CHECK / UPLOADS / STATIC FILES / ERROR HANDLERS
# =============================================================================



@app.route("/api/radiologist/debug-pending", methods=["GET"])
@require_auth
def radiologist_debug_pending():
    """
    TEMPORARY DEBUG ENDPOINT — remove after diagnosis.
    Returns raw DB state for the today-pending query so you can see exactly why
    patients are or aren't appearing.
    """
    from datetime import datetime, timedelta, timezone
    KIGALI_TZ = timezone(timedelta(hours=2))

    if not DATABASE_AVAILABLE or not db:
        return jsonify({"error": "DB unavailable"}), 500
    try:
        uid = request.user_id
        kigali_now = datetime.now(KIGALI_TZ)
        kigali_today = kigali_now.strftime('%Y-%m-%d')
        day_start_naive = kigali_now.replace(hour=0, minute=0, second=0, microsecond=0).replace(tzinfo=None)
        day_end_naive   = day_start_naive + timedelta(days=1)

        # 1. All patients assigned to this radiologist (no date filter)
        all_assigned = db._execute(
            "SELECT patient_id, name, status, updated_at, assigned_radiologist_id "
            "FROM patients WHERE assigned_radiologist_id = %s "
            "ORDER BY updated_at DESC LIMIT 20",
            (uid,))

        # 2. Patients with updated_at today
        today_assigned = db._execute(
            "SELECT patient_id, name, status, updated_at, assigned_radiologist_id "
            "FROM patients WHERE assigned_radiologist_id = %s "
            "AND updated_at >= %s AND updated_at < %s",
            (uid, day_start_naive, day_end_naive))

        # 3. Xray counts for this radiologist
        xray_counts = db._execute(
            "SELECT patient_id, COUNT(*) as cnt FROM xray_assignments "
            "WHERE radiologist_id = %s GROUP BY patient_id",
            (uid,))

        # 4. What the actual today-pending query returns
        pending = db.get_today_pending_radiologist_patients(uid)

        return jsonify({
            "debug_info": {
                "radiologist_user_id": uid,
                "user_id_type": str(type(uid).__name__),
                "kigali_now": kigali_now.isoformat(),
                "kigali_today": kigali_today,
                "day_start_naive": str(day_start_naive),
                "day_end_naive": str(day_end_naive),
            },
            "all_assigned_to_radiologist": [
                {k: (v.isoformat() if hasattr(v, 'isoformat') else v)
                 for k, v in row.items()}
                for row in (all_assigned or [])
            ],
            "assigned_today_by_updated_at": [
                {k: (v.isoformat() if hasattr(v, 'isoformat') else v)
                 for k, v in row.items()}
                for row in (today_assigned or [])
            ],
            "xray_counts_for_radiologist": [dict(r) for r in (xray_counts or [])],
            "today_pending_result": pending,
            "today_pending_count": len(pending),
        }), 200
    except Exception as e:
        import traceback
        return jsonify({"error": str(e), "traceback": traceback.format_exc()}), 500

@app.route("/api/health", methods=["GET"])
def health_check():
    model_loaded = ai_model and getattr(ai_model, 'is_loaded', False)
    chat_ready   = bool(os.environ.get('OPENROUTER_API_KEY', '').strip())
    return jsonify({
        "status":          "healthy" if model_loaded else "degraded",
        "database":        "connected" if (DATABASE_AVAILABLE and db) else "unavailable",
        "ai_model":        "loaded" if model_loaded else "not loaded",
        "model_name":      ai_model.model_name if model_loaded else "N/A",
        "chat":            f"available (OpenRouter/{OPENROUTER_MODEL})" if chat_ready else "not configured",
        "chat_provider":   f"OpenRouter — {OPENROUTER_MODEL}",
        "tb_knowledge_base": "loaded" if TB_KNOWLEDGE_AVAILABLE else "not loaded",
        "xray_validation": "enabled",
        "timestamp":       datetime.now().isoformat()
    }), 200 if model_loaded else 503


@app.route("/uploads/<path:filename>")
def serve_upload(filename):
    from flask import make_response
    resp = make_response(send_from_directory(app.config['UPLOAD_FOLDER'], filename))
    resp.headers['Access-Control-Allow-Origin']  = '*'
    resp.headers['Access-Control-Allow-Methods'] = 'GET, OPTIONS'
    resp.headers['Access-Control-Allow-Headers'] = 'Content-Type, Authorization'
    resp.headers['Cross-Origin-Resource-Policy'] = 'cross-origin'
    return resp


@app.route("/profile/<path:filename>")
def serve_profile_picture(filename):
    """Serve user profile pictures from frontend/public/profile/ at /profile/<file>."""
    from flask import make_response
    resp = make_response(send_from_directory(PROFILE_DIR, filename))
    resp.headers['Access-Control-Allow-Origin']  = '*'
    resp.headers['Access-Control-Allow-Methods'] = 'GET, OPTIONS'
    resp.headers['Access-Control-Allow-Headers'] = 'Content-Type, Authorization'
    resp.headers['Cross-Origin-Resource-Policy'] = 'cross-origin'
    resp.headers['Cache-Control']                = 'public, max-age=31536000'
    return resp


@app.route("/", defaults={"path": ""})
@app.route("/<path:path>")
def serve_frontend(path):
    if path and os.path.exists(os.path.join(FRONTEND_DIR, path)):
        return send_from_directory(FRONTEND_DIR, path)
    return send_from_directory(FRONTEND_DIR, "index.html")


@app.errorhandler(404)
def not_found(error):
    return jsonify({"success": False, "error": "Resource not found"}), 404

@app.errorhandler(500)
def internal_error(error):
    return jsonify({"success": False, "error": "Internal server error"}), 500


# =============================================================================
# MAIN
# =============================================================================

if __name__ == '__main__':
    import sys
    if os.environ.get('WERKZEUG_RUN_MAIN') == 'true':
        if not initialize_app():
            sys.exit(1)
    app.run(host='0.0.0.0', port=5000, debug=True, use_reloader=True)