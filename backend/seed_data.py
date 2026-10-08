"""
Seed data script to populate realistic demo data in the database.
Usage:
    cd backend
    .\\venv\\Scripts\\python.exe seed_data.py
"""

import sys
import os
from datetime import datetime, timedelta, timezone

from database import SessionLocal
from models import User, Category, Profile, Booking, Review


def seed_data():
    db = SessionLocal()
    try:
        print("Starting data seeding...")

        # -------------------------------------------------------------
        # 1. Categories Creation
        # -------------------------------------------------------------
        candidate_categories = [
            {"category_name": "Electrical", "category_type": "Blue Collar"},
            {"category_name": "Tailoring", "category_type": "Skilled Trade"},
            {"category_name": "Cooking", "category_type": "Domestic Services"},
            {"category_name": "Tutoring", "category_type": "Education"},
            {"category_name": "Painting", "category_type": "Home Maintenance"},
            {"category_name": "Mechanics", "category_type": "Automotive"},
            {"category_name": "Cleaning", "category_type": "Domestic Services"},
            {"category_name": "Delivery", "category_type": "Logistics"},
        ]

        existing_cat_names = {
            c.category_name.lower().strip() for c in db.query(Category).all()
        }

        created_categories = []
        for cat_data in candidate_categories:
            if cat_data["category_name"].lower() not in existing_cat_names:
                cat = Category(
                    category_name=cat_data["category_name"],
                    category_type=cat_data["category_type"],
                )
                db.add(cat)
                created_categories.append(cat)

        db.commit()

        # Refresh created categories to get UUIDs
        for c in created_categories:
            db.refresh(c)

        print(f"Created {len(created_categories)} new categories.")

        # Get all categories (including pre-existing and newly created) for profile creation
        all_categories = db.query(Category).all()

        # -------------------------------------------------------------
        # Helper for phone numbers
        # -------------------------------------------------------------
        existing_phones = {
            u.phone_number for u in db.query(User).all()
        }

        def get_unique_phone(start_num: int) -> str:
            curr = start_num
            while str(curr) in existing_phones:
                curr += 1
            phone_str = str(curr)
            existing_phones.add(phone_str)
            return phone_str

        # -------------------------------------------------------------
        # 2. Create 8 Provider Users & Profiles
        # -------------------------------------------------------------
        provider_data_list = [
            {
                "full_name": "Ramesh Kumar",
                "phone": get_unique_phone(9876543210),
                "email": "ramesh.kumar@example.com",
                "category_name": "Electrical",
                "title": "Licensed Electrician & Home Wiring Specialist",
                "description": "Expert in household electrical repairs, short circuit troubleshooting, and light fixture installations.",
                "hourly_rate": 350.0,
                "experience_years": 6,
                "is_active": True,
            },
            {
                "full_name": "Priya Sharma",
                "phone": get_unique_phone(9876543211),
                "email": "priya.sharma@example.com",
                "category_name": "Tailoring",
                "title": "Custom Designer & Boutique Tailor",
                "description": "Specializing in custom dress stitching, suit alterations, and traditional Indian attire.",
                "hourly_rate": 250.0,
                "experience_years": 4,
                "is_active": True,
            },
            {
                "full_name": "Suresh Patel",
                "phone": get_unique_phone(9876543212),
                "email": "suresh.patel@example.com",
                "category_name": "Cooking",
                "title": "Professional Home Chef & Party Catering",
                "description": "Delicious North & South Indian meals prepared hygienically for daily meals or special occasions.",
                "hourly_rate": 450.0,
                "experience_years": 8,
                "is_active": True,
            },
            {
                "full_name": "Anand Verma",
                "phone": get_unique_phone(9876543213),
                "email": "anand.verma@example.com",
                "category_name": "Tutoring",
                "title": "High School Math & Physics Tutor",
                "description": "Dedicated educator with proven track record helping students excel in board exams and entrance test prep.",
                "hourly_rate": 500.0,
                "experience_years": 5,
                "is_active": True,
            },
            {
                "full_name": "Kavita Reddy",
                "phone": get_unique_phone(9876543214),
                "email": "kavita.reddy@example.com",
                "category_name": "Painting",
                "title": "Interior & Exterior Wall Painter",
                "description": "Professional house painting, texture coating, and waterproofing services.",
                "hourly_rate": 300.0,
                "experience_years": 7,
                "is_active": True,
            },
            {
                "full_name": "Rajesh Nair",
                "phone": get_unique_phone(9876543215),
                "email": "rajesh.nair@example.com",
                "category_name": "Mechanics",
                "title": "Automobile & Two-Wheeler Mechanic",
                "description": "On-site bike and car servicing, engine diagnostics, and break-down assistance.",
                "hourly_rate": 400.0,
                "experience_years": 9,
                "is_active": True,
            },
            {
                "full_name": "Sunita Devi",
                "phone": get_unique_phone(9876543216),
                "email": "sunita.devi@example.com",
                "category_name": "Cleaning",
                "title": "Deep House & Office Cleaning Expert",
                "description": "Full home deep cleaning, kitchen degreasing, bathroom sanitization, and sofa shampooing.",
                "hourly_rate": 200.0,
                "experience_years": 2,
                "is_active": False,  # Inactive provider 1
            },
            {
                "full_name": "Manoj Singh",
                "phone": get_unique_phone(9876543217),
                "email": "manoj.singh@example.com",
                "category_name": "Delivery",
                "title": "Express Local Delivery & Courier Runner",
                "description": "Fast and safe pickup & drop services for documents, parcels, and local store items.",
                "hourly_rate": 600.0,
                "experience_years": 10,
                "is_active": False,  # Inactive provider 2
            },
        ]

        created_providers = []
        created_profiles = []

        for p_data in provider_data_list:
            user = User(
                full_name=p_data["full_name"],
                phone_number=p_data["phone"],
                email=p_data["email"],
                user_type="provider",
            )
            db.add(user)
            db.flush()  # Obtain user_id

            # Match category by name
            cat = next(
                (c for c in all_categories if c.category_name.lower() == p_data["category_name"].lower()),
                all_categories[0]
            )

            profile = Profile(
                user_id=user.user_id,
                category_id=cat.category_id,
                title=p_data["title"],
                description=p_data["description"],
                hourly_rate=p_data["hourly_rate"],
                experience_years=p_data["experience_years"],
                is_active=p_data["is_active"],
            )
            db.add(profile)
            created_providers.append(user)
            created_profiles.append(profile)

        db.commit()
        for p in created_profiles:
            db.refresh(p)
        print(f"Created {len(created_providers)} provider users and {len(created_profiles)} profiles.")

        # -------------------------------------------------------------
        # 3. Create 4 Customer Users
        # -------------------------------------------------------------
        customer_data_list = [
            {
                "full_name": "Amitabh Roy",
                "phone": get_unique_phone(9876543218),
                "email": "amitabh.roy@example.com",
            },
            {
                "full_name": "Sneha Banerjee",
                "phone": get_unique_phone(9876543219),
                "email": "sneha.banerjee@example.com",
            },
            {
                "full_name": "Vikram Joshi",
                "phone": get_unique_phone(9876543220),
                "email": "vikram.joshi@example.com",
            },
            {
                "full_name": "Deepika Rao",
                "phone": get_unique_phone(9876543221),
                "email": "deepika.rao@example.com",
            },
        ]

        created_customers = []
        for c_data in customer_data_list:
            user = User(
                full_name=c_data["full_name"],
                phone_number=c_data["phone"],
                email=c_data["email"],
                user_type="customer",
            )
            db.add(user)
            created_customers.append(user)

        db.commit()
        for c in created_customers:
            db.refresh(c)
        print(f"Created {len(created_customers)} customer users.")

        # -------------------------------------------------------------
        # 4. Create 10-12 Bookings
        # -------------------------------------------------------------
        now = datetime.now(timezone.utc)

        bookings_spec = [
            # 4 Paid Bookings (with reviews)
            {
                "client": created_customers[0],
                "profile": created_profiles[0],  # Electrical
                "status": "paid",
                "agreed_price": 700.0,
                "scheduled_time": now - timedelta(days=10),
                "completed_at": now - timedelta(days=10) + timedelta(hours=2),
                "review": {
                    "rating_stars": 5,
                    "comment_text": "Ramesh did a fantastic job fixing our master bedroom wiring. Fast and neat work!",
                },
            },
            {
                "client": created_customers[1],
                "profile": created_profiles[1],  # Tailoring
                "status": "paid",
                "agreed_price": 500.0,
                "scheduled_time": now - timedelta(days=7),
                "completed_at": now - timedelta(days=7) + timedelta(hours=3),
                "review": {
                    "rating_stars": 4,
                    "comment_text": "Stitching quality is really good. Fits perfectly. Delivered right on time.",
                },
            },
            {
                "client": created_customers[2],
                "profile": created_profiles[2],  # Cooking
                "status": "paid",
                "agreed_price": 900.0,
                "scheduled_time": now - timedelta(days=4),
                "completed_at": now - timedelta(days=4) + timedelta(hours=4),
                "review": {
                    "rating_stars": 3,
                    "comment_text": "Food tasted good, but preparations started a bit later than scheduled.",
                },
            },
            {
                "client": created_customers[3],
                "profile": created_profiles[3],  # Tutoring
                "status": "paid",
                "agreed_price": 1000.0,
                "scheduled_time": now - timedelta(days=12),
                "completed_at": now - timedelta(days=12) + timedelta(hours=2),
                "review": {
                    "rating_stars": 5,
                    "comment_text": "Anand is a patient and clear teacher. Helped my child understand physics concepts easily!",
                },
            },
            # 1 Completed Booking
            {
                "client": created_customers[0],
                "profile": created_profiles[4],  # Painting
                "status": "completed",
                "agreed_price": 1200.0,
                "scheduled_time": now - timedelta(days=3),
                "completed_at": now - timedelta(days=3) + timedelta(hours=6),
            },
            # 1 In Progress Booking
            {
                "client": created_customers[1],
                "profile": created_profiles[5],  # Mechanics
                "status": "in_progress",
                "agreed_price": 800.0,
                "scheduled_time": now - timedelta(hours=2),
            },
            # 2 Accepted Bookings
            {
                "client": created_customers[2],
                "profile": created_profiles[0],  # Electrical
                "status": "accepted",
                "agreed_price": 400.0,
                "scheduled_time": now + timedelta(days=2),
            },
            {
                "client": created_customers[3],
                "profile": created_profiles[1],  # Tailoring
                "status": "accepted",
                "agreed_price": 600.0,
                "scheduled_time": now + timedelta(days=4),
            },
            # 2 Pending Bookings
            {
                "client": created_customers[0],
                "profile": created_profiles[2],  # Cooking
                "status": "pending",
                "agreed_price": 900.0,
                "scheduled_time": now + timedelta(days=5),
            },
            {
                "client": created_customers[1],
                "profile": created_profiles[3],  # Tutoring
                "status": "pending",
                "agreed_price": 1000.0,
                "scheduled_time": now + timedelta(days=6),
            },
            # 1 Rejected Booking
            {
                "client": created_customers[2],
                "profile": created_profiles[6],  # Cleaning
                "status": "rejected",
                "agreed_price": 400.0,
                "scheduled_time": now - timedelta(days=5),
            },
            # 1 Cancelled Booking
            {
                "client": created_customers[3],
                "profile": created_profiles[7],  # Delivery
                "status": "cancelled",
                "agreed_price": 600.0,
                "scheduled_time": now - timedelta(days=2),
            },
        ]

        created_bookings = []
        created_reviews = []

        for b_spec in bookings_spec:
            booking = Booking(
                client_id=b_spec["client"].user_id,
                provider_id=b_spec["profile"].user_id,
                profile_id=b_spec["profile"].profile_id,
                status=b_spec["status"],
                agreed_price=b_spec["agreed_price"],
                scheduled_time=b_spec["scheduled_time"],
                completed_at=b_spec.get("completed_at"),
            )
            db.add(booking)
            db.flush()  # Obtain booking_id
            created_bookings.append(booking)

            if b_spec["status"] == "paid" and "review" in b_spec:
                r_info = b_spec["review"]
                review = Review(
                    booking_id=booking.booking_id,
                    reviewer_id=b_spec["client"].user_id,
                    reviewee_id=b_spec["profile"].user_id,
                    rating_stars=r_info["rating_stars"],
                    comment_text=r_info["comment_text"],
                    created_at=b_spec["completed_at"] + timedelta(minutes=30),
                )
                db.add(review)
                created_reviews.append(review)

        db.commit()
        print(f"Created {len(created_bookings)} bookings.")
        print(f"Created {len(created_reviews)} reviews for paid bookings.")

        # -------------------------------------------------------------
        # Summary
        # -------------------------------------------------------------
        status_counts = {}
        for b in created_bookings:
            status_counts[b.status] = status_counts.get(b.status, 0) + 1

        print("\n================ SEED SUMMARY ================")
        print(f"New Categories Created: {len(created_categories)}")
        print(f"New Provider Users Created: {len(created_providers)}")
        print(f"New Provider Profiles Created: {len(created_profiles)}")
        print(f"New Customer Users Created: {len(created_customers)}")
        print(f"New Bookings Created: {len(created_bookings)}")
        print(f"  Status breakdown: {status_counts}")
        print(f"New Reviews Created: {len(created_reviews)}")
        print("==============================================")

    except Exception as e:
        db.rollback()
        print(f"Error during seeding: {e}")
        raise e
    finally:
        db.close()


if __name__ == "__main__":
    seed_data()
