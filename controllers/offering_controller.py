from flask import Blueprint, request, jsonify
from models.subject_offering import SubjectOffering
from controllers.auth_controller import login_required

offering_bp = Blueprint('offering', __name__, url_prefix='/api/offerings')

@offering_bp.route('', methods=['GET'])
@login_required
def get_offerings():
    """Get all subject offerings, optionally filtered by term"""
    term_id = request.args.get('term_id', type=int)
    offerings = SubjectOffering.get_all(term_id)
    return jsonify(offerings)

@offering_bp.route('/<int:offering_id>', methods=['GET'])
@login_required
def get_offering(offering_id):
    """Get a specific offering"""
    offering = SubjectOffering.find_by_id(offering_id)
    if not offering:
        return jsonify({'error': 'Offering not found'}), 404
    return jsonify(offering)

@offering_bp.route('', methods=['POST'])
@login_required
def create_offering():
    """Create a new subject offering"""
    data = request.get_json()
    
    # Validate required fields
    if not data.get('subject_id') or not data.get('term_id') or not data.get('section'):
        return jsonify({'error': 'Subject, term, and section are required'}), 400
    
    # Check if offering already exists
    existing_offerings = SubjectOffering.get_all(data['term_id'])
    existing = next((o for o in existing_offerings if o['subject_id'] == data['subject_id'] and o['section'] == data['section']), None)
    
    if existing:
        return jsonify({'error': 'Offering already exists for this subject, term, and section'}), 409
    
    # Create offering
    offering = SubjectOffering(
        subject_id=data['subject_id'],
        term_id=data['term_id'],
        section=data['section'].strip(),
        schedule_day=data.get('schedule_day', ''),
        schedule_time=data.get('schedule_time', ''),
        room=data.get('room', ''),
        instructor=data.get('instructor', ''),
        max_capacity=int(data.get('max_capacity', 30))
    )
    
    offering.save()
    return jsonify({'success': True, 'message': 'Offering created successfully', 'id': offering.id}), 201

@offering_bp.route('/<int:offering_id>', methods=['PUT'])
@login_required
def update_offering(offering_id):
    """Update an existing offering"""
    data = request.get_json()
    
    # Check if offering exists
    existing = SubjectOffering.find_by_id(offering_id)
    if not existing:
        return jsonify({'error': 'Offering not found'}), 404
    
    # Update offering
    offering = SubjectOffering(
        id=offering_id,
        subject_id=data.get('subject_id', existing['subject_id']),
        term_id=data.get('term_id', existing['term_id']),
        section=data.get('section', existing['section']),
        schedule_day=data.get('schedule_day', existing.get('schedule_day', '')),
        schedule_time=data.get('schedule_time', existing.get('schedule_time', '')),
        room=data.get('room', existing.get('room', '')),
        instructor=data.get('instructor', existing.get('instructor', '')),
        max_capacity=int(data.get('max_capacity', existing.get('max_capacity', 30)))
    )
    
    offering.update()
    return jsonify({'success': True, 'message': 'Offering updated successfully'})

@offering_bp.route('/<int:offering_id>', methods=['DELETE'])
@login_required
def delete_offering(offering_id):
    """Delete an offering"""
    try:
        SubjectOffering.delete(offering_id)
        return jsonify({'success': True, 'message': 'Offering deleted successfully'})
    except ValueError as e:
        return jsonify({'error': str(e)}), 400

@offering_bp.route('/available/<student_id>', methods=['GET'])
@login_required
def get_available_offerings(student_id):
    """Get offerings available for a student to enroll in"""
    term_id = request.args.get('term_id', type=int)
    if not term_id:
        return jsonify({'error': 'term_id parameter required'}), 400
    
    offerings = SubjectOffering.get_available_for_student(student_id, term_id)
    return jsonify(offerings)