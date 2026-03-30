from flask import Blueprint, request, jsonify, session
from database import Database
from controllers.auth_controller import login_required
import pandas as pd
import io

enrollment_bp = Blueprint('enrollment', __name__, url_prefix='/api/enrollments')

@enrollment_bp.route('/student/<student_id>', methods=['GET'])
@login_required
def get_student_info(student_id):
    """Get student information including program and year level"""
    db = Database()
    with db.get_connection() as conn:
        student = conn.execute("""
            SELECT s.*, p.code as program_code, p.name as program_name
            FROM students s
            LEFT JOIN programs p ON s.program_id = p.id
            WHERE s.id = ?
        """, (student_id,)).fetchone()
        
        if not student:
            return jsonify({'error': 'Student not found'}), 404
        
        return jsonify(dict(student))

@enrollment_bp.route('/subjects/<student_id>', methods=['GET'])
@login_required
def get_available_subjects(student_id):
    """Get subjects available for enrollment for a specific student"""
    db = Database()
    with db.get_connection() as conn:
        # Get student info
        student = conn.execute("SELECT program_id, year_level FROM students WHERE id = ?", (student_id,)).fetchone()
        if not student:
            return jsonify({'error': 'Student not found'}), 404
        
        # Parse year level (e.g., "1st Year" -> 1)
        year_map = {"1st Year": 1, "2nd Year": 2, "3rd Year": 3, "4th Year": 4}
        student_year = year_map.get(student['year_level'], 1)
        
        # Get all subjects for student's program
        all_subjects = conn.execute("""
            SELECT s.*, 
                   CASE WHEN e.id IS NOT NULL THEN 1 ELSE 0 END as is_enrolled
            FROM subjects s
            LEFT JOIN enrollments e ON s.id = e.subject_id AND e.student_id = ?
            WHERE s.program_id = ?
            ORDER BY s.year_level, s.semester, s.code
        """, (student_id, student['program_id'])).fetchall()
        
        # Separate into regular year and other years
        regular_subjects = []
        other_year_subjects = []
        
        for subject in all_subjects:
            subject_dict = dict(subject)
            if subject_dict['year_level'] == student_year:
                regular_subjects.append(subject_dict)
            else:
                other_year_subjects.append(subject_dict)
        
        return jsonify({
            'regular_subjects': regular_subjects,
            'other_year_subjects': other_year_subjects,
            'student_year': student_year
        })

@enrollment_bp.route('', methods=['POST'])
@login_required
def create_enrollment():
    """Enroll a student in a subject"""
    data = request.get_json()
    
    student_id = data.get('student_id')
    subject_id = data.get('subject_id')
    
    if not student_id or not subject_id:
        return jsonify({'error': 'Student ID and Subject ID are required'}), 400
    
    db = Database()
    with db.get_connection() as conn:
        # Check if already enrolled
        existing = conn.execute("""
            SELECT id FROM enrollments 
            WHERE student_id = ? AND subject_id = ?
        """, (student_id, subject_id)).fetchone()
        
        if existing:
            return jsonify({'error': 'Student already enrolled in this subject'}), 409
        
        # Create enrollment
        conn.execute("""
            INSERT INTO enrollments (student_id, subject_id, status, enrolled_by)
            VALUES (?, ?, 'Enrolled', ?)
        """, (student_id, subject_id, session.get('username', 'admin')))
        
        conn.commit()
    
    return jsonify({'success': True, 'message': 'Student enrolled successfully'}), 201

@enrollment_bp.route('/<int:enrollment_id>', methods=['DELETE'])
@login_required
def delete_enrollment(enrollment_id):
    """Drop an enrollment"""
    db = Database()
    with db.get_connection() as conn:
        enrollment = conn.execute("SELECT id FROM enrollments WHERE id = ?", (enrollment_id,)).fetchone()
        if not enrollment:
            return jsonify({'error': 'Enrollment not found'}), 404
        
        conn.execute("DELETE FROM enrollments WHERE id = ?", (enrollment_id,))
        conn.commit()
    
    return jsonify({'success': True, 'message': 'Enrollment dropped successfully'})

