import pandas as pd
import io
from flask import Blueprint, request, jsonify
from controllers.auth_controller import login_required
from models.program import Program
from models.student import Student
from models.course import Course
from models.subject import Subject
from models.academic_term import AcademicTerm
from database import Database

import_bp = Blueprint('import', __name__, url_prefix='/api/import')

@import_bp.route('/programs', methods=['POST'])
@login_required
def import_programs():
    """Import programs from CSV/Excel file"""
    if 'file' not in request.files:
        return jsonify({'error': 'No file provided'}), 400
    
    file = request.files['file']
    if file.filename == '':
        return jsonify({'error': 'No file selected'}), 400
    
    try:
        # Read the file
        if file.filename.endswith('.csv'):
            df = pd.read_csv(file)
        else:
            df = pd.read_excel(file)
        
        # Validate required columns
        required_columns = ['code', 'name']
        for col in required_columns:
            if col not in df.columns:
                return jsonify({'error': f'Missing required column: {col}'}), 400
        
        success_count = 0
        error_count = 0
        errors = []
        
        for index, row in df.iterrows():
            try:
                # Check if program already exists
                existing = Program.find_by_code(row['code'])
                if existing:
                    errors.append(f"Row {index+2}: Program with code {row['code']} already exists")
                    error_count += 1
                    continue
                
                # Create program
                program = Program(
                    program_id=row.get('id', row['code']),
                    code=row['code'].strip(),
                    name=row['name'].strip(),
                    description=row.get('description', '').strip(),
                    dean=row.get('dean', '').strip(),
                    college=row.get('college', '').strip()
                )
                program.save()
                success_count += 1
            except Exception as e:
                errors.append(f"Row {index+2}: {str(e)}")
                error_count += 1
        
        return jsonify({
            'success': True,
            'message': f'Import completed: {success_count} imported, {error_count} failed',
            'success_count': success_count,
            'error_count': error_count,
            'errors': errors[:10]  # Return first 10 errors
        })
    
    except Exception as e:
        return jsonify({'error': f'Error reading file: {str(e)}'}), 400

@import_bp.route('/courses', methods=['POST'])
@login_required
def import_courses():
    """Import courses from CSV/Excel file"""
    if 'file' not in request.files:
        return jsonify({'error': 'No file provided'}), 400
    
    file = request.files['file']
    if file.filename == '':
        return jsonify({'error': 'No file selected'}), 400
    
    try:
        # Read the file
        if file.filename.endswith('.csv'):
            df = pd.read_csv(file)
        else:
            df = pd.read_excel(file)
        
        # Validate required columns
        required_columns = ['program_code', 'code', 'name']
        for col in required_columns:
            if col not in df.columns:
                return jsonify({'error': f'Missing required column: {col}'}), 400
        
        success_count = 0
        error_count = 0
        errors = []
        
        for index, row in df.iterrows():
            try:
                # Find program by code
                program = Program.find_by_code(row['program_code'])
                if not program:
                    errors.append(f"Row {index+2}: Program with code {row['program_code']} not found")
                    error_count += 1
                    continue
                
                # Check if course already exists
                existing_courses = Course.get_all()
                existing = next((c for c in existing_courses if c['code'] == row['code'] and c['program_id'] == program['id']), None)
                
                if existing:
                    errors.append(f"Row {index+2}: Course with code {row['code']} already exists in program {row['program_code']}")
                    error_count += 1
                    continue
                
                # Create course
                course = Course(
                    course_id=row.get('id', f"{program['id']}-{row['code']}"),
                    program_id=program['id'],
                    code=row['code'].strip(),
                    name=row['name'].strip(),
                    description=row.get('description', '').strip(),
                    units=int(row.get('units', 3)),
                    year_level=int(row.get('year_level')) if pd.notna(row.get('year_level')) else None,
                    semester=int(row.get('semester')) if pd.notna(row.get('semester')) else None
                )
                course.save()
                success_count += 1
            except Exception as e:
                errors.append(f"Row {index+2}: {str(e)}")
                error_count += 1
        
        return jsonify({
            'success': True,
            'message': f'Import completed: {success_count} imported, {error_count} failed',
            'success_count': success_count,
            'error_count': error_count,
            'errors': errors[:10]
        })
    
    except Exception as e:
        return jsonify({'error': f'Error reading file: {str(e)}'}), 400

