from flask import Blueprint, request, jsonify
from models.course import Course
from controllers.auth_controller import login_required

course_bp = Blueprint('course', __name__, url_prefix='/api/courses')

@course_bp.route('', methods=['GET'])
@login_required
def get_courses():
    """Get all courses"""
    courses = Course.get_all()
    return jsonify(courses)

@course_bp.route('/<course_id>', methods=['GET'])
@login_required
def get_course(course_id):
    """Get a specific course"""
    course = Course.find_by_id(course_id)
    if not course:
        return jsonify({'error': 'Course not found'}), 404
    return jsonify(course)

@course_bp.route('', methods=['POST'])
@login_required
def create_course():
    """Create a new course"""
    data = request.get_json()
    
    # Validate required fields
    if not data.get('code') or not data.get('name'):
        return jsonify({'error': 'Course code and name are required'}), 400
    
    # Check if course code already exists
    existing = Course.find_by_code(data['code'])
    if existing:
        return jsonify({'error': 'Course code already exists'}), 409
    
    # Create new course
    course = Course(
        course_id=data.get('id', data['code']),
        code=data['code'].strip(),
        name=data['name'].strip(),
        description=data.get('description', '').strip(),
        units=data.get('units', 3),
        department=data.get('department', '').strip(),
        prerequisite_id=data.get('prerequisite_id')
    )
    
    course.save()
    return jsonify({'success': True, 'message': 'Course created successfully'}), 201

@course_bp.route('/<course_id>', methods=['PUT'])
@login_required
def update_course(course_id):
    """Update an existing course"""
    data = request.get_json()
    
    # Check if course exists
    existing = Course.find_by_id(course_id)
    if not existing:
        return jsonify({'error': 'Course not found'}), 404
    
    # Update course
    course = Course(
        course_id=course_id,
        code=data.get('code', existing['code']),
        name=data.get('name', existing['name']),
        description=data.get('description', existing.get('description', '')),
        units=data.get('units', existing.get('units', 3)),
        department=data.get('department', existing.get('department', '')),
        prerequisite_id=data.get('prerequisite_id', existing.get('prerequisite_id'))
    )
    
    course.update()
    return jsonify({'success': True, 'message': 'Course updated successfully'})

@course_bp.route('/<course_id>', methods=['DELETE'])
@login_required
def delete_course(course_id):
    """Delete a course"""
    try:
        Course.delete(course_id)
        return jsonify({'success': True, 'message': 'Course deleted successfully'})
    except ValueError as e:
        return jsonify({'error': str(e)}), 400