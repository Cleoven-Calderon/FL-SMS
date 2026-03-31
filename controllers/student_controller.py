from flask import Blueprint, request, jsonify
from database import Database
from controllers.auth_controller import login_required

student_bp = Blueprint('student', __name__, url_prefix='/api/students')

@student_bp.route('', methods=['GET'])
@login_required
def list_students():
    """Get all students or filter by program"""
    program_id = request.args.get('program_id')
    
    db = Database()
    with db.get_connection() as conn:
        if program_id:
            rows = conn.execute("""
                SELECT s.*, p.code as program_code, p.name as program_name
                FROM students s
                LEFT JOIN programs p ON s.program_id = p.id
                WHERE s.program_id = ?
                ORDER BY s.name
            """, (program_id,)).fetchall()
        else:
            rows = conn.execute("""
                SELECT s.*, p.code as program_code, p.name as program_name
                FROM students s
                LEFT JOIN programs p ON s.program_id = p.id
                ORDER BY s.name
            """).fetchall()
    
    return jsonify([dict(row) for row in rows])

@student_bp.route('/<student_id>', methods=['GET'])
@login_required
def get_single_student(student_id):
    """Get a specific student"""
    db = Database()
    with db.get_connection() as conn:
        row = conn.execute("""
            SELECT s.*, p.code as program_code, p.name as program_name
            FROM students s
            LEFT JOIN programs p ON s.program_id = p.id
            WHERE s.id = ?
        """, (student_id,)).fetchone()
    return jsonify(dict(row)) if row else jsonify({'error': 'Student not found'}), 404

@student_bp.route('', methods=['POST'])
@login_required
def create_new_student():
    """Create a new student"""
    data = request.get_json()
    
    if not data.get('id') or not data.get('name'):
        return jsonify({'error': 'Student ID and Name are required'}), 400
    
    db = Database()
    with db.get_connection() as conn:
        # Check if exists
        existing = conn.execute("SELECT id FROM students WHERE id = ?", (data['id'],)).fetchone()
        if existing:
            return jsonify({'error': 'Student ID already exists'}), 409
        
        # Set default password if not provided
        password = data.get('password', 'student123')
        
        conn.execute("""
            INSERT INTO students (id, name, email, phone, address, program_id, year_level, password)
            VALUES (?,?,?,?,?,?,?,?)
        """, (data['id'], data['name'], data.get('email', ''), data.get('phone', ''),
              data.get('address', ''), data.get('program_id'), data.get('year_level', '1st Year'), password))
        conn.commit()
    
    return jsonify({'success': True, 'message': 'Student created successfully'}), 201

@student_bp.route('/<student_id>', methods=['PUT'])
@login_required
def update_existing_student(student_id):
    """Update a student"""
    data = request.get_json()
    
    db = Database()
    with db.get_connection() as conn:
        existing = conn.execute("SELECT id FROM students WHERE id = ?", (student_id,)).fetchone()
        if not existing:
            return jsonify({'error': 'Student not found'}), 404
        
        # Update student (password optional)
        password = data.get('password')
        if password:
            conn.execute("""
                UPDATE students 
                SET name=?, email=?, phone=?, address=?, program_id=?, year_level=?, password=?, updated_at=CURRENT_TIMESTAMP
                WHERE id=?
            """, (data.get('name'), data.get('email', ''), data.get('phone', ''),
                  data.get('address', ''), data.get('program_id'), data.get('year_level', '1st Year'), password, student_id))
        else:
            conn.execute("""
                UPDATE students 
                SET name=?, email=?, phone=?, address=?, program_id=?, year_level=?, updated_at=CURRENT_TIMESTAMP
                WHERE id=?
            """, (data.get('name'), data.get('email', ''), data.get('phone', ''),
                  data.get('address', ''), data.get('program_id'), data.get('year_level', '1st Year'), student_id))
        
        conn.commit()
    
    return jsonify({'success': True, 'message': 'Student updated successfully'})

@student_bp.route('/<student_id>', methods=['DELETE'])
@login_required
def delete_existing_student(student_id):
    """Delete a student"""
    db = Database()
    with db.get_connection() as conn:
        # Check if has enrollments
        enrollments = conn.execute("SELECT COUNT(*) FROM enrollments WHERE student_id = ?", (student_id,)).fetchone()[0]
        if enrollments > 0:
            return jsonify({'error': f'Cannot delete student with {enrollments} enrollments'}), 400
        
        conn.execute("DELETE FROM students WHERE id = ?", (student_id,))
        conn.commit()
    
    return jsonify({'success': True, 'message': 'Student deleted successfully'})

@student_bp.route('/stats', methods=['GET'])
@login_required
def get_student_statistics():
    db = Database()
    with db.get_connection() as conn:
        # Get students per program
        students_per_program = {}
        rows = conn.execute("""
            SELECT program_id, COUNT(*) as count 
            FROM students 
            WHERE program_id IS NOT NULL
            GROUP BY program_id
        """).fetchall()
        
        for row in rows:
            students_per_program[row['program_id']] = row['count']
        
        # Get students per year level
        students_per_year = {}
        year_rows = conn.execute("""
            SELECT year_level, COUNT(*) as count 
            FROM students 
            WHERE year_level IS NOT NULL
            GROUP BY year_level
        """).fetchall()
        
        for row in year_rows:
            students_per_year[row['year_level']] = row['count']
        
    return jsonify({
        'students_per_program': students_per_program,
        'students_per_year': students_per_year
    })