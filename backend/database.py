"""
Database Module for AI Medical Image Analysis System
MySQL integration — drop-in replacement for the MongoDB version.

Install driver:  pip install mysql-connector-python

Set environment variables (or edit DatabaseConfig defaults):
    MYSQL_HOST, MYSQL_PORT, MYSQL_USER, MYSQL_PASSWORD, MYSQL_DATABASE
"""

import logging
import random
from datetime import datetime, timedelta, timezone

# Kigali timezone — UTC+2 (Central Africa Time, no DST)
KIGALI_TZ = timezone(timedelta(hours=2))
from typing import Optional, List, Dict, Any
import json
import os

logger = logging.getLogger(__name__)

try:
    import mysql.connector
    from mysql.connector import pooling
    MYSQL_AVAILABLE = True
except ImportError:
    MYSQL_AVAILABLE = False
    logger.warning("mysql-connector-python not installed. Run: pip install mysql-connector-python")


# ── CONFIG ────────────────────────────────────────────────────────────────────

class DatabaseConfig:
    HOST      = os.environ.get('MYSQL_HOST',     'localhost')
    PORT      = int(os.environ.get('MYSQL_PORT', 3306))
    USER      = os.environ.get('MYSQL_USER',     'root')
    PASSWORD  = os.environ.get('MYSQL_PASSWORD', '')
    DATABASE  = os.environ.get('MYSQL_DATABASE', 'medical_analysis')
    # Raised from 5 → 20.  Two radiologist endpoints were N+1 query loops that
    # each grabbed a connection per row; the old pool of 5 exhausted instantly.
    # Set MYSQL_POOL_SIZE in your .env to override (max 32 for mysql-connector).
    POOL_SIZE = int(os.environ.get('MYSQL_POOL_SIZE', 20))


# ── DATABASE MANAGER ─────────────────────────────────────────────────────────

