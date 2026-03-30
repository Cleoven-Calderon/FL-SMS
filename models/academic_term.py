from database import Database

class AcademicTerm:
    """Academic Term model class"""
    
    def __init__(self, id=None, name=None, year=None, semester=None, 
                 is_active=False, start_date=None, end_date=None):
        self.id = id
        self.name = name
        self.year = year
        self.semester = semester
        self.is_active = is_active
        self.start_date = start_date
        self.end_date = end_date
        self.db = Database()
    
    @staticmethod
    def get_all():
        """Get all academic terms"""
        db = Database()
        with db.get_connection() as conn:
            rows = conn.execute("SELECT * FROM academic_terms ORDER BY year DESC, id DESC").fetchall()
        return [dict(row) for row in rows]
    
    @staticmethod
    def get_active():
        """Get active academic term"""
        db = Database()
        with db.get_connection() as conn:
            row = conn.execute("SELECT * FROM academic_terms WHERE is_active = 1 LIMIT 1").fetchone()
        return dict(row) if row else None
    
    @staticmethod
    def find_by_id(term_id):
        """Find term by ID"""
        db = Database()
        with db.get_connection() as conn:
            row = conn.execute("SELECT * FROM academic_terms WHERE id = ?", (term_id,)).fetchone()
        return dict(row) if row else None
    
    def save(self):
        """Create a new academic term"""
        with self.db.get_connection() as conn:
            # If this term is active, deactivate all others
            if self.is_active:
                conn.execute("UPDATE academic_terms SET is_active = 0")
            
            conn.execute("""
                INSERT INTO academic_terms (name, year, semester, is_active, start_date, end_date)
                VALUES (?,?,?,?,?,?)
            """, (self.name, self.year, self.semester, self.is_active, 
                  self.start_date, self.end_date))
            conn.commit()
            self.id = conn.execute("SELECT last_insert_rowid()").fetchone()[0]
        return self
    
    def update(self):
        """Update an existing academic term"""
        with self.db.get_connection() as conn:
            # If this term is active, deactivate all others
            if self.is_active:
                conn.execute("UPDATE academic_terms SET is_active = 0 WHERE id != ?", (self.id,))
            
            conn.execute("""
                UPDATE academic_terms 
                SET name=?, year=?, semester=?, is_active=?, start_date=?, end_date=?
                WHERE id=?
            """, (self.name, self.year, self.semester, self.is_active, 
                  self.start_date, self.end_date, self.id))
            conn.commit()
        return self
    
    @staticmethod
    def delete(term_id):
        """Delete an academic term"""
        db = Database()
        with db.get_connection() as conn:
            # Check if term has subjects
            subjects = conn.execute("SELECT COUNT(*) FROM subjects WHERE term_id = ?", (term_id,)).fetchone()[0]
            if subjects > 0:
                raise ValueError("Cannot delete term with existing subjects")
            
            conn.execute("DELETE FROM academic_terms WHERE id = ?", (term_id,))
            conn.commit()