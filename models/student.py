from database import Database

class Student:
    """Student model class with program enrollment"""
    
    def __init__(self, student_id=None, name=None, email=None, phone=None, 
                 address=None, date_of_birth=None, program_id=None, year_level=None):
        self.id = student_id
        self.name = name
        self.email = email
        self.phone = phone
        self.address = address
        self.date_of_birth = date_of_birth
        self.program_id = program_id
        self.year_level = year_level
        self.db = Database()
    
    @staticmethod
    def get_all():
        """Get all students with program info"""
        db = Database()
        with db.get_connection() as conn:
            rows = conn.execute("""
                SELECT s.*, p.name as program_name, p.code as program_code
                FROM students s
                LEFT JOIN programs p ON s.program_id = p.id
                ORDER BY s.created_at DESC
            """).fetchall()
        return [dict(row) for row in rows]
    
    @staticmethod
    def find_by_id(student_id):
        """Find a student by ID with program info"""
        db = Database()
        with db.get_connection() as conn:
            row = conn.execute("""
                SELECT s.*, p.name as program_name, p.code as program_code
                FROM students s
                LEFT JOIN programs p ON s.program_id = p.id
                WHERE s.id = ?
            """, (student_id,)).fetchone()
        return dict(row) if row else None
    
    @staticmethod
    def search(query):
        """Search students by ID, name, or program"""
        like = f"%{query}%"
        db = Database()
        with db.get_connection() as conn:
            rows = conn.execute("""
                SELECT s.*, p.name as program_name, p.code as program_code
                FROM students s
                LEFT JOIN programs p ON s.program_id = p.id
                WHERE s.id LIKE ? OR s.name LIKE ? OR p.name LIKE ?
                ORDER BY s.name
            """, (like, like, like)).fetchall()
        return [dict(row) for row in rows]
    
    def save(self):
        """Create a new student"""
        with self.db.get_connection() as conn:
            conn.execute("""
                INSERT INTO students (id, name, email, phone, address, date_of_birth, program_id, year_level)
                VALUES (?,?,?,?,?,?,?,?)
            """, (self.id, self.name, self.email, self.phone, self.address, 
                  self.date_of_birth, self.program_id, self.year_level))
            conn.commit()
        return self
    
    def update(self):
        """Update an existing student"""
        with self.db.get_connection() as conn:
            conn.execute("""
                UPDATE students 
                SET name=?, email=?, phone=?, address=?, date_of_birth=?, 
                    program_id=?, year_level=?, updated_at=CURRENT_TIMESTAMP
                WHERE id=?
            """, (self.name, self.email, self.phone, self.address, self.date_of_birth,
                  self.program_id, self.year_level, self.id))
            conn.commit()
        return self
    
    @staticmethod
    def delete(student_id):
        """Delete a student"""
        db = Database()
        with db.get_connection() as conn:
            # Check if student has enrollments
            enrollments = conn.execute(
                "SELECT COUNT(*) FROM enrollments WHERE student_id = ?", (student_id,)
            ).fetchone()[0]
            
            if enrollments > 0:
                raise ValueError(f"Cannot delete student with {enrollments} enrollments")
            
            conn.execute("DELETE FROM students WHERE id = ?", (student_id,))
            conn.commit()
    
    @staticmethod
    def get_statistics():
        """Get statistics about students"""
        db = Database()
        with db.get_connection() as conn:
            total = conn.execute("SELECT COUNT(*) FROM students").fetchone()[0]
            
            # Get students per program
            program_stats = conn.execute("""
                SELECT p.name, p.code, COUNT(s.id) as count
                FROM programs p
                LEFT JOIN students s ON p.id = s.program_id
                GROUP BY p.id
                ORDER BY count DESC
            """).fetchall()
            
            # Get students per year level
            year_stats = conn.execute("""
                SELECT year_level, COUNT(*) as count
                FROM students
                WHERE year_level IS NOT NULL
                GROUP BY year_level
            """).fetchall()
            
            # Create year distribution with all levels
            year_dist = {"1st Year": 0, "2nd Year": 0, "3rd Year": 0, "4th Year": 0}
            for row in year_stats:
                year_dist[row["year_level"]] = row["count"]
        
        return {
            "total": total,
            "active": total,  # All students considered active for now
            "inactive": 0,
            "program_distribution": [dict(row) for row in program_stats],
            "year_distribution": year_dist
        }
    
    @staticmethod
    def get_enrolled_subjects(student_id, term_id=None):
        """Get subjects a student is enrolled in"""
        db = Database()
        with db.get_connection() as conn:
            if term_id:
                query = """
                    SELECT e.id as enrollment_id, e.status, e.grade, e.enrollment_date,
                           s.*, c.code, c.name as course_name, c.units,
                           a.name as term_name, a.semester, a.year
                    FROM enrollments e
                    JOIN subjects s ON e.subject_id = s.id
                    JOIN courses c ON s.course_id = c.id
                    JOIN academic_terms a ON s.term_id = a.id
                    WHERE e.student_id = ? AND s.term_id = ?
                    ORDER BY c.code
                """
                rows = conn.execute(query, (student_id, term_id)).fetchall()
            else:
                query = """
                    SELECT e.id as enrollment_id, e.status, e.grade, e.enrollment_date,
                           s.*, c.code, c.name as course_name, c.units,
                           a.name as term_name, a.year, a.semester
                    FROM enrollments e
                    JOIN subjects s ON e.subject_id = s.id
                    JOIN courses c ON s.course_id = c.id
                    JOIN academic_terms a ON s.term_id = a.id
                    WHERE e.student_id = ?
                    ORDER BY a.year DESC, c.code
                """
                rows = conn.execute(query, (student_id,)).fetchall()
        return [dict(row) for row in rows]