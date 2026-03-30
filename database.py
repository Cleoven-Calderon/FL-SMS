import sqlite3
import os
from config import Config

class Database:
    _instance = None
    
    def __new__(cls):
        if cls._instance is None:
            cls._instance = super(Database, cls).__new__(cls)
            cls._instance._initialized = False
        return cls._instance
    
    def __init__(self):
        if self._initialized:
            return
        self._initialized = True
        self.db_path = Config.DATABASE_PATH
        
        os.makedirs(os.path.dirname(self.db_path), exist_ok=True)
        self.init_db()
    
    def get_connection(self):
        conn = sqlite3.connect(self.db_path)
        conn.row_factory = sqlite3.Row
        return conn
    
    def init_db(self):
        with self.get_connection() as conn:
            # Programs table
            conn.execute("""
                CREATE TABLE IF NOT EXISTS programs (
                    id              TEXT PRIMARY KEY,
                    code            TEXT UNIQUE NOT NULL,
                    name            TEXT NOT NULL,
                    description     TEXT,
                    dean            TEXT,
                    college         TEXT,
                    duration_years  INTEGER DEFAULT 4,
                    created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP
                )
            """)
            
            # Subjects table
            conn.execute("""
                CREATE TABLE IF NOT EXISTS subjects (
                    id              TEXT PRIMARY KEY,
                    program_id      TEXT NOT NULL,
                    code            TEXT NOT NULL,
                    name            TEXT NOT NULL,
                    description     TEXT,
                    units           INTEGER DEFAULT 3,
                    year_level      INTEGER NOT NULL,
                    semester        INTEGER DEFAULT 1,
                    is_elective     INTEGER DEFAULT 0,
                    created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                    FOREIGN KEY (program_id) REFERENCES programs(id),
                    UNIQUE(program_id, code)
                )
            """)
            
            # Students table
            conn.execute("""
            CREATE TABLE IF NOT EXISTS students (
                id              TEXT PRIMARY KEY,
                name            TEXT NOT NULL,
                email           TEXT,
                phone           TEXT,
                address         TEXT,
                date_of_birth   DATE,
                program_id      TEXT,
                year_level      TEXT,
                password        TEXT,  -- Add password for student login
                created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (program_id) REFERENCES programs(id)
            )
        """)
            
            # Enrollments table - simplified, no terms
            conn.execute("""
                CREATE TABLE IF NOT EXISTS enrollments (
                    id              INTEGER PRIMARY KEY AUTOINCREMENT,
                    student_id      TEXT NOT NULL,
                    subject_id      TEXT NOT NULL,
                    enrollment_date DATE DEFAULT CURRENT_DATE,
                    status          TEXT DEFAULT 'Enrolled',
                    grade           TEXT,
                    grade_points    REAL,
                    enrolled_by     TEXT,
                    created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                    updated_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                    FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
                    FOREIGN KEY (subject_id) REFERENCES subjects(id),
                    UNIQUE(student_id, subject_id)
                )
            """)
            
            self.insert_sample_data(conn)
            conn.commit()
    
    def insert_sample_data(self, conn):
        # Insert Programs
        program_count = conn.execute("SELECT COUNT(*) FROM programs").fetchone()[0]
        if program_count == 0:
            programs = [
                ('BSCS', 'BSCS', 'Bachelor of Science in Computer Science', 
                 'Focus on programming, algorithms, and software development', 
                 'Dr. Juan Dela Cruz', 'College of Computer Studies', 4),
                ('BSIS', 'BSIS', 'Bachelor of Science in Information Systems',
                 'Focus on business processes and IT solutions',
                 'Dr. Maria Santos', 'College of Computer Studies', 4),
                ('BSIT', 'BSIT', 'Bachelor of Science in Information Technology',
                 'Focus on networking and web development',
                 'Dr. Jose Rizal', 'College of Computer Studies', 4),
            ]
            
            conn.executemany("""
                INSERT INTO programs (id, code, name, description, dean, college, duration_years)
                VALUES (?,?,?,?,?,?,?)
            """, programs)
        
        # Insert Subjects
        subject_count = conn.execute("SELECT COUNT(*) FROM subjects").fetchone()[0]
        if subject_count == 0:
            subjects = [
                # BSCS Subjects
                ('CS101', 'BSCS', 'CS101', 'Introduction to Computing', 'Basic computer concepts', 3, 1, 1, 0),
                ('CS102', 'BSCS', 'CS102', 'Programming Fundamentals', 'Introduction to programming', 3, 1, 1, 0),
                ('CS103', 'BSCS', 'CS103', 'Mathematics in Computing', 'Discrete mathematics', 3, 1, 2, 0),
                ('CS201', 'BSCS', 'CS201', 'Data Structures', 'Arrays, linked lists, trees', 3, 2, 1, 0),
                ('CS202', 'BSCS', 'CS202', 'Database Management', 'SQL and database design', 3, 2, 2, 0),
                ('CS301', 'BSCS', 'CS301', 'Algorithms', 'Algorithm design and analysis', 3, 3, 1, 0),
                ('CS401', 'BSCS', 'CS401', 'Capstone Project', 'Final year project', 3, 4, 1, 0),
                
                # BSIS Subjects
                ('IS101', 'BSIS', 'IS101', 'Introduction to Information Systems', 'IS fundamentals', 3, 1, 1, 0),
                ('IS102', 'BSIS', 'IS102', 'Database Management', 'Database for business', 3, 1, 2, 0),
                ('IS103', 'BSIS', 'IS103', 'Systems Analysis', 'System analysis and design', 3, 2, 1, 0),
                ('IS201', 'BSIS', 'IS201', 'Project Management', 'IT project management', 3, 3, 1, 0),
                
                # BSIT Subjects
                ('IT101', 'BSIT', 'IT101', 'Introduction to IT', 'IT fundamentals', 3, 1, 1, 0),
                ('IT102', 'BSIT', 'IT102', 'Programming Logic', 'Logic and algorithms', 3, 1, 2, 0),
                ('IT103', 'BSIT', 'IT103', 'Networking Fundamentals', 'Basic networking', 3, 2, 1, 0),
                ('IT201', 'BSIT', 'IT201', 'System Administration', 'Server management', 3, 3, 1, 0),
            ]
            
            conn.executemany("""
                INSERT INTO subjects (id, program_id, code, name, description, units, year_level, semester, is_elective)
                VALUES (?,?,?,?,?,?,?,?,?)
            """, subjects)

            student_count = conn.execute("SELECT COUNT(*) FROM students").fetchone()[0]
            if student_count > 0:
                # Update existing students with default password
                conn.execute("""
                    UPDATE students SET password = 'student123' WHERE password IS NULL
                """)

# Create global instance
db = Database()