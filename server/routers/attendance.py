from typing import List, Optional
from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException, status
from psycopg import AsyncConnection
from core.auth import get_current_user
from core.database import get_db_connection
from schemas.attendance import AttendanceResponse, AttendanceCreateOrUpdate
from datetime import date, datetime

router = APIRouter(prefix="/api/v1", tags=["Attendance"])

@router.post(
    "/centers/{center_id}/attendance",
    response_model=AttendanceResponse
)
async def create_attendance(
    center_id: UUID,
    payload: AttendanceCreateOrUpdate,
    current_user: dict = Depends(get_current_user),
    db: AsyncConnection = Depends(get_db_connection),
):
    async with db.cursor() as cur:
        await cur.execute("""
            INSERT INTO cee_dev.attendance(created_by, updated_by, center_id, student_id, signed_in, signed_out)
            VALUES(%s, %s, %s, %s, %s, %s)
            RETURNING *
        """,
        (
            current_user["id"],
            current_user["id"],
            center_id,
            payload.student_id,
            payload.signed_in,
            payload.signed_out
        ))

        attendance = await cur.fetchone()

        await cur.execute("""
            SELECT
                first_name,
                last_name
            FROM cee_dev.students
            WHERE id = %s and record_status = 'Active'
        """, (attendance.get('student_id'),))

        student = await cur.fetchone()

    if not attendance:
        raise HTTPException(404, "Attendance Record not found")
    
    if not student:
        raise HTTPException(404, "Student not found or has been deleted.")

    attendance['first_name'] = student['first_name']
    attendance['last_name'] = student['last_name']

    return attendance
    

@router.get(
    "/centers/{center_id}/attendance",
    response_model=List[AttendanceResponse]
)
async def get_attendance(
    center_id: UUID,
    date: Optional[date] = None,
    all_students: Optional[bool] = False,
    current_user: dict = Depends(get_current_user),
    db: AsyncConnection = Depends(get_db_connection),
):
    query = f"""
        SELECT
            a.id,
            s.center_id,
            s.id AS student_id,
            s.first_name,
            s.last_name,
            s.group_id,
            a.signed_in,
            a.signed_out,
            COALESCE(a.created_utc, s.created_utc) AS created_utc,
            COALESCE(a.updated_utc, s.updated_utc) AS updated_utc
        FROM cee_dev.students s
        {'LEFT' if all_students else ''} JOIN cee_dev.attendance a ON a.student_id = s.id
    """
    params = []

    if date:
        query += """
            AND DATE(a.signed_in) = %s
        """
        params.append(date)

    params.append(center_id)
    query += """
        WHERE s.record_status = 'Active'
        AND s.center_id = %s
        ORDER BY a.signed_in DESC NULLS LAST, a.updated_utc DESC
    """
    
    async with db.cursor() as cur:
        await cur.execute(query,params)
        attendance = await cur.fetchall()

    return attendance

@router.put(
    "/attendance/{attendance_id}",
    response_model=AttendanceResponse
)
async def create_attendance(
    attendance_id: UUID,
    payload: AttendanceCreateOrUpdate,
    current_user: dict = Depends(get_current_user),
    db: AsyncConnection = Depends(get_db_connection),
):
    async with db.cursor() as cur:
        await cur.execute("""
            UPDATE cee_dev.attendance
                SET updated_by = %s, 
                student_id = %s,
                signed_in = %s,
                signed_out = %s
            WHERE id = %s
            RETURNING *
        """,
        (
            current_user["id"],
            payload.student_id,
            payload.signed_in,
            payload.signed_out,
            attendance_id
        ))

        attendance = await cur.fetchone()

        await cur.execute("""
            SELECT
                first_name,
                last_name
            FROM cee_dev.students
            WHERE id = %s and record_status = 'Active'
        """, (attendance.get('student_id'),))

        student = await cur.fetchone()

    if not attendance:
        raise HTTPException(404, "Attendance Record not found")
    
    if not student:
        raise HTTPException(404, "Student not found or has been deleted.")

    attendance['first_name'] = student['first_name']
    attendance['last_name'] = student['last_name']

    return attendance

@router.delete('/attendance/{attendance_id}', status_code=status.HTTP_204_NO_CONTENT)
async def delete_attendance(
    attendance_id: UUID,
    current_user: dict = Depends(get_current_user),
    db: AsyncConnection = Depends(get_db_connection),
):
    async with db.cursor() as cur:
        await cur.execute("""
            DELETE FROM cee_dev.attendance
            WHERE id = %s
            RETURNING *
        """,(attendance_id,))