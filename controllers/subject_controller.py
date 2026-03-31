from flask import Blueprint, request, jsonify
from database import Database
from controllers.auth_controller import login_required

subject_bp = Blueprint('subject', __name__, url_prefix='/api/subjects')

@subject_bp.route('', methods=['GET'])
@login_required
def list_subjects():
    program_id = request.args.get('program_id')
    year_level = request.args.get('year_level', type=int)
    
    db = Database()
    with db.get_connection() as conn:
        if program_id and year_level:
            rows = conn.execute("""
                SELECT s.*, p.code as program_code, p.name as program_name
                FROM subjects s
                JOIN programs p ON s.program_id = p.id
                WHERE s.program_id = ? AND s.year_level = ?
                ORDER BY s.semester, s.code
            """, (program_id, year_level)).fetchall()
        elif program_id:
            rows = conn.execute("""
                SELECT s.*, p.code as program_code, p.name as program_name
                FROM subjects s
                JOIN programs p ON s.program_id = p.id
                WHERE s.program_id = ?
                ORDER BY s.year_level, s.semester, s.code
            """, (program_id,)).fetchall()
        else:
            rows = conn.execute("""
                SELECT s.*, p.code as program_code, p.name as program_name
                FROM subjects s
                JOIN programs p ON s.program_id = p.id
                ORDER BY p.code, s.year_level, s.semester, s.code
            """).fetchall()
    
    return jsonify([dict(row) for row in rows])

@subject_bp.route('', methods=['POST'])
@login_required
def create_subject():
    """Create a new subject"""
    try:
        data = request.get_json()
        print(f"Creating subject with data: {data}")  # Debug
        
        if not data:
            return jsonify({'error': 'No data provided'}), 400
        
        if not data.get('program_id'):
            return jsonify({'error': 'Program ID is required'}), 400
        
        if not data.get('code'):
            return jsonify({'error': 'Subject code is required'}), 400
        
        if not data.get('name'):
            return jsonify({'error': 'Subject name is required'}), 400
        
        db = Database()
        with db.get_connection() as conn:
            # Check if subject already exists in this program
            existing = conn.execute("""
                SELECT id FROM subjects WHERE program_id = ? AND code = ?
            """, (data['program_id'], data['code'])).fetchone()
            
            if existing:
                return jsonify({'error': f'Subject code {data["code"]} already exists for this program'}), 409
            
            # Generate subject ID
            subject_id = f"{data['program_id']}-{data['code']}"
            
            # Insert subject
            conn.execute("""
                INSERT INTO subjects (id, program_id, code, name, description, units, year_level, semester, is_elective)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            """, (
                subject_id,
                data['program_id'],
                data['code'].upper().strip(),
                data['name'].strip(),
                data.get('description', '').strip(),
                int(data.get('units', 3)),
                int(data.get('year_level', 1)),
                int(data.get('semester', 1)),
                int(data.get('is_elective', 0))
            ))
            conn.commit()
            
            print(f"Subject created successfully: {subject_id}")  # Debug
            return jsonify({'success': True, 'message': 'Subject created successfully', 'id': subject_id}), 201
            
    except Exception as e:
        print(f"Error creating subject: {str(e)}")  # Debug
        return jsonify({'error': f'Server error: {str(e)}'}), 500

@subject_bp.route('/<subject_id>', methods=['PUT'])
@login_required
def update_subject(subject_id):
    """Update an existing subject"""
    try:
        data = request.get_json()
        print(f"Updating subject {subject_id} with data: {data}")  # Debug
        
        if not data:
            return jsonify({'error': 'No data provided'}), 400
        
        db = Database()
        with db.get_connection() as conn:
            # Check if subject exists
            existing = conn.execute("SELECT id FROM subjects WHERE id = ?", (subject_id,)).fetchone()
            if not existing:
                return jsonify({'error': 'Subject not found'}), 404
            
            # Update subject
            conn.execute("""
                UPDATE subjects 
                SET program_id=?, code=?, name=?, description=?, 
                    units=?, year_level=?, semester=?, is_elective=?
                WHERE id=?
            """, (
                data.get('program_id'),
                data.get('code').upper().strip(),
                data.get('name').strip(),
                data.get('description', '').strip(),
                int(data.get('units', 3)),
                int(data.get('year_level', 1)),
                int(data.get('semester', 1)),
                int(data.get('is_elective', 0)),
                subject_id
            ))
            conn.commit()
            
            print(f"Subject updated successfully: {subject_id}")  # Debug
            return jsonify({'success': True, 'message': 'Subject updated successfully'}), 200
            
    except Exception as e:
        print(f"Error updating subject: {str(e)}")  # Debug
        return jsonify({'error': f'Server error: {str(e)}'}), 500

@subject_bp.route('/<subject_id>', methods=['DELETE'])
@login_required
def delete_subject(subject_id):
    """Delete a subject"""
    try:
        db = Database()
        with db.get_connection() as conn:
            # Check if subject has enrollments
            enrollments = conn.execute(
                "SELECT COUNT(*) FROM enrollments WHERE subject_id = ?", (subject_id,)
            ).fetchone()[0]
            
            if enrollments > 0:
                return jsonify({'error': f'Cannot delete subject with {enrollments} existing enrollments'}), 400
            
            conn.execute("DELETE FROM subjects WHERE id = ?", (subject_id,))
            conn.commit()
        
        return jsonify({'success': True, 'message': 'Subject deleted successfully'}), 200
        
    except Exception as e:
        print(f"Error deleting subject: {str(e)}")  # Debug
        return jsonify({'error': f'Server error: {str(e)}'}), 500

@subject_bp.route('/<subject_id>', methods=['GET'])
@login_required
def get_subject(subject_id):
    """Get a specific subject"""
    try:
        db = Database()
        with db.get_connection() as conn:
            row = conn.execute("""
                SELECT s.*, p.code as program_code, p.name as program_name
                FROM subjects s
                JOIN programs p ON s.program_id = p.id
                WHERE s.id = ?
            """, (subject_id,)).fetchone()
        
        if not row:
            return jsonify({'error': 'Subject not found'}), 404
        
        return jsonify(dict(row))
        
    except Exception as e:
        print(f"Error getting subject: {str(e)}")  # Debug
        return jsonify({'error': f'Server error: {str(e)}'}), 500