class DatabaseManager:
    def __init__(self, config: DatabaseConfig = None):
        self.config = config or DatabaseConfig()
        self._pool  = None
        self._initialized = False

    # ── CONNECTION ────────────────────────────────────────────────────────────

    def initialize(self):
        if not MYSQL_AVAILABLE:
            raise ImportError(
                "mysql-connector-python is required. Run: pip install mysql-connector-python")
        try:
            self._pool = mysql.connector.pooling.MySQLConnectionPool(
                pool_name="medical_pool",
                pool_size=self.config.POOL_SIZE,
                pool_reset_session=False,   # skip SET SESSION overhead on each checkout
                host=self.config.HOST,
                port=self.config.PORT,
                user=self.config.USER,
                password=self.config.PASSWORD,
                database=self.config.DATABASE,
                autocommit=True,
                charset='utf8mb4',
                collation='utf8mb4_unicode_ci',
            )
            # Verify connection
            conn = self._pool.get_connection()
            conn.close()
            self._initialized = True
            logger.info(f"✅ MySQL connected: {self.config.DATABASE} (pool_size={self.config.POOL_SIZE})")
            return True
        except Exception as e:
            logger.error(f" MySQL connection failed: {e}")
            raise

    def _conn(self):
        """Return a pooled connection, auto-initializing if needed.

        Retries up to 3 times with a short back-off when the pool is momentarily
        exhausted, which prevents a single busy burst from crashing the request.
        """
        if not self._initialized:
            self.initialize()
        import time as _time
        last_err = None
        for attempt in range(3):
            try:
                return self._pool.get_connection()
            except mysql.connector.errors.PoolError as e:
                last_err = e
                if attempt < 2:
                    _time.sleep(0.15 * (attempt + 1))   # 150 ms, 300 ms
        raise last_err

    _WRITE_FETCHES = {'lastrowid', 'rowcount', 'none'}

    def _execute(self, sql, params=None, fetch='all'):
        """
        Run *sql* with *params* and return results.

        fetch values
        ------------
        'all'       → list[dict]
        'one'       → dict | None
        'none'      → None   (DDL / DML with no return value — auto-commits)
        'lastrowid' → int    (INSERT auto-increment id — auto-commits)
        'rowcount'  → int    (rows affected — auto-commits)

        Notes
        -----
        * params is only forwarded when non-empty so DDL (CREATE TABLE etc.)
          is never called with an empty tuple (mysql-connector ProgrammingError).
        * Write operations always call conn.commit() explicitly.
          MySQLConnectionPool does not reliably propagate autocommit=True to
          every pooled connection, so without an explicit commit the write is
          silently rolled back when the connection returns to the pool.
        """
        conn = self._conn()
        cur  = conn.cursor(dictionary=True)
        try:
            if params:
                cur.execute(sql, params)
            else:
                cur.execute(sql)

            if fetch == 'all':
                result = cur.fetchall()
            elif fetch == 'one':
                result = cur.fetchone()
            elif fetch == 'lastrowid':
                result = cur.lastrowid
            elif fetch == 'rowcount':
                result = cur.rowcount
            else:
                result = None

            if fetch in self._WRITE_FETCHES:
                conn.commit()

            return result

        except Exception:
            if fetch in self._WRITE_FETCHES:
                try:
                    conn.rollback()
                except Exception:
                    pass
            raise

        finally:
            cur.close()
            conn.close()

    def _executemany(self, sql, params_list):
        conn = self._conn()
        cur  = conn.cursor()
        try:
            cur.executemany(sql, params_list)
            conn.commit()
            return cur.rowcount
        except Exception:
            try:
                conn.rollback()
            except Exception:
                pass
            raise
        finally:
            cur.close()
            conn.close()

    def close(self):
        # Pool handles its own lifecycle; nothing required here.
        pass

    # DDL 

    def create_tables(self):
        """Create all required tables and indexes if they don't exist."""
        if not self._initialized:
            raise RuntimeError("Database not initialized")

        ddl_list = [
            # ── users ──────────────────────────────────────────────────────
            """
            CREATE TABLE IF NOT EXISTS users (
                id              INT AUTO_INCREMENT PRIMARY KEY,
                email           VARCHAR(255)  NOT NULL UNIQUE,
                password_hash   TEXT          NOT NULL,
                name            VARCHAR(255)  NOT NULL,
                role            VARCHAR(50)   NOT NULL DEFAULT 'doctor',
                department      VARCHAR(100),
                phone           VARCHAR(50)   DEFAULT '',
                bio             TEXT,
                avatar          VARCHAR(500)  DEFAULT '',
                is_active       TINYINT(1)    NOT NULL DEFAULT 0,
                approval_status VARCHAR(50)   NOT NULL DEFAULT 'pending',
                email_verified  TINYINT(1)    NOT NULL DEFAULT 0,
                created_at      DATETIME      NOT NULL,
                updated_at      DATETIME      NOT NULL,
                last_login          DATETIME,
                profile_completed   TINYINT(1)    NOT NULL DEFAULT 0,
                agreed_terms        TINYINT(1)    NOT NULL DEFAULT 0,
                INDEX idx_users_role (role)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
            """,
            # ── patients ───────────────────────────────────────────────────
            """
            CREATE TABLE IF NOT EXISTS patients (
                id               INT AUTO_INCREMENT PRIMARY KEY,
                patient_id       VARCHAR(100)  NOT NULL UNIQUE,
                name             VARCHAR(255)  NOT NULL,
                date_of_birth    VARCHAR(50),
                age              INT,
                gender           VARCHAR(20),
                phone            VARCHAR(50),
                email            VARCHAR(255),
                address          TEXT,
                national_id      VARCHAR(100),
                medical_history  TEXT,
                risk_factors     TEXT,
                hiv_status       VARCHAR(50)   DEFAULT 'Unknown',
                insurance_type   VARCHAR(50)   DEFAULT '',
                insurance_number VARCHAR(100)  DEFAULT '',
                registered_by    INT,
                registered_at    DATETIME,
                status           VARCHAR(50)   DEFAULT 'registered',
                created_by       INT,
                assigned_to_id              INT,
                assigned_to_name            VARCHAR(255),
                assigned_to_role            VARCHAR(50),
                assigned_radiologist_id     INT,
                assigned_radiologist_name   VARCHAR(255),
                created_at                  DATETIME,
                updated_at                  DATETIME,
                last_visit                  DATETIME,
                INDEX idx_patients_national_id (national_id),
                INDEX idx_patients_name        (name)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
            """,
            # ── analyses ───────────────────────────────────────────────────
            """
            CREATE TABLE IF NOT EXISTS analyses (
                id                 INT AUTO_INCREMENT PRIMARY KEY,
                analysis_id        VARCHAR(100)  NOT NULL UNIQUE,
                patient_id         INT,
                patient_id_str     VARCHAR(100),
                user_id            INT,
                image_filename     VARCHAR(255),
                image_path         TEXT,
                prediction         VARCHAR(100),
                confidence         FLOAT,
                tb_probability     FLOAT,
                normal_probability FLOAT,
                processing_time    FLOAT,
                notes              TEXT,
                status             VARCHAR(50)   DEFAULT 'completed',
                created_at         DATETIME,
                triage_level       VARCHAR(50)   DEFAULT 'Unknown',
                recommendation     TEXT,
                risk_score         VARCHAR(50)   DEFAULT 'N/A',
                INDEX idx_analyses_patient_id     (patient_id),
                INDEX idx_analyses_patient_id_str (patient_id_str),
                INDEX idx_analyses_user_id        (user_id),
                INDEX idx_analyses_status         (status),
                INDEX idx_analyses_created_at     (created_at)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
            """,
            # ── password_reset_tokens ──────────────────────────────────────
            """
            CREATE TABLE IF NOT EXISTS password_reset_tokens (
                id         INT AUTO_INCREMENT PRIMARY KEY,
                user_id    INT          NOT NULL,
                token      VARCHAR(20)  NOT NULL UNIQUE,
                expires_at DATETIME     NOT NULL,
                used       TINYINT(1)   NOT NULL DEFAULT 0,
                created_at DATETIME     NOT NULL,
                INDEX idx_prt_user_id (user_id)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
            """,
            # ── xray_assignments ───────────────────────────────────────────
            """
            CREATE TABLE IF NOT EXISTS xray_assignments (
                id                 INT AUTO_INCREMENT PRIMARY KEY,
                patient_id         VARCHAR(100),
                radiologist_id     INT,
                assigned_doctor_id INT,
                xray_filename      VARCHAR(255),
                xray_path          TEXT,
                xray_type          VARCHAR(50),
                priority           VARCHAR(50),
                notes              TEXT,
                status             VARCHAR(50)  DEFAULT 'uploaded',
                analysis_id        INT,
                uploaded_at        DATETIME,
                analyzed_at        DATETIME,
                INDEX idx_xa_radiologist_id     (radiologist_id),
                INDEX idx_xa_assigned_doctor_id (assigned_doctor_id),
                INDEX idx_xa_patient_id         (patient_id),
                INDEX idx_xa_status             (status)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
            """,
            # ── system_settings ────────────────────────────────────────────
            """
            CREATE TABLE IF NOT EXISTS system_settings (
                id            INT AUTO_INCREMENT PRIMARY KEY,
                setting_key   VARCHAR(100)  NOT NULL UNIQUE,
                setting_value TEXT,
                setting_type  VARCHAR(50)   DEFAULT 'string',
                updated_at    DATETIME,
                updated_by    INT
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
            """,
            # ── analysis_metadata ──────────────────────────────────────────
            """
            CREATE TABLE IF NOT EXISTS analysis_metadata (
                id             INT AUTO_INCREMENT PRIMARY KEY,
                analysis_id    INT           NOT NULL,
                metadata_key   VARCHAR(255)  NOT NULL,
                metadata_value TEXT,
                created_at     DATETIME,
                INDEX idx_am_analysis_id (analysis_id)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
            """,
            # ── audit_logs ─────────────────────────────────────────────────
            """
            CREATE TABLE IF NOT EXISTS audit_logs (
                id          INT AUTO_INCREMENT PRIMARY KEY,
                user_id     INT,
                action      VARCHAR(255),
                entity_type VARCHAR(100),
                entity_id   VARCHAR(100),
                details     TEXT,
                ip_address  VARCHAR(50),
                user_agent  TEXT,
                created_at  DATETIME,
                INDEX idx_al_user_id    (user_id),
                INDEX idx_al_created_at (created_at)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
            """,
        ]

        for ddl in ddl_list:
            self._execute(ddl, fetch='none')
        logger.info("✅ MySQL tables created/verified")
        self._ensure_columns()
        return True

    def _ensure_columns(self):
        """
        Add any columns that exist in the current schema but may be missing
        from tables created by an earlier version of this code.
        CREATE TABLE IF NOT EXISTS never alters existing tables, so columns
        added in later migrations must be patched here at startup.
        Safe and idempotent — skips columns that already exist.
        """
        required = {
            'analyses': [
                ("triage_level",       "VARCHAR(50)  DEFAULT 'Unknown'"),
                ("recommendation",     "TEXT"),
                ("risk_score",         "VARCHAR(50)  DEFAULT 'N/A'"),
                ("tb_probability",     "FLOAT"),
                ("normal_probability", "FLOAT"),
                ("processing_time",    "FLOAT"),
                ("patient_id_str",     "VARCHAR(100)"),
            ],
            'users': [
                ("approval_status",   "VARCHAR(50) NOT NULL DEFAULT 'pending'"),
                ("last_login",        "DATETIME"),
                ("phone",             "VARCHAR(50) DEFAULT ''"),
                ("profile_completed", "TINYINT(1) NOT NULL DEFAULT 0"),
                ("agreed_terms",      "TINYINT(1) NOT NULL DEFAULT 0"),
                ("email_verified",    "TINYINT(1) NOT NULL DEFAULT 0"),
                ("bio",               "TEXT"),
                ("avatar",            "VARCHAR(500) DEFAULT ''"),
            ],
            'patients': [
                ("national_id",               "VARCHAR(100)"),
                ("medical_history",            "TEXT"),
                ("risk_factors",               "TEXT"),
                ("hiv_status",                 "VARCHAR(50) DEFAULT 'Unknown'"),
                ("insurance_type",             "VARCHAR(50) DEFAULT ''"),
                ("insurance_number",           "VARCHAR(100) DEFAULT ''"),
                ("assigned_to_id",             "INT"),
                ("assigned_to_name",           "VARCHAR(255)"),
                ("assigned_to_role",           "VARCHAR(50)"),
                ("assigned_radiologist_id",    "INT"),
                ("assigned_radiologist_name",  "VARCHAR(255)"),
                ("assigned_radiologist_at",    "DATETIME"),
                ("assigned_to_at",             "DATETIME"),
                ("last_visit",                 "DATETIME"),
            ],
            'xray_assignments': [
                ("xray_type",   "VARCHAR(50)  DEFAULT 'PA Chest'"),
                ("priority",    "VARCHAR(50)  DEFAULT 'normal'"),
                ("notes",       "TEXT"),
                ("analyzed_at", "DATETIME"),
                ("analysis_id", "INT"),
            ],
            # password_reset_tokens must exist and have the correct columns
            # before any forgot-password request is served.
            'password_reset_tokens': [
                ("user_id",    "INT          NOT NULL DEFAULT 0"),
                ("token",      "VARCHAR(20)  NOT NULL DEFAULT ''"),
                ("expires_at", "DATETIME     NOT NULL DEFAULT NOW()"),
                ("used",       "TINYINT(1)   NOT NULL DEFAULT 0"),
                ("created_at", "DATETIME     NOT NULL DEFAULT NOW()"),
            ],
        }
        db_name = self.config.DATABASE
        for table, columns in required.items():
            for col_name, col_def in columns:
                try:
                    exists = self._execute(
                        "SELECT COUNT(*) AS cnt FROM INFORMATION_SCHEMA.COLUMNS "
                        "WHERE TABLE_SCHEMA=%s AND TABLE_NAME=%s AND COLUMN_NAME=%s",
                        (db_name, table, col_name), fetch='one'
                    )
                    if exists and exists.get('cnt', 0) == 0:
                        self._execute(
                            f"ALTER TABLE `{table}` ADD COLUMN `{col_name}` {col_def}",
                            fetch='none'
                        )
                        logger.info(f"✅ Migration: added `{table}`.`{col_name}`")
                except Exception as e:
                    logger.warning(
                        f"  _ensure_columns: could not add `{table}`.`{col_name}`: {e}"
                    )

    # HELPERS 

    @staticmethod
    def _serialize_row(row: dict) -> dict:
        """Convert datetime fields in a DB row dict to ISO strings."""
        if not row:
            return row
        return {k: (v.isoformat() if isinstance(v, datetime) else v)
                for k, v in row.items()}

    @staticmethod
    def _parse_dt(value):
        if isinstance(value, datetime):
            return value
        if isinstance(value, str) and value:
            for fmt in ('%Y-%m-%dT%H:%M:%S.%f', '%Y-%m-%dT%H:%M:%S',
                        '%Y-%m-%d %H:%M:%S.%f', '%Y-%m-%d %H:%M:%S', '%Y-%m-%d'):
                try:
                    return datetime.strptime(value, fmt)
                except ValueError:
                    continue
        return None

    # USER OPERATIONS 

    def create_user(self, email, password_hash, name,
                    role='doctor', department=None, phone='',
                    is_active=False, approval_status='pending', email_verified=False):
        import traceback as _tb
        try:
            now        = datetime.now(KIGALI_TZ)
            active_val   = 1 if is_active else 0
            verified_val = 1 if email_verified else 0
            uid = self._execute(
                "INSERT INTO users "
                "(email, password_hash, name, role, department, phone, "
                " is_active, approval_status, email_verified, created_at, updated_at, last_login) "
                "VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,NULL)",
                (email, password_hash, name, role, department, phone or '',
                 active_val, approval_status, verified_val, now, now),
                fetch='lastrowid')
            if not uid:
                logger.error(f" create_user: INSERT returned no lastrowid for {email}")
                return None
            logger.info(f"✅ User created: {email} (id={uid}, is_active={active_val}, approval={approval_status}, email_verified={verified_val})")
            return self.get_user_by_id(uid)
        except mysql.connector.IntegrityError:
            logger.error(f" create_user: duplicate email {email}")
            return None
        except Exception as e:
            logger.error(f" create_user FAILED for {email}: {e}")
            _tb.print_exc()
            return None

    def _user_to_dict(self, u):
        if not u:
            return None
        d = self._serialize_row(dict(u))
        d['approval_status']   = d.get('approval_status') or 'approved'
        d['status']            = 'active' if d.get('is_active') else 'inactive'
        d['profile_completed'] = bool(d.get('profile_completed', 0))
        d['agreed_terms']      = bool(d.get('agreed_terms', 0))
        d['bio']               = d.get('bio') or ''
        d['avatar']            = d.get('avatar') or ''
        return d

    def get_user_by_email(self, email):
        try:
            row = self._execute(
                "SELECT * FROM users WHERE email = %s", (email,), fetch='one')
            return self._user_to_dict(row)
        except Exception as e:
            logger.error(f" get_user_by_email: {e}")
            return None

    def get_user_by_id(self, user_id):
        try:
            row = self._execute(
                "SELECT * FROM users WHERE id = %s", (int(user_id),), fetch='one')
            return self._user_to_dict(row)
        except Exception as e:
            logger.error(f" get_user_by_id: {e}")
            return None

    def update_user_login(self, user_id):
        try:
            self._execute(
                "UPDATE users SET last_login = %s WHERE id = %s",
                (datetime.now(KIGALI_TZ), int(user_id)), fetch='none')
        except Exception as e:
            logger.error(f" update_user_login: {e}")

    def complete_profile(self, user_id, phone):
        """
        Mark the user's first-login profile as complete.
        Stores the phone number and sets profile_completed = 1 and agreed_terms = 1.
        """
        import traceback as _tb
        try:
            rows = self._execute(
                "UPDATE users SET phone=%s, profile_completed=1, agreed_terms=1, updated_at=%s "
                "WHERE id=%s",
                (phone or '', datetime.now(KIGALI_TZ), int(user_id)), fetch='rowcount')
            return rows > 0
        except Exception as e:
            logger.error(f" complete_profile: {e}")
            _tb.print_exc()
            return False

    def update_user_password(self, user_id, new_password_hash):
        try:
            rows = self._execute(
                "UPDATE users SET password_hash = %s, updated_at = %s WHERE id = %s",
                (new_password_hash, datetime.now(KIGALI_TZ), int(user_id)), fetch='rowcount')
            return rows > 0
        except Exception as e:
            logger.error(f" update_user_password: {e}")
            return False

    def update_user_profile(self, user_id, name=None, email=None, phone=None,
                            department=None, bio=None, avatar=None):
        """
        Update profile fields for the given user.
        Only non-None values are written; passing an empty string clears the field.
        Called by the Settings page PUT /api/auth/profile endpoint.
        """
        try:
            sets, params = ['updated_at = %s'], [datetime.now(KIGALI_TZ)]
            if name is not None:
                sets.append('name = %s')
                params.append(name)
            if email is not None:
                sets.append('email = %s')
                params.append(email)
            if phone is not None:
                sets.append('phone = %s')
                params.append(phone)
            if department is not None:
                sets.append('department = %s')
                params.append(department)
            if bio is not None:
                sets.append('bio = %s')
                params.append(bio)
            if avatar is not None:
                sets.append('avatar = %s')
                params.append(avatar)
            if len(sets) == 1:
                # Nothing to update beyond updated_at — still counts as success
                return True
            params.append(int(user_id))
            rows = self._execute(
                f"UPDATE users SET {', '.join(sets)} WHERE id = %s",
                params, fetch='rowcount')
            return rows > 0
        except Exception as e:
            logger.error(f" update_user_profile: {e}")
            return False

    def list_users(self, limit=100):
        try:
            users  = self._execute(
                "SELECT * FROM users ORDER BY created_at DESC LIMIT %s", (limit,))
            result = []
            for u in users:
                d = self._user_to_dict(u)
                cnt = self._execute(
                    "SELECT COUNT(*) AS cnt FROM analyses WHERE user_id = %s",
                    (u['id'],), fetch='one')['cnt']
                d['analysisCount'] = cnt
                d['analysis_count'] = cnt
                result.append(d)
            return result
        except Exception as e:
            logger.error(f" list_users: {e}")
            return []

    def update_user(self, user_id, name=None, email=None,
                    role=None, department=None, status=None):
        try:
            sets, params = ['updated_at = %s'], [datetime.now(KIGALI_TZ)]
            if name:       sets.append('name = %s');       params.append(name)
            if email:      sets.append('email = %s');      params.append(email)
            if role:       sets.append('role = %s');       params.append(role)
            if department: sets.append('department = %s'); params.append(department)
            if status:
                sets.append('is_active = %s')
                params.append(1 if status == 'active' else 0)
            params.append(int(user_id))
            rows = self._execute(
                f"UPDATE users SET {', '.join(sets)} WHERE id = %s",
                params, fetch='rowcount')
            return rows > 0
        except Exception as e:
            logger.error(f" update_user: {e}")
            return False

    def delete_user(self, user_id):
        try:
            u = self.get_user_by_id(user_id)
            if not u or u.get('role') == 'admin':
                return False
            rows = self._execute(
                "DELETE FROM users WHERE id = %s", (int(user_id),), fetch='rowcount')
            return rows > 0
        except Exception as e:
            logger.error(f" delete_user: {e}")
            return False

    def toggle_user_status(self, user_id):
        try:
            u = self.get_user_by_id(user_id)
            if not u:
                return False
            new_active = 0 if u.get('is_active') else 1
            self._execute(
                "UPDATE users SET is_active = %s, updated_at = %s WHERE id = %s",
                (new_active, datetime.now(KIGALI_TZ), int(user_id)), fetch='none')
            return True
        except Exception as e:
            logger.error(f" toggle_user_status: {e}")
            return False

    # APPROVAL WORKFLOW

    def get_pending_users(self):
        try:
            rows = self._execute(
                "SELECT * FROM users WHERE approval_status = 'pending' ORDER BY created_at ASC")
            return [self._user_to_dict(r) for r in rows]
        except Exception as e:
            logger.error(f" get_pending_users: {e}")
            return []

    def approve_user(self, user_id):
        try:
            rows = self._execute(
                "UPDATE users SET is_active=1, approval_status='approved', updated_at=%s "
                "WHERE id=%s",
                (datetime.now(KIGALI_TZ), int(user_id)), fetch='rowcount')
            return rows > 0
        except Exception as e:
            logger.error(f" approve_user: {e}")
            return False

    def reject_user(self, user_id):
        try:
            rows = self._execute(
                "UPDATE users SET is_active=0, approval_status='rejected', updated_at=%s "
                "WHERE id=%s",
                (datetime.now(KIGALI_TZ), int(user_id)), fetch='rowcount')
            return rows > 0
        except Exception as e:
            logger.error(f" reject_user: {e}")
            return False

    # PASSWORD RESET

    def generate_reset_token(self):
        return str(random.randint(100000, 999999))

    def create_reset_token(self, user_id, email):
        """
        Generate a 6-digit reset token, persist it, and return it.

        Retries up to 5 times on UNIQUE constraint collision (1-in-900k
        per attempt but possible under load or repeated requests).
        Re-raises on any other error so the caller gets a real traceback.
        """
        import traceback as _tb
        expires_at = datetime.now(KIGALI_TZ) + timedelta(minutes=15)

        # Invalidate any existing unused tokens for this user first
        try:
            self._execute(
                "UPDATE password_reset_tokens SET used=1 "
                "WHERE user_id=%s AND used=0",
                (int(user_id),), fetch='none'
            )
        except Exception as e:
            # Non-fatal — old tokens may not exist yet; log and continue
            logger.warning(f"  create_reset_token: could not invalidate old tokens: {e}")

        last_err = None
        for attempt in range(1, 6):           # up to 5 attempts on collision
            token = self.generate_reset_token()
            try:
                self._execute(
                    "INSERT INTO password_reset_tokens "
                    "(user_id, token, expires_at, used, created_at) "
                    "VALUES (%s,%s,%s,0,%s)",
                    (int(user_id), token, expires_at, datetime.now(KIGALI_TZ)),
                    fetch='none'
                )
                logger.info(
                    f"✅ Reset token created for user_id={user_id} "
                    f"(attempt {attempt})"
                )
                return token

            except mysql.connector.IntegrityError as ie:
                # Token collision on UNIQUE constraint — try a new token
                logger.warning(
                    f"  create_reset_token: token collision on attempt "
                    f"{attempt} — retrying. ({ie})"
                )
                last_err = ie
                continue

            except Exception as e:
                logger.error(
                    f" create_reset_token FAILED for user_id={user_id}: {e}"
                )
                _tb.print_exc()   # ← full traceback so the real error is visible
                return None

        logger.error(
            f" create_reset_token: exhausted 5 attempts due to "
            f"token collisions for user_id={user_id}: {last_err}"
        )
        return None

    def verify_reset_token(self, email, token):
        try:
            u = self.get_user_by_email(email)
            if not u:
                return False
            rt = self._execute(
                "SELECT * FROM password_reset_tokens "
                "WHERE user_id=%s AND token=%s AND used=0",
                (u['id'], str(token)), fetch='one')
            if not rt:
                return False
            expires = rt.get('expires_at')
            if isinstance(expires, str):
                expires = self._parse_dt(expires)
            if expires is None:
                return False
            # MySQL DATETIME has no timezone — treat stored value as Kigali time
            if expires.tzinfo is None:
                expires = expires.replace(tzinfo=KIGALI_TZ)
            return datetime.now(KIGALI_TZ) <= expires
        except Exception as e:
            logger.error(f" verify_reset_token: {e}")
            return False

    def use_reset_token(self, email, token, new_password_hash):
        try:
            if not self.verify_reset_token(email, token):
                return False
            u = self.get_user_by_email(email)
            if not u:
                return False
            self._execute(
                "UPDATE users SET password_hash=%s, updated_at=%s WHERE email=%s",
                (new_password_hash, datetime.now(KIGALI_TZ), email), fetch='none')
            self._execute(
                "UPDATE password_reset_tokens SET used=1 WHERE user_id=%s AND token=%s",
                (u['id'], str(token)), fetch='none')
            return True
        except Exception as e:
            logger.error(f" use_reset_token: {e}")
            return False

    #  PATIENT OPERATIONS 
    def _patient_to_dict(self, p):
        if not p:
            return None
        d = self._serialize_row(dict(p))
        rf = d.get('risk_factors')
        if rf:
            try:
                d['risk_factors'] = json.loads(rf)
            except (json.JSONDecodeError, TypeError):
                pass
        d['status']           = d.get('status') or 'registered'
        d['insurance_type']   = d.get('insurance_type') or ''
        d['insurance_number'] = d.get('insurance_number') or ''
        return d

    def search_patients(self, query: str, limit: int = 20) -> list:
        """Case-insensitive partial search on patient_id, name, and national_id."""
        try:
            q = query.strip()
            if not q:
                return []
            like = f'%{q}%'
            rows = self._execute(
                "SELECT * FROM patients "
                "WHERE patient_id LIKE %s OR name LIKE %s OR national_id LIKE %s "
                "ORDER BY registered_at DESC LIMIT %s",
                (like, like, like, limit))
            return [d for d in (self._patient_to_dict(p) for p in rows) if d]
        except Exception as e:
            logger.error(f'search_patients: {e}')
            return []

    def get_patient_by_patient_id(self, patient_id: str) -> Optional[Dict]:
        try:
            row = self._execute(
                "SELECT * FROM patients WHERE patient_id = %s", (patient_id,), fetch='one')
            return self._patient_to_dict(row)
        except Exception as e:
            logger.error(f" get_patient_by_patient_id: {e}")
            return None

    def create_patient(self,
                       patient_data: Dict[str, Any] = None,
                       patient_id: str = None, name: str = None,
                       age: int = None, gender: str = None,
                       **kwargs) -> Optional[Dict]:
        # Normalize input
        if isinstance(patient_data, dict):
            d = patient_data
        else:
            d = {
                'patient_id': patient_id, 'name': name, 'age': age, 'gender': gender,
                'date_of_birth': kwargs.get('date_of_birth'),
                'phone': kwargs.get('phone'), 'email': kwargs.get('email'),
                'address': kwargs.get('address'),
            }

        pid   = (d.get('patient_id') or '').strip()
        pname = (d.get('name')       or '').strip()
        if not pid or not pname:
            logger.error(" create_patient: patient_id and name required")
            return None

        valid_hiv    = {'Positive', 'Negative', 'Unknown', 'Prefer not to say'}
        valid_gender = {'Male', 'Female', 'Other'}
        valid_status = {'registered', 'checked-in', 'pending'}

        hiv    = d.get('hiv_status', 'Unknown')
        if hiv    not in valid_hiv:    hiv    = 'Unknown'
        gen    = d.get('gender')
        if gen    not in valid_gender: gen    = None
        status = d.get('status', 'registered')
        if status not in valid_status: status = 'registered'

        rf = d.get('risk_factors')
        if isinstance(rf, (list, dict)): rf = json.dumps(rf)
        elif rf and not isinstance(rf, str): rf = str(rf)

        reg_at = self._parse_dt(d.get('registered_at')) or datetime.now(KIGALI_TZ)
        reg_by = d.get('registered_by') or d.get('created_by') or None
        now    = datetime.now(KIGALI_TZ)

        try:
            self._execute(
                "INSERT INTO patients "
                "(patient_id, name, date_of_birth, age, gender, phone, email, address, "
                " national_id, medical_history, risk_factors, hiv_status, "
                " insurance_type, insurance_number, "
                " registered_by, registered_at, status, created_by, "
                " assigned_to_id, assigned_to_name, assigned_to_role, created_at, updated_at) "
                "VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)",
                (pid, pname, d.get('date_of_birth'), d.get('age'), gen,
                 d.get('phone') or None, d.get('email') or None, d.get('address') or None,
                 d.get('national_id') or None, d.get('medical_history') or None,
                 rf or None, hiv,
                 d.get('insurance_type') or '',
                 d.get('insurance_number') or '',
                 reg_by, reg_at, status, reg_by,
                 d.get('assigned_to_id'), d.get('assigned_to_name'), d.get('assigned_to_role'), now, now),
                fetch='none')
            logger.info(f"✅ Patient created: {pid}")
            return self.get_patient_by_patient_id(pid)
        except mysql.connector.IntegrityError:
            logger.warning(f"  Patient already exists: {pid}")
            return self.get_patient_by_patient_id(pid)
        except Exception as e:
            logger.error(f" create_patient: {e}")
            return None

    def get_patient(self, patient_id: str) -> Optional[Dict]:
        return self.get_patient_by_patient_id(patient_id)

    def list_patients(self, limit=100):
        try:
            rows = self._execute(
                "SELECT * FROM patients ORDER BY created_at DESC LIMIT %s", (limit,))
            return [self._patient_to_dict(p) for p in rows]
        except Exception:
            return []

    def list_recent_patients(self, limit=10):
        try:
            rows = self._execute(
                "SELECT * FROM patients "
                "ORDER BY registered_at DESC, created_at DESC LIMIT %s", (limit,))
            return [self._patient_to_dict(p) for p in rows]
        except Exception as e:
            logger.error(f" list_recent_patients: {e}")
            return []

    def update_patient(self, patient_id: str, update_data: dict) -> bool:
        try:
            update_data['updated_at'] = datetime.now(KIGALI_TZ)
            sets   = ', '.join(f'{k} = %s' for k in update_data)
            params = list(update_data.values()) + [patient_id]
            rows   = self._execute(
                f"UPDATE patients SET {sets} WHERE patient_id = %s", params, fetch='rowcount')
            return rows > 0
        except Exception as e:
            logger.error(f" update_patient: {e}")
            return False

    def get_today_patient_stats(self, today_iso=None):
        try:
            # Naive Kigali-local datetimes — matches how registered_at/updated_at are stored
            kigali_today = datetime.now(KIGALI_TZ).strftime('%Y-%m-%d')
            day_start = datetime.strptime(kigali_today, '%Y-%m-%d')  # naive, no tz
            day_end   = day_start + timedelta(days=1)

            # Registered today: registered_at is today AND status still 'registered'
            registered = self._execute(
                "SELECT COUNT(*) AS cnt FROM patients "
                "WHERE registered_at >= %s AND registered_at < %s AND status = 'registered'",
                (day_start, day_end), fetch='one')['cnt']

            # Pending: use updated_at (set by assign_patient) so patients registered
            # any day but assigned today are counted correctly
            pending = self._execute(
                "SELECT COUNT(*) AS cnt FROM patients "
                "WHERE status = 'pending' "
                "AND updated_at >= %s AND updated_at < %s",
                (day_start, day_end), fetch='one')['cnt']

            # Completed/checked-in today (updated_at today)
            checked_in = self._execute(
                "SELECT COUNT(*) AS cnt FROM patients "
                "WHERE status IN ('checked-in','completed') "
                "AND updated_at >= %s AND updated_at < %s",
                (day_start, day_end), fetch='one')['cnt']

            return {
                'registered': registered, 'pending': pending,
                'checked_in': checked_in,
                'total':      registered + pending + checked_in,
            }
        except Exception as e:
            logger.error(f" get_today_patient_stats: {e}")
            return {'registered': 0, 'checked_in': 0, 'pending': 0, 'total': 0}

    def assign_patient(self, patient_id: str,
                       assigned_to_id=None, assigned_to_name: str = None,
                       assigned_to_role: str = None,
                       radiologist_id=None, radiologist_name: str = None) -> bool:
        """Assign a patient to a doctor/nurse and/or a radiologist.
        Only the fields that are provided (non-None) are updated."""
        try:
            now = datetime.now(KIGALI_TZ)
            set_parts = ["status='pending'", "updated_at=%s"]
            params = [now]

            if assigned_to_id is not None:
                set_parts += [
                    "assigned_to_id=%s",
                    "assigned_to_name=%s",
                    "assigned_to_role=%s",
                    "assigned_to_at=%s",   # exact time patient was assigned to this doctor/nurse
                ]
                params += [int(assigned_to_id), assigned_to_name or '', assigned_to_role or '', now]

            if radiologist_id is not None:
                # Write the canonical radiologist columns + stamp the exact
                # assignment time so the pending query can find this patient
                # without relying on updated_at (which changes on every edit).
                set_parts += [
                    "assigned_radiologist_id=%s",
                    "assigned_radiologist_name=%s",
                    "assigned_radiologist_at=%s",
                ]
                params += [int(radiologist_id), radiologist_name or '', now]

            if len(set_parts) == 2:
                logger.warning("assign_patient: no assignee provided")
                return False

            params.append(patient_id)
            sql = "UPDATE patients SET " + ", ".join(set_parts) + " WHERE patient_id=%s"
            rows = self._execute(sql, tuple(params), fetch='rowcount')
            if rows == 0:
                logger.warning(f"assign_patient: patient '{patient_id}' not found")
                return False
            logger.info(
                f"assign_patient: '{patient_id}' staff='{assigned_to_name}' "
                f"radiologist='{radiologist_name}'"
            )
            return True
        except Exception as e:
            logger.error(f" assign_patient: {e}")
            raise

    def get_my_assigned_stats(self, user_id: int, today_iso: str = None) -> dict:
        kigali_today = datetime.now(KIGALI_TZ).strftime('%Y-%m-%d')
        try:
            day_start = datetime.strptime(kigali_today, '%Y-%m-%d')  # naive, no tz
            day_end   = day_start + timedelta(days=1)
            # Total assigned to this user today: use updated_at (assignment time)
            total_assigned = self._execute(
                "SELECT COUNT(*) AS cnt FROM patients "
                "WHERE assigned_to_id=%s "
                "AND updated_at >= %s AND updated_at < %s",
                (int(user_id), day_start, day_end), fetch='one')['cnt']
            # Patients still pending: use updated_at so yesterday-registered patients count
            pending   = self._execute(
                "SELECT COUNT(*) AS cnt FROM patients "
                "WHERE assigned_to_id=%s AND status='pending' "
                "AND updated_at >= %s AND updated_at < %s",
                (int(user_id), day_start, day_end), fetch='one')['cnt']
            finished  = self._execute(
                "SELECT COUNT(*) AS cnt FROM analyses "
                "WHERE user_id=%s AND status IN ('completed','reviewed','archived') "
                "AND created_at >= %s AND created_at < %s",
                (user_id, day_start, day_end), fetch='one')['cnt']
            return {'pending': pending, 'finished': finished, 'total': total_assigned}
        except Exception as e:
            logger.error(f" get_my_assigned_stats: {e}")
            return {'pending': 0, 'finished': 0, 'total': 0}

    def get_or_create_patient(self, patient_info):
        pid = patient_info.get('patient_id') or patient_info.get('id')
        if not pid or str(pid).strip().upper() in ('N/A', 'NA', 'UNKNOWN', ''):
            return None
        patient = self.get_patient_by_patient_id(str(pid))
        if patient:
            return patient
        result = self.create_patient({
            'patient_id': pid,
            'name':       patient_info.get('name', 'Unknown'),
            'age':        patient_info.get('age'),
            'gender':     patient_info.get('gender'),
        })
        if result:
            return result
        return self.get_patient_by_patient_id(str(pid))

    # DASHBOARD MODAL QUERIES 
    
    def get_my_pending_patients(self, user_id: int) -> list:
        """
        Returns ALL patients currently assigned to *user_id* with pending status.

        Sort order — ASCENDING by assigned_to_at (the exact moment the patient
        was assigned to this doctor/nurse).  Falls back to updated_at for rows
        that predate the assigned_to_at column, then registered_at as a last
        resort.  This gives a true FIFO queue based on assignment time, not
        registration time, so "waiting" reflects how long the doctor has had
        the patient — which is what the frontend wait-time badge should show.
        """
        try:
            done = "('completed','reviewed','archived','checked-in')"
            docs = self._execute(
                f"SELECT * FROM patients "
                f"WHERE assigned_to_id=%s AND status NOT IN {done} "
                f"ORDER BY COALESCE(assigned_to_at, updated_at, registered_at) ASC",
                (user_id,))
            result = []
            for p in docs:
                d = self._patient_to_dict(p)
                if d:
                    # assigned_to_at is the authoritative "wait start" time.
                    # Fall back to updated_at (which was set by assign_patient
                    # before the column existed) then registered_at.
                    assigned_at = (
                        d.get('assigned_to_at')
                        or d.get('updated_at')
                        or d.get('registered_at')
                        or ''
                    )
                    result.append({
                        'patient_id':       d.get('patient_id', '—'),
                        'name':             d.get('name') or '—',
                        'age':              d.get('age'),
                        'gender':           d.get('gender'),
                        'hiv_status':       d.get('hiv_status') or '',
                        'medical_history':  d.get('medical_history') or '',
                        'risk_factors':     d.get('risk_factors') or [],
                        'registered_at':    str(d.get('registered_at') or ''),
                        'assigned_at':      str(assigned_at),   # wait starts here
                        'assigned_to_name':          d.get('assigned_to_name') or '',
                        'assigned_radiologist_name': d.get('assigned_radiologist_name') or '',
                        'radiologist_name':          d.get('radiologist_name') or '',
                    })
            logger.info(
                f"✅ get_my_pending_patients: user={user_id}  "
                f"count={len(result)} (ASC by assigned_to_at)"
            )
            return result
        except Exception as e:
            logger.error(f" get_my_pending_patients: {e}")
            return []

    def get_today_pending_radiologist_patients(self, radiologist_id: int) -> list:
        """
        Returns patients assigned to this radiologist who STILL NEED an X-ray upload.

        A patient is considered "pending upload" when:
          1. They have NO X-ray uploaded by this radiologist at all (xray_count = 0), OR
          2. They have existing X-rays BUT the most recent upload happened BEFORE
             the patient was (re-)assigned to this radiologist — meaning a fresh
             upload is required for the current assignment.

        This ensures that once the radiologist uploads an X-ray for a patient,
        that patient is immediately removed from the pending list on the next
        refresh (refreshData is called automatically after handleUpload succeeds).

        The comparison timestamp uses COALESCE(assigned_radiologist_at, updated_at)
        so that both old rows (no assigned_radiologist_at column yet) and new rows
        (column populated by assign_patient) are handled safely.

        Only 'archived' patients are excluded (truly closed cases).
        """
        try:
            rid = int(radiologist_id)

            # Diagnostic count so we can see total vs returned in logs.
            _diag = self._execute(
                "SELECT COUNT(*) AS cnt FROM patients "
                "WHERE assigned_radiologist_id = %s",
                (rid,), fetch='one')
            total_cnt = _diag.get('cnt', 0) if _diag else 0
            logger.info(
                f"[today-pending-diag] radiologist_id={rid}  total_assigned={total_cnt}"
            )

            rows = self._execute("""
                SELECT
                    p.*,
                    COALESCE(x.xray_count, 0)   AS xray_count,
                    x.latest_xray_at
                FROM patients p
                LEFT JOIN (
                    SELECT
                        patient_id,
                        COUNT(*)            AS xray_count,
                        MAX(uploaded_at)    AS latest_xray_at
                    FROM xray_assignments
                    WHERE radiologist_id = %s
                    GROUP BY patient_id
                ) x ON x.patient_id = p.patient_id
                WHERE p.assigned_radiologist_id = %s
                  AND p.status != 'archived'
                  AND (
                      -- Case 1: no X-ray uploaded yet for this patient
                      x.xray_count IS NULL
                   OR x.xray_count = 0
                      -- Case 2: existing X-rays but all were uploaded before
                      --         the current assignment — a new one is required
                   OR x.latest_xray_at < COALESCE(
                          p.assigned_radiologist_at,
                          p.updated_at
                      )
                  )
                ORDER BY COALESCE(p.assigned_radiologist_at, p.updated_at) DESC
            """, (rid, rid))

            result = []
            for p in rows:
                d = self._patient_to_dict(p)
                if not d:
                    continue
                xray_cnt = p.get('xray_count', 0)
                d['xray_count']  = xray_cnt
                # 'pending'   = no X-rays yet for this radiologist
                # 'has_xrays' = has prior X-rays but assignment is newer → follow-up needed
                d['xray_status'] = 'pending' if xray_cnt == 0 else 'has_xrays'
                result.append(d)

            logger.info(
                f"[today-pending-result] radiologist={rid}  "
                f"total_assigned={total_cnt}  pending_upload={len(result)}"
            )
            return result
        except Exception as e:
            logger.error(f"❌ get_today_pending_radiologist_patients FAILED: {e}")
            import traceback; traceback.print_exc()
            return []

    def get_my_finished_today(self, user_id: int, today_iso: str = None) -> list:
        """
        Returns analyses completed today by *user_id*.
        Used by the FinishedPatientsModal on the doctor dashboard.
        """
        today = today_iso or datetime.now(KIGALI_TZ).date().isoformat()
        try:
            day_start = datetime.strptime(today, '%Y-%m-%d')
            day_end   = day_start + timedelta(days=1)
            docs      = self._execute(
                "SELECT * FROM analyses "
                "WHERE user_id=%s AND status IN ('completed','reviewed','archived') "
                "AND created_at >= %s AND created_at < %s "
                "ORDER BY created_at DESC",
                (user_id, day_start, day_end))
            result = []
            for a in docs:
                patient_id_str = '—'
                patient_name   = 'Unknown'
                if a.get('patient_id'):
                    p = self._execute(
                        "SELECT * FROM patients WHERE id=%s",
                        (a['patient_id'],), fetch='one')
                    if p:
                        patient_id_str = p.get('patient_id') or '—'
                        patient_name   = p.get('name') or 'Unknown'
                conf = a.get('confidence')
                ts   = a.get('created_at')
                result.append({
                    'analysis_id': a.get('analysis_id'),
                    'patient_id':  patient_id_str,
                    'name':        patient_name,
                    'condition':   a.get('prediction') or 'N/A',
                    'confidence':  float(conf) if conf is not None else None,
                    'status':      a.get('status'),
                    'analyzed_at': ts.isoformat() if isinstance(ts, datetime) else str(ts or ''),
                })
            logger.info(
                f"✅ get_my_finished_today: user={user_id}  date={today}  count={len(result)}")
            return result
        except Exception as e:
            logger.error(f" get_my_finished_today: {e}")
            return []

    def get_my_monthly(self, user_id: int, year: int, month: int) -> list:
        """Legacy wrapper — delegates to get_my_date_range."""
        month_start = datetime(year, month, 1)
        month_end   = (datetime(year + 1, 1, 1)
                       if month == 12 else datetime(year, month + 1, 1))
        return self.get_my_date_range(user_id, month_start, month_end)

    def get_my_date_range(self, user_id: int,
                          date_from=None, date_to=None) -> list:
        """
        Returns all completed analyses by *user_id*.
        Optionally filters by date range.
        """
        try:
            sql    = ("SELECT * FROM analyses "
                      "WHERE user_id=%s "
                      "AND status IN ('completed','reviewed','archived')")
            params = [user_id]
            if date_from and date_to:
                sql += " AND created_at >= %s AND created_at < %s"
                params += [date_from, date_to]
            elif date_from:
                sql += " AND created_at >= %s"; params.append(date_from)
            elif date_to:
                sql += " AND created_at < %s";  params.append(date_to)
            sql += " ORDER BY created_at DESC"
            docs   = self._execute(sql, params)
            result = []
            for a in docs:
                patient_id_str = '—'
                patient_name   = 'Unknown'
                if a.get('patient_id'):
                    p = self._execute(
                        "SELECT * FROM patients WHERE id=%s",
                        (a['patient_id'],), fetch='one')
                    if p:
                        patient_id_str = p.get('patient_id') or '—'
                        patient_name   = p.get('name') or 'Unknown'
                conf   = a.get('confidence')
                ts     = a.get('created_at')
                triage = a.get('triage_level') or 'Unknown'
                conf_float = float(conf) if conf is not None else 0.0
                ts_str     = ts.isoformat() if isinstance(ts, datetime) else str(ts or '')
                result.append({
                    'analysis_id':       a.get('analysis_id'),
                    'patient_id':        patient_id_str,
                    'patient_name':      patient_name,       # frontend reads patient_name
                    'name':              patient_name,       # keep for back-compat
                    'condition':         a.get('prediction') or 'N/A',
                    'confidence':        conf_float,
                    'confidence_percent': f"{conf_float:.1f}%",
                    'triage_level':      triage,
                    'status':            a.get('status') or 'completed',
                    'analyzed_at':       ts_str,
                    'created_at':        ts_str,             # frontend reads created_at
                    'timestamp':         ts_str,             # frontend fallback
                })

            logger.info(f"✅ get_my_date_range: user={user_id}  count={len(result)}")
            return result
        except Exception as e:
            logger.error(f" get_my_date_range: {e}")
            return []

    # ANALYSIS OPERATIONS 

    def _analysis_to_dict(self, a):
        if not a:
            return None
        d = self._serialize_row(dict(a))
        conf = d.get('confidence', 0)
        d['filename']           = d.get('image_filename')
        d['condition']          = d.get('prediction')
        d['timestamp']          = d.get('created_at')
        d['confidence_percent'] = f"{conf:.1f}%"
        d['triage_level']       = d.get('triage_level') or 'Unknown'
        d['recommendation']     = d.get('recommendation') or ''
        d['risk_score']         = d.get('risk_score') or 'N/A'
        return d

    def create_analysis(self, analysis_id, patient_id, user_id,
                        image_filename, image_path, prediction, confidence, **kwargs):
        try:
            now = datetime.now(KIGALI_TZ)
            # Resolve patient_id_str — the human-readable PT-XXXX string
            patient_id_str = kwargs.get('patient_id_str')
            if not patient_id_str and patient_id:
                # Look it up from the patients table using the numeric FK
                try:
                    p = self._execute(
                        "SELECT patient_id FROM patients WHERE id=%s",
                        (patient_id,), fetch='one')
                    if p:
                        patient_id_str = p.get('patient_id')
                except Exception:
                    pass
            if not patient_id_str:
                # Last resort: extract PT-XXXX from the image filename
                patient_id_str = (
                    self._extract_patient_id_from_filename(image_filename) or
                    self._extract_patient_id_from_filename(image_path)
                )
                # If we found a string ID but still no numeric FK, resolve it now
                if patient_id_str and not patient_id:
                    try:
                        p = self._execute(
                            "SELECT id FROM patients WHERE patient_id=%s",
                            (patient_id_str,), fetch='one')
                        if p:
                            patient_id = p.get('id')
                    except Exception:
                        pass
            self._execute(
                "INSERT INTO analyses "
                "(analysis_id, patient_id, patient_id_str, user_id, image_filename, image_path, "
                " prediction, confidence, tb_probability, normal_probability, "
                " processing_time, notes, status, "
                " created_at, triage_level, recommendation, risk_score) "
                "VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)",
                (analysis_id, patient_id, patient_id_str, user_id, image_filename, image_path,
                 prediction, confidence,
                 kwargs.get('tb_probability'), kwargs.get('normal_probability'),
                 kwargs.get('processing_time'),
                 kwargs.get('notes'), kwargs.get('status', 'completed'), now,
                 kwargs.get('triage_level', 'Unknown'),
                 kwargs.get('recommendation', ''),
                 kwargs.get('risk_score', 'N/A')),
                fetch='none')
            logger.info(f"✅ Analysis saved: {analysis_id} (patient={patient_id_str or patient_id})")
            return self.get_analysis_by_id(analysis_id)
        except Exception as e:
            logger.error(f" Analysis save failed: {e}")
            import traceback; traceback.print_exc()
            return None

    def delete_analysis(self, analysis_id, user_id=None):
        try:
            sql    = "DELETE FROM analyses WHERE analysis_id=%s"
            params = [analysis_id]
            if user_id is not None:
                sql += " AND user_id=%s"; params.append(user_id)
            rows = self._execute(sql, params, fetch='rowcount')
            return rows > 0
        except Exception as e:
            logger.error(f" delete_analysis: {e}")
            return False

    @staticmethod
    def _extract_patient_id_from_filename(filename):
        """
        Extract the PT-XXXX patient ID embedded in xray filenames.
        Pattern: xray_{PATIENT_ID}_{random}.ext  e.g. xray_PT-2026BC1008_abc123.jpg
        Returns the patient ID string or None.
        """
        if not filename:
            return None
        import re
        m = re.search(r'(PT-[A-Z0-9]+)', str(filename))
        return m.group(1) if m else None

    def list_analyses(self, limit=50, **kwargs):
        try:
            sql    = ("SELECT * FROM analyses "
                      "WHERE status IN ('completed','reviewed','archived')")
            params = []
            if kwargs.get('patient_id'):
                sql += " AND patient_id=%s"; params.append(kwargs['patient_id'])
            if kwargs.get('user_id'):
                sql += " AND user_id=%s"; params.append(kwargs['user_id'])
            sql += " ORDER BY created_at DESC LIMIT %s"; params.append(limit)
            analyses = self._execute(sql, params)
            result   = []
            for a in analyses:
                d = self._analysis_to_dict(a)

                # ── Resolve patient — 3-tier fallback ────────────────────────
                # Tier 1: numeric FK  (most reliable — direct JOIN)
                # Tier 2: patient_id_str column (stored string like "PT-2026BC1008")
                # Tier 3: extract PT-XXXX from image_filename (catches old rows
                #         where both FKs were NULL but the ID is in the filename)

                patient_row = None
                resolved_id_str = None

                if a.get('patient_id'):
                    patient_row = self._execute(
                        "SELECT id, patient_id, name, age, gender FROM patients WHERE id=%s",
                        (a['patient_id'],), fetch='one')

                if not patient_row:
                    resolved_id_str = (
                        a.get('patient_id_str') or
                        self._extract_patient_id_from_filename(a.get('image_filename')) or
                        self._extract_patient_id_from_filename(a.get('image_path'))
                    )
                    if resolved_id_str:
                        patient_row = self._execute(
                            "SELECT id, patient_id, name, age, gender FROM patients WHERE patient_id=%s",
                            (resolved_id_str,), fetch='one')

                if patient_row:
                    d['patient_name']   = patient_row.get('name') or ''
                    d['patient_id_str'] = patient_row.get('patient_id') or resolved_id_str or ''
                    d['patient_age']    = patient_row.get('age')
                    d['patient_gender'] = patient_row.get('gender') or ''
                    # Back-fill the FK in the analyses row so future calls use Tier 1
                    if not a.get('patient_id') and patient_row.get('id'):
                        try:
                            self._execute(
                                "UPDATE analyses SET patient_id=%s, patient_id_str=%s WHERE id=%s",
                                (patient_row['id'], patient_row.get('patient_id'), a['id']),
                                fetch='none')
                        except Exception:
                            pass
                else:
                    d['patient_name']   = None
                    d['patient_id_str'] = a.get('patient_id_str') or resolved_id_str or None
                    d['patient_age']    = None
                    d['patient_gender'] = None

                # Resolve doctor name
                if a.get('user_id'):
                    u = self._execute(
                        "SELECT name FROM users WHERE id=%s",
                        (a['user_id'],), fetch='one')
                    if u:
                        d['doctor_name']      = u.get('name')
                        d['analyzed_by_name'] = u.get('name')
                if kwargs.get('include_metadata'):
                    rows = self._execute(
                        "SELECT * FROM analysis_metadata WHERE analysis_id=%s",
                        (a.get('id'),))
                    d['metadata'] = {r['metadata_key']: r.get('metadata_value')
                                     for r in rows}
                result.append(d)
            return result
        except Exception as e:
            logger.error(f" list_analyses: {e}")
            return []

    def get_analysis_by_id(self, analysis_id):
        try:
            row = self._execute(
                "SELECT * FROM analyses WHERE analysis_id=%s",
                (analysis_id,), fetch='one')
            return self._analysis_to_dict(row)
        except Exception as e:
            logger.error(f" get_analysis_by_id: {e}")
            return None

    # SYSTEM SETTINGS 

    def _typed_value(self, row):
        if not row:
            return None
        v = row.get('setting_value')
        if v is None:
            return None
        t = (row.get('setting_type') or 'string').lower()
        if t == 'boolean':
            return str(v).lower() in ('true', '1', 'yes')
        if t == 'integer':
            try:    return int(v)
            except: return v
        if t == 'float':
            try:    return float(v)
            except: return v
        return v

    def get_setting(self, key, default=None):
        try:
            row = self._execute(
                "SELECT * FROM system_settings WHERE setting_key=%s", (key,), fetch='one')
            return self._typed_value(row) if row else default
        except Exception as e:
            logger.warning(f" get_setting('{key}'): {e}")
            return default

    def get_all_settings(self):
        try:
            rows = self._execute("SELECT * FROM system_settings")
            return {r['setting_key']: self._typed_value(r) for r in rows}
        except Exception as e:
            logger.warning(f" get_all_settings: {e}")
            return {}

    def update_setting(self, key, value, updated_by=None):
        try:
            now = datetime.now(KIGALI_TZ)
            self._execute(
                "INSERT INTO system_settings "
                "  (setting_key, setting_value, updated_at, updated_by) "
                "VALUES (%s,%s,%s,%s) "
                "ON DUPLICATE KEY UPDATE "
                "  setting_value=%s, updated_at=%s, updated_by=%s",
                (key, str(value), now, updated_by,
                 str(value), now, updated_by), fetch='none')
            return True
        except Exception as e:
            logger.error(f" update_setting: {e}")
            return False

    # ANALYSIS METADATA 

    def save_analysis_metadata(self, analysis_numeric_id, metadata):
        if not metadata:
            return True
        try:
            params_list = [
                (analysis_numeric_id, str(k),
                 None if v is None else str(v),
                 datetime.now(KIGALI_TZ))
                for k, v in metadata.items()
                if k is not None
            ]
            if params_list:
                self._executemany(
                    "INSERT INTO analysis_metadata "
                    "(analysis_id, metadata_key, metadata_value, created_at) "
                    "VALUES (%s,%s,%s,%s)",
                    params_list)
            return True
        except Exception as e:
            logger.error(f" save_analysis_metadata: {e}")
            return False

    def get_analysis_metadata(self, analysis_numeric_id):
        try:
            rows = self._execute(
                "SELECT * FROM analysis_metadata WHERE analysis_id=%s",
                (analysis_numeric_id,))
            return {r['metadata_key']: r.get('metadata_value') for r in rows}
        except Exception as e:
            logger.warning(f" get_analysis_metadata: {e}")
            return {}

    # RADIOLOGIST OPERATIONS 
    
    def get_all_patients_for_radiologist(self, radiologist_id=None):
        """Patients assigned to a specific radiologist, with X-ray counts.

        If radiologist_id is provided, only patients where
        assigned_radiologist_id = radiologist_id are returned.

        IMPORTANT: xray_count is scoped to uploads by THIS radiologist only.
        A patient who had an X-ray uploaded by a different radiologist in the
        past will correctly show xray_count=0 here, so they appear in the
        "Needs X-Ray" filter on the dashboard.
        """
        try:
            if radiologist_id:
                rid = int(radiologist_id)
                # Match on EITHER column so patients assigned via the legacy
                # radiologist_id field AND the new assigned_radiologist_id field
                # both appear in the radiologist's dashboard.
                # xray_count / latest_status are scoped to this radiologist's
                # uploads so that re-assigned patients correctly show as pending.
                rows = self._execute("""
                    SELECT
                        p.*,
                        COALESCE(x.xray_count, 0)            AS xray_count,
                        COALESCE(x.latest_status, 'pending')  AS xray_status
                    FROM patients p
                    LEFT JOIN (
                        SELECT
                            patient_id,
                            COUNT(*)                             AS xray_count,
                            (SELECT xa2.status
                             FROM xray_assignments xa2
                             WHERE xa2.patient_id    = xa.patient_id
                               AND xa2.radiologist_id = %s
                             ORDER BY xa2.uploaded_at DESC
                             LIMIT 1)                            AS latest_status
                        FROM xray_assignments xa
                        WHERE xa.radiologist_id = %s
                        GROUP BY patient_id
                    ) x ON x.patient_id = p.patient_id
                    WHERE (
                        p.assigned_radiologist_id = %s
                    )
                    ORDER BY p.registered_at DESC
                """, (rid, rid, rid))
            else:
                rows = self._execute("""
                    SELECT
                        p.*,
                        COALESCE(x.xray_count, 0)            AS xray_count,
                        COALESCE(x.latest_status, 'pending')  AS xray_status
                    FROM patients p
                    LEFT JOIN (
                        SELECT
                            patient_id,
                            COUNT(*)                             AS xray_count,
                            (SELECT xa2.status
                             FROM xray_assignments xa2
                             WHERE xa2.patient_id = xa.patient_id
                             ORDER BY xa2.uploaded_at DESC
                             LIMIT 1)                            AS latest_status
                        FROM xray_assignments xa
                        GROUP BY patient_id
                    ) x ON x.patient_id = p.patient_id
                    ORDER BY p.registered_at DESC
                """)
            result = []
            for p in rows:
                d = self._patient_to_dict(p)
                if not d:
                    continue
                # xray_count / xray_status already in the row from the JOIN
                d['xray_count']  = p.get('xray_count', 0)
                d['xray_status'] = p.get('xray_status', 'pending')
                result.append(d)
            return result
        except Exception as e:
            logger.error(f" get_all_patients_for_radiologist: {e}")
            return []

    def insert_xray_assignment(self, patient_id, radiologist_id, filename,
                                filepath, xray_type, priority, notes,
                                assigned_doctor_id=None):
        """Insert a new x-ray assignment record."""
        try:
            xid = self._execute(
                "INSERT INTO xray_assignments "
                "(patient_id, radiologist_id, assigned_doctor_id, "
                " xray_filename, xray_path, xray_type, priority, notes, "
                " status, analysis_id, uploaded_at, analyzed_at) "
                "VALUES (%s,%s,%s,%s,%s,%s,%s,%s,'uploaded',NULL,%s,NULL)",
                (patient_id, radiologist_id, assigned_doctor_id,
                 filename, filepath, xray_type, priority, notes,
                 datetime.now(KIGALI_TZ)),
                fetch='lastrowid')
            logger.info(f"✅ xray_assignment inserted: id={xid} patient={patient_id}")
            return xid
        except Exception as e:
            logger.error(f" insert_xray_assignment: {e}")
            raise

    def get_radiologist_queue(self, radiologist_id):
        """All x-ray records uploaded by this radiologist, with stats.

        Uses LEFT JOINs to fetch patient and doctor names in a single query
        instead of issuing two extra queries per row (N+1 pattern).
        """
        try:
            rows = self._execute("""
                SELECT
                    xa.*,
                    p.name                          AS patient_name,
                    u.name                          AS assigned_doctor_name
                FROM xray_assignments xa
                LEFT JOIN patients p ON p.patient_id = xa.patient_id
                LEFT JOIN users    u ON u.id          = xa.assigned_doctor_id
                WHERE xa.radiologist_id = %s
                ORDER BY xa.uploaded_at DESC
            """, (radiologist_id,))

            today  = datetime.now(KIGALI_TZ).date()
            result = []
            for r in rows:
                d = self._serialize_row(dict(r))
                d['xray_url'] = (f"/uploads/{d['xray_filename']}"
                                 if d.get('xray_filename') else None)
                result.append(d)

            total_patients  = len(set(r.get('patient_id') for r in result))
            pending_xrays   = sum(
                1 for r in result if r.get('status') in ('pending', 'uploaded'))
            uploaded_today  = sum(
                1 for r in result
                if r.get('uploaded_at') and str(r['uploaded_at'])[:10] == today.isoformat()
            )
            completed_total = sum(
                1 for r in result if r.get('status') in ('analyzed', 'completed'))
            stats = {
                'total_patients':  total_patients,
                'pending_xrays':   pending_xrays,
                'uploaded_today':  uploaded_today,
                'completed_total': completed_total,
            }
            return result, stats
        except Exception as e:
            logger.error(f" get_radiologist_queue: {e}")
            return [], {}

    def delete_xray_assignment(self, xray_id, radiologist_id):
        """Delete only if the record belongs to this radiologist."""
        try:
            rows = self._execute(
                "DELETE FROM xray_assignments WHERE id=%s AND radiologist_id=%s",
                (int(xray_id), radiologist_id), fetch='rowcount')
            return rows > 0
        except Exception as e:
            logger.error(f" delete_xray_assignment: {e}")
            return False

    def get_xray_inbox_for_doctor(self, doctor_id):
        """X-rays assigned to a specific doctor/nurse, enriched with analysis results."""
        try:
            rows = self._execute(
                "SELECT * FROM xray_assignments "
                "WHERE assigned_doctor_id=%s OR assigned_doctor_id IS NULL "
                "ORDER BY uploaded_at DESC",
                (doctor_id,))
            result = []
            for r in rows:
                d = self._serialize_row(dict(r))
                p = self._execute(
                    "SELECT * FROM patients WHERE patient_id=%s",
                    (d.get('patient_id'),), fetch='one')
                d['patient_name'] = p.get('name') if p else None
                rad = self._execute(
                    "SELECT * FROM users WHERE id=%s",
                    (d.get('radiologist_id'),), fetch='one')
                d['radiologist_name'] = rad.get('name') if rad else 'Radiologist'
                if d.get('analysis_id'):
                    a = self._execute(
                        "SELECT * FROM analyses WHERE id=%s",
                        (d['analysis_id'],), fetch='one')
                    if a:
                        conf = a.get('confidence', 0)
                        d['condition']          = a.get('prediction')
                        d['confidence_percent'] = f"{conf:.1f}%"
                        d['triage_level']       = a.get('triage_level')
                        d['analysis_result']    = {
                            'condition':          a.get('prediction'),
                            'confidence_percent': f"{conf:.1f}%",
                            'triage_level':       a.get('triage_level'),
                        }
                d['xray_url'] = (f"/uploads/{d['xray_filename']}"
                                 if d.get('xray_filename') else None)
                result.append(d)
            return result
        except Exception as e:
            logger.error(f" get_xray_inbox_for_doctor: {e}")
            return []

    def get_xrays_for_patient(self, patient_id: str, doctor_id=None):
        """
        Return all x-ray assignments for a given patient_id.
        Optionally filter to ones assigned to doctor_id (or unassigned).
        """
        try:
            sql    = "SELECT * FROM xray_assignments WHERE patient_id=%s"
            params = [patient_id]
            if doctor_id is not None:
                sql += " AND (assigned_doctor_id=%s OR assigned_doctor_id IS NULL)"
                params.append(doctor_id)
            sql += " ORDER BY uploaded_at DESC"
            rows   = self._execute(sql, params)
            result = []
            for r in rows:
                d = self._serialize_row(dict(r))
                rad = self._execute(
                    "SELECT * FROM users WHERE id=%s",
                    (d.get('radiologist_id'),), fetch='one')
                d['radiologist_name'] = rad.get('name') if rad else 'Radiologist'
                d['xray_url'] = (f"/uploads/{d['xray_filename']}"
                                 if d.get('xray_filename') else None)
                result.append(d)
            return result
        except Exception as e:
            logger.error(f" get_xrays_for_patient: {e}")
            return []

    def get_xray_assignment_by_id(self, xray_id):
        """Fetch a single xray_assignment by its numeric id."""
        try:
            row = self._execute(
                "SELECT * FROM xray_assignments WHERE id=%s",
                (int(xray_id),), fetch='one')
            return self._serialize_row(dict(row)) if row else None
        except Exception as e:
            logger.error(f" get_xray_assignment_by_id: {e}")
            return None

    def mark_xray_analyzed(self, xray_id, analysis_id):
        """Set status=analyzed, link the analysis record, and sync triage_level → priority."""
        try:
            now = datetime.now(KIGALI_TZ)

            # Fetch the triage_level from the completed analysis
            analysis = self._execute(
                "SELECT triage_level FROM analyses WHERE id=%s",
                (analysis_id,), fetch='one')
            triage_level = (analysis.get('triage_level') or 'Unknown') if analysis else 'Unknown'

            self._execute(
                "UPDATE xray_assignments "
                "SET status='analyzed', analysis_id=%s, analyzed_at=%s, priority=%s "
                "WHERE id=%s",
                (analysis_id, now, triage_level, int(xray_id)), fetch='none')

            logger.info(
                f"✅ xray_assignment {xray_id} marked analyzed "
                f"(analysis_id={analysis_id}, priority={triage_level})")
        except Exception as e:
            logger.error(f" mark_xray_analyzed: {e}")

    def get_doctors_and_nurses(self):
        """Return all active doctors and nurses for the assignment dropdown."""
        try:
            rows = self._execute(
                "SELECT id, name, role FROM users "
                "WHERE role IN ('doctor','nurse') AND is_active=1 "
                "ORDER BY name ASC")
            return [{'id': r['id'], 'name': r.get('name', ''), 'role': r.get('role', '')}
                    for r in rows]
        except Exception as e:
            logger.error(f" get_doctors_and_nurses: {e}")
            return []

    def get_radiologists(self) -> list:
        """Return all active radiologist users (used by /api/users/radiologists)."""
        try:
            rows = self._execute(
                "SELECT id, name, role, department FROM users "
                "WHERE role = 'radiologist' AND is_active = 1 "
                "ORDER BY name ASC")
            return [
                {
                    'id':         r['id'],
                    'name':       r.get('name', ''),
                    'role':       r.get('role', 'radiologist'),
                    'department': r.get('department', ''),
                }
                for r in rows
            ]
        except Exception as e:
            logger.error(f" get_radiologists: {e}")
            return []

    def get_available_patients_for_radiologist(self) -> list:
        """
        Returns patients that have NO radiologist assigned yet
        (assigned_radiologist_id IS NULL) and are not archived.
        Radiologists call this endpoint to self-select new cases.
        """
        try:
            rows = self._execute(
                "SELECT * FROM patients "
                "WHERE (assigned_radiologist_id IS NULL OR assigned_radiologist_id = 0) "
                "AND status NOT IN ('archived') "
                "ORDER BY registered_at DESC"
            )
            return [d for d in (self._patient_to_dict(p) for p in rows) if d]
        except Exception as e:
            logger.error(f" get_available_patients_for_radiologist: {e}")
            return []

    # STATISTICS 
    
    def get_tb_by_age_group(self) -> dict:
        """
        Joins analyses with patients to return TB Positive counts per age group and gender.
        Age groups: 0-14, 15-24, 25-34, 35-44, 45-54, 55-64, 65+
        Returns:
            {
              'age_groups': ['0-14', '15-24', ...],
              'female':  [tb_count, ...],
              'male':    [tb_count, ...],
              'both':    [tb_count, ...],
              'total_with_age': int,    # analyses that had matchable patient age
            }
        """
        AGE_GROUPS = ['0-14', '15-24', '25-34', '35-44', '45-54', '55-64', '65+']
        try:
            rows = self._execute("""
                SELECT
                    CASE
                        WHEN p.age < 15 THEN '0-14'
                        WHEN p.age < 25 THEN '15-24'
                        WHEN p.age < 35 THEN '25-34'
                        WHEN p.age < 45 THEN '35-44'
                        WHEN p.age < 55 THEN '45-54'
                        WHEN p.age < 65 THEN '55-64'
                        ELSE '65+'
                    END                         AS age_group,
                    LOWER(TRIM(p.gender))       AS gender,
                    COUNT(*)                    AS cnt
                FROM analyses a
                JOIN patients p ON a.patient_id = p.id
                WHERE p.age IS NOT NULL
                  AND a.prediction = 'TB Positive'
                GROUP BY age_group, gender
            """)

            # Build lookup {age_group: {gender: count}}
            lookup = {ag: {} for ag in AGE_GROUPS}
            for r in rows:
                ag     = r.get('age_group')
                gender = r.get('gender') or ''
                cnt    = r.get('cnt', 0)
                if ag in lookup:
                    lookup[ag][gender] = cnt

            female = [lookup[ag].get('female', 0) for ag in AGE_GROUPS]
            male   = [lookup[ag].get('male',   0) for ag in AGE_GROUPS]
            both   = [f + m for f, m in zip(female, male)]

            # Count how many analyses had a matchable patient age
            total_row = self._execute("""
                SELECT COUNT(*) AS cnt
                FROM analyses a
                JOIN patients p ON a.patient_id = p.id
                WHERE p.age IS NOT NULL
            """, fetch='one')
            total_with_age = total_row['cnt'] if total_row else 0

            return {
                'age_groups':      AGE_GROUPS,
                'female':          female,
                'male':            male,
                'both':            both,
                'total_with_age':  total_with_age,
            }
        except Exception as e:
            logger.error(f" get_tb_by_age_group: {e}")
            return {
                'age_groups':      AGE_GROUPS,
                'female':          [0] * 7,
                'male':            [0] * 7,
                'both':            [0] * 7,
                'total_with_age':  0,
            }

    def get_statistics(self):
        try:
            total     = self._execute(
                "SELECT COUNT(*) AS cnt FROM analyses", fetch='one')['cnt']
            yesterday = datetime.now(KIGALI_TZ) - timedelta(days=1)
            recent    = self._execute(
                "SELECT COUNT(*) AS cnt FROM analyses WHERE created_at >= %s",
                (yesterday,), fetch='one')['cnt']
            by_pred_rows = self._execute(
                "SELECT prediction, COUNT(*) AS cnt FROM analyses GROUP BY prediction")
            by_pred = {r['prediction']: r['cnt'] for r in by_pred_rows}
            avg_row  = self._execute(
                "SELECT AVG(confidence) AS avg FROM analyses", fetch='one')
            avg = float(avg_row['avg'] or 0)
            return {
                'total_analyses':     total,
                'by_prediction':      by_pred,
                'tb_positive':        by_pred.get('TB Positive', 0),
                'normal':             by_pred.get('Normal', 0),
                'average_confidence': avg,
                'recent_24h':         recent,
            }
        except Exception as e:
            logger.error(f" get_statistics: {e}")
            return {
                'total_analyses': 0, 'by_prediction': {},
                'tb_positive': 0, 'normal': 0,
                'average_confidence': 0.0, 'recent_24h': 0,
            }

    # AUDIT LOGS 

    def log_action(self, user_id, action, entity_type=None,
                   entity_id=None, details=None, ip_address=None, user_agent=None):
        try:
            self._execute(
                "INSERT INTO audit_logs "
                "(user_id, action, entity_type, entity_id, details, "
                " ip_address, user_agent, created_at) "
                "VALUES (%s,%s,%s,%s,%s,%s,%s,%s)",
                (user_id, action, entity_type, entity_id,
                 details if isinstance(details, str) else json.dumps(details or {}),
                 ip_address, user_agent, datetime.now(KIGALI_TZ)), fetch='none')
        except Exception as e:
            logger.warning(f" log_action: {e}")


# SINGLETON 

db_manager = None

def get_db() -> DatabaseManager:
    global db_manager
    if db_manager is None:
        db_manager = DatabaseManager()
        db_manager.initialize()
        db_manager.create_tables()
    return db_manager


# QUICK TEST 

if __name__ == '__main__':
    print("=" * 60)
    print("Testing MySQL Connection")
    print("=" * 60)
    try:
        db = get_db()
        print("✅ Connected!")
        stats = db.get_statistics()
        print(f"📊 Stats: {stats['total_analyses']} analyses")
        users = db.list_users(limit=5)
        print(f"👥 Users: {len(users)} found")
        patients = db.list_patients(limit=5)
        print(f"🏥 Patients: {len(patients)} found")
        print("✅ All systems ready!")
    except Exception as e:
        print(f"\n Failed: {e}")
        import traceback; traceback.print_exc()