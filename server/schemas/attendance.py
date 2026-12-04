from datetime import date, datetime
from typing import Optional
from uuid import UUID
from pydantic import BaseModel, Field

class AttendanceResponse(BaseModel):
    id: Optional[UUID] = None
    center_id: UUID
    student_id: UUID
    first_name: str
    last_name: Optional[str] = None
    group_id: Optional[UUID] = None
    signed_in: Optional[datetime] = None
    signed_out: Optional[datetime] = None
    created_utc: datetime
    updated_utc: datetime

class AttendanceCreateOrUpdate(BaseModel):
    student_id: UUID
    signed_in: datetime
    signed_out: Optional[datetime] = None
