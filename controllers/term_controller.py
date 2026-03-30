from flask import Blueprint, request, jsonify
from models.academic_term import AcademicTerm
from controllers.auth_controller import login_required

term_bp = Blueprint('term', __name__, url_prefix='/api/terms')

@term_bp.route('', methods=['GET'])
@login_required
def get_terms():
    """Get all academic terms"""
    terms = AcademicTerm.get_all()
    return jsonify(terms)

@term_bp.route('/active', methods=['GET'])
@login_required
def get_active_term():
    """Get active academic term"""
    term = AcademicTerm.get_active()
    if not term:
        return jsonify({'error': 'No active term found'}), 404
    return jsonify(term)

@term_bp.route('/<int:term_id>', methods=['GET'])
@login_required
def get_term(term_id):
    """Get a specific term"""
    term = AcademicTerm.find_by_id(term_id)
    if not term:
        return jsonify({'error': 'Term not found'}), 404
    return jsonify(term)

@term_bp.route('', methods=['POST'])
@login_required
def create_term():
    """Create a new academic term"""
    data = request.get_json()
    
    # Validate required fields
    if not data.get('name') or not data.get('year') or not data.get('semester'):
        return jsonify({'error': 'Name, year, and semester are required'}), 400
    
    # Create new term
    term = AcademicTerm(
        name=data['name'].strip(),
        year=data['year'],
        semester=data['semester'],
        is_active=data.get('is_active', False),
        start_date=data.get('start_date'),
        end_date=data.get('end_date')
    )
    
    term.save()
    return jsonify({'success': True, 'message': 'Academic term created successfully', 'id': term.id}), 201

@term_bp.route('/<int:term_id>', methods=['PUT'])
@login_required
def update_term(term_id):
    """Update an existing term"""
    data = request.get_json()
    
    # Check if term exists
    existing = AcademicTerm.find_by_id(term_id)
    if not existing:
        return jsonify({'error': 'Term not found'}), 404
    
    # Update term
    term = AcademicTerm(
        id=term_id,
        name=data.get('name', existing['name']),
        year=data.get('year', existing['year']),
        semester=data.get('semester', existing['semester']),
        is_active=data.get('is_active', existing['is_active']),
        start_date=data.get('start_date', existing.get('start_date')),
        end_date=data.get('end_date', existing.get('end_date'))
    )
    
    term.update()
    return jsonify({'success': True, 'message': 'Academic term updated successfully'})

@term_bp.route('/<int:term_id>', methods=['DELETE'])
@login_required
def delete_term(term_id):
    """Delete a term"""
    try:
        AcademicTerm.delete(term_id)
        return jsonify({'success': True, 'message': 'Term deleted successfully'})
    except ValueError as e:
        return jsonify({'error': str(e)}), 400