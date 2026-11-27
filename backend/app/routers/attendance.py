from datetime import date, timedelta, datetime
from typing import Dict, List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session
from sqlalchemy import and_
from io import BytesIO
from openpyxl import Workbook
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter
import pandas as pd
import calendar 

from .. import models, schemas
from ..database import get_db
from ..deps import require_role, get_current_user
from .. import auth_utils

router = APIRouter(prefix="/attendance", tags=["attendance"])


def _ordered_batches(batch_names: List[str]) -> List[str]:
    """Keep Batch 1 and Batch 2 first, followed by any other batch names sorted."""
    default_order = ["Batch 1", "Batch 2"]
    extra = sorted(b for b in set(batch_names) if b not in default_order)
    return [b for b in default_order if b in batch_names] + extra


def _build_daily_attendance_workbook(
    db: Session,
    target_date: date,
    selected_ids: Optional[set[int]] = None,
) -> BytesIO:
    """Build a daily attendance Excel report grouped by batch."""
    player_query = db.query(models.Player)
    att_query = db.query(models.Attendance).filter(
        and_(models.Attendance.date == target_date, models.Attendance.status == True)
    )
    if selected_ids is not None:
        player_query = player_query.filter(models.Player.id.in_(selected_ids))
        att_query = att_query.filter(models.Attendance.player_id.in_(selected_ids))

    players = player_query.all()
    present_records = att_query.all()
    present_ids = {rec.player_id for rec in present_records}

    batch_totals: Dict[str, int] = {"Batch 1": 0, "Batch 2": 0}
    batch_present: Dict[str, List[models.Player]] = {"Batch 1": [], "Batch 2": []}

    for player in players:
        batch_name = (player.batch or "Batch 1").strip() or "Batch 1"
        batch_totals[batch_name] = batch_totals.get(batch_name, 0) + 1
        if batch_name not in batch_present:
            batch_present[batch_name] = []
        if player.id in present_ids:
            batch_present[batch_name].append(player)

    batches = _ordered_batches(list(batch_totals.keys()))
    for batch_name in batches:
        batch_present[batch_name].sort(key=lambda p: (p.name or "").lower())

    total_present = sum(len(batch_present[b]) for b in batches)
    total_students = len(players)

    wb = Workbook()
    ws = wb.active
    ws.title = f"Attendance {target_date.strftime('%d %b %Y')}"

    title_font = Font(bold=True, size=14)
    section_font = Font(bold=True, size=11)
    header_font = Font(bold=True, color="FFFFFF")
    bold_font = Font(bold=True)
    header_fill = PatternFill(start_color="1F2937", end_color="1F2937", fill_type="solid")
    summary_fill = PatternFill(start_color="F3F4F6", end_color="F3F4F6", fill_type="solid")
    thin_border = Border(
        left=Side(style="thin", color="D1D5DB"),
        right=Side(style="thin", color="D1D5DB"),
        top=Side(style="thin", color="D1D5DB"),
        bottom=Side(style="thin", color="D1D5DB"),
    )

    # Report Title & Overall Summary
    ws.append(["Daily Attendance Report"])
    ws.merge_cells("A1:C1")
    ws["A1"].font = title_font

    ws.append(["Date", target_date.strftime("%d %b %Y (%A)")])
    ws.append(["Total Students Present", total_present])
    ws.append(["Total Students", total_students])
    for row_idx in range(2, 5):
        ws.cell(row=row_idx, column=1).font = bold_font
        ws.cell(row=row_idx, column=1).fill = summary_fill
        ws.cell(row=row_idx, column=1).border = thin_border
        ws.cell(row=row_idx, column=2).border = thin_border
        ws.cell(row=row_idx, column=2).alignment = Alignment(horizontal="left")

    ws.append([])

    # Batch Summary Table
    ws.append(["Batch Summary"])
    ws.cell(row=ws.max_row, column=1).font = section_font

    ws.append(["Batch", "Students Present", "Total Students"])
    summary_header_row = ws.max_row
    for col_idx in range(1, 4):
        cell = ws.cell(row=summary_header_row, column=col_idx)
        cell.font = header_font
        cell.fill = header_fill
        cell.border = thin_border

    for batch_name in batches:
        ws.append([batch_name, len(batch_present[batch_name]), batch_totals[batch_name]])
        row_idx = ws.max_row
        for col_idx in range(1, 4):
            cell = ws.cell(row=row_idx, column=col_idx)
            cell.border = thin_border
            if col_idx > 1:
                cell.alignment = Alignment(horizontal="center")

    # Student Names Grouped by Batch
    for batch_name in batches:
        present_list = batch_present[batch_name]
        ws.append([])
        ws.append([f"{batch_name} — Present Students ({len(present_list)} / {batch_totals[batch_name]})"])
        ws.cell(row=ws.max_row, column=1).font = section_font

        ws.append(["S.No", "Student Name", "Program"])
        table_header_row = ws.max_row
        for col_idx in range(1, 4):
            cell = ws.cell(row=table_header_row, column=col_idx)
            cell.font = header_font
            cell.fill = header_fill
            cell.border = thin_border

        if present_list:
            for idx, player in enumerate(present_list, start=1):
                ws.append([idx, player.name, player.program or ""])
                row_idx = ws.max_row
                for col_idx in range(1, 4):
                    cell = ws.cell(row=row_idx, column=col_idx)
                    cell.border = thin_border
                    if col_idx == 1:
                        cell.alignment = Alignment(horizontal="center")
        else:
            ws.append(["-", "No students present", ""])
            row_idx = ws.max_row
            for col_idx in range(1, 4):
                ws.cell(row=row_idx, column=col_idx).border = thin_border

    # Auto-fit column widths
    col_widths = {1: 24, 2: 28, 3: 18}
    for row in ws.iter_rows(min_row=2):
        for cell in row:
            val = str(cell.value or "")
            # Skip wide section title strings in column A from stretching col A excessively
            if cell.column == 1 and ("Present Students" in val or "Batch Summary" in val):
                continue
            col_widths[cell.column] = max(col_widths.get(cell.column, 12), min(len(val) + 4, 42))

    for col_idx, width in col_widths.items():
        ws.column_dimensions[get_column_letter(col_idx)].width = width

    buffer = BytesIO()
    wb.save(buffer)
    buffer.seek(0)
    return buffer


