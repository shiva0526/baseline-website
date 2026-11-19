from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Query
from fastapi.staticfiles import StaticFiles
from sqlalchemy.orm import Session
from typing import List, Optional
from datetime import date, timedelta, datetime
import calendar
import os
import uuid

from .. import models, schemas
from ..database import get_db

# Ensure upload directory exists
UPLOAD_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "static", "avatars")
os.makedirs(UPLOAD_DIR, exist_ok=True)

router = APIRouter(prefix="/players", tags=["players"])

# --- Endpoints ---

@router.get("/", response_model=List[schemas.PlayerOut])
def list_players(
    month: Optional[int] = Query(None, description="Calendar month 1-12"),
    year: Optional[int] = Query(None, description="Calendar year"),
    db: Session = Depends(get_db)
):
    try:
        players = db.query(models.Player).all()
    except Exception as query_err:
        print(f"Error querying players table: {query_err}")
        return []

    result = []
    today = date.today()
    target_year = year or today.year
    target_month = month or today.month

    # Current week range (Monday to Sunday)
    start_of_week = today - timedelta(days=today.weekday())
    end_of_week = start_of_week + timedelta(days=6)
    is_current_month = (target_year == today.year and target_month == today.month)

    for p in players:
        try:
            attended_count_month = 0
            weekly_attendance = 0
            
            p_attendance = getattr(p, "attendance", None) or []
            for record in p_attendance:
                if getattr(record, "status", False):
                    rec_date = getattr(record, "date", None)
                    if isinstance(rec_date, datetime):
                        rec_date = rec_date.date()
                    
                    if rec_date:
                        # Monthly count: matches the target calendar month (resets on the 1st of every month)
                        if rec_date.year == target_year and rec_date.month == target_month:
                            attended_count_month += 1
                        
                        # Weekly count: only calculated when viewing the current active month
                        if is_current_month and (start_of_week <= rec_date <= end_of_week):
                            weekly_attendance += 1

            result.append({
                "id": p.id,
                "name": p.name,
                "program": getattr(p, "program", None),
                "batch": getattr(p, "batch", None),
                "phone": getattr(p, "phone", None), 
                "avatar": getattr(p, "avatar", None),
                "gender": getattr(p, "gender", None),
                "age": getattr(p, "age", None),
                "joining_date": getattr(p, "joining_date", None),
                "created_at": getattr(p, "created_at", None),
                "attendedClasses": attended_count_month, 
                "weeklyAttendance": weekly_attendance,
                "performance_ratings": getattr(p, "performance_ratings", None) or {}
            })
        except Exception as player_err:
            print(f"Error processing player {getattr(p, 'id', 'unknown')}: {player_err}")
            result.append({
                "id": getattr(p, "id", 0),
                "name": getattr(p, "name", "Unknown"),
                "program": getattr(p, "program", None),
                "batch": getattr(p, "batch", None),
                "phone": getattr(p, "phone", None), 
                "avatar": getattr(p, "avatar", None),
                "gender": getattr(p, "gender", None),
                "age": getattr(p, "age", None),
                "joining_date": getattr(p, "joining_date", None),
                "created_at": getattr(p, "created_at", None),
                "attendedClasses": 0, 
                "weeklyAttendance": 0,
                "performance_ratings": getattr(p, "performance_ratings", None) or {}
            })
    
    return result

@router.post("/", response_model=schemas.PlayerOut)
def create_player(payload: schemas.PlayerCreate, db: Session = Depends(get_db)):
    p = models.Player(**payload.model_dump())
    db.add(p)
    db.commit()
    db.refresh(p)

    return {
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
        "attendedClasses": 0,
        "weeklyAttendance": 0,
        "performance_ratings": {}
    }

# --- NEW ENDPOINT: Save Performance Ratings ---
@router.put("/{player_id}/performance", response_model=schemas.PlayerOut)
def update_performance(player_id: int, payload: schemas.PlayerPerformanceUpdate, db: Session = Depends(get_db)):
    p = db.query(models.Player).get(player_id)
    if not p:
        raise HTTPException(404, "Player not found")
    
    # Save the ratings JSON to the database
    p.performance_ratings = payload.ratings
    db.commit()
    db.refresh(p)
    
    today = date.today()
    start_of_week = today - timedelta(days=today.weekday())
    end_of_week = start_of_week + timedelta(days=6)
    
    attended_count_month = 0
    weekly_attendance = 0
    
    for record in getattr(p, "attendance", []) or []:
        if getattr(record, "status", False):
            rec_date = getattr(record, "date", None)
            if isinstance(rec_date, datetime):
                rec_date = rec_date.date()
            if rec_date:
                if rec_date.year == today.year and rec_date.month == today.month:
                    attended_count_month += 1
                if start_of_week <= rec_date <= end_of_week:
                    weekly_attendance += 1

    return {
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
        "attendedClasses": attended_count_month, 
        "weeklyAttendance": weekly_attendance,
        "performance_ratings": p.performance_ratings or {}
    }

# --- UPDATE PLAYER DETAILS ---
@router.put("/{player_id}", response_model=schemas.PlayerOut)
def update_player(player_id: int, payload: schemas.PlayerUpdate, db: Session = Depends(get_db)):
    p = db.query(models.Player).get(player_id)
    if not p:
        raise HTTPException(404, "Player not found")
    
    update_data = payload.model_dump(exclude_unset=True)
    for key, value in update_data.items():
        setattr(p, key, value)
    
    db.commit()
    db.refresh(p)
    
    today = date.today()
    start_of_week = today - timedelta(days=today.weekday())
    end_of_week = start_of_week + timedelta(days=6)
    
    attended_count_month = 0
    weekly_attendance = 0
    for record in getattr(p, "attendance", []) or []:
        if getattr(record, "status", False):
            rec_date = getattr(record, "date", None)
            if isinstance(rec_date, datetime):
                rec_date = rec_date.date()
            if rec_date:
                if rec_date.year == today.year and rec_date.month == today.month:
                    attended_count_month += 1
                if start_of_week <= rec_date <= end_of_week:
                    weekly_attendance += 1

    return {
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
        "attendedClasses": attended_count_month,
        "weeklyAttendance": weekly_attendance,
        "performance_ratings": p.performance_ratings or {}
    }

# --- AVATAR UPLOAD ---
@router.post("/{player_id}/avatar")
async def upload_avatar(player_id: int, file: UploadFile = File(...), db: Session = Depends(get_db)):
    p = db.query(models.Player).get(player_id)
    if not p:
        raise HTTPException(404, "Player not found")
    
    # Validate file type
    if file.content_type not in ["image/jpeg", "image/png", "image/webp"]:
        raise HTTPException(400, "Only JPEG, PNG, and WebP images are allowed")
    
    # Generate unique filename
    ext = file.filename.split(".")[-1] if file.filename else "jpg"
    filename = f"{player_id}_{uuid.uuid4().hex[:8]}.{ext}"
    filepath = os.path.join(UPLOAD_DIR, filename)
    
    # Save file
    contents = await file.read()
    with open(filepath, "wb") as f:
        f.write(contents)
    
    # Update player avatar path
    p.avatar = f"/static/avatars/{filename}"
    db.commit()
    
    return {"avatar_url": p.avatar}

@router.delete("/{player_id}", status_code=204)
def delete_player(player_id: int, db: Session = Depends(get_db)):
    p = db.query(models.Player).get(player_id)
    if not p:
        raise HTTPException(404, "Player not found")
    db.delete(p)
    db.commit()
    return None
