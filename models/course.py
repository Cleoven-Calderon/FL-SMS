from database import Database

class Course:
    """Course model class"""
    
    def __init__(self, course_id=None, program_id=None, code=None, name=None, 
                 description=None, units=3, year_level=None, semester=None):
        self.id = course_id
        self.program_id = program_id
        self.code = code
        self.name = name
        self.description = description
        self.units = units
        self.year_level = year_level
        self.semester = semester
        self.db = Database()
    
    @staticmethod
    def get_all():
        """Get all courses with program info"""
        db = Database()
        with db.get_connection() as conn:
            rows = conn.execute("""
                SELECT c.*, p.name as program_name, p.code as program_code 
                FROM courses c
                LEFT JOIN programs p ON c.program_id = p.id
                ORDER BY p.code, c.code
            """).fetchall()
        return [dict(row) for row in rows]
    
    @staticmethod
    def find_by_id(course_id):
        """Find a course by ID"""
        db = Database()
        with db.get_connection() as conn:
            row = conn.execute("""
                SELECT c.*, p.name as program_name, p.code as program_code 
                FROM courses c
                LEFT JOIN programs p ON c.program_id = p.id
                WHERE c.id = ?
            """, (course_id,)).fetchone()
        return dict(row) if row else None
    
    @staticmethod
    def find_by_code(code, program_id=None):
        """Find a course by code and optionally program"""
        db = Database()
        with db.get_connection() as conn:
            if program_id:
                row = conn.execute("""
                    SELECT * FROM courses WHERE code = ? AND program_id = ?
                """, (code, program_id)).fetchone()
            else:
                row = conn.execute("SELECT * FROM courses WHERE code = ?", (code,)).fetchone()
        return dict(row) if row else None
    
    @staticmethod
    def get_by_program(program_id):
        """Get all courses for a specific program"""
        db = Database()
        with db.get_connection() as conn:
            rows = conn.execute("""
                SELECT * FROM courses 
                WHERE program_id = ? 
                ORDER BY year_level, semester, code
            """, (program_id,)).fetchall()
        return [dict(row) for row in rows]
    
    def save(self):
        """Create a new course"""
        with self.db.get_connection() as conn:
            conn.execute("""
                INSERT INTO courses (id, program_id, code, name, description, units, year_level, semester)
                VALUES (?,?,?,?,?,?,?,?)
            """, (self.id, self.program_id, self.code, self.name, self.description, 
                  self.units, self.year_level, self.semester))
            conn.commit()
        return self
    
    def update(self):
        """Update an existing course"""
        with self.db.get_connection() as conn:
            conn.execute("""
                UPDATE courses 
                SET program_id=?, code=?, name=?, description=?, units=?, year_level=?, semester=?
                WHERE id=?
            """, (self.program_id, self.code, self.name, self.description, 
                  self.units, self.year_level, self.semester, self.id))
            conn.commit()
        return self
    
    @staticmethod
    def delete(course_id):
        """Delete a course"""
        db = Database()
        with db.get_connection() as conn:
            # Check if course has subjects
            subjects = conn.execute(
                "SELECT COUNT(*) FROM subjects WHERE course_id = ?", (course_id,)
            ).fetchone()[0]
            
            if subjects > 0:
                raise ValueError(f"Cannot delete course with {subjects} associated subjects")
            
            conn.execute("DELETE FROM courses WHERE id = ?", (course_id,))
            conn.commit()