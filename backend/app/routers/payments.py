from datetime import date, datetime
from typing import Dict, List, Optional
import calendar
from io import BytesIO

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import StreamingResponse
from openpyxl import Workbook
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter
from sqlalchemy import and_
from sqlalchemy.orm import Session

from .. import models
from ..database import get_db
from ..deps import require_role

router = APIRouter(prefix="/payments", tags=["payments"])


def _ordered_batches(batch_names: List[str]) -> List[str]:
    """Keep Batch 1 and Batch 2 first, followed by any other batch names sorted."""
    default_order = ["Batch 1", "Batch 2"]
    extra = sorted(b for b in set(batch_names) if b not in default_order)
    return [b for b in default_order if b in batch_names] + extra


def _build_monthly_payment_workbook(db: Session, month: int, year: int) -> BytesIO:
    """Build a monthly fee payment Excel report with summary, batch breakdown, and student lists."""
    players = db.query(models.Player).all()
    records = (
        db.query(models.Payment)
        .filter(and_(models.Payment.month == month, models.Payment.year == year, models.Payment.paid == True))
        .all()
    )
    paid_ids = {rec.player_id for rec in records}

    batch_paid: Dict[str, List[models.Player]] = {"Batch 1": [], "Batch 2": []}
    batch_unpaid: Dict[str, List[models.Player]] = {"Batch 1": [], "Batch 2": []}
    paid_players: List[models.Player] = []
    unpaid_players: List[models.Player] = []

    for player in players:
        batch_name = (player.batch or "Batch 1").strip() or "Batch 1"
        batch_paid.setdefault(batch_name, [])
        batch_unpaid.setdefault(batch_name, [])

        if player.id in paid_ids:
            batch_paid[batch_name].append(player)
            paid_players.append(player)
        else:
            batch_unpaid[batch_name].append(player)
            unpaid_players.append(player)

    batches = _ordered_batches(list(set(batch_paid.keys()) | set(batch_unpaid.keys())))
    paid_players.sort(key=lambda p: ((p.batch or "Batch 1").lower(), (p.name or "").lower()))
    unpaid_players.sort(key=lambda p: ((p.batch or "Batch 1").lower(), (p.name or "").lower()))

    month_name = calendar.month_name[month]

    wb = Workbook()
    ws = wb.active
    ws.title = f"Payments {month_name[:3]} {year}"

    title_font = Font(bold=True, size=14)
    section_font = Font(bold=True, size=11)
    header_font = Font(bold=True, color="FFFFFF")
    bold_font = Font(bold=True)
    header_fill = PatternFill(start_color="1F2937", end_color="1F2937", fill_type="solid")
    summary_fill = PatternFill(start_color="F3F4F6", end_color="F3F4F6", fill_type="solid")
    paid_fill = PatternFill(start_color="DCFCE7", end_color="DCFCE7", fill_type="solid")
    unpaid_fill = PatternFill(start_color="FEE2E2", end_color="FEE2E2", fill_type="solid")
    thin_border = Border(
        left=Side(style="thin", color="D1D5DB"),
        right=Side(style="thin", color="D1D5DB"),
        top=Side(style="thin", color="D1D5DB"),
        bottom=Side(style="thin", color="D1D5DB"),
    )

    # Title & Summary
    ws.append([f"Monthly Fee Payment Report - {month_name} {year}"])
    ws.merge_cells("A1:F1")
    ws["A1"].font = title_font

    ws.append(["Month", f"{month_name} {year}"])
    ws.append(["Total Students Paid", len(paid_players)])
    ws.append(["Total Students Unpaid", len(unpaid_players)])
    ws.append(["Total Students", len(players)])
    for row_idx in range(2, 6):
        ws.cell(row=row_idx, column=1).font = bold_font
        ws.cell(row=row_idx, column=1).fill = summary_fill
        ws.cell(row=row_idx, column=1).border = thin_border
        ws.cell(row=row_idx, column=2).border = thin_border
        ws.cell(row=row_idx, column=2).alignment = Alignment(horizontal="left")

    ws.append([])

    # Batch Summary
    ws.append(["Batch Summary"])
    ws.cell(row=ws.max_row, column=1).font = section_font

    ws.append(["Batch", "Paid Students", "Unpaid Students", "Total Students"])
    summary_header_row = ws.max_row
    for col_idx in range(1, 5):
        cell = ws.cell(row=summary_header_row, column=col_idx)
        cell.font = header_font
        cell.fill = header_fill
        cell.border = thin_border

    for batch_name in batches:
        p_count = len(batch_paid[batch_name])
        u_count = len(batch_unpaid[batch_name])
        ws.append([batch_name, p_count, u_count, p_count + u_count])
        row_idx = ws.max_row
        for col_idx in range(1, 5):
            cell = ws.cell(row=row_idx, column=col_idx)
            cell.border = thin_border
            if col_idx > 1:
                cell.alignment = Alignment(horizontal="center")

    def append_student_table(heading: str, student_list: List[models.Player], status_label: str, status_fill: PatternFill):
        ws.append([])
        ws.append([heading])
        ws.cell(row=ws.max_row, column=1).font = section_font

        ws.append(["S.No", "Student Name", "Batch", "Program", "Phone", "Fee Status"])
        hdr_row = ws.max_row
        for col_idx in range(1, 7):
            cell = ws.cell(row=hdr_row, column=col_idx)
            cell.font = header_font
            cell.fill = header_fill
            cell.border = thin_border

        if student_list:
            for idx, player in enumerate(student_list, start=1):
                ws.append([
                    idx,
                    player.name,
                    (player.batch or "Batch 1").strip() or "Batch 1",
                    player.program or "",
                    player.phone or "",
                    status_label,
                ])
                row_idx = ws.max_row
                for col_idx in range(1, 7):
                    cell = ws.cell(row=row_idx, column=col_idx)
                    cell.border = thin_border
                    if col_idx == 1:
                        cell.alignment = Alignment(horizontal="center")
                    if col_idx == 6:
                        cell.fill = status_fill
                        cell.font = bold_font
                        cell.alignment = Alignment(horizontal="center")
        else:
            ws.append(["-", "None", "", "", "", ""])
            row_idx = ws.max_row
            for col_idx in range(1, 7):
                ws.cell(row=row_idx, column=col_idx).border = thin_border

    append_student_table(f"Paid Students ({len(paid_players)})", paid_players, "Paid", paid_fill)
    append_student_table(f"Unpaid Students ({len(unpaid_players)})", unpaid_players, "Unpaid", unpaid_fill)

    col_widths = {1: 22, 2: 26, 3: 14, 4: 16, 5: 16, 6: 14}
    for row in ws.iter_rows(min_row=2):
        for cell in row:
            val = str(cell.value or "")
            if cell.column == 1 and (
                "Batch Summary" in val
                or "Paid Students (" in val
                or "Unpaid Students (" in val
            ):
                continue
            col_widths[cell.column] = max(col_widths.get(cell.column, 12), min(len(val) + 4, 36))

    for col_idx, width in col_widths.items():
        ws.column_dimensions[get_column_letter(col_idx)].width = width

    buffer = BytesIO()
    wb.save(buffer)
    buffer.seek(0)
    return buffer