# ---------------------------
# GENERATE REPORT (Excel)
# ---------------------------
@router.get("/report", response_class=StreamingResponse)
def generate_attendance_report(
    report_date: Optional[date] = Query(None, alias="date", description="Specific date YYYY-MM-DD for daily report"),
    month: Optional[int] = Query(None, description="Month 1-12"),
    year: Optional[int] = Query(None, description="Year"),
    player_ids: Optional[str] = Query(None, description="Comma-separated player IDs to include"),
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    # Security: Ensure only coaches or admins can download reports
    if current_user.role not in ["coach", "admin"]:
        raise HTTPException(status_code=403, detail="Not authorized to access reports")

    selected_ids: Optional[set[int]] = None
    if player_ids is not None and player_ids.strip() != "":
        try:
            selected_ids = {int(pid.strip()) for pid in player_ids.split(",") if pid.strip()}
        except ValueError:
            raise HTTPException(status_code=400, detail="Invalid player_ids parameter")

    suffix = "_selected" if selected_ids is not None else ""

    if report_date is not None:
        buffer = _build_daily_attendance_workbook(db, report_date, selected_ids)
        headers = {
            'Content-Disposition': f'attachment; filename="attendance_report_{report_date.isoformat()}{suffix}.xlsx"'
        }
        return StreamingResponse(
            buffer,
            headers=headers,
            media_type='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
        )

    player_query = db.query(models.Player)
    if selected_ids is not None:
        player_query = player_query.filter(models.Player.id.in_(selected_ids))
    players = player_query.all()
    report_data = []

    today = date.today()
    target_year = year or today.year
    target_month = month or today.month
    month_name = calendar.month_name[target_month]

    payment_query = db.query(models.Payment).filter(
        and_(
            models.Payment.month == target_month,
            models.Payment.year == target_year,
            models.Payment.paid == True,
        )
    )
    if selected_ids is not None:
        payment_query = payment_query.filter(models.Payment.player_id.in_(selected_ids))
    paid_player_ids = {rec.player_id for rec in payment_query.all()}

    for player in players:
        total_classes_expected = 0
        program_name = player.program or ""
        
        if "2-Day" in program_name:
            total_classes_expected = 8
        elif "3-Day" in program_name:
            total_classes_expected = 12
        elif "4-Day" in program_name:
            total_classes_expected = 16
        elif "5-Day" in program_name:
            total_classes_expected = 20

        attended_count = 0
        for record in player.attendance:
            if record.status:
                rec_date = record.date
                if isinstance(rec_date, datetime):
                    rec_date = rec_date.date()
                if rec_date.year == target_year and rec_date.month == target_month:
                    attended_count += 1

        payment_status = "Paid" if player.id in paid_player_ids else "Unpaid"
        
        report_data.append({
            "Player Name": player.name,
            "Batch": player.batch or "Batch 1",
            "Month": f"{month_name} {target_year}",
            "Program": program_name,
            "Total Expected Classes": total_classes_expected,
            "Attended Classes": attended_count,
            "Payment": payment_status
        })

    # Create DataFrame
    df = pd.DataFrame(
        report_data,
        columns=[
            "Player Name",
            "Batch",
            "Month",
            "Program",
            "Total Expected Classes",
            "Attended Classes",
            "Payment",
        ],
    )
    
    # Create Excel buffer
    buffer = BytesIO()
    with pd.ExcelWriter(buffer, engine='openpyxl') as writer:
        df.to_excel(writer, index=False, sheet_name=f"Attendance {month_name}")
    
    buffer.seek(0)
    
    headers = {
        'Content-Disposition': f'attachment; filename="attendance_report_{month_name}_{target_year}{suffix}.xlsx"'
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
