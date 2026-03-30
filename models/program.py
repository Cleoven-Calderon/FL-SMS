from database import Database

class Program:
    """Program model class (e.g., College of Computer Studies)"""
    
    def __init__(self, program_id=None, code=None, name=None, description=None, 
                 dean=None, college=None):
        self.id = program_id
        self.code = code
        self.name = name
        self.description = description
        self.dean = dean
        self.college = college
        self.db = Database()
    
    @staticmethod
    def get_all():
        """Get all programs"""
        db = Database()
        with db.get_connection() as conn:
            rows = conn.execute("""
                SELECT p.*, COUNT(DISTINCT c.id) as course_count,
                       COUNT(DISTINCT s.id) as student_count
                FROM programs p
                LEFT JOIN courses c ON p.id = c.program_id
                LEFT JOIN students s ON p.id = s.program_id
                GROUP BY p.id
                ORDER BY p.code
            """).fetchall()
        return [dict(row) for row in rows]
    
    @staticmethod
    def find_by_id(program_id):
        """Find a program by ID"""
        db = Database()
        with db.get_connection() as conn:
            row = conn.execute("""
                SELECT p.*, COUNT(DISTINCT c.id) as course_count
                FROM programs p
                LEFT JOIN courses c ON p.id = c.program_id
                WHERE p.id = ?
                GROUP BY p.id
            """, (program_id,)).fetchone()
        return dict(row) if row else None
    
    @staticmethod
    def find_by_code(code):
        """Find a program by code"""
        db = Database()
        with db.get_connection() as conn:
            row = conn.execute("SELECT * FROM programs WHERE code = ?", (code,)).fetchone()
        return dict(row) if row else None
    
    def save(self):
        """Create a new program"""
        with self.db.get_connection() as conn:
            conn.execute("""
                INSERT INTO programs (id, code, name, description, dean, college)
                VALUES (?,?,?,?,?,?)
            """, (self.id, self.code, self.name, self.description, self.dean, self.college))
            conn.commit()
        return self
    
    def update(self):
        """Update an existing program"""
        with self.db.get_connection() as conn:
            conn.execute("""
                UPDATE programs 
                SET code=?, name=?, description=?, dean=?, college=?
                WHERE id=?
            """, (self.code, self.name, self.description, self.dean, self.college, self.id))
            conn.commit()
        return self
    
    @staticmethod
    def delete(program_id):
        """Delete a program"""
        db = Database()
        with db.get_connection() as conn:
            # Check if program has courses
            courses = conn.execute(
                "SELECT COUNT(*) FROM courses WHERE program_id = ?", (program_id,)
            ).fetchone()[0]
            
            if courses > 0:
                raise ValueError(f"Cannot delete program with {courses} associated courses")
            
            # Check if program has students
            students = conn.execute(
                "SELECT COUNT(*) FROM students WHERE program_id = ?", (program_id,)
            ).fetchone()[0]
            
            if students > 0:
                raise ValueError(f"Cannot delete program with {students} enrolled students")
            
            conn.execute("DELETE FROM programs WHERE id = ?", (program_id,))
            conn.commit()
    
    @staticmethod
    def get_program_courses(program_id):
        """Get all courses under a program"""
        db = Database()
        with db.get_connection() as conn:
            rows = conn.execute("""
                SELECT * FROM courses 
                WHERE program_id = ? 
                ORDER BY year_level, semester, code
            """, (program_id,)).fetchall()
        return [dict(row) for row in rows]