@import_bp.route('/subjects', methods=['POST'])
@login_required
def import_subjects():
    """Import subjects from CSV/Excel file"""
    if 'file' not in request.files:
        return jsonify({'error': 'No file provided'}), 400
    
    file = request.files['file']
    if file.filename == '':
        return jsonify({'error': 'No file selected'}), 400
    
    try:
        import pandas as pd
        
        # Read the file
        if file.filename.endswith('.csv'):
            df = pd.read_csv(file)
        else:
            df = pd.read_excel(file)
        
        print(f"Found columns: {list(df.columns)}")  # Debug print
        
        # Find required columns with flexible naming
        program_code_col = None
        subject_code_col = None
        subject_name_col = None
        year_level_col = None
        
        # Look for program/course code column
        for col in df.columns:
            col_lower = col.lower()
            if col_lower in ['program_code', 'program code', 'programcode', 'course_code', 'course code', 'coursecode']:
                program_code_col = col
                break
        
        # Look for subject code column
        for col in df.columns:
            col_lower = col.lower()
            if col_lower in ['code', 'subject_code', 'subject code', 'subjectcode']:
                subject_code_col = col
                break
        
        # Look for subject name column
        for col in df.columns:
            col_lower = col.lower()
            if col_lower in ['name', 'subject_name', 'subject name', 'subjectname']:
                subject_name_col = col
                break
        
        # Look for year level column
        for col in df.columns:
            col_lower = col.lower()
            if col_lower in ['year_level', 'year level', 'yearlevel', 'year']:
                year_level_col = col
                break
        
        # Validate required columns
        if not program_code_col:
            return jsonify({'error': f'Missing required column: program_code. Found columns: {", ".join(df.columns)}'}), 400
        
        if not subject_code_col:
            return jsonify({'error': f'Missing required column: code. Found columns: {", ".join(df.columns)}'}), 400
        
        if not subject_name_col:
            return jsonify({'error': f'Missing required column: name. Found columns: {", ".join(df.columns)}'}), 400
        
        if not year_level_col:
            return jsonify({'error': f'Missing required column: year_level. Found columns: {", ".join(df.columns)}'}), 400
        
        success_count = 0
        error_count = 0
        errors = []
        
        db = Database()
        with db.get_connection() as conn:
            for index, row in df.iterrows():
                try:
                    program_code = str(row[program_code_col]).strip()
                    subject_code = str(row[subject_code_col]).strip()
                    subject_name = str(row[subject_name_col]).strip()
                    year_level = int(row[year_level_col])
                    
                    # Find program by code
                    program = conn.execute("SELECT id FROM programs WHERE code = ?", (program_code,)).fetchone()
                    if not program:
                        errors.append(f"Row {index+2}: Program with code '{program_code}' not found")
                        error_count += 1
                        continue
                    
                    # Check if subject already exists
                    existing = conn.execute(
                        "SELECT id FROM subjects WHERE program_id = ? AND code = ?", 
                        (program['id'], subject_code)
                    ).fetchone()
                    
                    if existing:
                        errors.append(f"Row {index+2}: Subject with code '{subject_code}' already exists in program '{program_code}'")
                        error_count += 1
                        continue
                    
                    # Get optional fields
                    semester = 1
                    if 'semester' in df.columns and pd.notna(row['semester']):
                        semester = int(row['semester'])
                    
                    units = 3
                    if 'units' in df.columns and pd.notna(row['units']):
                        units = int(row['units'])
                    
                    description = ''
                    if 'description' in df.columns and pd.notna(row['description']):
                        description = str(row['description'])
                    
                    is_elective = 0
                    if 'is_elective' in df.columns and pd.notna(row['is_elective']):
                        is_elective = int(row['is_elective'])
                    
                    # Create subject
                    subject_id = f"{program_code}{subject_code}"  # Generate ID from program and subject code
                    
                    conn.execute("""
                        INSERT INTO subjects (id, program_id, code, name, description, units, year_level, semester, is_elective)
                        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """, (subject_id, program['id'], subject_code, subject_name, description, units, year_level, semester, is_elective))
                    
                    success_count += 1
                    
                except Exception as e:
                    errors.append(f"Row {index+2}: {str(e)}")
                    error_count += 1
            
            conn.commit()
        
        return jsonify({
            'success': True,
            'message': f'Import completed: {success_count} imported, {error_count} failed',
            'success_count': success_count,
            'error_count': error_count,
            'errors': errors[:10]
        })
    
    except Exception as e:
        return jsonify({'error': f'Error reading file: {str(e)}'}), 400
    
