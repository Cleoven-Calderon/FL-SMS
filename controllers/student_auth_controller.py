from flask import Blueprint, request, jsonify, session
from database import Database
from functools import wraps

student_auth_bp = Blueprint('student_auth', __name__, url_prefix='/api/student')

def student_login_required(f):
    """Decorator to require student authentication"""
    @wraps(f)
    def decorated_function(*args, **kwargs):
        if not session.get('student_logged_in'):
            return jsonify({'error': 'Please login first'}), 401
        return f(*args, **kwargs)
    return decorated_function

@student_auth_bp.route('/login', methods=['POST'])
def student_login():
    """Student login endpoint"""
    data = request.get_json()
    
    if not data or not data.get('student_id') or not data.get('password'):
        return jsonify({'success': False, 'message': 'Student ID and password required'}), 400
    
    student_id = data.get('student_id')
    password = data.get('password')
    
    db = Database()
    with db.get_connection() as conn:
        student = conn.execute("""
            SELECT s.id, s.name, s.email, s.program_id, s.year_level, 
                   p.code as program_code, p.name as program_name
            FROM students s
            LEFT JOIN programs p ON s.program_id = p.id
            WHERE s.id = ? AND s.password = ?
        """, (student_id, password)).fetchone()
        
        if student:
            session['student_logged_in'] = True
            session['student_id'] = student['id']
            session['student_name'] = student['name']
            return jsonify({
                'success': True, 
                'message': 'Login successful',
                'student': dict(student)
            })
    
    return jsonify({'success': False, 'message': 'Invalid Student ID or Password'}), 401

@student_auth_bp.route('/logout', methods=['POST'])
def student_logout():
    """Student logout"""
    session.clear()
    return jsonify({'success': True, 'message': 'Logged out successfully'})

@student_auth_bp.route('/check', methods=['GET'])
def student_check_auth():
    """Check if student is logged in"""
    is_authenticated = session.get('student_logged_in', False)
    if is_authenticated:
        return jsonify({
            'authenticated': True,
            'student_id': session.get('student_id'),
            'student_name': session.get('student_name')
        })
    return jsonify({'authenticated': False})

@student_auth_bp.route('/dashboard', methods=['GET'])
@student_login_required
def student_dashboard():
    """Get student dashboard data - Simplified version"""
    student_id = session.get('student_id')
    
    db = Database()
    with db.get_connection() as conn:
        # Get student info
        student = conn.execute("""
            SELECT s.*, p.code as program_code, p.name as program_name
            FROM students s
            LEFT JOIN programs p ON s.program_id = p.id
            WHERE s.id = ?
        """, (student_id,)).fetchone()
        
        if not student:
            return jsonify({'error': 'Student not found'}), 404
        
        # Get enrolled subjects
        enrolled = conn.execute("""
            SELECT e.*, s.code, s.name as subject_name, s.units, s.year_level, s.semester,
                   e.status
            FROM enrollments e
            JOIN subjects s ON e.subject_id = s.id
            WHERE e.student_id = ?
            ORDER BY s.year_level, s.semester, s.code
        """, (student_id,)).fetchall()
        
        # Convert to list of dicts
        enrolled_list = []
        total_units = 0
        
        for subj in enrolled:
            subject_dict = dict(subj)
            enrolled_list.append(subject_dict)
            total_units += subj['units'] if subj['units'] else 0
        
        return jsonify({
            'student': dict(student),
            'enrolled_subjects': enrolled_list,
            'total_units': total_units,
            'total_subjects': len(enrolled_list)
        })