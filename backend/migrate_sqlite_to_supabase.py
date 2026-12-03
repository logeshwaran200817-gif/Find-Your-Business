import sqlite3
from pathlib import Path

from backend.supabase_store import SupabaseError, supabase_request


SQLITE_DATABASE = Path(__file__).resolve().parent / "users.db"


def migrate():
    if not SQLITE_DATABASE.exists():
        raise SystemExit(f"SQLite database not found: {SQLITE_DATABASE}")

    connection = sqlite3.connect(SQLITE_DATABASE)
    connection.row_factory = sqlite3.Row
    try:
        users = connection.execute(
            "SELECT id, name, email, password FROM users ORDER BY id"
        ).fetchall()
        history = connection.execute(
            "SELECT user_id, signed_in_at FROM login_history ORDER BY id"
        ).fetchall()
    except sqlite3.Error as error:
        raise SystemExit(f"Could not read the SQLite data: {error}") from error
    finally:
        connection.close()

    migrated_ids = {}
    migrated_count = 0
    skipped_count = 0

    for user in users:
        existing = supabase_request(
            "users",
            params={"email": f"eq.{user['email'].lower()}", "select": "id", "limit": "1"},
        )
        if existing:
            migrated_ids[user["id"]] = existing[0]["id"]
            skipped_count += 1
            continue

        inserted = supabase_request(
            "users",
            method="POST",
            payload={
                "name": user["name"],
                "email": user["email"].lower(),
                "password_hash": user["password"],
            },
        )
        if not inserted:
            raise SystemExit(f"Supabase did not return the migrated user {user['email']}.")
        migrated_ids[user["id"]] = inserted[0]["id"]
        migrated_count += 1

    migrated_history = 0
    for login in history:
        supabase_user_id = migrated_ids.get(login["user_id"])
        if supabase_user_id is None:
            continue
        supabase_request(
            "login_history",
            method="POST",
            payload={
                "user_id": supabase_user_id,
                "signed_in_at": login["signed_in_at"],
            },
        )
        migrated_history += 1

    print(
        f"Migration complete: {migrated_count} accounts added, "
        f"{skipped_count} accounts already existed, "
        f"{migrated_history} sign-in records copied."
    )


if __name__ == "__main__":
    try:
        migrate()
    except SupabaseError as error:
        raise SystemExit(f"Supabase migration failed: {error}") from error