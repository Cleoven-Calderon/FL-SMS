import os
from flask import Flask, render_template, send_from_directory
from config import Config
from controllers.auth_controller import auth_bp
from controllers.student_controller import student_bp
from controllers.course_controller import course_bp
from controllers.term_controller import term_bp
from controllers.subject_controller import subject_bp
from controllers.offering_controller import offering_bp
from controllers.enrollment_controller import enrollment_bp
from controllers.program_controller import program_bp
from controllers.import_controller import import_bp
from database import Database
from controllers.student_auth_controller import student_auth_bp
# Get the absolute path to the project directory
basedir = os.path.abspath(os.path.dirname(__file__))

app = Flask(__name__,
           template_folder=os.path.join(basedir, 'templates'),
           static_folder=os.path.join(basedir, 'static'))
app.config.from_object(Config)
app.secret_key = Config.SECRET_KEY

# Initialize database
db = Database()

# Register blueprints
app.register_blueprint(auth_bp)
app.register_blueprint(student_bp)
app.register_blueprint(course_bp)
app.register_blueprint(term_bp)
app.register_blueprint(subject_bp)
app.register_blueprint(offering_bp)
app.register_blueprint(enrollment_bp)
app.register_blueprint(program_bp)
app.register_blueprint(import_bp)
app.register_blueprint(student_auth_bp) 

@app.route('/')
def index():
    """Serve the main application page"""
    return render_template('index.html')

@app.route('/static/<path:filename>')
def serve_static(filename):
    """Serve static files"""
    return send_from_directory('static', filename)

@app.route('/student')
def student_portal():
    """Student portal page"""
    return render_template('student_portal.html')

@app.route('/test-login')
def test_login():
    return render_template('test_login.html')

if __name__ == '__main__':
    app.run(debug=True, port=5000)