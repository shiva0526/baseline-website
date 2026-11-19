from datetime import date, timedelta, datetime
from typing import Dict, List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session
from sqlalchemy import and_
from io import BytesIO
import pandas as pd
import calendar 

from .. import models, schemas
from ..database import get_db
from ..deps import require_role, get_current_user
from .. import auth_utils

router = APIRouter(prefix="/attendance", tags=["attendance"])

# ---------------------------
# GENERATE REPORT (Excel)
# ---------------------------
@router.get("/report", response_class=StreamingResponse)
def generate_attendance_report(
    month: Optional[int] = Query(None, description="Month 1-12"),
    year: Optional[int] = Query(None, description="Year"),
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    # Security: Ensure only coaches or admins can download reports
    if current_user.role not in ["coach", "admin"]:
        raise HTTPException(status_code=403, detail="Not authorized to access reports")

    players = db.query(models.Player).all()
    report_data = []

    today = date.today()
    target_year = year or today.year
    target_month = month or today.month
    month_name = calendar.month_name[target_month]

    for player in players:
        total_classes_expected = 0
        program_name = player.program or ""
        
        if "2-Day" in program_name:
            total_classes_expected = 8
        elif "4-Day" in program_name:
            total_classes_expected = 16

        attended_count = 0
        for record in player.attendance:
            if record.status:
                rec_date = record.date
                if isinstance(rec_date, datetime):
                    rec_date = rec_date.date()
                if rec_date.year == target_year and rec_date.month == target_month:
                    attended_count += 1

        is_active = "Active" if attended_count > 0 else "Inactive"
        
        report_data.append({
            "Player Name": player.name,
            "Batch": player.batch or "Batch 1",
            "Month": f"{month_name} {target_year}",
            "Program": program_name,
            "Total Expected Classes": total_classes_expected,
            "Attended Classes": attended_count,
            "Status": is_active
        })

    # Create DataFrame
    df = pd.DataFrame(report_data)
    
    # Create Excel buffer
    buffer = BytesIO()
    with pd.ExcelWriter(buffer, engine='openpyxl') as writer:
        df.to_excel(writer, index=False, sheet_name=f"Attendance {month_name}")
    
    buffer.seek(0)
    
    headers = {
        'Content-Disposition': f'attachment; filename="attendance_report_{month_name}_{target_year}.xlsx"'
    }
    
    return StreamingResponse(buffer, headers=headers, media_type='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')


# ---------------------------
# GET all players with attendance count
# ---------------------------
@router.get("/", response_model=List[schemas.PlayerOut])
def get_players(
    month: Optional[int] = Query(None),
    year: Optional[int] = Query(None),
    db: Session = Depends(get_db)
):
    players = db.query(models.Player).all()
    result = []
    today = date.today()
    target_year = year or today.year
    target_month = month or today.month

    for p in players:
        attended_count = 0
        for rec in p.attendance:
            if rec.status:
                rec_date = rec.date
                if isinstance(rec_date, datetime):
                    rec_date = rec_date.date()
                if rec_date.year == target_year and rec_date.month == target_month:
                    attended_count += 1

        result.append({
            "id": p.id,
            "name": p.name,
            "program": p.program,
            "batch": p.batch,
            "phone": p.phone,
            "avatar": p.avatar,
            "gender": p.gender,
            "age": p.age,
            "joining_date": p.joining_date,
            "created_at": p.created_at,
            "attendedClasses": attended_count,
            "weeklyAttendance": 0,
            "performance_ratings": p.performance_ratings or {}
        })
    return result


# ---------------------------
# GET attendance for a specific date
# ---------------------------
@router.get("/{day}", response_model=Dict[int, bool])
def get_attendance_for_date(day: date, db: Session = Depends(get_db)):
    """Get attendance status for all players on a specific date"""
    records = (
        db.query(models.Attendance)
        .filter(models.Attendance.date == day)
        .all()
    )
    return {rec.player_id: rec.status for rec in records}


# ---------------------------
# BULK update attendance
# ---------------------------
@router.put("/{day}")
def bulk_update_attendance(day: date, payload: Dict[str, Dict[int, bool]], db: Session = Depends(get_db)):
    """
    Payload: { "attendance": { "1": true, "2": false } }
    """
    incoming = payload.get("attendance")
    if incoming is None:
        raise HTTPException(status_code=400, detail="Missing 'attendance' in request body")

    for pid, present in incoming.items():
        rec = db.query(models.Attendance).filter(
            and_(models.Attendance.player_id == int(pid), models.Attendance.date == day)
        ).first()
        if rec:
            rec.status = present   # boolean
        else:
            rec = models.Attendance(player_id=int(pid), date=day, status=present)
            db.add(rec)

    db.commit()
    return {"status": "ok", "date": day.isoformat(), "updated": len(incoming)}
