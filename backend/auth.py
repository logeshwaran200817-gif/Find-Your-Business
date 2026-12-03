
import bcrypt

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, EmailStr
from backend.supabase_store import SupabaseError, supabase_request

router = APIRouter()

class RegisterRequest(BaseModel):
    name: str
    email: EmailStr
    password: str


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


def database_http_error(error: SupabaseError, action: str) -> HTTPException:
    if error.status_code == 503:
        detail = (
            "Supabase is not configured. Add SUPABASE_URL and "
            "SUPABASE_SERVICE_KEY to the project-root .env file, then restart FastAPI."
        )
        status_code = 503
    elif error.status_code == 403 and "permission denied for table" in str(error).lower():
        detail = (
            "Supabase denied table access. Rerun backend/supabase_schema.sql "
            "in the Supabase SQL Editor to apply the service_role grants."
        )
        status_code = 503
    elif error.status_code in (401, 403):
        detail = "Supabase rejected the server key. Check SUPABASE_URL and SUPABASE_SERVICE_KEY in .env."
        status_code = 503
    elif error.status_code == 404:
        detail = "Supabase tables were not found. Run backend/supabase_schema.sql in the Supabase SQL Editor."
        status_code = 503
    else:
        detail = f"Could not {action} in Supabase (HTTP {error.status_code}). Check the Supabase table schema and API settings."
        status_code = 502

    return HTTPException(status_code=status_code, detail=detail)


@router.post("/register")
def register(user: RegisterRequest):
    if len(user.password) < 8:
        raise HTTPException(
            status_code=400,
            detail="Password must contain at least 8 characters"
        )

    hashed_password = bcrypt.hashpw(
        user.password.encode("utf-8"),
        bcrypt.gensalt()
    )

    try:
        supabase_request(
            "users",
            method="POST",
            payload={
                "name": user.name.strip(),
                "email": str(user.email).lower(),
                "password_hash": hashed_password.decode("utf-8"),
            },
        )
    except SupabaseError as error:
        if error.status_code == 409:
            raise HTTPException(
                status_code=400,
                detail="Email already registered",
            ) from error
        raise database_http_error(error, "save your account") from error

    return {"message": "Registration successful"}


@router.post("/login")
def login(user: LoginRequest):
    try:
        users = supabase_request(
            "users",
            params={
                "email": f"eq.{str(user.email).lower()}",
                "select": "id,name,email,password_hash",
                "limit": "1",
            },
        )
    except SupabaseError as error:
        raise database_http_error(error, "connect to the online database") from error

    if not users:
        raise HTTPException(status_code=401, detail="Invalid email or password")

    account = users[0]
    stored_hash = account["password_hash"].encode("utf-8")

    if not bcrypt.checkpw(user.password.encode("utf-8"), stored_hash):
        raise HTTPException(status_code=401, detail="Invalid email or password")

    try:
        supabase_request(
            "login_history",
            method="POST",
            payload={"user_id": account["id"]},
        )
    except SupabaseError as error:
        raise database_http_error(error, "save sign-in history") from error

    return {
        "message": "Login successful",
        "user": {
            "id": account["id"],
            "name": account["name"],
            "email": account["email"],
        }
    }
