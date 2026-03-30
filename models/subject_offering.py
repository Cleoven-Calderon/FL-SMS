from database import Database

class SubjectOffering:
    """Subject Offering model class (specific class sections with schedule)"""
    
    def __init__(self, id=None, subject_id=None, term_id=None, section=None,
                 schedule_day=None, schedule_time=None, room=None, instructor=None,
                 max_capacity=30, current_enrollment=0):
        self.id = id
        self.subject_id = subject_id
        self.term_id = term_id
        self.section = section
        self.schedule_day = schedule_day
        self.schedule_time = schedule_time
        self.room = room
        self.instructor = instructor
        self.max_capacity = max_capacity
        self.current_enrollment = current_enrollment
        self.db = Database()
    
    @staticmethod
    def get_all(term_id=None):
        """Get all subject offerings, optionally filtered by term"""
        db = Database()
        with db.get_connection() as conn:
            if term_id:
                query = """
                    SELECT o.*, s.code as subject_code, s.name as subject_name, s.units,
                           c.code as course_code, c.name as course_name,
                           p.code as program_code, p.name as program_name,
                           a.name as term_name, a.year, a.semester
                    FROM subject_offerings o
                    JOIN subjects s ON o.subject_id = s.id
                    JOIN courses c ON s.course_id = c.id
                    JOIN programs p ON c.program_id = p.id
                    JOIN academic_terms a ON o.term_id = a.id
                    WHERE o.term_id = ?
                    ORDER BY p.code, c.code, s.code, o.section
                """
                rows = conn.execute(query, (term_id,)).fetchall()
            else:
                query = """
                    SELECT o.*, s.code as subject_code, s.name as subject_name, s.units,
                           c.code as course_code, c.name as course_name,
                           p.code as program_code, p.name as program_name,
                           a.name as term_name, a.year, a.semester
                    FROM subject_offerings o
                    JOIN subjects s ON o.subject_id = s.id
                    JOIN courses c ON s.course_id = c.id
                    JOIN programs p ON c.program_id = p.id
                    JOIN academic_terms a ON o.term_id = a.id
                    ORDER BY a.year DESC, p.code, c.code, s.code, o.section
                """
                rows = conn.execute(query).fetchall()
        return [dict(row) for row in rows]
    
    @staticmethod
    def find_by_id(offering_id):
        """Find a subject offering by ID"""
        db = Database()
        with db.get_connection() as conn:
            row = conn.execute("""
                SELECT o.*, s.code as subject_code, s.name as subject_name, s.units,
                       c.code as course_code, c.name as course_name,
                       p.code as program_code, p.name as program_name,
                       a.name as term_name, a.year, a.semester
                FROM subject_offerings o
                JOIN subjects s ON o.subject_id = s.id
                JOIN courses c ON s.course_id = c.id
                JOIN programs p ON c.program_id = p.id
                JOIN academic_terms a ON o.term_id = a.id
                WHERE o.id = ?
            """, (offering_id,)).fetchone()
        return dict(row) if row else None
    
    def save(self):
        """Create a new subject offering"""
        with self.db.get_connection() as conn:
            conn.execute("""
                INSERT INTO subject_offerings (subject_id, term_id, section, schedule_day, 
                                              schedule_time, room, instructor, max_capacity)
                VALUES (?,?,?,?,?,?,?,?)
            """, (self.subject_id, self.term_id, self.section, self.schedule_day,
                  self.schedule_time, self.room, self.instructor, self.max_capacity))
            conn.commit()
            self.id = conn.execute("SELECT last_insert_rowid()").fetchone()[0]
        return self
    
    def update(self):
        """Update an existing subject offering"""
        with self.db.get_connection() as conn:
            conn.execute("""
                UPDATE subject_offerings 
                SET subject_id=?, term_id=?, section=?, schedule_day=?, 
                    schedule_time=?, room=?, instructor=?, max_capacity=?
                WHERE id=?
            """, (self.subject_id, self.term_id, self.section, self.schedule_day,
                  self.schedule_time, self.room, self.instructor, self.max_capacity, self.id))
            conn.commit()
        return self
    
    @staticmethod
    def delete(offering_id):
        """Delete a subject offering"""
        db = Database()
        with db.get_connection() as conn:
            # Check if offering has enrollments
            enrollments = conn.execute(
                "SELECT COUNT(*) FROM enrollments WHERE offering_id = ?", (offering_id,)
            ).fetchone()[0]
            
            if enrollments > 0:
                raise ValueError(f"Cannot delete offering with {enrollments} existing enrollments")
            
            conn.execute("DELETE FROM subject_offerings WHERE id = ?", (offering_id,))
            conn.commit()
    
    @staticmethod
    def get_available_for_student(student_id, term_id):
        """Get subject offerings available for a student to enroll in"""
        db = Database()
        with db.get_connection() as conn:
            # Get student's program and year level
            student = conn.execute(
                "SELECT program_id, year_level FROM students WHERE id = ?", (student_id,)
            ).fetchone()
            
            if not student:
                return []
            
            # Parse year level (e.g., "1st Year" -> 1)
            year_map = {"1st Year": 1, "2nd Year": 2, "3rd Year": 3, "4th Year": 4}
            student_year = year_map.get(student['year_level'], 1)
            
            # Get offerings that are:
            # 1. In the selected term
            # 2. Not already enrolled by the student
            # 3. Have available seats
            # 4. Match student's program and appropriate year level
            query = """
                SELECT o.*, s.code as subject_code, s.name as subject_name, s.units,
                       s.year_level as subject_year, s.semester,
                       c.code as course_code, c.name as course_name,
                       (o.max_capacity - o.current_enrollment) as available_seats
                FROM subject_offerings o
                JOIN subjects s ON o.subject_id = s.id
                JOIN courses c ON s.course_id = c.id
                WHERE o.term_id = ? 
                AND o.id NOT IN (
                    SELECT offering_id FROM enrollments WHERE student_id = ?
                )
                AND o.current_enrollment < o.max_capacity
                AND c.program_id = ?
                AND s.year_level <= ?
                ORDER BY s.year_level, s.semester, s.code, o.section
            """
            
            rows = conn.execute(query, (term_id, student_id, student['program_id'], student_year)).fetchall()
            return [dict(row) for row in rows]