@router.get("/", response_model=Dict[int, bool])
def get_payments_for_month(
    month: int = Query(..., ge=1, le=12),
    year: int = Query(..., ge=2000, le=2100),
    db: Session = Depends(get_db),
    current_user: models.User = Depends(require_role("coach", "admin")),
):
    """Get payment status for all players for a specific month and year."""
    records = (
        db.query(models.Payment)
        .filter(and_(models.Payment.month == month, models.Payment.year == year))
        .all()
    )
    return {rec.player_id: rec.paid for rec in records}


@router.put("/")
def bulk_update_payments(
    payload: Dict[str, Dict[int, bool]],
    month: int = Query(..., ge=1, le=12),
    year: int = Query(..., ge=2000, le=2100),
    db: Session = Depends(get_db),
    current_user: models.User = Depends(require_role("coach", "admin")),
):
    """Bulk update payment statuses for a specific month and year."""
    incoming = payload.get("payments")
    if incoming is None:
        raise HTTPException(status_code=400, detail="Missing 'payments' in request body")

    for pid, is_paid in incoming.items():
        player_id = int(pid)
        rec = (
            db.query(models.Payment)
            .filter(
                and_(
                    models.Payment.player_id == player_id,
                    models.Payment.month == month,
                    models.Payment.year == year,
                )
            )
            .first()
        )
        if rec:
            rec.paid = bool(is_paid)
            rec.updated_at = datetime.utcnow()
        else:
            rec = models.Payment(
                player_id=player_id,
                month=month,
                year=year,
                paid=bool(is_paid),
            )
            db.add(rec)

    db.commit()
    return {"status": "ok", "month": month, "year": year, "updated": len(incoming)}


@router.get("/report", response_class=StreamingResponse)
def download_payment_report(
    month: Optional[int] = Query(None, ge=1, le=12),
    year: Optional[int] = Query(None, ge=2000, le=2100),
    db: Session = Depends(get_db),
    current_user: models.User = Depends(require_role("coach", "admin")),
):
    """Generate and download a monthly payment Excel report."""
    today = date.today()
    target_month = month or today.month
    target_year = year or today.year
    month_name = calendar.month_name[target_month]

    buffer = _build_monthly_payment_workbook(db, target_month, target_year)
    headers = {
        "Content-Disposition": f'attachment; filename="payment_report_{month_name}_{target_year}.xlsx"'
    }
    return StreamingResponse(
        buffer,
        headers=headers,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    )
