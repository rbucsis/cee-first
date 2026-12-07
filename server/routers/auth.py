from fastapi import APIRouter, Depends, HTTPException, status
from psycopg import AsyncConnection
from firebase_admin import auth as firebase_auth
from core.database import get_db_connection
from core.auth import get_current_user
from schemas.auth import OnboardRequest, InviteRequest, LoginRequest
import requests
import os

router = APIRouter(prefix="/api/v1/auth", tags=["Auth"])

def sign_in_email_password(email: str, password: str) -> dict:
    API_KEY = os.environ.get("IDENTITY_PLATFORM_API_KEY")
    URL = f"https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key={API_KEY}"
    resp = requests.post(
        URL,
        json={
            "email": email,
            "password": password,
            "returnSecureToken": True,
        },
        timeout=10,
    )
    resp.raise_for_status()
    return resp.json()

def sendEmailVerificationLink(email):
    try:
        verify_link = firebase_auth.generate_email_verification_link(email, action_code_settings=None)
        print(verify_link)
    except Exception as e:
        print("Failed to generate email verification link: ", e)

@router.post("/register", status_code=status.HTTP_201_CREATED)
async def register_account(
    payload: OnboardRequest,
    db: AsyncConnection = Depends(get_db_connection)
):
    # 1. Create Identity User in GCIP / Firebase
    try:
        user_record = firebase_auth.create_user(
            email=payload.email,
            password=payload.password,
            display_name=f"{payload.first_name} {payload.last_name or ''}".strip(),
            email_verified=False
        )
        gcp_sid = user_record.uid
    except firebase_auth.EmailAlreadyExistsError:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="An account with this email address already exists."
        )
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Failed to create identity account: {str(e)}"
        )

    # 2. Populate PostgreSQL (orgs, users, org_users, centers, center_users)
    try:
        async with db.cursor() as cur:
            async with db.transaction():
                # A. Create Org (Using center_name)
                await cur.execute(
                    """
                    INSERT INTO cee_dev.orgs (name, address_1, address_2, city, province, postal_code, email, phone)
                    VALUES (%s, %s, %s, %s, %s, %s, %s, %s)
                    RETURNING id;
                    """,
                    (
                        payload.center_name, payload.address_1, payload.address,
                        payload.city, payload.province, payload.postal_code,
                        payload.email, payload.phone
                    )
                )
                org_id = (await cur.fetchone())["id"]

                # B. Create User with GCIP sid
                await cur.execute(
                    """
                    INSERT INTO cee_dev.users (sid, first_name, last_name, email)
                    VALUES (%s, %s, %s, %s)
                    RETURNING id;
                    """,
                    (gcp_sid, payload.first_name, payload.last_name, payload.email)
                )
                user_id = (await cur.fetchone())["id"]

                # C. Link User to Org as ADMIN
                await cur.execute(
                    """
                    INSERT INTO cee_dev.org_users (user_id, org_id, org_role)
                    VALUES (%s, %s, 'ADMIN');
                    """,
                    (user_id, org_id)
                )

                # D. Create Primary Center
                await cur.execute(
                    """
                    INSERT INTO cee_dev.centers (org_id, name, address_1, address_2, city, province, postal_code)
                    VALUES (%s, %s, %s, %s, %s, %s, %s)
                    RETURNING id;
                    """,
                    (
                        org_id, payload.center_name, payload.address_1,
                        payload.address_2, payload.city,
                        payload.province, payload.postal_code
                    )
                )
                center_id = (await cur.fetchone())["id"]

                # E. Link User to Center
                await cur.execute(
                    """
                    INSERT INTO cee_dev.center_users (user_id, center_id)
                    VALUES (%s, %s);
                    """,
                    (user_id, center_id)
                )

        sendEmailVerificationLink(payload.email)

    except Exception as db_error:
        # DB ROLLBACK: Delete GCIP account if database insertion fails
        if gcp_sid:
            firebase_auth.delete_user(gcp_sid)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Database setup failed. Registration rolled back: {str(db_error)}"
        )

    return {"status": "ok", "message": "Center and Director account successfully registered."}

@router.post("/invite", status_code=status.HTTP_204_NO_CONTENT)
async def invite_user(
    req: InviteRequest,
    current_user: dict = Depends(get_current_user),
    db: AsyncConnection = Depends(get_db_connection)
):
    async with db.cursor() as cur:
        await cur.execute("""
            SELECT id FROM cee_dev.users
            WHERE email = %s
            LIMIT 1
        """, (req.email,))

        user = await cur.fetchone()

        if not user:

            password = 'abc123' # Generate a random password

            try:
                user_record = firebase_auth.create_user(
                    email=req.email,
                    password=password,
                    display_name=f"{req.first_name} {req.last_name or ''}".strip(),
                    email_verified=False
                )
                gcp_sid = user_record.uid

                try:
                    async with db.transaction():
                        await cur.execute(
                            """
                            INSERT INTO cee_dev.users (sid, first_name, last_name, email)
                            VALUES (%s, %s, %s, %s)
                            RETURNING id;
                            """,
                            (gcp_sid, req.first_name, req.last_name, req.email)
                        )
                        user = await cur.fetchone()
                        user_id = user["id"]
        
                        # C. Link User to Org as ADMIN
                        await cur.execute(
                            """
                            INSERT INTO cee_dev.org_users (user_id, org_id, org_role)
                            VALUES (%s, %s, 'USER');
                            """,
                            (user_id, current_user['org_id'])
                        )
        
                        # E. Link User to Center
                        await cur.execute(
                            """
                            INSERT INTO cee_dev.center_users (user_id, center_id, user_role)
                            VALUES (%s, %s %s);
                            """,
                            (user_id, current_user['center_id'], req['role'],)
                        )

                except Exception as db_error:
                        # DB ROLLBACK: Delete GCIP account if database insertion fails
                        if gcp_sid:
                            firebase_auth.delete_user(gcp_sid)
                        raise HTTPException(
                            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                            detail=f"Database setup failed. Registration rolled back: {str(db_error)}"
                        )
                    
            except firebase_auth.EmailAlreadyExistsError:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="An account with this email address already exists."
                )
            except Exception as e:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"Failed to create identity account: {str(e)}"
                )        

    sendEmailVerificationLink(req.email)

@router.post("/login")
async def login(
    req: LoginRequest,
    db: AsyncConnection = Depends(get_db_connection)
):
    try:
        token = sign_in_email_password(req.email, req.password)
        decoded_token = firebase_auth.verify_id_token(token.get('idToken'))
    except Exception as e:
        raise HTTPException(400, "Incorrect Email or Password")

    return decoded_token

@router.post("/logout")
async def logout(

):
    ...

@router.post("/refresh")
async def refresh_token(

):
    ...