
import sqlite3
from pathlib import Path

DATABASE = Path(__file__).resolve().parent / "users.db"

connection = sqlite3.connect(DATABASE)
cursor = connection.cursor()

cursor.execute("SELECT id, name, email FROM users")

users = cursor.fetchall()

for user in users:
    print(user)

connection.close()
