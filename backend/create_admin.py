"""
Create Admin User Script
Run this to create your first admin user
"""

from database import get_db
from werkzeug.security import generate_password_hash
import sys

def create_admin():
    print("="*60)
    print("TB DETECTION AI - CREATE ADMIN USER")
    print("="*60)
    
    try:
        db = get_db()
        print("✅ Database connected")
        
        # Admin credentials
        email = input("\nEnter admin email (default: admin@hospital.rw): ").strip() or "admin@hospital.rw"
        password = input("Enter admin password (default: Admin@123): ").strip() or "Admin@123"
        name = input("Enter admin name (default: System Administrator): ").strip() or "System Administrator"
        department = input("Enter department (default: Administration): ").strip() or "Administration"
        
        # Check if user already exists
        existing = db.get_user_by_email(email)
        if existing:
            print(f"\n  User with email {email} already exists!")
            update = input("Update to admin role? (y/n): ").strip().lower()
            if update == 'y':
                success = db.update_user(
                    user_id=existing['id'],
                    role='admin'
                )
                if success:
                    print(f"\n✅ User updated to admin role!")
                    print(f"Email: {email}")
                    print(f"Role: admin")
                else:
                    print("\n Failed to update user")
                return
            else:
                print("\nOperation cancelled")
                return
        
        # Create new admin user
        password_hash = generate_password_hash(password, method='pbkdf2:sha256')
        
        admin_user = db.create_user(
            email=email,
            password_hash=password_hash,
            name=name,
            role='admin',
            department=department,
            phone=''
        )
        
        if admin_user:
            print(f"\n✅ Admin user created successfully!")
            print(f"\nLogin Credentials:")
            print(f"Email: {email}")
            print(f"Password: {password}")
            print(f"Role: admin")
            print(f"\n  IMPORTANT: Change this password after first login!")
        else:
            print("\n Failed to create admin user")
            
    except Exception as e:
        print(f"\n Error: {str(e)}")
        import traceback
        traceback.print_exc()
        sys.exit(1)

if __name__ == '__main__':
    create_admin()