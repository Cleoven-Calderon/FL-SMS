from flask import Blueprint, request, jsonify
from database import Database
from controllers.auth_controller import login_required

program_bp = Blueprint('program', __name__, url_prefix='/api/programs')

@program_bp.route('', methods=['GET'])
@login_required
def list_programs():
    db = Database()
    with db.get_connection() as conn:
        rows = conn.execute("""
            SELECT p.*, COUNT(DISTINCT s.id) as subject_count
            FROM programs p
            LEFT JOIN subjects s ON p.id = s.program_id
            GROUP BY p.id
            ORDER BY p.code
        """).fetchall()
    return jsonify([dict(row) for row in rows])

@program_bp.route('/<program_id>', methods=['GET'])
@login_required
def get_single_program(program_id):
    db = Database()
    with db.get_connection() as conn:
        row = conn.execute("SELECT * FROM programs WHERE id = ?", (program_id,)).fetchone()
    return jsonify(dict(row)) if row else jsonify({'error': 'Program not found'}), 404

@program_bp.route('/stats', methods=['GET'])
@login_required
def get_program_statistics():
    db = Database()
    with db.get_connection() as conn:
        # Get subjects per program
        subjects_rows = conn.execute("""
            SELECT program_id, COUNT(*) as count 
            FROM subjects 
            GROUP BY program_id
        """).fetchall()
        
        subjects_per_program = {}
        for row in subjects_rows:
            subjects_per_program[row['program_id']] = row['count']
        
        # Get total enrollments
        total_enrollments = conn.execute("SELECT COUNT(*) FROM enrollments").fetchone()[0]
        total_subjects = conn.execute("SELECT COUNT(*) FROM subjects").fetchone()[0]
        total_students = conn.execute("SELECT COUNT(*) FROM students").fetchone()[0]
        total_programs = conn.execute("SELECT COUNT(*) FROM programs").fetchone()[0]
        
    return jsonify({
        'subjects_per_program': subjects_per_program,
        'total_subjects': total_subjects,
        'total_enrollments': total_enrollments,
        'total_students': total_students,
        'total_programs': total_programs
    })

@program_bp.route('', methods=['POST'])
@login_required
def create_program():
    data = request.get_json()
    
    if not data.get('code') or not data.get('name'):
        return jsonify({'error': 'Program code and name are required'}), 400
    
    db = Database()
    with db.get_connection() as conn:
        existing = conn.execute("SELECT id FROM programs WHERE code = ?", (data['code'],)).fetchone()
        if existing:
            return jsonify({'error': 'Program code already exists'}), 409
        
        program_id = data['code']
        conn.execute("""
            INSERT INTO programs (id, code, name, description, dean, college, duration_years)
            VALUES (?, ?, ?, ?, ?, ?, ?)
        """, (program_id, data['code'], data['name'], data.get('description', ''),
              data.get('dean', ''), data.get('college', ''), data.get('duration_years', 4)))
        conn.commit()
    
    return jsonify({'success': True, 'message': 'Program created successfully'}), 201

@program_bp.route('/<program_id>', methods=['PUT'])
@login_required
def update_program(program_id):
    data = request.get_json()
    
    db = Database()
    with db.get_connection() as conn:
        existing = conn.execute("SELECT id FROM programs WHERE id = ?", (program_id,)).fetchone()
        if not existing:
            return jsonify({'error': 'Program not found'}), 404
        
        conn.execute("""
            UPDATE programs 
            SET code=?, name=?, description=?, dean=?, college=?, duration_years=?
            WHERE id=?
        """, (data.get('code'), data.get('name'), data.get('description', ''),
              data.get('dean', ''), data.get('college', ''), data.get('duration_years', 4), program_id))
        conn.commit()
    
    return jsonify({'success': True, 'message': 'Program updated successfully'})

@program_bp.route('/<program_id>', methods=['DELETE'])
@login_required
def delete_program(program_id):
    db = Database()
    with db.get_connection() as conn:
        # Check if program has subjects
        subjects = conn.execute("SELECT COUNT(*) FROM subjects WHERE program_id = ?", (program_id,)).fetchone()[0]
        if subjects > 0:
            return jsonify({'error': f'Cannot delete program with {subjects} subjects. Delete subjects first.'}), 400
        
        # Check if program has students
        students = conn.execute("SELECT COUNT(*) FROM students WHERE program_id = ?", (program_id,)).fetchone()[0]
        if students > 0:
            return jsonify({'error': f'Cannot delete program with {students} enrolled students.'}), 400
        
        conn.execute("DELETE FROM programs WHERE id = ?", (program_id,))
        conn.commit()
    
    return jsonify({'success': True, 'message': 'Program deleted successfully'})