@enrollment_bp.route('/student/<student_id>/enrolled', methods=['GET'])
@login_required
def get_enrolled_subjects(student_id):
    """Get all subjects a student is enrolled in"""
    db = Database()
    with db.get_connection() as conn:
        enrollments = conn.execute("""
            SELECT e.*, s.code, s.name as subject_name, s.units, s.year_level, s.semester,
                   p.code as program_code
            FROM enrollments e
            JOIN subjects s ON e.subject_id = s.id
            JOIN programs p ON s.program_id = p.id
            WHERE e.student_id = ?
            ORDER BY s.year_level, s.semester, s.code
        """, (student_id,)).fetchall()
        
        return jsonify([dict(e) for e in enrollments])

@enrollment_bp.route('/import', methods=['POST'])
@login_required
def import_enrollments():
    """Bulk import enrollments from CSV"""
    if 'file' not in request.files:
        return jsonify({'error': 'No file provided'}), 400
    
    file = request.files['file']
    if file.filename == '':
        return jsonify({'error': 'No file selected'}), 400
    
    try:
        if file.filename.endswith('.csv'):
            df = pd.read_csv(file)
        else:
            df = pd.read_excel(file)
        
        # Find required columns
        student_col = None
        subject_col = None
        
        for col in df.columns:
            col_lower = col.lower()
            if col_lower in ['student_id', 'studentid', 'student id', 'id']:
                student_col = col
            elif col_lower in ['subject_code', 'subjectcode', 'subject', 'code']:
                subject_col = col
        
        if not student_col:
            return jsonify({'error': 'Missing student identifier column'}), 400
        
        if not subject_col:
            return jsonify({'error': 'Missing subject code column'}), 400
        
        success_count = 0
        error_count = 0
        errors = []
        
        db = Database()
        with db.get_connection() as conn:
            for index, row in df.iterrows():
                try:
                    student_id = str(row[student_col]).strip()
                    subject_code = str(row[subject_col]).strip()
                    
                    # Get student
                    student = conn.execute("SELECT id, program_id FROM students WHERE id = ?", (student_id,)).fetchone()
                    if not student:
                        errors.append(f"Row {index+2}: Student {student_id} not found")
                        error_count += 1
                        continue
                    
                    # Get subject
                    subject = conn.execute("""
                        SELECT id FROM subjects 
                        WHERE code = ? AND program_id = ?
                    """, (subject_code, student['program_id'])).fetchone()
                    
                    if not subject:
                        errors.append(f"Row {index+2}: Subject {subject_code} not found for student's program")
                        error_count += 1
                        continue
                    
                    # Check if already enrolled
                    existing = conn.execute("""
                        SELECT id FROM enrollments 
                        WHERE student_id = ? AND subject_id = ?
                    """, (student_id, subject['id'])).fetchone()
                    
                    if existing:
                        errors.append(f"Row {index+2}: Student already enrolled in {subject_code}")
                        error_count += 1
                        continue
                    
                    # Create enrollment
                    conn.execute("""
                        INSERT INTO enrollments (student_id, subject_id, status, enrolled_by)
                        VALUES (?, ?, 'Enrolled', ?)
                    """, (student_id, subject['id'], 'import'))
                    
                    success_count += 1
                    
                except Exception as e:
                    errors.append(f"Row {index+2}: {str(e)}")
                    error_count += 1
            
            conn.commit()
        
        return jsonify({
            'success': True,
            'message': f'Import completed: {success_count} enrolled, {error_count} failed',
            'success_count': success_count,
            'error_count': error_count,
            'errors': errors[:20]
        })
    
    except Exception as e:
        return jsonify({'error': f'Error reading file: {str(e)}'}), 400

@enrollment_bp.route('/sample', methods=['GET'])
@login_required
def download_sample():
    """Download sample enrollment CSV template"""
    import csv
    from flask import Response
    
    sample_data = [
        ['student_id', 'subject_code', 'notes'],
        ['2024-001', 'CS101', 'Enroll student in CS101'],
        ['2024-002', 'IS101', 'Enroll student in IS101'],
        ['2024-003', 'IT101', 'Enroll student in IT101']
    ]
    
    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerows(sample_data)
    
    response = Response(output.getvalue(), mimetype='text/csv')
    response.headers['Content-Disposition'] = 'attachment; filename=sample_enrollment.csv'
    return response