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

@subject_bp.route('/<subject_id>', methods=['GET'])
@login_required
def get_single_subject(subject_id):
    db = Database()
    with db.get_connection() as conn:
        row = conn.execute("""
            SELECT s.*, p.code as program_code, p.name as program_name
            FROM subjects s
            JOIN programs p ON s.program_id = p.id
            WHERE s.id = ?
        """, (subject_id,)).fetchone()
    return jsonify(dict(row)) if row else jsonify({'error': 'Subject not found'}), 404