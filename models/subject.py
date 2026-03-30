from database import Database

class Subject:
    """Subject model class (actual subjects like IS101, Programming 1, etc.)"""
    
    def __init__(self, subject_id=None, course_id=None, code=None, name=None, 
                 description=None, units=3, year_level=None, semester=None, is_elective=False):
        self.id = subject_id
        self.course_id = course_id
        self.code = code
        self.name = name
        self.description = description
        self.units = units
        self.year_level = year_level
        self.semester = semester
        self.is_elective = is_elective
        self.db = Database()
    
    @staticmethod
    def get_all():
        """Get all subjects with course and program info"""
        db = Database()
        with db.get_connection() as conn:
            rows = conn.execute("""
                SELECT s.*, c.code as course_code, c.name as course_name,
                       p.code as program_code, p.name as program_name
                FROM subjects s
                JOIN courses c ON s.course_id = c.id
                JOIN programs p ON c.program_id = p.id
                ORDER BY p.code, c.code, s.year_level, s.semester, s.code
            """).fetchall()
        return [dict(row) for row in rows]
    
    @staticmethod
    def find_by_id(subject_id):
        """Find a subject by ID"""
        db = Database()
        with db.get_connection() as conn:
            row = conn.execute("""
                SELECT s.*, c.code as course_code, c.name as course_name,
                       p.code as program_code, p.name as program_name
                FROM subjects s
                JOIN courses c ON s.course_id = c.id
                JOIN programs p ON c.program_id = p.id
                WHERE s.id = ?
            """, (subject_id,)).fetchone()
        return dict(row) if row else None
    
    @staticmethod
    def get_by_course(course_id):
        """Get all subjects for a specific course"""
        db = Database()
        with db.get_connection() as conn:
            rows = conn.execute("""
                SELECT * FROM subjects 
                WHERE course_id = ? 
                ORDER BY year_level, semester, code
            """, (course_id,)).fetchall()
        return [dict(row) for row in rows]
    
    def save(self):
        """Create a new subject"""
        with self.db.get_connection() as conn:
            conn.execute("""
                INSERT INTO subjects (id, course_id, code, name, description, 
                                    units, year_level, semester, is_elective)
                VALUES (?,?,?,?,?,?,?,?,?)
            """, (self.id, self.course_id, self.code, self.name, self.description,
                  self.units, self.year_level, self.semester, self.is_elective))
            conn.commit()
        return self
    
    def update(self):
        """Update an existing subject"""
        with self.db.get_connection() as conn:
            conn.execute("""
                UPDATE subjects 
                SET course_id=?, code=?, name=?, description=?, 
                    units=?, year_level=?, semester=?, is_elective=?
                WHERE id=?
            """, (self.course_id, self.code, self.name, self.description,
                  self.units, self.year_level, self.semester, self.is_elective, self.id))
            conn.commit()
        return self
    
    @staticmethod
    def delete(subject_id):
        """Delete a subject"""
        db = Database()
        with db.get_connection() as conn:
            # Check if subject has offerings
            offerings = conn.execute(
                "SELECT COUNT(*) FROM subject_offerings WHERE subject_id = ?", (subject_id,)
            ).fetchone()[0]
            
            if offerings > 0:
                raise ValueError(f"Cannot delete subject with {offerings} existing offerings")
            
            conn.execute("DELETE FROM subjects WHERE id = ?", (subject_id,))
            conn.commit()