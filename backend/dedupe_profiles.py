"""
One-off deduplication script for provider profiles.
Finds profiles with the same user_id and category_id, keeps the oldest,
and sets any extra profiles to is_active=False without deleting any rows.
Also handles duplicate provider accounts with the same full_name and category_id
caused by repeated seed script executions.

Usage:
    cd backend
    .\\venv\\Scripts\\python.exe dedupe_profiles.py
"""

from collections import defaultdict
from database import SessionLocal, engine
from models import User, Profile, Category
from sqlalchemy import text


def dedupe_profiles():
    db = SessionLocal()
    changed_count = 0

    try:
        print("Starting provider profile deduplication...")

        # -----------------------------------------------------------------
        # 1. Deduplicate profiles with identical (user_id, category_id)
        # -----------------------------------------------------------------
        # Using ctid in PostgreSQL to reliably identify insertion order (oldest first)
        profiles_by_user_cat = defaultdict(list)
        
        # Query profiles joined with ctid
        query_sql = text(
            "SELECT ctid, profile_id, user_id, category_id, is_active FROM profiles ORDER BY ctid ASC"
        )
        with engine.connect() as conn:
            raw_rows = conn.execute(query_sql).fetchall()

        for row in raw_rows:
            ctid, prof_id, u_id, c_id, is_act = row
            profiles_by_user_cat[(u_id, c_id)].append({
                "profile_id": prof_id,
                "is_active": is_act,
                "ctid": ctid,
            })

        print("\n--- Checking (user_id, category_id) duplicates ---")
        user_cat_duplicates_found = False

        for (u_id, c_id), prof_list in profiles_by_user_cat.items():
            if len(prof_list) > 1:
                user_cat_duplicates_found = True
                oldest = prof_list[0]
                extras = prof_list[1:]
                user = db.query(User).filter(User.user_id == u_id).first()
                cat = db.query(Category).filter(Category.category_id == c_id).first()
                u_name = user.full_name if user else str(u_id)
                c_name = cat.category_name if cat else str(c_id)

                print(f"User '{u_name}' has {len(prof_list)} profiles in category '{c_name}'.")
                print(f"  Keeping oldest profile: {oldest['profile_id']}")

                for extra in extras:
                    if extra["is_active"]:
                        profile_obj = db.query(Profile).filter(Profile.profile_id == extra["profile_id"]).first()
                        if profile_obj:
                            profile_obj.is_active = False
                            changed_count += 1
                            print(f"  [UPDATED] Deactivated duplicate profile: {extra['profile_id']} (is_active -> False)")

        if not user_cat_duplicates_found:
            print("No profiles with duplicate (user_id, category_id) found.")

        # -----------------------------------------------------------------
        # 2. Deduplicate profiles with identical (User.full_name, category_id)
        #    (Root cause from running seed script twice with new phone numbers)
        # -----------------------------------------------------------------
        print("\n--- Checking duplicate provider profiles by (name, category) ---")
        active_profiles = (
            db.query(Profile)
            .join(User, Profile.user_id == User.user_id)
            .join(Category, Profile.category_id == Category.category_id)
            .filter(Profile.is_active == True)
            .order_by(User.created_at.asc(), User.user_id.asc())
            .all()
        )

        profiles_by_name_cat = defaultdict(list)
        for p in active_profiles:
            norm_name = p.user.full_name.strip().lower()
            profiles_by_name_cat[(norm_name, p.category_id)].append(p)

        seed_duplicates_found = False
        for (norm_name, c_id), p_list in profiles_by_name_cat.items():
            if len(p_list) > 1:
                seed_duplicates_found = True
                oldest_p = p_list[0]
                extras = p_list[1:]
                cat_name = oldest_p.category.category_name
                print(f"Provider '{oldest_p.user.full_name}' has {len(p_list)} active profiles in category '{cat_name}'.")
                print(f"  Keeping oldest profile: {oldest_p.profile_id} (User: {oldest_p.user.user_id}, created: {oldest_p.user.created_at})")

                for extra_p in extras:
                    extra_p.is_active = False
                    changed_count += 1
                    print(
                        f"  [UPDATED] Deactivated duplicate profile: {extra_p.profile_id} "
                        f"(User: {extra_p.user.user_id}, phone: {extra_p.user.phone_number}, created: {extra_p.user.created_at}) -> is_active=False"
                    )

        if not seed_duplicates_found:
            print("No active duplicate profiles found by provider name and category.")

        db.commit()
        print(f"\nDeduplication complete. Total profiles deactivated: {changed_count}")

    except Exception as e:
        db.rollback()
        print(f"Error during deduplication: {e}")
        raise e
    finally:
        db.close()


if __name__ == "__main__":
    dedupe_profiles()
