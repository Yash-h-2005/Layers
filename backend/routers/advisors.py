from fastapi import APIRouter, Depends, HTTPException, Form, UploadFile, File
from sqlalchemy.orm import Session
from typing import List
import shutil
import os
from .. import models, database

router = APIRouter(prefix="/advisors", tags=["Class Advisor"])

# Define the base upload directory
UPLOAD_DIR = "uploads/advisor_docs"

# 1. Admin Logic: Assign a Faculty as a Class Advisor
@router.post("/assign")
def assign_advisor(
    advisor_no: str = Form(...),
    faculty_id: str = Form(...),
    year: int = Form(...),
    semester: int = Form(...),
    section: str = Form(...),
    db: Session = Depends(database.get_db)
):
    # Check if advisor mapping already exists for this class
    existing = db.query(models.ClassAdvisor).filter(
        models.ClassAdvisor.year == year,
        models.ClassAdvisor.section == section
    ).first()
    
    if existing:
        raise HTTPException(status_code=400, detail="Advisor already assigned to this section")

    new_advisor = models.ClassAdvisor(
        advisor_no=advisor_no,
        faculty_id=faculty_id,
        year=year,
        semester=semester,
        section=section
    )
    db.add(new_advisor)
    db.commit()
    return {"message": f"Faculty {faculty_id} assigned as Advisor for Year {year} Sec {section}"}

# 2. Advisor Logic: Fetch ONLY the students belonging to this Advisor
@router.get("/my-class/{faculty_id}")
def get_advisor_class(faculty_id: str, db: Session = Depends(database.get_db)):
    mapping = db.query(models.ClassAdvisor).filter(models.ClassAdvisor.faculty_id == faculty_id).first()
    if not mapping:
        raise HTTPException(status_code=404, detail="You are not assigned as a Class Advisor")

    students = db.query(models.Student).filter(
        models.Student.year == mapping.year,
        models.Student.section == mapping.section
    ).all()
    
    return {
        "class_info": mapping,
        "students": students
    }

# 3. Advisor Logic: Update Student CGPA and Attendance
@router.put("/update-student-stats")
def update_student_stats(
    roll_no: str = Form(...),
    cgpa: float = Form(...),
    attendance: float = Form(...),
    db: Session = Depends(database.get_db)
):
    student = db.query(models.Student).filter(models.Student.roll_no == roll_no).first()
    if not student:
        raise HTTPException(status_code=404, detail="Student not found")
    
    student.cgpa = cgpa
    student.attendance_percentage = attendance
    db.commit()
    return {"message": "Student records updated successfully"}

# 4. FINAL ROBUST Advisor Logic: Upload Timetable or Academic Planner
@router.post("/upload-docs")
async def upload_advisor_docs(
    year: int = Form(...),
    section: str = Form(...),
    type: str = Form(...), 
    file: UploadFile = File(...),
    db: Session = Depends(database.get_db)
):
    try:
        # Create directory path
        class_folder = os.path.join(UPLOAD_DIR, str(year), section)
        os.makedirs(class_folder, exist_ok=True)
        
        # Define and save file
        file_path = os.path.join(class_folder, file.filename)
        with open(file_path, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)
        
        # Format path for DB (Web-friendly slashes)
        db_file_link = file_path.replace("\\", "/")
        
        # Register in Material table with high compatibility
        # We explicitly omit course_id and course_code if they are causing issues
        new_doc = models.Material(
            title=f"{type} - Year {year} ({section})",
            content=f"Official {type}",
            type=type,
            file_link=db_file_link,
            posted_by="Class Advisor",
            course_code="Global"
            # course_id is left out so the DB uses the default NULL
        )
        
        db.add(new_doc)
        db.commit()
        
        return {"message": "Success", "link": db_file_link}
        
    except Exception as e:
        db.rollback() 
        print(f"!!! BACKEND UPLOAD ERROR !!! - advisors.py:118")
        print(f"Reason: {str(e)} - advisors.py:119") 
        print(f"Check if your 'materials' table requires a course_id - advisors.py:120")
        raise HTTPException(
            status_code=500, 
            detail=f"Database Error: {str(e)}"
        )