@import_bp.route('/students', methods=['POST'])
@login_required
def import_students():
    """Import students from CSV/Excel file"""
    if 'file' not in request.files:
        return jsonify({'error': 'No file provided'}), 400
    
    file = request.files['file']
    if file.filename == '':
        return jsonify({'error': 'No file selected'}), 400
    
    try:
        # Read the file
        if file.filename.endswith('.csv'):
            df = pd.read_csv(file)
        else:
            df = pd.read_excel(file)
        
        # Check for required columns with flexible naming
        id_column = None
        name_column = None
        
        # Look for ID column (case insensitive)
        for col in df.columns:
            col_lower = col.lower()
            if col_lower in ['id', 'student_id', 'studentid', 'student id']:
                id_column = col
                break
        
        # Look for Name column (case insensitive)
        for col in df.columns:
            col_lower = col.lower()
            if col_lower in ['name', 'student_name', 'studentname', 'student name', 'fullname', 'full_name']:
                name_column = col
                break
        
        if not id_column:
            return jsonify({'error': 'Missing required column: id (or student_id, studentId). Found columns: ' + ', '.join(df.columns)}), 400
        
        if not name_column:
            return jsonify({'error': 'Missing required column: name (or student_name, fullname). Found columns: ' + ', '.join(df.columns)}), 400
        
        success_count = 0
        error_count = 0
        errors = []
        
        for index, row in df.iterrows():
            try:
                student_id = str(row[id_column]).strip()
                name = str(row[name_column]).strip()
                
                # Check if student already exists
                existing = Student.find_by_id(student_id)
                if existing:
                    errors.append(f"Row {index+2}: Student with ID {student_id} already exists")
                    error_count += 1
                    continue
                
                # Find program if provided
                program_id = None
                program_col = None
                for col in df.columns:
                    if col.lower() in ['program_code', 'programcode', 'program', 'program_id']:
                        program_col = col
                        break
                
                if program_col and pd.notna(row[program_col]):
                    program_code = str(row[program_col]).strip()
                    program = Program.find_by_code(program_code)
                    if program:
                        program_id = program['id']
                    else:
                        errors.append(f"Row {index+2}: Program with code {program_code} not found")
                        error_count += 1
                        continue
                
                # Find year level if provided
                year_level = '1st Year'
                year_col = None
                for col in df.columns:
                    if col.lower() in ['year_level', 'yearlevel', 'year', 'year level']:
                        year_col = col
                        break
                
                if year_col and pd.notna(row[year_col]):
                    year_level = str(row[year_col]).strip()
                
                # Find email if provided
                email = ''
                email_col = None
                for col in df.columns:
                    if col.lower() in ['email', 'e-mail', 'email_address']:
                        email_col = col
                        break
                
                if email_col and pd.notna(row[email_col]):
                    email = str(row[email_col]).strip()
                
                # Find phone if provided
                phone = ''
                phone_col = None
                for col in df.columns:
                    if col.lower() in ['phone', 'mobile', 'contact', 'phone_number']:
                        phone_col = col
                        break
                
                if phone_col and pd.notna(row[phone_col]):
                    phone = str(row[phone_col]).strip()
                
                # Find address if provided
                address = ''
                address_col = None
                for col in df.columns:
                    if col.lower() in ['address', 'addr', 'street']:
                        address_col = col
                        break
                
                if address_col and pd.notna(row[address_col]):
                    address = str(row[address_col]).strip()
                
                # Create student
                student = Student(
                    student_id=student_id,
                    name=name,
                    email=email,
                    phone=phone,
                    address=address,
                    date_of_birth=None,  # Can add date_of_birth column later
                    program_id=program_id,
                    year_level=year_level
                )
                student.save()
                success_count += 1
            except Exception as e:
                errors.append(f"Row {index+2}: {str(e)}")
                error_count += 1
        
        return jsonify({
            'success': True,
            'message': f'Import completed: {success_count} imported, {error_count} failed',
            'success_count': success_count,
            'error_count': error_count,
            'errors': errors[:10]
        })
    
    except Exception as e:
        return jsonify({'error': f'Error reading file: {str(e)}'}), 400
    
@import_bp.route('/sample/<entity_type>', methods=['GET'])
@login_required
def download_sample(entity_type):
    """Download sample CSV template"""
    import csv
    from flask import Response
    import io
    
    sample_data = {
        'programs': [
            ['code', 'name', 'college', 'dean', 'description', 'duration_years'],
            ['BSCS', 'Bachelor of Science in Computer Science', 'College of Computer Studies', 'Dr. Juan Dela Cruz', 'Focus on programming and algorithms', '4'],
            ['BSIS', 'Bachelor of Science in Information Systems', 'College of Computer Studies', 'Dr. Maria Santos', 'Focus on business processes', '4']
        ],
        'subjects': [
            ['program_code', 'code', 'name', 'year_level', 'semester', 'units', 'description', 'is_elective'],
            ['BSCS', 'CS101', 'Introduction to Computing', '1', '1', '3', 'Basic computer concepts', '0'],
            ['BSCS', 'CS102', 'Programming Fundamentals', '1', '1', '3', 'Introduction to programming', '0'],
            ['BSIS', 'IS101', 'Introduction to Information Systems', '1', '1', '3', 'IS fundamentals', '0']
        ],
        'students': [
            ['id', 'name', 'email', 'phone', 'program_code', 'year_level', 'address'],
            ['2024-001', 'Juan Dela Cruz', 'juan@example.com', '09123456789', 'BSCS', '1st Year', 'Manila'],
            ['2024-002', 'Maria Santos', 'maria@example.com', '09987654321', 'BSIS', '2nd Year', 'Quezon City']
        ]
    }
    
    if entity_type not in sample_data:
        return jsonify({'error': 'Invalid entity type'}), 400
    
    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerows(sample_data[entity_type])
    
    response = Response(output.getvalue(), mimetype='text/csv')
    response.headers['Content-Disposition'] = f'attachment; filename=sample_{entity_type}.csv'
    return response