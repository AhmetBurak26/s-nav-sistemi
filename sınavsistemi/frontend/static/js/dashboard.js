const { useState, useEffect } = React;

function Dashboard() {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [currentTime, setCurrentTime] = useState(new Date());

    useEffect(() => {
        loadProfile();
    }, []);

    // Bilgisayar saati güncellemesi
    useEffect(() => {
        const interval = setInterval(() => {
            setCurrentTime(new Date());
        }, 1000);

        return () => clearInterval(interval);
    }, []);

    // Bilgisayar saatini formatla (SS:DD:SS formatında)
    const formatCurrentTime = (date) => {
        const hours = date.getHours();
        const minutes = date.getMinutes();
        const seconds = date.getSeconds();
        
        return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
    };

    const loadProfile = async () => {
        try {
            const data = await api.get('/auth/profile/');
            setUser(data);
        } catch (err) {
            setError(err.message);
            if (err.message.includes('token') || err.message.includes('authentication')) {
                window.location.href = '/login/';
            }
        } finally {
            setLoading(false);
        }
    };

    const handleLogout = async () => {
        try {
            await api.post('/auth/logout/');
            api.setToken(null);
            window.location.href = '/login/';
        } catch (err) {
            console.error('Logout error:', err);
        }
    };

    if (loading) {
        return React.createElement('div', { className: 'loading' }, 'Yükleniyor...');
    }

    if (error) {
        return React.createElement('div', { className: 'error' }, error);
    }

    if (!user) {
        return null;
    }

    const role = user.role;
    let content;

    if (role === 'admin') {
        content = React.createElement(AdminDashboard, { user });
    } else if (role === 'department_head') {
        content = React.createElement(DepartmentHeadDashboard, { user });
    } else if (role === 'instructor') {
        content = React.createElement(InstructorDashboard, { user });
    } else {
        content = React.createElement(StudentDashboard, { user });
    }

    // Rol isimlerini Türkçe'ye çevir
    const getRoleDisplay = (role) => {
        const roleMap = {
            'admin': 'Yönetici',
            'department_head': 'Bölüm Başkanı',
            'instructor': 'Öğretim Üyesi',
            'student': 'Öğrenci'
        };
        return roleMap[role] || role;
    };

    const logoUrl = window.LOGO_URL || '/static/images/kostu_yuvarlak_logo_turkce.png';
    
    return React.createElement('div', { className: 'dashboard' },
        React.createElement('header', { className: 'dashboard-header' },
            React.createElement('div', { className: 'dashboard-logo' },
                React.createElement('img', { 
                    src: logoUrl, 
                    alt: 'KOSTÜ Logo',
                    className: 'header-logo'
                })
            ),
            React.createElement('div', { className: 'user-details' },
                React.createElement('span', { className: 'user-name' }, `🌼 Hoş geldiniz, ${user.username}`),
                React.createElement('span', { className: 'user-role' }, `👤 ${getRoleDisplay(role)}`),
                React.createElement('span', { className: 'session-time' }, 
                    React.createElement('span', { className: 'session-label' }, 'Saat: '),
                    React.createElement('span', { className: 'session-value' }, formatCurrentTime(currentTime))
                )
            ),
            React.createElement('button', {
                onClick: handleLogout,
                className: 'btn btn-logout'
            }, 
                React.createElement('span', { className: 'logout-icon' }, '🚪'),
                React.createElement('span', { className: 'logout-text' }, 'Çıkış Yap')
            )
        ),
        content
    );
}

function AdminDashboard({ user }) {
    return React.createElement('div', { className: 'admin-dashboard' },
        React.createElement('h2', null, 'Admin Paneli'),
        React.createElement('p', null, 'Admin özellikleri burada olacak')
    );
}

function DepartmentHeadDashboard({ user }) {
    const [courses, setCourses] = useState([]);
    const [students, setStudents] = useState([]);
    const [courseStats, setCourseStats] = useState([]);
    const [classStats, setClassStats] = useState([]);
    const [overallStats, setOverallStats] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [activeTab, setActiveTab] = useState('courses'); // courses, students, statistics

    useEffect(() => {
        loadData();
    }, []);

    const loadData = async () => {
        setLoading(true);
        setError('');
        try {
            // Paralel olarak tüm verileri yükle
            const [coursesResponse, studentsResponse, statsResponse, classStatsResponse] = await Promise.allSettled([
                api.get('/courses/courses/'),
                api.get('/auth/students/'),
                api.get('/results/grades/statistics/'),
                api.get('/results/grades/class_averages/')
            ]);

            // Dersler
            if (coursesResponse.status === 'fulfilled') {
                const data = coursesResponse.value;
                setCourses(Array.isArray(data) ? data : (data.results || data.data || []));
            }

            // Öğrenciler
            if (studentsResponse.status === 'fulfilled') {
                const data = studentsResponse.value;
                setStudents(Array.isArray(data) ? data : (data.results || data.data || []));
            }

            // Ders istatistikleri
            if (statsResponse.status === 'fulfilled') {
                const data = statsResponse.value;
                setCourseStats(data.course_statistics || []);
                setOverallStats(data.overall_statistics || null);
            }

            // Sınıf istatistikleri
            if (classStatsResponse.status === 'fulfilled') {
                const data = classStatsResponse.value;
                setClassStats(data.class_statistics || []);
            }
        } catch (err) {
            setError(err.message || 'Veriler yüklenirken bir hata oluştu.');
            console.error('Load data error:', err);
        } finally {
            setLoading(false);
        }
    };

    const formatGrade = (grade) => {
        if (grade === null || grade === undefined) return 'N/A';
        return parseFloat(grade).toFixed(2);
    };

    const getGradeColor = (grade) => {
        if (grade === null || grade === undefined) return '#6c757d';
        const num = parseFloat(grade);
        if (num >= 90) return '#28a745';
        if (num >= 80) return '#17a2b8';
        if (num >= 70) return '#ffc107';
        if (num >= 60) return '#fd7e14';
        return '#dc3545';
    };

    if (loading) {
        return React.createElement('div', { className: 'loading' }, 'Yükleniyor...');
    }

    if (error) {
        return React.createElement('div', { className: 'error-message' }, error);
    }

    // Bölümlere göre öğrenci sayısını hesapla
    const bilgisayarCount = students.filter(s => {
        const deptName = (s.department && s.department.name) || s.department || '';
        return deptName.toLowerCase().includes('bilgisayar');
    }).length;
    
    const yazilimCount = students.filter(s => {
        const deptName = (s.department && s.department.name) || s.department || '';
        return deptName.toLowerCase().includes('yazılım');
    }).length;

    return React.createElement('div', { className: 'dept-head-dashboard' },
        React.createElement('div', { className: 'tabs' },
            React.createElement('button', {
                className: `tab ${activeTab === 'courses' ? 'active' : ''}`,
                onClick: () => setActiveTab('courses')
            }, 'Dersler'),
            React.createElement('button', {
                className: `tab ${activeTab === 'students' ? 'active' : ''}`,
                onClick: () => setActiveTab('students')
            }, 'Öğrenciler'),
            React.createElement('button', {
                className: `tab ${activeTab === 'statistics' ? 'active' : ''}`,
                onClick: () => setActiveTab('statistics')
            }, 'İstatistikler')
        ),

        // Dersler Tab
        activeTab === 'courses' && React.createElement('div', { className: 'tab-content' },
            React.createElement('h2', { style: { marginBottom: '20px', color: '#2A9A3D' } }, 'Tüm Dersler'),
            courses.length === 0 ? (
                React.createElement('p', { style: { textAlign: 'center', color: '#666', padding: '40px' } }, 'Henüz ders bulunmamaktadır.')
            ) : (
                React.createElement('div', { className: 'courses-grid' },
                    courses.map(course => 
                        React.createElement('div', { key: course.id, className: 'course-card' },
                            React.createElement('div', { className: 'course-header' },
                                React.createElement('h3', null, course.name || 'Ders Adı'),
                                React.createElement('span', { className: 'course-code' }, course.code || 'Kod Yok')
                            ),
                            React.createElement('div', { className: 'course-info' },
                                React.createElement('p', null,
                                    React.createElement('strong', null, 'Kredi: '),
                                    course.credit || 'N/A'
                                ),
                                course.departments && course.departments.length > 0 && (
                                    React.createElement('p', null,
                                        React.createElement('strong', null, 'Bölümler: '),
                                        course.departments.map(d => d.name || d).join(', ')
                                    )
                                )
                            )
                        )
                    )
                )
            )
        ),

        // Öğrenciler Tab
        activeTab === 'students' && React.createElement('div', { className: 'tab-content' },
                React.createElement('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' } },
                    React.createElement('h2', { style: { margin: 0, color: '#2A9A3D' } }, 'Tüm Öğrenciler'),
                    React.createElement('div', { style: { display: 'flex', gap: '15px', alignItems: 'center', flexWrap: 'wrap' } },
                        React.createElement('div', { 
                            style: { 
                                padding: '10px 20px', 
                                backgroundColor: '#f0f8f2', 
                                borderRadius: '8px', 
                                border: '2px solid #2A9A3D',
                                fontWeight: '600',
                                color: '#2A9A3D',
                                fontSize: '16px'
                            } 
                        }, `Toplam Öğrenci: ${students.length}`),
                        React.createElement('div', { 
                            style: { 
                                padding: '10px 20px', 
                                backgroundColor: '#f0f8f2', 
                                borderRadius: '8px', 
                                border: '2px solid #2A9A3D',
                                fontWeight: '600',
                                color: '#2A9A3D',
                                fontSize: '16px'
                            } 
                        }, `Bilgisayar Müh: ${bilgisayarCount}`),
                        React.createElement('div', { 
                            style: { 
                                padding: '10px 20px', 
                                backgroundColor: '#f0f8f2', 
                                borderRadius: '8px', 
                                border: '2px solid #2A9A3D',
                                fontWeight: '600',
                                color: '#2A9A3D',
                                fontSize: '16px'
                            } 
                        }, `Yazılım Müh: ${yazilimCount}`)
                    )
                ),
            students.length === 0 ? (
                React.createElement('p', { style: { textAlign: 'center', color: '#666', padding: '40px' } }, 'Henüz öğrenci bulunmamaktadır.')
            ) : (
                React.createElement('div', { className: 'students-table-container' },
                    React.createElement('table', { className: 'students-table' },
                        React.createElement('thead', null,
                            React.createElement('tr', null,
                                React.createElement('th', null, 'Öğrenci No'),
                                React.createElement('th', null, 'Ad Soyad'),
                                React.createElement('th', null, 'E-posta'),
                                React.createElement('th', null, 'Sınıf'),
                                React.createElement('th', null, 'Bölüm')
                            )
                        ),
                        React.createElement('tbody', null,
                            students.map(student => 
                                React.createElement('tr', { key: student.id },
                                    React.createElement('td', null, student.student_number || 'N/A'),
                                    React.createElement('td', null, student.username || 'N/A'),
                                    React.createElement('td', null, student.email || 'N/A'),
                                    React.createElement('td', null, student.class_year ? `${student.class_year}. Sınıf` : 'N/A'),
                                    React.createElement('td', null, student.department ? (student.department.name || student.department) : 'N/A')
                                )
                            )
                        )
                    )
                )
            )
        ),

        // İstatistikler Tab
        activeTab === 'statistics' && React.createElement('div', { className: 'tab-content' },
            React.createElement('h2', { style: { marginBottom: '20px', color: '#2A9A3D' } }, 'İstatistikler'),
            
            // Genel İstatistikler
            overallStats && React.createElement('div', { className: 'stats-overview', style: { marginBottom: '30px' } },
                React.createElement('h3', { style: { marginBottom: '15px', color: '#333' } }, 'Genel İstatistikler'),
                React.createElement('div', { className: 'stats-cards' },
                    React.createElement('div', { className: 'stat-card' },
                        React.createElement('div', { className: 'stat-label' }, 'Genel Ortalama'),
                        React.createElement('div', { 
                            className: 'stat-value',
                            style: { color: getGradeColor(overallStats.avg_grade) }
                        }, formatGrade(overallStats.avg_grade))
                    ),
                    React.createElement('div', { className: 'stat-card' },
                        React.createElement('div', { className: 'stat-label' }, 'Toplam Öğrenci'),
                        React.createElement('div', { className: 'stat-value' }, overallStats.total_students || 0)
                    ),
                    React.createElement('div', { className: 'stat-card' },
                        React.createElement('div', { className: 'stat-label' }, 'Toplam Ders'),
                        React.createElement('div', { className: 'stat-value' }, overallStats.total_courses || 0)
                    )
                )
            ),

            // Sınıf Ortalamaları
            React.createElement('div', { className: 'class-stats-section', style: { marginBottom: '30px' } },
                React.createElement('h3', { style: { marginBottom: '15px', color: '#333' } }, 'Sınıf Ortalamaları'),
                classStats.length === 0 ? (
                    React.createElement('p', { style: { textAlign: 'center', color: '#666', padding: '20px' } }, 'Sınıf ortalaması verisi bulunmamaktadır.')
                ) : (
                    React.createElement('div', { className: 'class-stats-grid' },
                        classStats.map(stat => 
                            React.createElement('div', { key: stat.class_year, className: 'class-stat-card' },
                                React.createElement('div', { className: 'class-stat-header' },
                                    React.createElement('h4', null, stat.class_year_display || `${stat.class_year}. Sınıf`)
                                ),
                                React.createElement('div', { className: 'class-stat-body' },
                                    React.createElement('div', { className: 'class-stat-item' },
                                        React.createElement('span', { className: 'class-stat-label' }, 'Ortalama:'),
                                        React.createElement('span', { 
                                            className: 'class-stat-value',
                                            style: { color: getGradeColor(stat.average_grade) }
                                        }, formatGrade(stat.average_grade))
                                    ),
                                    React.createElement('div', { className: 'class-stat-item' },
                                        React.createElement('span', { className: 'class-stat-label' }, 'Öğrenci Sayısı:'),
                                        React.createElement('span', { className: 'class-stat-value' }, stat.student_count || 0)
                                    ),
                                    React.createElement('div', { className: 'class-stat-item' },
                                        React.createElement('span', { className: 'class-stat-label' }, 'Ders Sayısı:'),
                                        React.createElement('span', { className: 'class-stat-value' }, stat.course_count || 0)
                                    )
                                )
                            )
                        )
                    )
                )
            ),

            // Ders Ortalamaları
            React.createElement('div', { className: 'course-stats-section' },
                React.createElement('h3', { style: { marginBottom: '15px', color: '#333' } }, 'Ders Ortalamaları'),
                courseStats.length === 0 ? (
                    React.createElement('p', { style: { textAlign: 'center', color: '#666', padding: '20px' } }, 'Ders ortalaması verisi bulunmamaktadır.')
                ) : (
                    React.createElement('div', { className: 'course-stats-table-container' },
                        React.createElement('table', { className: 'course-stats-table' },
                            React.createElement('thead', null,
                                React.createElement('tr', null,
                                    React.createElement('th', null, 'Ders Kodu'),
                                    React.createElement('th', null, 'Ders Adı'),
                                    React.createElement('th', null, 'Ortalama'),
                                    React.createElement('th', null, 'Öğrenci Sayısı')
                                )
                            ),
                            React.createElement('tbody', null,
                                courseStats.map((stat, index) => 
                                    React.createElement('tr', { key: index },
                                        React.createElement('td', null, stat.course__code || 'N/A'),
                                        React.createElement('td', null, stat.course__name || 'N/A'),
                                        React.createElement('td', { 
                                            style: { 
                                                color: getGradeColor(stat.avg_grade),
                                                fontWeight: 'bold'
                                            }
                                        }, formatGrade(stat.avg_grade)),
                                        React.createElement('td', null, stat.total_students || 0)
                                    )
                                )
                            )
                        )
                    )
                )
            )
        )
    );
}

function InstructorDashboard({ user }) {
    const [assignments, setAssignments] = useState([]);
    const [students, setStudents] = useState([]);
    const [exams, setExams] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [activeTab, setActiveTab] = useState('courses'); // courses, students, exams
    const [selectedExamResults, setSelectedExamResults] = useState(null);
    const [loadingResults, setLoadingResults] = useState(false);
    const [showCreateExamModal, setShowCreateExamModal] = useState(false);
    const [showAddQuestionModal, setShowAddQuestionModal] = useState(false);
    const [showEditExamModal, setShowEditExamModal] = useState(false);
    const [selectedExamForQuestion, setSelectedExamForQuestion] = useState(null);
    const [selectedExamForEdit, setSelectedExamForEdit] = useState(null);
    const [examQuestionCounts, setExamQuestionCounts] = useState({});
    const [creatingExam, setCreatingExam] = useState(false);
    const [addingQuestion, setAddingQuestion] = useState(false);
    const [updatingExam, setUpdatingExam] = useState(false);
    const [deletingExam, setDeletingExam] = useState(null);
    const [showDeleteConfirmModal, setShowDeleteConfirmModal] = useState(false);
    const [examToDelete, setExamToDelete] = useState(null);
    const [notification, setNotification] = useState(null);
    const [showEditQuestionsModal, setShowEditQuestionsModal] = useState(false);
    const [selectedExamForEditQuestions, setSelectedExamForEditQuestions] = useState(null);
    const [questions, setQuestions] = useState([]);
    const [loadingQuestions, setLoadingQuestions] = useState(false);
    const [showEditQuestionModal, setShowEditQuestionModal] = useState(false);
    const [selectedQuestionForEdit, setSelectedQuestionForEdit] = useState(null);
    const [editQuestion, setEditQuestion] = useState({
        text: '',
        points: 10,
        choices: []
    });
    const [updatingQuestion, setUpdatingQuestion] = useState(false);
    const [deletingQuestion, setDeletingQuestion] = useState(null);
    
    // Sınav oluşturma form state
    const [newExam, setNewExam] = useState({
        course_id: '',
        exam_type: 'vize',
        title: '',
        start_time: '',
        end_time: '',
        duration_minutes: 10,
        weight: 50
    });
    
    // Soru ekleme form state
    const [newQuestion, setNewQuestion] = useState({
        text: '',
        points: 10,
        choices: [
            { text: '', is_correct: false },
            { text: '', is_correct: false },
            { text: '', is_correct: false },
            { text: '', is_correct: false }
        ]
    });
    
    // Sınav düzenleme form state
    const [editExam, setEditExam] = useState({
        start_time: '',
        end_time: '',
        duration_minutes: 10,
        weight: 50
    });

    useEffect(() => {
        loadData();
    }, []);

    const loadData = async () => {
        setLoading(true);
        setError('');
        try {
            // Paralel olarak tüm verileri yükle
            const [assignmentsResponse, examsResponse] = await Promise.allSettled([
                api.get('/courses/assignments/'),
                api.get('/exams/exams/')
            ]);
            
            // Her response'u kontrol et ve array'e çevir
            const getDataArray = (response) => {
                if (response.status === 'fulfilled') {
                    const data = response.value;
                    if (data && Array.isArray(data)) {
                        return data;
                    } else if (data && Array.isArray(data.results)) {
                        return data.results;
                    } else if (data && data.data && Array.isArray(data.data)) {
                        return data.data;
                    }
                    return [];
                }
                console.warn('API request failed:', response.reason);
                return [];
            };
            
            const assignmentsData = getDataArray(assignmentsResponse);
            const examsData = getDataArray(examsResponse);
            
            setAssignments(assignmentsData);
            setExams(examsData);
            
            // Her sınav için soru sayısını yükle
            const loadQuestionCounts = async () => {
                const counts = {};
                for (const exam of examsData) {
                    try {
                        const questions = await api.get(`/questions/questions/?exam_id=${exam.id}`);
                        const questionList = Array.isArray(questions) ? questions : (questions.results || questions.data || []);
                        counts[exam.id] = questionList.length;
                    } catch (err) {
                        console.error(`Load questions for exam ${exam.id} error:`, err);
                        counts[exam.id] = 0;
                    }
                }
                setExamQuestionCounts(counts);
            };
            
            await loadQuestionCounts();
            
            // Öğrenci listesini oluştur (assignments'ten course'lara, oradan enrollments'e)
            const loadStudents = async () => {
                try {
                    const enrollmentsResponse = await api.get('/courses/enrollments/');
                    const enrollments = Array.isArray(enrollmentsResponse) 
                        ? enrollmentsResponse 
                        : (enrollmentsResponse.results || enrollmentsResponse.data || []);
                    
                    // Sadece bu öğretim üyesinin derslerindeki öğrencileri filtrele
                    const courseIds = assignmentsData.map(a => a.course?.id || a.course_id).filter(Boolean);
                    const filteredEnrollments = enrollments.filter(e => 
                        courseIds.includes(e.course?.id || e.course_id)
                    );
                    
                    // Benzersiz öğrencileri al
                    const uniqueStudents = [];
                    const studentIds = new Set();
                    filteredEnrollments.forEach(enrollment => {
                        const student = enrollment.student;
                        const studentId = student?.id || student;
                        if (studentId && !studentIds.has(studentId)) {
                            studentIds.add(studentId);
                            uniqueStudents.push({
                                id: studentId,
                                username: student?.username || 'N/A',
                                email: student?.email || '',
                                student_number: student?.student_number || '-',
                                class_year: student?.class_year || null,
                                enrollments: filteredEnrollments.filter(e => 
                                    (e.student?.id || e.student) === studentId
                                )
                            });
                        }
                    });
                    
                    setStudents(uniqueStudents);
                } catch (err) {
                    console.error('Load students error:', err);
                    setStudents([]);
                }
            };
            
            await loadStudents();
        } catch (err) {
            console.error('Load data error:', err);
            setError(err.message || 'Veriler yüklenirken bir hata oluştu.');
        } finally {
            setLoading(false);
        }
    };

    const formatDate = (dateString) => {
        const date = new Date(dateString);
        return date.toLocaleString('tr-TR', {
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit'
        });
    };

    // datetime-local input için tarih formatı (local timezone)
    const formatDateForInput = (dateString) => {
        if (!dateString) return '';
        const date = new Date(dateString);
        if (isNaN(date.getTime())) return '';
        
        // Local timezone'da tarih bilgilerini al
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const day = String(date.getDate()).padStart(2, '0');
        const hours = String(date.getHours()).padStart(2, '0');
        const minutes = String(date.getMinutes()).padStart(2, '0');
        
        return `${year}-${month}-${day}T${hours}:${minutes}`;
    };

    const formatSemester = (semester) => {
        if (semester === 'guz') return 'Güz Dönemi';
        if (semester === 'bahar') return 'Bahar Dönemi';
        return semester || 'Belirtilmemiş';
    };

    const handleViewResults = async (examId) => {
        console.log('handleViewResults called, examId:', examId);
        setLoadingResults(true);
        // Modal'ı hemen aç (loading state ile)
        setSelectedExamResults({
            examId: examId,
            results: [],
            statistics: {},
            loading: true
        });
        try {
            const response = await api.get(`/exams/exams/${examId}/results/`);
            console.log('API response:', response);
            const resultsData = {
                examId: examId,
                results: response.results || [],
                statistics: response.statistics || {}
            };
            console.log('Setting results data:', resultsData);
            setSelectedExamResults(resultsData);
        } catch (err) {
            let errorMessage = 'Sonuçlar yüklenirken bir hata oluştu.';
            if (err.message) {
                if (err.message.includes('404') || err.message.includes('bulunamadı')) {
                    errorMessage = 'Bu sınav için henüz sonuç bulunmamaktadır.';
                } else if (err.message.includes('401') || err.message.includes('authentication')) {
                    errorMessage = 'Oturum süreniz dolmuş. Lütfen tekrar giriş yapın.';
                } else {
                    errorMessage = err.message;
                }
            }
            // Hata durumunda da modal'ı aç ama boş sonuçlarla
            const errorData = {
                examId: examId,
                results: [],
                statistics: {},
                error: errorMessage
            };
            setSelectedExamResults(errorData);
            setNotification({ type: 'error', message: errorMessage });
            setTimeout(() => setNotification(null), 5000);
        } finally {
            setLoadingResults(false);
        }
    };

    const closeResultsModal = () => {
        setSelectedExamResults(null);
    };

    const handleCreateExam = async () => {
        // Validasyon
        if (!newExam.course_id || !newExam.title || !newExam.start_time || !newExam.end_time) {
            alert('Lütfen tüm alanları doldurun.');
            return;
        }
        
        const startTime = new Date(newExam.start_time);
        const endTime = new Date(newExam.end_time);
        
        if (endTime <= startTime) {
            alert('Bitiş zamanı başlangıç zamanından sonra olmalıdır.');
            return;
        }
        
        if (newExam.weight < 0 || newExam.weight > 100) {
            alert('Ağırlık 0-100 arasında olmalıdır.');
            return;
        }
        
        // Süre kontrolü - en az 1 dakika olmalı
        if (!newExam.duration_minutes || parseInt(newExam.duration_minutes) < 1) {
            alert('Süre en az 1 dakika olmalıdır.');
            return;
        }
        
        setCreatingExam(true);
        try {
            await api.post('/exams/exams/', {
                course_id: parseInt(newExam.course_id),
                exam_type: newExam.exam_type,
                title: newExam.title,
                start_time: newExam.start_time,
                end_time: newExam.end_time,
                duration_minutes: parseInt(newExam.duration_minutes),
                weight: parseFloat(newExam.weight)
            });
            
            setNotification({ type: 'success', message: 'Sınav başarıyla oluşturuldu! Lütfen en az 5 soru eklemeyi unutmayın.' });
            setShowCreateExamModal(false);
            setNewExam({
                course_id: '',
                exam_type: 'vize',
                title: '',
                start_time: '',
                end_time: '',
                duration_minutes: 10,
                weight: 50
            });
            loadData();
            
            // Bildirimi 5 saniye sonra kapat (uyarı mesajı olduğu için daha uzun)
            setTimeout(() => setNotification(null), 5000);
        } catch (err) {
            setNotification({ type: 'error', message: err.message || 'Sınav oluşturulurken bir hata oluştu.' });
            setTimeout(() => setNotification(null), 5000);
        } finally {
            setCreatingExam(false);
        }
    };

    const handleAddQuestion = async () => {
        if (!selectedExamForQuestion) {
            alert('Lütfen bir sınav seçin.');
            return;
        }
        
        if (!newQuestion.text || !newQuestion.text.trim()) {
            alert('Lütfen soru metnini girin.');
            return;
        }
        
        const validChoices = newQuestion.choices.filter(c => c.text && c.text.trim());
        if (validChoices.length < 2) {
            alert('En az 2 seçenek girmelisiniz.');
            return;
        }
        
        const correctCount = validChoices.filter(c => c.is_correct).length;
        if (correctCount !== 1) {
            alert('Tam olarak 1 doğru cevap seçmelisiniz.');
            return;
        }
        
        setAddingQuestion(true);
        try {
            const questionData = {
                exam_id: selectedExamForQuestion.id,
                text: newQuestion.text.trim(),
                points: newQuestion.points ? parseFloat(newQuestion.points) : 10,
                choices: validChoices.map((c, index) => ({
                    text: c.text.trim(),
                    is_correct: c.is_correct,
                    order: index + 1
                }))
            };
            
            console.log('Sending question data:', questionData);
            
            await api.post('/questions/questions/', questionData);
            
            setNotification({ type: 'success', message: 'Soru başarıyla eklendi!' });
            setShowAddQuestionModal(false);
            setSelectedExamForQuestion(null);
            setNewQuestion({
                text: '',
                points: 10,
                choices: [
                    { text: '', is_correct: false },
                    { text: '', is_correct: false },
                    { text: '', is_correct: false },
                    { text: '', is_correct: false }
                ]
            });
            loadData();
            
            // Bildirimi 3 saniye sonra kapat
            setTimeout(() => setNotification(null), 3000);
        } catch (err) {
            console.error('Add question error:', err);
            // Daha detaylı hata mesajı göster
            let errorMessage = 'Soru eklenirken bir hata oluştu.';
            if (err.message) {
                errorMessage = err.message;
            }
            setNotification({ type: 'error', message: errorMessage });
            setTimeout(() => setNotification(null), 5000);
        } finally {
            setAddingQuestion(false);
        }
    };

    const handleEditExam = (exam) => {
        console.log('handleEditExam called with:', exam);
        
        if (!exam) {
            console.error('Exam is null or undefined');
            return;
        }
        
        // Tarih formatını local timezone'a göre düzelt
        const startTimeStr = formatDateForInput(exam.start_time);
        const endTimeStr = formatDateForInput(exam.end_time);
        
        console.log('Setting state:', { exam, startTimeStr, endTimeStr });
        
        setSelectedExamForEdit(exam);
        setEditExam({
            start_time: startTimeStr,
            end_time: endTimeStr,
            duration_minutes: exam.duration_minutes || 10,
            weight: exam.weight || 50
        });
        setShowEditExamModal(true);
        
        console.log('Modal state set to true');
    };

    const handleUpdateExam = async () => {
        if (!selectedExamForEdit) {
            return;
        }
        
        const now = new Date();
        const endTime = new Date(selectedExamForEdit.end_time);
        const isPast = endTime < now;
        
        // Validasyon
        if (!isPast) {
            // Sınav henüz bitmemişse tüm alanlar zorunlu
            if (!editExam.start_time || !editExam.end_time) {
                alert('Lütfen başlangıç ve bitiş zamanlarını girin.');
                return;
            }
            
            const startTime = new Date(editExam.start_time);
            const endTimeNew = new Date(editExam.end_time);
            
            if (endTimeNew <= startTime) {
                alert('Bitiş zamanı başlangıç zamanından sonra olmalıdır.');
                return;
            }
            
            if (!editExam.duration_minutes || parseInt(editExam.duration_minutes) < 1) {
                alert('Süre en az 1 dakika olmalıdır.');
                return;
            }
        }
        
        if (editExam.weight < 0 || editExam.weight > 100) {
            alert('Ağırlık 0-100 arasında olmalıdır.');
            return;
        }
        
        setUpdatingExam(true);
        try {
            const updateData = {};
            
            if (isPast) {
                // Sınav bittiyse sadece ağırlık
                updateData.weight = parseFloat(editExam.weight);
            } else {
                // Sınav henüz bitmemişse tüm alanlar
                // Tarih formatını ISO formatına çevir
                if (editExam.start_time) {
                    const startDate = new Date(editExam.start_time);
                    updateData.start_time = startDate.toISOString();
                }
                if (editExam.end_time) {
                    const endDate = new Date(editExam.end_time);
                    updateData.end_time = endDate.toISOString();
                }
                updateData.duration_minutes = parseInt(editExam.duration_minutes) || 10;
                updateData.weight = parseFloat(editExam.weight);
            }
            
            console.log('Sending update data:', updateData);
            
            await api.put(`/exams/exams/${selectedExamForEdit.id}/`, updateData);
            
            setNotification({ type: 'success', message: 'Sınav başarıyla güncellendi!' });
            setShowEditExamModal(false);
            setSelectedExamForEdit(null);
            loadData();
            
            // Bildirimi 3 saniye sonra kapat
            setTimeout(() => setNotification(null), 3000);
        } catch (err) {
            console.error('Update exam error:', err);
            setNotification({ type: 'error', message: err.message || 'Sınav güncellenirken bir hata oluştu.' });
            setTimeout(() => setNotification(null), 5000);
        } finally {
            setUpdatingExam(false);
        }
    };

    const handleDeleteExam = (exam) => {
        setExamToDelete(exam);
        setShowDeleteConfirmModal(true);
    };

    const confirmDeleteExam = async () => {
        if (!examToDelete) {
            return;
        }
        
        setShowDeleteConfirmModal(false);
        setDeletingExam(examToDelete.id);
        
        try {
            await api.delete(`/exams/exams/${examToDelete.id}/`);
            setNotification({ type: 'success', message: 'Sınav başarıyla silindi!' });
            loadData();
            setTimeout(() => setNotification(null), 3000);
        } catch (err) {
            console.error('Delete exam error:', err);
            setNotification({ type: 'error', message: err.message || 'Sınav silinirken bir hata oluştu.' });
            setTimeout(() => setNotification(null), 5000);
        } finally {
            setDeletingExam(null);
            setExamToDelete(null);
        }
    };

    const cancelDeleteExam = () => {
        setShowDeleteConfirmModal(false);
        setExamToDelete(null);
    };

    const handleEditQuestions = async (exam) => {
        setSelectedExamForEditQuestions(exam);
        setShowEditQuestionsModal(true);
        setLoadingQuestions(true);
        try {
            const questionsData = await api.get(`/questions/questions/?exam_id=${exam.id}`);
            const questionsList = Array.isArray(questionsData) ? questionsData : (questionsData.results || questionsData.data || []);
            setQuestions(questionsList);
        } catch (err) {
            console.error('Load questions error:', err);
            setNotification({ type: 'error', message: 'Sorular yüklenirken bir hata oluştu.' });
            setTimeout(() => setNotification(null), 5000);
            setQuestions([]);
        } finally {
            setLoadingQuestions(false);
        }
    };

    const handleEditSingleQuestion = (question) => {
        setSelectedQuestionForEdit(question);
        setEditQuestion({
            text: question.text || '',
            points: question.points || 10,
            choices: question.choices && question.choices.length > 0 
                ? question.choices.map(c => ({ 
                    id: c.id, 
                    text: c.text || '', 
                    is_correct: c.is_correct || false 
                }))
                : [
                    { text: '', is_correct: false },
                    { text: '', is_correct: false },
                    { text: '', is_correct: false },
                    { text: '', is_correct: false }
                ]
        });
        setShowEditQuestionModal(true);
    };

    const handleUpdateQuestion = async () => {
        if (!selectedQuestionForEdit) {
            return;
        }
        
        if (!editQuestion.text || !editQuestion.text.trim()) {
            alert('Lütfen soru metnini girin.');
            return;
        }
        
        const validChoices = editQuestion.choices.filter(c => c.text && c.text.trim());
        if (validChoices.length < 2) {
            alert('En az 2 seçenek girmelisiniz.');
            return;
        }
        
        const correctCount = validChoices.filter(c => c.is_correct).length;
        if (correctCount !== 1) {
            alert('Tam olarak 1 doğru cevap seçmelisiniz.');
            return;
        }
        
        setUpdatingQuestion(true);
        try {
            // Soruyu ve seçenekleri birlikte güncelle
            await api.put(`/questions/questions/${selectedQuestionForEdit.id}/`, {
                text: editQuestion.text.trim(),
                points: editQuestion.points ? parseFloat(editQuestion.points) : 10,
                choices: validChoices.map((c, index) => ({
                    text: c.text.trim(),
                    is_correct: c.is_correct,
                    order: index + 1
                }))
            });
            
            setNotification({ type: 'success', message: 'Soru başarıyla güncellendi!' });
            setShowEditQuestionModal(false);
            setSelectedQuestionForEdit(null);
            
            // Soru listesini yenile
            if (selectedExamForEditQuestions) {
                const questionsData = await api.get(`/questions/questions/?exam_id=${selectedExamForEditQuestions.id}`);
                const questionsList = Array.isArray(questionsData) ? questionsData : (questionsData.results || questionsData.data || []);
                setQuestions(questionsList);
            }
            
            loadData(); // Soru sayısını güncellemek için
            
            setTimeout(() => setNotification(null), 3000);
        } catch (err) {
            console.error('Update question error:', err);
            setNotification({ type: 'error', message: err.message || 'Soru güncellenirken bir hata oluştu.' });
            setTimeout(() => setNotification(null), 5000);
        } finally {
            setUpdatingQuestion(false);
        }
    };

    const handleDeleteQuestion = async (question) => {
        if (!confirm('Bu soruyu silmek istediğinizden emin misiniz?')) {
            return;
        }
        
        setDeletingQuestion(question.id);
        try {
            await api.delete(`/questions/questions/${question.id}/`);
            setNotification({ type: 'success', message: 'Soru başarıyla silindi!' });
            
            // Soru listesini yenile
            if (selectedExamForEditQuestions) {
                const questionsData = await api.get(`/questions/questions/?exam_id=${selectedExamForEditQuestions.id}`);
                const questionsList = Array.isArray(questionsData) ? questionsData : (questionsData.results || questionsData.data || []);
                setQuestions(questionsList);
            }
            
            loadData(); // Soru sayısını güncellemek için
            
            setTimeout(() => setNotification(null), 3000);
        } catch (err) {
            console.error('Delete question error:', err);
            setNotification({ type: 'error', message: err.message || 'Soru silinirken bir hata oluştu.' });
            setTimeout(() => setNotification(null), 5000);
        } finally {
            setDeletingQuestion(null);
        }
    };

    if (loading) {
        return React.createElement('div', { className: 'dashboard-content' },
            React.createElement('div', { className: 'loading' }, 'Yükleniyor...')
        );
    }

    if (error) {
        return React.createElement('div', { className: 'dashboard-content' },
            React.createElement('div', { className: 'error-message' }, error),
            React.createElement('button', {
                onClick: loadData,
                className: 'btn btn-primary'
            }, 'Tekrar Dene')
        );
    }

    // Tab content'lerini oluştur
    const coursesTab = React.createElement('div', { className: 'tab-content', style: { display: activeTab === 'courses' ? 'block' : 'none' } },
        React.createElement('h2', null, 'Derslerim'),
        assignments.length === 0 ? (
            React.createElement('p', { className: 'empty-message' }, 'Henüz size atanmış ders bulunmamaktadır.')
        ) : (
            React.createElement('div', { className: 'courses-grid' },
                assignments.map(assignment => {
                    const courseId = assignment.course?.id || assignment.course_id;
                    const courseCode = assignment.course?.code;
                    const courseName = assignment.course?.name || '';
                    
                    // Sınavları filtrele - Hem nested object hem de düz alanları kontrol et
                    const courseExams = exams.filter(e => {
                        if (!e) return false;
                        
                        // Hem nested object hem de düz alanları kontrol et
                        const examCourseId = e.course?.id || e.course_id || e.courseId;
                        const examCourseCode = e.course?.code || e.courseCode;
                        const examCourseName = e.course?.name || e.courseName || '';
                        
                        // Debug için (sadece algoritma için)
                        const isAlgDebug = courseCode && (courseCode.toUpperCase().includes('ALG') || courseName.toLowerCase().includes('algoritma'));
                        
                        // 1. Course code ile eşleştirme (en güvenilir - öncelikli)
                        if (courseCode && examCourseCode) {
                            const code1 = String(courseCode).trim().toUpperCase();
                            const code2 = String(examCourseCode).trim().toUpperCase();
                            if (code1 === code2) {
                                if (isAlgDebug) console.log('Match by code:', code1, '===', code2);
                                return true;
                            }
                            if (isAlgDebug) console.log('No code match:', code1, '!==', code2);
                        }
                        
                        // 2. Course name ile eşleştirme (fallback - özellikle algoritma için)
                        if (courseName && examCourseName) {
                            const name1 = String(courseName).trim().toLowerCase();
                            const name2 = String(examCourseName).trim().toLowerCase();
                            // "algoritma" kelimesini içeriyorsa eşleştir
                            if (name1.includes('algoritma') && name2.includes('algoritma')) {
                                if (isAlgDebug) console.log('Match by name (algoritma):', name1, '===', name2);
                                return true;
                            }
                            if (name1 === name2) {
                                if (isAlgDebug) console.log('Match by name:', name1, '===', name2);
                                return true;
                            }
                            if (isAlgDebug) console.log('No name match:', name1, '!==', name2);
                        }
                        
                        // 3. ID ile direkt eşleştirme (strict)
                        if (examCourseId !== undefined && examCourseId !== null && 
                            courseId !== undefined && courseId !== null) {
                            if (examCourseId === courseId) {
                                if (isAlgDebug) console.log('Match by ID (strict):', examCourseId, '===', courseId);
                                return true;
                            }
                            if (examCourseId == courseId) {
                                if (isAlgDebug) console.log('Match by ID (loose):', examCourseId, '==', courseId);
                                return true;
                            }
                            if (String(examCourseId) === String(courseId)) {
                                if (isAlgDebug) console.log('Match by ID (string):', String(examCourseId), '===', String(courseId));
                                return true;
                            }
                            if (isAlgDebug) console.log('No ID match:', examCourseId, '!==', courseId, 'types:', typeof examCourseId, typeof courseId);
                        } else {
                            if (isAlgDebug) console.log('ID undefined/null:', {examCourseId, courseId});
                        }
                        
                        return false;
                    });
                    
                    // Debug: Tüm exams ve assignments bilgisini logla (sadece algoritma için)
                    if (courseCode && (courseCode.toUpperCase().includes('ALG') || courseName.toLowerCase().includes('algoritma'))) {
                        console.log('=== ALGORITMA DERSI DEBUG ===');
                        console.log('Assignment Course:', {
                            id: courseId,
                            code: courseCode,
                            name: courseName
                        });
                        console.log('All Exams:', exams.map(e => ({
                            id: e.id,
                            courseId: e.course?.id,
                            courseCode: e.course?.code,
                            courseName: e.course?.name,
                            examType: e.exam_type,
                            title: e.title
                        })));
                        console.log('Filtered Course Exams:', courseExams.map(e => ({
                            id: e.id,
                            examType: e.exam_type,
                            title: e.title
                        })));
                    }
                    
                    // exam_type kontrolü - case insensitive ve trim, hem exam_type hem examType field'larını kontrol et
                    // Eğer exam_type boşsa, title'dan çıkar veya varsayılan olarak "final" kabul et
                    const getExamType = (exam) => {
                        let examType = (exam.exam_type || exam.examType || '').toLowerCase().trim();
                        
                        // Eğer exam_type boşsa, title'dan tahmin et
                        if (!examType || examType === '') {
                            const title = (exam.title || '').toLowerCase();
                            if (title.includes('vize') || title.includes('ara')) {
                                examType = 'vize';
                            } else if (title.includes('final') || title.includes('fınal')) {
                                examType = 'final';
                            } else {
                                // Title'da hiçbir şey yoksa, "Sınavlarım" sekmesindeki gibi varsayılan olarak "final" kabul et
                                // Çünkü orada exam_type boşsa "Final" gösteriliyor
                                examType = 'final';
                            }
                        }
                        
                        return examType;
                    };
                    
                    const hasVize = courseExams.some(e => {
                        const examType = getExamType(e);
                        return examType === 'vize';
                    });
                    const hasFinal = courseExams.some(e => {
                        const examType = getExamType(e);
                        return examType === 'final';
                    });
                    
                    // Debug: exam type kontrolü
                    if (courseCode && (courseCode.toUpperCase().includes('ALG') || courseName.toLowerCase().includes('algoritma'))) {
                        console.log('=== EXAM TYPE DEBUG ===');
                        courseExams.forEach(e => {
                            const detectedType = getExamType(e);
                            console.log('Exam:', {
                                id: e.id,
                                exam_type: e.exam_type,
                                examType: e.examType,
                                title: e.title,
                                detectedType: detectedType,
                                isVize: detectedType === 'vize',
                                isFinal: detectedType === 'final'
                            });
                        });
                        console.log('Final Results:', {
                            courseExamsCount: courseExams.length,
                            hasVize,
                            hasFinal
                        });
                    }
                    const hasEnoughExams = hasVize && hasFinal;
                    
                    // Eksik sınavları belirle
                    let missingExamsText = '';
                    if (!hasVize && !hasFinal) {
                        missingExamsText = 'Vize ve Final sınavı eksik';
                    } else if (!hasVize) {
                        missingExamsText = 'Vize sınavı eksik';
                    } else if (!hasFinal) {
                        missingExamsText = 'Final sınavı eksik';
                    }
                    
                    return React.createElement('div', { key: assignment.id, className: 'course-card' },
                        React.createElement('h3', null, assignment.course?.code || 'N/A'),
                        React.createElement('p', { className: 'course-name' }, assignment.course?.name || ''),
                        React.createElement('div', { className: 'course-info' },
                            React.createElement('span', null, `Dönem: ${formatSemester(assignment.semester)}`),
                            React.createElement('span', null, `Kredi: ${assignment.course?.credit || 0}`)
                        ),
                        React.createElement('div', { style: { marginTop: '10px', padding: '10px', background: hasEnoughExams ? '#d4edda' : '#fff3cd', borderRadius: '5px' } },
                            React.createElement('p', { style: { margin: 0, fontSize: '14px', color: hasEnoughExams ? '#155724' : '#856404' } },
                                hasEnoughExams ? '✓ Vize ve Final sınavları mevcut' : 
                                `⚠ ${missingExamsText}`
                            )
                        )
                    );
                })
            )
        )
    );

    const studentsTab = React.createElement('div', { className: 'tab-content', style: { display: activeTab === 'students' ? 'block' : 'none' } },
        React.createElement('h2', null, 'Öğrencilerim'),
        students.length === 0 ? (
            React.createElement('p', { className: 'empty-message' }, 'Henüz öğrenci bulunmamaktadır.')
        ) : (
            React.createElement('div', { className: 'students-table-container' },
                React.createElement('table', { className: 'students-table' },
                    React.createElement('thead', null,
                        React.createElement('tr', null,
                            React.createElement('th', null, 'Öğrenci No'),
                            React.createElement('th', null, 'Kullanıcı Adı'),
                            React.createElement('th', null, 'E-posta'),
                            React.createElement('th', null, 'Sınıf'),
                            React.createElement('th', null, 'Kayıtlı Dersler'),
                            React.createElement('th', null, 'Toplam Ders')
                        )
                    ),
                    React.createElement('tbody', null,
                        students.map(student =>
                            React.createElement('tr', { key: student.id },
                                React.createElement('td', null, student.student_number || '-'),
                                React.createElement('td', null, student.username),
                                React.createElement('td', null, student.email || '-'),
                                React.createElement('td', null, student.class_year ? `${student.class_year}. Sınıf` : '-'),
                                React.createElement('td', null, 
                                    student.enrollments.map(e => e.course?.code || 'N/A').join(', ') || '-'
                                ),
                                React.createElement('td', null, student.enrollments.length)
                            )
                        )
                    )
                )
            )
        )
    );

    const examsTab = React.createElement('div', { className: 'tab-content', style: { display: activeTab === 'exams' ? 'block' : 'none' } },
        React.createElement('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' } },
            React.createElement('h2', { style: { margin: 0 } }, 'Sınavlarım'),
            React.createElement('div', { style: { display: 'flex', gap: '10px' } },
                React.createElement('button', {
                    className: 'btn btn-primary',
                    onClick: () => setShowCreateExamModal(true)
                }, '+ Yeni Sınav'),
                React.createElement('button', {
                    className: 'btn btn-secondary',
                    onClick: () => {
                        if (exams.length === 0) {
                            alert('Önce bir sınav oluşturmalısınız.');
                            return;
                        }
                        setShowAddQuestionModal(true);
                    }
                }, '+ Soru Ekle')
            )
        ),
        exams.length === 0 ? (
            React.createElement('p', { className: 'empty-message' }, 'Henüz sınav oluşturulmamıştır.')
        ) : (
            React.createElement('div', { className: 'exams-list' },
                exams.map(exam => {
                    const questionCount = examQuestionCounts[exam.id] || 0;
                    const hasEnoughQuestions = questionCount >= 5;
                    return React.createElement('div', { key: exam.id, className: 'exam-card' },
                        React.createElement('div', { className: 'exam-header' },
                            React.createElement('h4', null, exam.title),
                            React.createElement('div', { style: { display: 'flex', gap: '10px', alignItems: 'center' } },
                                React.createElement('span', { className: 'exam-badge' }, 
                                    exam.exam_type === 'vize' ? 'Vize' : 'Final'
                                ),
                                questionCount < 5 && React.createElement('span', { 
                                    style: { 
                                        background: '#ffc107', 
                                        color: '#333', 
                                        padding: '4px 8px', 
                                        borderRadius: '4px', 
                                        fontSize: '12px',
                                        fontWeight: '600'
                                    } 
                                }, `⚠ ${questionCount}/5 soru`)
                            )
                        ),
                        React.createElement('div', { className: 'exam-info' },
                            React.createElement('p', null, `Ders: ${exam.course?.code || 'N/A'} - ${exam.course?.name || 'N/A'}`),
                            React.createElement('p', null, `Başlangıç: ${formatDate(exam.start_time)}`),
                            React.createElement('p', null, `Bitiş: ${formatDate(exam.end_time)}`),
                            React.createElement('p', null, `Süre: ${exam.duration_minutes} dakika`),
                            React.createElement('p', null, `Ağırlık: %${exam.weight}`),
                            React.createElement('p', null, `Soru Sayısı: ${questionCount} ${hasEnoughQuestions ? '✓' : '(En az 5 soru gerekli)'}`)
                        ),
                        React.createElement('div', { style: { display: 'flex', gap: '10px', flexWrap: 'wrap' } },
                            React.createElement('button', {
                                className: 'btn btn-secondary',
                                onClick: () => {
                                    setSelectedExamForQuestion(exam);
                                    setShowAddQuestionModal(true);
                                }
                            }, '➕ Soru Ekle'),
                            React.createElement('button', {
                                className: 'btn btn-info',
                                onClick: () => handleEditExam(exam),
                                style: { background: '#17a2b8', color: 'white', border: 'none' }
                            }, 'Düzenle'),
                            React.createElement('button', {
                                className: 'btn btn-warning',
                                onClick: () => handleEditQuestions(exam),
                                style: { background: '#ffc107', color: '#333', border: 'none' }
                            }, 'Soru Düzenle'),
                            React.createElement('button', {
                                className: 'btn btn-primary',
                                onClick: () => handleViewResults(exam.id)
                            }, 'Sonuçları Görüntüle'),
                            React.createElement('button', {
                                className: 'btn btn-danger',
                                onClick: () => handleDeleteExam(exam),
                                disabled: deletingExam === exam.id,
                                style: { 
                                    background: '#dc3545', 
                                    color: 'white', 
                                    border: 'none',
                                    opacity: deletingExam === exam.id ? 0.6 : 1
                                }
                            }, deletingExam === exam.id ? 'Siliniyor...' : 'Sil')
                        )
                    );
                })
            )
        )
    );

    return React.createElement('div', null,
        React.createElement('div', { className: 'dashboard-content' },
            React.createElement('div', { className: 'instructor-dashboard' },
                // Tab Navigation
                React.createElement('div', { className: 'tabs' },
                    React.createElement('button', {
                        className: `tab ${activeTab === 'courses' ? 'active' : ''}`,
                        onClick: () => setActiveTab('courses')
                    }, 'Derslerim'),
                    React.createElement('button', {
                        className: `tab ${activeTab === 'students' ? 'active' : ''}`,
                        onClick: () => setActiveTab('students')
                    }, 'Öğrencilerim'),
                    React.createElement('button', {
                        className: `tab ${activeTab === 'exams' ? 'active' : ''}`,
                        onClick: () => setActiveTab('exams')
                    }, 'Sınavlarım')
                ),

                coursesTab,
                studentsTab,
                examsTab
            )
        ),
        // Sonuç Modal
        selectedExamResults ? React.createElement('div', {
            className: 'modal-overlay',
            onClick: closeResultsModal,
            style: {
                position: 'fixed',
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
                backgroundColor: 'rgba(0, 0, 0, 0.7)',
                display: 'flex',
                justifyContent: 'center',
                alignItems: 'center',
                zIndex: 10002
            }
        },
            React.createElement('div', {
                className: 'modal-content',
                onClick: (e) => e.stopPropagation(),
                style: {
                    background: 'white',
                    borderRadius: '10px',
                    padding: '30px',
                    maxWidth: '900px',
                    width: '90%',
                    maxHeight: '80vh',
                    overflow: 'auto',
                    boxShadow: '0 10px 40px rgba(0, 0, 0, 0.3)'
                }
            },
                React.createElement('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' } },
                    React.createElement('h2', { style: { margin: 0, color: '#333' } }, 'Sınav Sonuçları'),
                    React.createElement('button', {
                        onClick: closeResultsModal,
                        style: {
                            background: 'none',
                            border: 'none',
                            fontSize: '24px',
                            cursor: 'pointer',
                            color: '#666',
                            padding: '0',
                            width: '30px',
                            height: '30px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center'
                        }
                    }, '×')
                ),
                (loadingResults || (selectedExamResults && selectedExamResults.loading)) ? (
                    React.createElement('div', { className: 'loading' }, 'Sonuçlar yükleniyor...')
                ) : (selectedExamResults && selectedExamResults.results && selectedExamResults.results.length > 0) ? (
                    React.createElement('div', null,
                        selectedExamResults.statistics && React.createElement('div', { 
                            style: { 
                                display: 'grid', 
                                gridTemplateColumns: '1fr 1fr', 
                                gap: '20px', 
                                marginBottom: '20px' 
                            } 
                        },
                            React.createElement('div', { 
                                style: { 
                                    background: '#f0f7ff', 
                                    padding: '20px', 
                                    borderRadius: '8px',
                                    border: '2px solid #667eea'
                                } 
                            },
                                React.createElement('h3', { style: { margin: '0 0 10px 0', color: '#667eea' } }, 'Ortalama Puan'),
                                React.createElement('div', { 
                                    style: { 
                                        fontSize: '36px', 
                                        fontWeight: 'bold', 
                                        color: '#667eea' 
                                    } 
                                }, 
                                    selectedExamResults.statistics.avg_score !== null && selectedExamResults.statistics.avg_score !== undefined
                                        ? (typeof selectedExamResults.statistics.avg_score === 'number' ? selectedExamResults.statistics.avg_score.toFixed(2) : parseFloat(selectedExamResults.statistics.avg_score || 0).toFixed(2))
                                        : '-'
                                )
                            ),
                            React.createElement('div', { 
                                style: { 
                                    background: '#f5f5f5', 
                                    padding: '20px', 
                                    borderRadius: '8px',
                                    border: '2px solid #e0e0e0'
                                } 
                            },
                                React.createElement('h3', { style: { margin: '0 0 10px 0', color: '#333' } }, 'Toplam Öğrenci'),
                                React.createElement('div', { 
                                    style: { 
                                        fontSize: '36px', 
                                        fontWeight: 'bold', 
                                        color: '#333' 
                                    } 
                                }, 
                                    selectedExamResults.statistics.total_students || 0
                                )
                            )
                        ),
                        React.createElement('h3', { style: { marginBottom: '15px', color: '#333' } }, 'Öğrenci Sonuçları'),
                        React.createElement('div', { className: 'results-table-container' },
                            React.createElement('table', { className: 'results-table' },
                                React.createElement('thead', null,
                                    React.createElement('tr', null,
                                        React.createElement('th', null, 'Öğrenci'),
                                        React.createElement('th', null, 'Puan'),
                                        React.createElement('th', null, 'Doğru'),
                                        React.createElement('th', null, 'Yanlış'),
                                        React.createElement('th', null, 'Boş'),
                                        React.createElement('th', null, 'Toplam Soru'),
                                        React.createElement('th', null, 'Durum'),
                                        React.createElement('th', null, 'Başlangıç'),
                                        React.createElement('th', null, 'Bitiş')
                                    )
                                ),
                                React.createElement('tbody', null,
                                    selectedExamResults.results.map(result =>
                                        React.createElement('tr', { key: result.id },
                                            React.createElement('td', null, result.student?.username || 'N/A'),
                                            React.createElement('td', null, 
                                                result.score !== null && result.score !== undefined 
                                                    ? (typeof result.score === 'number' ? result.score.toFixed(2) : parseFloat(result.score || 0).toFixed(2))
                                                    : '0.00'
                                            ),
                                            React.createElement('td', null, 
                                                result.correct_count !== null && result.correct_count !== undefined 
                                                    ? result.correct_count 
                                                    : '0'
                                            ),
                                            React.createElement('td', null, 
                                                result.incorrect_count !== null && result.incorrect_count !== undefined 
                                                    ? result.incorrect_count 
                                                    : '0'
                                            ),
                                            React.createElement('td', null, 
                                                result.blank_count !== null && result.blank_count !== undefined 
                                                    ? result.blank_count 
                                                    : '0'
                                            ),
                                            React.createElement('td', null, 
                                                result.total_questions !== null && result.total_questions !== undefined 
                                                    ? result.total_questions 
                                                    : '0'
                                            ),
                                            React.createElement('td', null, 
                                                result.status === 'completed' ? 'Tamamlandı' : 
                                                result.status === 'auto_submitted' ? 'Otomatik Gönderildi' : 
                                                'Başladı'
                                            ),
                                            React.createElement('td', null, 
                                                result.start_time ? formatDate(result.start_time) : '-'
                                            ),
                                            React.createElement('td', null, 
                                                result.end_time ? formatDate(result.end_time) : '-'
                                            )
                                        )
                                    )
                                )
                            )
                        ),
                        React.createElement('button', {
                            onClick: closeResultsModal,
                            className: 'btn btn-primary',
                            style: { marginTop: '20px', width: '100%' }
                        }, 'Kapat')
                    )
                ) : selectedExamResults ? (
                    React.createElement('div', null,
                        React.createElement('p', { 
                            className: 'empty-message',
                            style: { 
                                color: selectedExamResults.error ? '#f44336' : '#666',
                                fontWeight: selectedExamResults.error ? 'bold' : 'normal'
                            }
                        }, selectedExamResults.error || 'Bu sınav için henüz sonuç bulunmamaktadır.'),
                        React.createElement('button', {
                            onClick: closeResultsModal,
                            className: 'btn btn-primary',
                            style: { marginTop: '20px', width: '100%' }
                        }, 'Kapat')
                    )
                ) : React.createElement('div', { className: 'loading' }, 'Yükleniyor...')
            )
        ) : null,
        // Sınav Oluşturma Modal
        showCreateExamModal ? React.createElement('div', {
            className: 'modal-overlay',
            onClick: () => setShowCreateExamModal(false),
            style: {
                position: 'fixed',
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
                backgroundColor: 'rgba(0, 0, 0, 0.5)',
                display: 'flex',
                justifyContent: 'center',
                alignItems: 'center',
                zIndex: 1000
            }
        },
            React.createElement('div', {
                className: 'modal-content',
                onClick: (e) => e.stopPropagation(),
                style: {
                    background: 'white',
                    borderRadius: '10px',
                    padding: '30px',
                    maxWidth: '600px',
                    width: '90%',
                    maxHeight: '80vh',
                    overflow: 'auto',
                    boxShadow: '0 10px 40px rgba(0, 0, 0, 0.3)'
                }
            },
                React.createElement('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' } },
                    React.createElement('h2', { style: { margin: 0, color: '#333' } }, 'Yeni Sınav Oluştur'),
                    React.createElement('button', {
                        onClick: () => setShowCreateExamModal(false),
                        style: {
                            background: 'none',
                            border: 'none',
                            fontSize: '24px',
                            cursor: 'pointer',
                            color: '#666',
                            padding: '0',
                            width: '30px',
                            height: '30px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center'
                        }
                    }, '×')
                ),
                React.createElement('div', { style: { display: 'flex', flexDirection: 'column', gap: '15px' } },
                    React.createElement('div', { className: 'form-group' },
                        React.createElement('label', null, 'Ders *'),
                        React.createElement('select', {
                            value: newExam.course_id,
                            onChange: (e) => setNewExam({...newExam, course_id: e.target.value}),
                            style: { width: '100%', padding: '10px', borderRadius: '5px', border: '1px solid #ddd' }
                        },
                            React.createElement('option', { value: '' }, 'Ders Seçin'),
                            assignments.map(a => 
                                React.createElement('option', { key: a.id, value: a.course?.id || a.course_id }, 
                                    `${a.course?.code || 'N/A'} - ${a.course?.name || 'N/A'}`
                                )
                            )
                        )
                    ),
                    React.createElement('div', { className: 'form-group' },
                        React.createElement('label', null, 'Sınav Tipi *'),
                        React.createElement('select', {
                            value: newExam.exam_type,
                            onChange: (e) => setNewExam({...newExam, exam_type: e.target.value}),
                            style: { width: '100%', padding: '10px', borderRadius: '5px', border: '1px solid #ddd' }
                        },
                            React.createElement('option', { value: 'vize' }, 'Vize'),
                            React.createElement('option', { value: 'final' }, 'Final')
                        )
                    ),
                    React.createElement('div', { className: 'form-group' },
                        React.createElement('label', null, 'Başlık *'),
                        React.createElement('input', {
                            type: 'text',
                            value: newExam.title,
                            onChange: (e) => setNewExam({...newExam, title: e.target.value}),
                            placeholder: 'Örn: 1. Vize Sınavı',
                            style: { width: '100%', padding: '10px', borderRadius: '5px', border: '1px solid #ddd' }
                        })
                    ),
                    React.createElement('div', { style: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '15px' } },
                        React.createElement('div', { className: 'form-group' },
                            React.createElement('label', null, 'Başlangıç Zamanı *'),
                            React.createElement('input', {
                                type: 'datetime-local',
                                value: newExam.start_time,
                                onChange: (e) => setNewExam({...newExam, start_time: e.target.value}),
                                style: { width: '100%', padding: '10px', borderRadius: '5px', border: '1px solid #ddd' }
                            })
                        ),
                        React.createElement('div', { className: 'form-group' },
                            React.createElement('label', null, 'Bitiş Zamanı *'),
                            React.createElement('input', {
                                type: 'datetime-local',
                                value: newExam.end_time,
                                onChange: (e) => setNewExam({...newExam, end_time: e.target.value}),
                                style: { width: '100%', padding: '10px', borderRadius: '5px', border: '1px solid #ddd' }
                            })
                        )
                    ),
                    React.createElement('div', { style: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '15px' } },
                        React.createElement('div', { className: 'form-group' },
                            React.createElement('label', null, 'Süre (Dakika) *'),
                            React.createElement('input', {
                                type: 'number',
                                value: newExam.duration_minutes,
                                onChange: (e) => setNewExam({...newExam, duration_minutes: e.target.value}),
                                min: 1,
                                style: { width: '100%', padding: '10px', borderRadius: '5px', border: '1px solid #ddd' }
                            }),
                            React.createElement('small', { style: { color: '#666', fontSize: '12px' } }, 'Sınav süresini dakika cinsinden girin')
                        ),
                        React.createElement('div', { className: 'form-group' },
                            React.createElement('label', null, 'Ağırlık (%) *'),
                            React.createElement('input', {
                                type: 'number',
                                value: newExam.weight,
                                onChange: (e) => setNewExam({...newExam, weight: e.target.value}),
                                min: 0,
                                max: 100,
                                step: 0.01,
                                style: { width: '100%', padding: '10px', borderRadius: '5px', border: '1px solid #ddd' }
                            })
                        )
                    ),
                    React.createElement('div', { style: { display: 'flex', gap: '10px', marginTop: '10px' } },
                        React.createElement('button', {
                            onClick: handleCreateExam,
                            disabled: creatingExam,
                            className: 'btn btn-primary',
                            style: { flex: 1 }
                        }, creatingExam ? 'Oluşturuluyor...' : 'Oluştur'),
                        React.createElement('button', {
                            onClick: () => setShowCreateExamModal(false),
                            className: 'btn btn-secondary',
                            style: { flex: 1 }
                        }, 'İptal')
                    )
                )
            )
        ) : null,
        // Soru Ekleme Modal
        showAddQuestionModal ? React.createElement('div', {
            className: 'modal-overlay',
            onClick: () => {
                setShowAddQuestionModal(false);
                setSelectedExamForQuestion(null);
            },
            style: {
                position: 'fixed',
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
                backgroundColor: 'rgba(0, 0, 0, 0.5)',
                display: 'flex',
                justifyContent: 'center',
                alignItems: 'center',
                zIndex: 1000
            }
        },
            React.createElement('div', {
                className: 'modal-content',
                onClick: (e) => e.stopPropagation(),
                style: {
                    background: 'white',
                    borderRadius: '10px',
                    padding: '30px',
                    maxWidth: '700px',
                    width: '90%',
                    maxHeight: '80vh',
                    overflow: 'auto',
                    boxShadow: '0 10px 40px rgba(0, 0, 0, 0.3)'
                }
            },
                React.createElement('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' } },
                    React.createElement('h2', { style: { margin: 0, color: '#333' } }, 'Soru Ekle'),
                    React.createElement('button', {
                        onClick: () => {
                            setShowAddQuestionModal(false);
                            setSelectedExamForQuestion(null);
                        },
                        style: {
                            background: 'none',
                            border: 'none',
                            fontSize: '24px',
                            cursor: 'pointer',
                            color: '#666',
                            padding: '0',
                            width: '30px',
                            height: '30px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center'
                        }
                    }, '×')
                ),
                !selectedExamForQuestion && exams.length > 0 ? (
                    React.createElement('div', null,
                        React.createElement('label', null, 'Sınav Seçin *'),
                        React.createElement('select', {
                            value: selectedExamForQuestion?.id || '',
                            onChange: (e) => {
                                const exam = exams.find(ex => ex.id === parseInt(e.target.value));
                                setSelectedExamForQuestion(exam);
                            },
                            style: { width: '100%', padding: '10px', borderRadius: '5px', border: '1px solid #ddd', marginBottom: '20px' }
                        },
                            React.createElement('option', { value: '' }, 'Sınav Seçin'),
                            exams.map(exam => 
                                React.createElement('option', { key: exam.id, value: exam.id }, 
                                    `${exam.course?.code || 'N/A'} - ${exam.title} (${exam.exam_type === 'vize' ? 'Vize' : 'Final'})`
                                )
                            )
                        )
                    )
                ) : null,
                selectedExamForQuestion && React.createElement('div', { style: { display: 'flex', flexDirection: 'column', gap: '15px' } },
                    React.createElement('p', { style: { margin: 0, color: '#666' } }, 
                        `Sınav: ${selectedExamForQuestion.course?.code || 'N/A'} - ${selectedExamForQuestion.title}`
                    ),
                    React.createElement('div', { className: 'form-group' },
                        React.createElement('label', null, 'Soru Metni *'),
                        React.createElement('textarea', {
                            value: newQuestion.text,
                            onChange: (e) => setNewQuestion({...newQuestion, text: e.target.value}),
                            placeholder: 'Soru metnini girin...',
                            rows: 3,
                            style: { width: '100%', padding: '10px', borderRadius: '5px', border: '1px solid #ddd' }
                        })
                    ),
                    React.createElement('div', { className: 'form-group' },
                        React.createElement('label', null, 'Puan'),
                        React.createElement('input', {
                            type: 'number',
                            value: newQuestion.points,
                            onChange: (e) => setNewQuestion({...newQuestion, points: e.target.value}),
                            min: 1,
                            style: { width: '100%', padding: '10px', borderRadius: '5px', border: '1px solid #ddd' }
                        })
                    ),
                    React.createElement('div', { className: 'form-group' },
                        React.createElement('label', null, 'Seçenekler * (En az 2, tam olarak 1 doğru cevap)'),
                        newQuestion.choices.map((choice, index) =>
                            React.createElement('div', { key: index, style: { display: 'flex', gap: '10px', marginBottom: '10px', alignItems: 'center' } },
                                React.createElement('input', {
                                    type: 'checkbox',
                                    checked: choice.is_correct,
                                    onChange: (e) => {
                                        const newChoices = [...newQuestion.choices];
                                        // Sadece bir seçenek doğru olabilir
                                        if (e.target.checked) {
                                            newChoices.forEach((c, i) => {
                                                c.is_correct = i === index;
                                            });
                                        } else {
                                            newChoices[index].is_correct = false;
                                        }
                                        setNewQuestion({...newQuestion, choices: newChoices});
                                    },
                                    style: { width: '20px', height: '20px' }
                                }),
                                React.createElement('input', {
                                    type: 'text',
                                    value: choice.text,
                                    onChange: (e) => {
                                        const newChoices = [...newQuestion.choices];
                                        newChoices[index].text = e.target.value;
                                        setNewQuestion({...newQuestion, choices: newChoices});
                                    },
                                    placeholder: `Seçenek ${index + 1}`,
                                    style: { flex: 1, padding: '10px', borderRadius: '5px', border: '1px solid #ddd' }
                                })
                            )
                        )
                    ),
                    React.createElement('div', { style: { display: 'flex', gap: '10px', marginTop: '10px' } },
                        React.createElement('button', {
                            onClick: handleAddQuestion,
                            disabled: addingQuestion,
                            className: 'btn btn-primary',
                            style: { flex: 1 }
                        }, addingQuestion ? 'Ekleniyor...' : 'Ekle'),
                        React.createElement('button', {
                            onClick: () => {
                                setShowAddQuestionModal(false);
                                setSelectedExamForQuestion(null);
                            },
                            className: 'btn btn-secondary',
                            style: { flex: 1 }
                        }, 'İptal')
                    )
                )
            )
        ) : null,
        // Sınav Düzenleme Modal
        (() => {
            const shouldShow = showEditExamModal && selectedExamForEdit;
            if (shouldShow) {
                console.log('Rendering edit exam modal, selectedExamForEdit:', selectedExamForEdit);
            }
            return shouldShow ? React.createElement('div', {
                className: 'modal-overlay',
                onClick: () => {
                    console.log('Closing edit exam modal');
                    setShowEditExamModal(false);
                    setSelectedExamForEdit(null);
                },
            style: {
                position: 'fixed',
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
                backgroundColor: 'rgba(0, 0, 0, 0.5)',
                display: 'flex',
                justifyContent: 'center',
                alignItems: 'center',
                zIndex: 10000
            }
        },
            React.createElement('div', {
                className: 'modal-content',
                onClick: (e) => e.stopPropagation(),
                style: {
                    background: 'white',
                    borderRadius: '10px',
                    padding: '30px',
                    maxWidth: '600px',
                    width: '90%',
                    maxHeight: '80vh',
                    overflow: 'auto',
                    boxShadow: '0 10px 40px rgba(0, 0, 0, 0.3)'
                }
            },
                React.createElement('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' } },
                    React.createElement('h2', { style: { margin: 0, color: '#333' } }, 'Sınav Düzenle'),
                    React.createElement('button', {
                        onClick: () => {
                            setShowEditExamModal(false);
                            setSelectedExamForEdit(null);
                        },
                        style: {
                            background: 'none',
                            border: 'none',
                            fontSize: '24px',
                            cursor: 'pointer',
                            color: '#666',
                            padding: '0',
                            width: '30px',
                            height: '30px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center'
                        }
                    }, '×')
                ),
                (() => {
                    const now = new Date();
                    const endTime = new Date(selectedExamForEdit.end_time);
                    const isPast = endTime < now;
                    
                    return React.createElement('div', { style: { display: 'flex', flexDirection: 'column', gap: '15px' } },
                        isPast && React.createElement('div', { 
                            style: { 
                                padding: '15px', 
                                background: '#fff3cd', 
                                borderRadius: '5px', 
                                color: '#856404',
                                marginBottom: '10px'
                            } 
                        }, 
                            '⚠ Sınav bitmiş. Sadece ağırlık düzenlenebilir.'
                        ),
                        React.createElement('p', { style: { margin: 0, color: '#666', fontSize: '14px' } }, 
                            `Sınav: ${selectedExamForEdit.course?.code || 'N/A'} - ${selectedExamForEdit.title}`
                        ),
                        !isPast && React.createElement('div', { style: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '15px' } },
                            React.createElement('div', { className: 'form-group' },
                                React.createElement('label', null, 'Başlangıç Zamanı *'),
                                React.createElement('input', {
                                    type: 'datetime-local',
                                    value: editExam.start_time,
                                    onChange: (e) => setEditExam({...editExam, start_time: e.target.value}),
                                    style: { width: '100%', padding: '10px', borderRadius: '5px', border: '1px solid #ddd' }
                                })
                            ),
                            React.createElement('div', { className: 'form-group' },
                                React.createElement('label', null, 'Bitiş Zamanı *'),
                                React.createElement('input', {
                                    type: 'datetime-local',
                                    value: editExam.end_time,
                                    onChange: (e) => setEditExam({...editExam, end_time: e.target.value}),
                                    style: { width: '100%', padding: '10px', borderRadius: '5px', border: '1px solid #ddd' }
                                })
                            )
                        ),
                        !isPast && React.createElement('div', { style: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '15px' } },
                            React.createElement('div', { className: 'form-group' },
                                React.createElement('label', null, 'Süre (Dakika) *'),
                                React.createElement('input', {
                                    type: 'number',
                                    value: editExam.duration_minutes,
                                    onChange: (e) => setEditExam({...editExam, duration_minutes: e.target.value}),
                                    min: 1,
                                    style: { width: '100%', padding: '10px', borderRadius: '5px', border: '1px solid #ddd' }
                                }),
                                React.createElement('small', { style: { color: '#666', fontSize: '12px' } }, 'Sınav süresini dakika cinsinden girin')
                            ),
                            React.createElement('div', { className: 'form-group' },
                                React.createElement('label', null, 'Ağırlık (%) *'),
                                React.createElement('input', {
                                    type: 'number',
                                    value: editExam.weight,
                                    onChange: (e) => setEditExam({...editExam, weight: e.target.value}),
                                    min: 0,
                                    max: 100,
                                    step: 0.01,
                                    style: { width: '100%', padding: '10px', borderRadius: '5px', border: '1px solid #ddd' }
                                })
                            )
                        ),
                        isPast && React.createElement('div', { className: 'form-group' },
                            React.createElement('label', null, 'Ağırlık (%) *'),
                            React.createElement('input', {
                                type: 'number',
                                value: editExam.weight,
                                onChange: (e) => setEditExam({...editExam, weight: e.target.value}),
                                min: 0,
                                max: 100,
                                step: 0.01,
                                style: { width: '100%', padding: '10px', borderRadius: '5px', border: '1px solid #ddd' }
                            }),
                            React.createElement('small', { style: { color: '#666', fontSize: '12px' } }, 'Sınav bittikten sonra sadece ağırlık düzenlenebilir')
                        ),
                        React.createElement('div', { style: { display: 'flex', gap: '10px', marginTop: '10px' } },
                            React.createElement('button', {
                                onClick: handleUpdateExam,
                                disabled: updatingExam,
                                className: 'btn btn-primary',
                                style: { flex: 1 }
                            }, updatingExam ? 'Güncelleniyor...' : 'Güncelle'),
                            React.createElement('button', {
                                onClick: () => {
                                    setShowEditExamModal(false);
                                    setSelectedExamForEdit(null);
                                },
                                className: 'btn btn-secondary',
                                style: { flex: 1 }
                            }, 'İptal')
                        )
                    );
                })()
            )
        ) : null;
        })(),
        // Bildirim (Toast)
        notification ? React.createElement('div', {
            className: `notification notification-${notification.type}`,
            style: {
                position: 'fixed',
                top: '20px',
                right: '20px',
                background: notification.type === 'success' ? '#4caf50' : '#f44336',
                color: 'white',
                padding: '16px 24px',
                borderRadius: '8px',
                boxShadow: '0 4px 12px rgba(0, 0, 0, 0.3)',
                zIndex: 10001,
                display: 'flex',
                alignItems: 'center',
                gap: '12px',
                minWidth: '300px',
                animation: 'slideInRight 0.3s ease-out'
            },
            onClick: () => setNotification(null)
        },
            React.createElement('span', { style: { flex: 1 } }, notification.message),
            React.createElement('button', {
                onClick: (e) => {
                    e.stopPropagation();
                    setNotification(null);
                },
                style: {
                    background: 'none',
                    border: 'none',
                    color: 'white',
                    fontSize: '20px',
                    cursor: 'pointer',
                    padding: '0',
                    width: '24px',
                    height: '24px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center'
                }
            }, '×')
        ) : null,
        // Silme Onay Modal
        showDeleteConfirmModal && examToDelete ? React.createElement('div', {
            className: 'modal-overlay',
            onClick: cancelDeleteExam,
            style: {
                position: 'fixed',
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
                backgroundColor: 'rgba(0, 0, 0, 0.5)',
                display: 'flex',
                justifyContent: 'center',
                alignItems: 'center',
                zIndex: 10000
            }
        },
            React.createElement('div', {
                className: 'modal-content',
                onClick: (e) => e.stopPropagation(),
                style: {
                    background: 'white',
                    borderRadius: '10px',
                    padding: '30px',
                    maxWidth: '500px',
                    width: '90%',
                    boxShadow: '0 10px 40px rgba(0, 0, 0, 0.3)'
                }
            },
                React.createElement('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' } },
                    React.createElement('h2', { style: { margin: 0, color: '#d32f2f' } }, 'Sınavı Sil'),
                    React.createElement('button', {
                        onClick: cancelDeleteExam,
                        style: {
                            background: 'none',
                            border: 'none',
                            fontSize: '24px',
                            cursor: 'pointer',
                            color: '#666',
                            padding: '0',
                            width: '30px',
                            height: '30px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center'
                        }
                    }, '×')
                ),
                React.createElement('div', { style: { marginBottom: '20px' } },
                    React.createElement('p', { style: { margin: '0 0 10px 0', fontSize: '16px', color: '#333' } },
                        `${examToDelete.course?.code || 'N/A'} - ${examToDelete.course?.name || 'N/A'} sınavını silmek istediğinize emin misiniz?`
                    ),
                    React.createElement('p', { style: { margin: 0, fontSize: '14px', color: '#d32f2f', fontWeight: '600' } },
                        'Bu işlem geri alınamaz.'
                    )
                ),
                React.createElement('div', { style: { display: 'flex', gap: '10px', justifyContent: 'flex-end' } },
                    React.createElement('button', {
                        onClick: cancelDeleteExam,
                        className: 'btn btn-secondary',
                        style: { minWidth: '100px' }
                    }, 'İptal'),
                    React.createElement('button', {
                        onClick: confirmDeleteExam,
                        disabled: deletingExam === examToDelete.id,
                        className: 'btn btn-danger',
                        style: { 
                            background: '#dc3545', 
                            color: 'white', 
                            border: 'none',
                            minWidth: '100px',
                            opacity: deletingExam === examToDelete.id ? 0.6 : 1
                        }
                    }, deletingExam === examToDelete.id ? 'Siliniyor...' : 'Sil')
                )
            )
        ) : null,
        // Soru Düzenleme Listesi Modal
        showEditQuestionsModal && selectedExamForEditQuestions ? React.createElement('div', {
            className: 'modal-overlay',
            onClick: () => {
                setShowEditQuestionsModal(false);
                setSelectedExamForEditQuestions(null);
                setQuestions([]);
            },
            style: {
                position: 'fixed',
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
                backgroundColor: 'rgba(0, 0, 0, 0.5)',
                display: 'flex',
                justifyContent: 'center',
                alignItems: 'center',
                zIndex: 10000
            }
        },
            React.createElement('div', {
                className: 'modal-content',
                onClick: (e) => e.stopPropagation(),
                style: {
                    background: 'white',
                    borderRadius: '10px',
                    padding: '30px',
                    maxWidth: '900px',
                    width: '90%',
                    maxHeight: '80vh',
                    overflow: 'auto',
                    boxShadow: '0 10px 40px rgba(0, 0, 0, 0.3)'
                }
            },
                React.createElement('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' } },
                    React.createElement('h2', { style: { margin: 0, color: '#333' } }, 
                        `Soruları Düzenle - ${selectedExamForEditQuestions.title}`
                    ),
                    React.createElement('button', {
                        onClick: () => {
                            setShowEditQuestionsModal(false);
                            setSelectedExamForEditQuestions(null);
                            setQuestions([]);
                        },
                        style: {
                            background: 'none',
                            border: 'none',
                            fontSize: '24px',
                            cursor: 'pointer',
                            color: '#666',
                            padding: '0',
                            width: '30px',
                            height: '30px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center'
                        }
                    }, '×')
                ),
                loadingQuestions ? React.createElement('div', { className: 'loading' }, 'Yükleniyor...') :
                questions.length === 0 ? React.createElement('p', { className: 'empty-message' }, 'Bu sınav için henüz soru bulunmamaktadır.') :
                React.createElement('div', { style: { display: 'flex', flexDirection: 'column', gap: '15px' } },
                    questions.map((question, index) => 
                        React.createElement('div', { 
                            key: question.id, 
                            style: { 
                                border: '1px solid #ddd', 
                                borderRadius: '8px', 
                                padding: '15px',
                                background: '#f9f9f9'
                            } 
                        },
                            React.createElement('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'start', marginBottom: '10px' } },
                                React.createElement('div', { style: { flex: 1 } },
                                    React.createElement('h4', { style: { margin: '0 0 10px 0', color: '#333' } }, 
                                        `Soru ${index + 1} (${question.points} puan)`
                                    ),
                                    React.createElement('p', { style: { margin: '0 0 10px 0', color: '#666' } }, question.text),
                                    React.createElement('div', { style: { marginTop: '10px' } },
                                        question.choices && question.choices.length > 0 ? question.choices.map((choice, cIndex) =>
                                            React.createElement('div', { 
                                                key: choice.id || cIndex,
                                                style: { 
                                                    padding: '8px',
                                                    marginBottom: '5px',
                                                    background: choice.is_correct ? '#d4edda' : '#f8f9fa',
                                                    border: choice.is_correct ? '2px solid #28a745' : '1px solid #ddd',
                                                    borderRadius: '4px',
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    gap: '10px'
                                                }
                                            },
                                                choice.is_correct && React.createElement('span', { style: { color: '#28a745', fontWeight: 'bold' } }, '✓'),
                                                React.createElement('span', null, choice.text)
                                            )
                                        ) : React.createElement('p', { style: { color: '#999', fontSize: '12px' } }, 'Seçenek bulunamadı')
                                    )
                                ),
                                React.createElement('div', { style: { display: 'flex', gap: '10px' } },
                                    React.createElement('button', {
                                        onClick: () => handleEditSingleQuestion(question),
                                        className: 'btn btn-info',
                                        style: { background: '#17a2b8', color: 'white', border: 'none', padding: '8px 16px' }
                                    }, 'Düzenle'),
                                    React.createElement('button', {
                                        onClick: () => handleDeleteQuestion(question),
                                        disabled: deletingQuestion === question.id,
                                        className: 'btn btn-danger',
                                        style: { 
                                            background: '#dc3545', 
                                            color: 'white', 
                                            border: 'none', 
                                            padding: '8px 16px',
                                            opacity: deletingQuestion === question.id ? 0.6 : 1
                                        }
                                    }, deletingQuestion === question.id ? '⏳' : '🗑️')
                                )
                            )
                        )
                    )
                )
            )
        ) : null,
        // Soru Düzenleme Modal
        showEditQuestionModal && selectedQuestionForEdit ? React.createElement('div', {
            className: 'modal-overlay',
            onClick: () => {
                setShowEditQuestionModal(false);
                setSelectedQuestionForEdit(null);
            },
            style: {
                position: 'fixed',
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
                backgroundColor: 'rgba(0, 0, 0, 0.5)',
                display: 'flex',
                justifyContent: 'center',
                alignItems: 'center',
                zIndex: 10001
            }
        },
            React.createElement('div', {
                className: 'modal-content',
                onClick: (e) => e.stopPropagation(),
                style: {
                    background: 'white',
                    borderRadius: '10px',
                    padding: '30px',
                    maxWidth: '700px',
                    width: '90%',
                    maxHeight: '80vh',
                    overflow: 'auto',
                    boxShadow: '0 10px 40px rgba(0, 0, 0, 0.3)'
                }
            },
                React.createElement('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' } },
                    React.createElement('h2', { style: { margin: 0, color: '#333' } }, 'Soru Düzenle'),
                    React.createElement('button', {
                        onClick: () => {
                            setShowEditQuestionModal(false);
                            setSelectedQuestionForEdit(null);
                        },
                        style: {
                            background: 'none',
                            border: 'none',
                            fontSize: '24px',
                            cursor: 'pointer',
                            color: '#666',
                            padding: '0',
                            width: '30px',
                            height: '30px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center'
                        }
                    }, '×')
                ),
                React.createElement('div', { style: { display: 'flex', flexDirection: 'column', gap: '15px' } },
                    React.createElement('div', { className: 'form-group' },
                        React.createElement('label', null, 'Soru Metni *'),
                        React.createElement('textarea', {
                            value: editQuestion.text,
                            onChange: (e) => setEditQuestion({...editQuestion, text: e.target.value}),
                            placeholder: 'Soru metnini girin...',
                            rows: 3,
                            style: { width: '100%', padding: '10px', borderRadius: '5px', border: '1px solid #ddd' }
                        })
                    ),
                    React.createElement('div', { className: 'form-group' },
                        React.createElement('label', null, 'Puan'),
                        React.createElement('input', {
                            type: 'number',
                            value: editQuestion.points,
                            onChange: (e) => setEditQuestion({...editQuestion, points: e.target.value}),
                            min: 1,
                            style: { width: '100%', padding: '10px', borderRadius: '5px', border: '1px solid #ddd' }
                        })
                    ),
                    React.createElement('div', { className: 'form-group' },
                        React.createElement('label', null, 'Seçenekler * (En az 2, tam olarak 1 doğru cevap)'),
                        editQuestion.choices.map((choice, index) =>
                            React.createElement('div', { key: index, style: { display: 'flex', gap: '10px', marginBottom: '10px', alignItems: 'center' } },
                                React.createElement('input', {
                                    type: 'checkbox',
                                    checked: choice.is_correct,
                                    onChange: (e) => {
                                        const newChoices = [...editQuestion.choices];
                                        // Sadece bir seçenek doğru olabilir
                                        if (e.target.checked) {
                                            newChoices.forEach((c, i) => {
                                                c.is_correct = i === index;
                                            });
                                        } else {
                                            newChoices[index].is_correct = false;
                                        }
                                        setEditQuestion({...editQuestion, choices: newChoices});
                                    },
                                    style: { width: '20px', height: '20px' }
                                }),
                                React.createElement('input', {
                                    type: 'text',
                                    value: choice.text,
                                    onChange: (e) => {
                                        const newChoices = [...editQuestion.choices];
                                        newChoices[index].text = e.target.value;
                                        setEditQuestion({...editQuestion, choices: newChoices});
                                    },
                                    placeholder: `Seçenek ${index + 1}`,
                                    style: { flex: 1, padding: '10px', borderRadius: '5px', border: '1px solid #ddd' }
                                })
                            )
                        )
                    ),
                    React.createElement('div', { style: { display: 'flex', gap: '10px', marginTop: '10px' } },
                        React.createElement('button', {
                            onClick: handleUpdateQuestion,
                            disabled: updatingQuestion,
                            className: 'btn btn-primary',
                            style: { flex: 1 }
                        }, updatingQuestion ? 'Güncelleniyor...' : 'Güncelle'),
                        React.createElement('button', {
                            onClick: () => {
                                setShowEditQuestionModal(false);
                                setSelectedQuestionForEdit(null);
                            },
                            className: 'btn btn-secondary',
                            style: { flex: 1 }
                        }, 'İptal')
                    )
                )
            )
        ) : null
    );
}

function StudentDashboard({ user }) {
    const [enrollments, setEnrollments] = useState([]);
    const [exams, setExams] = useState([]);
    const [grades, setGrades] = useState([]);
    const [examSessions, setExamSessions] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [activeTab, setActiveTab] = useState('courses'); // courses, exams, grades
    const [showExamModal, setShowExamModal] = useState(false);
    const [currentExam, setCurrentExam] = useState(null);
    const [examQuestions, setExamQuestions] = useState([]);
    const [examAnswers, setExamAnswers] = useState({});
    const [remainingTime, setRemainingTime] = useState(0);
    const [submittingExam, setSubmittingExam] = useState(false);
    const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
    const [examNotification, setExamNotification] = useState(null);
    const [selectedExamResults, setSelectedExamResults] = useState(null);
    const [loadingResults, setLoadingResults] = useState(false);
    const [selectedExamQuestions, setSelectedExamQuestions] = useState(null);
    const [loadingQuestions, setLoadingQuestions] = useState(false);

    useEffect(() => {
        const initializeDashboard = async () => {
            await loadData();
            
            // URL parametrelerini kontrol et
            const urlParams = new URLSearchParams(window.location.search);
            const examId = urlParams.get('examId');
            const view = urlParams.get('view');
            
            if (examId && view === 'results') {
                // Sonuçları yükle
                await handleLoadResults(examId);
                // Sınavlar sekmesine geç
                setActiveTab('exams');
            }
        };
        
        initializeDashboard();
    }, []);

    const loadData = async () => {
        setLoading(true);
        setError('');
        try {
            // Paralel olarak tüm verileri yükle
            const [enrollmentsResponse, examsResponse, gradesResponse, sessionsResponse] = await Promise.allSettled([
                api.get('/courses/enrollments/'),
                api.get('/exams/exams/'),
                api.get('/results/grades/'),
                api.get('/exams/sessions/')
            ]);
            
            // Her response'u kontrol et ve array'e çevir
            const getDataArray = (response) => {
                if (response.status === 'fulfilled') {
                    const data = response.value;
                    // Eğer pagination varsa results array'ini al
                    if (data && Array.isArray(data)) {
                        return data;
                    } else if (data && Array.isArray(data.results)) {
                        return data.results;
                    } else if (data && data.data && Array.isArray(data.data)) {
                        return data.data;
                    }
                    return [];
                }
                console.warn('API request failed:', response.reason);
                return [];
            };
            
            setEnrollments(getDataArray(enrollmentsResponse));
            setExams(getDataArray(examsResponse));
            setGrades(getDataArray(gradesResponse));
            setExamSessions(getDataArray(sessionsResponse));
        } catch (err) {
            console.error('Load data error:', err);
            setError(err.message || 'Veriler yüklenirken bir hata oluştu.');
        } finally {
            setLoading(false);
        }
    };

    const handleLoadResults = async (examId) => {
        setLoadingResults(true);
        try {
            const response = await api.get(`/exams/exams/${examId}/results/`);
            setSelectedExamResults({
                examId: examId,
                myScore: response.my_score,
                averageScore: response.average_score,
                session: response.session
            });
            
            // Puanı examSessions state'ine ekle/güncelle
            if (response.session && response.my_score !== null && response.my_score !== undefined) {
                setExamSessions(prevSessions => {
                    const existingIndex = prevSessions.findIndex(s => {
                        const sessionExamId = s.exam?.id || s.exam;
                        return sessionExamId === examId;
                    });
                    
                    if (existingIndex >= 0) {
                        // Mevcut session'ı güncelle
                        const updated = [...prevSessions];
                        updated[existingIndex] = {
                            ...updated[existingIndex],
                            score: response.my_score,
                            ...response.session
                        };
                        return updated;
                    } else {
                        // Yeni session ekle
                        const exam = exams.find(e => e.id === examId);
                        return [...prevSessions, {
                            id: response.session.id || `temp-${examId}`,
                            exam: exam || examId,
                            score: response.my_score,
                            ...response.session
                        }];
                    }
                });
            }
        } catch (err) {
            let errorMessage = 'Sonuçlar yüklenirken bir hata oluştu.';
            if (err.message) {
                if (err.message.includes('404') || err.message.includes('bulunamadı')) {
                    errorMessage = 'Bu sınav için henüz sonuç bulunmamaktadır.';
                } else if (err.message.includes('401') || err.message.includes('authentication')) {
                    errorMessage = 'Oturum süreniz dolmuş. Lütfen tekrar giriş yapın.';
                } else {
                    errorMessage = err.message;
                }
            }
            setSelectedExamResults({
                examId: examId,
                error: errorMessage
            });
        } finally {
            setLoadingResults(false);
        }
    };

    // Aktif ve geçmiş sınavları ayır
    const now = new Date();
    const activeExams = exams.filter(exam => {
        const startTime = new Date(exam.start_time);
        const endTime = new Date(exam.end_time);
        return startTime <= now && now <= endTime;
    });
    
    const pastExams = exams.filter(exam => {
        const endTime = new Date(exam.end_time);
        return endTime < now;
    });

    const upcomingExams = exams.filter(exam => {
        const startTime = new Date(exam.start_time);
        return startTime > now;
    });

    // Geçmiş sınavlardan puanları al ve grades ile birleştir
    const mergedGrades = (() => {
        // Önce mevcut grades'ı kopyala (ama puanları null yap, sonra allScores'dan dolduracağız)
        const gradesMap = new Map();
        grades.forEach(grade => {
            const key = grade.course?.id || grade.course;
            gradesMap.set(key, { 
                ...grade,
                vize_score: grade.vize_score, // Mevcut puanı koru
                final_score: grade.final_score, // Mevcut puanı koru
                class_average: grade.class_average // Sınıf ortalamasını koru
            });
        });

        // Tüm geçmiş sınavlar için puanları topla
        const allScores = new Map(); // courseId -> { vize: score, final: score }
        
        // 1. examSessions'dan puanları al
        examSessions.forEach(session => {
            if (!session) {
                console.log('Session skipped - no session');
                return;
            }
            
            let exam = session.exam;
            if (!exam) {
                console.log('Session skipped - no exam:', session);
                return;
            }
            
            // Exam bilgisini bul
            let examId = null;
            if (typeof exam === 'number') {
                examId = exam;
                exam = exams.find(e => e.id === exam);
            } else if (typeof exam === 'object') {
                examId = exam.id || exam;
                // Her zaman exams listesinden tam exam'i al (session.exam eksik bilgilere sahip olabilir)
                const fullExam = exams.find(e => e.id === examId);
                if (fullExam) {
                    exam = fullExam;
                }
            }
            
            if (!exam) {
                console.log('Exam not found for session, examId:', examId, 'session:', session);
                return;
            }
            
            if (!exam.course) {
                console.log('Exam has no course:', exam);
                return;
            }
            
            // exam_type boş string veya null/undefined ise, title'dan veya başka bilgilerden tahmin et
            let examType = exam.exam_type || exam.examType || '';
            examType = examType.toLowerCase().trim();
            
            if (!examType || examType === '') {
                // Eğer exam_type boşsa, title'dan veya başka bilgilerden tahmin et
                const title = (exam.title || '').toLowerCase().trim();
                console.log('Exam has no exam_type, checking title:', title, 'for exam:', exam.id);
                
                if (title.includes('vize') || title.includes('ara sınav') || title.includes('ara sinav')) {
                    examType = 'vize';
                    console.log('Detected exam_type as vize from title');
                } else if (title.includes('final') || title.includes('fınal') || title.includes('finel')) {
                    examType = 'final';
                    console.log('Detected exam_type as final from title');
                } else {
                    // Varsayılan olarak final kabul et (kullanıcı "final notu" dedi)
                    console.log('Exam has no exam_type and title does not contain vize/final, defaulting to final for exam:', exam.id, 'title:', title);
                    examType = 'final';
                }
            }
            
            // Geçmiş sınav mı kontrol et
            const examEndTime = new Date(exam.end_time);
            if (examEndTime >= now) {
                console.log('Exam is not past:', exam.title, examEndTime, now);
                return;
            }
            
            const courseId = exam.course?.id || exam.course;
            if (!courseId) {
                console.log('No courseId for exam:', exam);
                return;
            }
            
            if (!allScores.has(courseId)) {
                allScores.set(courseId, { vize: null, final: null, course: exam.course });
            }
            
            // Score null/undefined ise 0 olarak kabul et (sınava başlayıp bitirmeden çıkmış)
            const score = (session.score !== null && session.score !== undefined) 
                ? parseFloat(session.score) 
                : 0;
            
            // examType'ı yukarıda belirledik
            console.log(`Adding score: courseId=${courseId}, exam_type=${examType}, score=${score}, exam:`, exam);
            if (examType === 'vize') {
                allScores.get(courseId).vize = score;
                console.log(`Set vize score for course ${courseId}: ${score}`);
            } else if (examType === 'final') {
                allScores.get(courseId).final = score;
                console.log(`Set final score for course ${courseId}: ${score}`);
            } else {
                console.log(`Unknown exam_type: ${examType}, skipping score`);
            }
        });
        
        // 2. selectedExamResults'daki puanı da ekle
        if (selectedExamResults && selectedExamResults.examId && selectedExamResults.myScore !== null && selectedExamResults.myScore !== undefined) {
            const exam = exams.find(e => e.id === selectedExamResults.examId);
            if (exam && exam.course) {
                const examEndTime = new Date(exam.end_time);
                if (examEndTime < now) {
                    const courseId = exam.course?.id || exam.course;
                    if (courseId) {
                        if (!allScores.has(courseId)) {
                            allScores.set(courseId, { vize: null, final: null, course: exam.course });
                        }
                        
                        const score = parseFloat(selectedExamResults.myScore);
                        if (exam.exam_type === 'vize') {
                            allScores.get(courseId).vize = score;
                        } else if (exam.exam_type === 'final') {
                            allScores.get(courseId).final = score;
                        }
                    }
                }
            }
        }
        
        // 3. Toplanan puanları gradesMap'e ekle
        allScores.forEach((scores, courseId) => {
            const courseInfo = scores.course || {};
            
            if (!gradesMap.has(courseId)) {
                gradesMap.set(courseId, {
                    id: `temp-${courseId}`,
                    course: courseInfo,
                    vize_score: null,
                    final_score: null,
                    vize_weight: 40.00,
                    final_weight: 60.00,
                    final_grade: null,
                    letter_grade: null,
                    class_average: null
                });
            }
            
            const grade = gradesMap.get(courseId);
            // Puanları ekle (allScores'daki puan öncelikli)
            if (scores.vize !== null && scores.vize !== undefined) {
                grade.vize_score = scores.vize;
            }
            if (scores.final !== null && scores.final !== undefined) {
                grade.final_score = scores.final;
            }
            
            // Debug
            console.log(`Course ${courseId}: allScores vize=${scores.vize}, final=${scores.final}, grade.vize_score=${grade.vize_score}, grade.final_score=${grade.final_score}`);
        });

        // 4. Enrollments'taki tüm dersleri ekle (eğer gradesMap'te yoksa)
        enrollments.forEach(enrollment => {
            if (!enrollment.course) {
                return;
            }
            
            const courseId = enrollment.course?.id || enrollment.course;
            if (!courseId) {
                return;
            }
            
            // Eğer bu ders zaten gradesMap'te yoksa, boş bir kayıt ekle
            if (!gradesMap.has(courseId)) {
                gradesMap.set(courseId, {
                    id: `temp-${courseId}`,
                    course: enrollment.course,
                    vize_score: null,
                    final_score: null,
                    vize_weight: 40.00,
                    final_weight: 60.00,
                    final_grade: null,
                    letter_grade: null,
                    class_average: null
                });
            }
        });
        
        const result = Array.from(gradesMap.values());
        // Debug için console.log
        console.log('mergedGrades:', result);
        console.log('examSessions:', examSessions);
        console.log('selectedExamResults:', selectedExamResults);
        console.log('allScores:', Array.from(allScores.entries()));
        console.log('enrollments:', enrollments);
        
        return result;
    })();

    const formatDate = (dateString) => {
        const date = new Date(dateString);
        return date.toLocaleString('tr-TR', {
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit'
        });
    };

    const formatSemester = (semester) => {
        if (semester === 'guz') return 'Güz Dönemi';
        if (semester === 'bahar') return 'Bahar Dönemi';
        return semester || 'Belirtilmemiş';
    };

    const handleStartExam = async (examId) => {
        try {
            const response = await api.post(`/exams/exams/${examId}/start/`);
            
            // Sınav bilgilerini ve soruları al
            const exam = exams.find(e => e.id === examId);
            if (!exam) {
                alert('Sınav bilgisi bulunamadı.');
                return;
            }
            
            setCurrentExam(exam);
            setExamQuestions(response.questions || []);
            setExamAnswers({});
            setRemainingTime(response.remaining_time || 0);
            setCurrentQuestionIndex(0);
            setShowExamModal(true);
            
            // Timer başlat
            if (response.remaining_time > 0) {
                startTimer(response.remaining_time);
            }
            
            // Session'ları yeniden yükle
            try {
                const sessionsData = await api.get('/exams/sessions/');
                const sessionsArray = Array.isArray(sessionsData) ? sessionsData : 
                                    (sessionsData.results || sessionsData.data || []);
                setExamSessions(sessionsArray);
            } catch (e) {
                console.error('Sessions reload error:', e);
            }
        } catch (err) {
            alert(err.message || 'Sınav başlatılırken bir hata oluştu.');
        }
    };

    let timerInterval = null;

    const startTimer = (seconds) => {
        setRemainingTime(seconds);
        if (timerInterval) {
            clearInterval(timerInterval);
        }
        timerInterval = setInterval(() => {
            setRemainingTime(prev => {
                if (prev <= 1) {
                    clearInterval(timerInterval);
                    handleSubmitExam(true); // Otomatik gönder
                    return 0;
                }
                return prev - 1;
            });
        }, 1000);
    };

    const formatTime = (seconds) => {
        const mins = Math.floor(seconds / 60);
        const secs = seconds % 60;
        return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    };

    const handleAnswerChange = (questionId, choiceId) => {
        setExamAnswers(prev => ({
            ...prev,
            [questionId]: choiceId
        }));
    };

    const handleSkipQuestion = (questionId) => {
        // Soruyu boş bırak (null olarak işaretle)
        setExamAnswers(prev => ({
            ...prev,
            [questionId]: null
        }));
    };

    const handleSubmitExam = async (autoSubmit = false) => {
        if (submittingExam) return;
        
        if (!autoSubmit) {
            if (!confirm('Sınavı göndermek istediğinize emin misiniz?')) {
                return;
            }
        }
        
        setSubmittingExam(true);
        
        try {
            // Cevapları gönder
            const answers = Object.entries(examAnswers).map(([questionId, choiceId]) => ({
                question_id: parseInt(questionId),
                choice_id: choiceId ? parseInt(choiceId) : null
            }));
            
            if (currentExam) {
                await api.post(`/exams/exams/${currentExam.id}/submit/`, { answers });
                
                if (timerInterval) {
                    clearInterval(timerInterval);
                }
                
                setShowExamModal(false);
                setCurrentExam(null);
                setExamQuestions([]);
                setExamAnswers({});
                setRemainingTime(0);
                setCurrentQuestionIndex(0);
                
                // Session'ları yeniden yükle
                try {
                    const sessionsData = await api.get('/exams/sessions/');
                    const sessionsArray = Array.isArray(sessionsData) ? sessionsData : 
                                        (sessionsData.results || sessionsData.data || []);
                    setExamSessions(sessionsArray);
                } catch (e) {
                    console.error('Sessions reload error:', e);
                }
                
                alert(autoSubmit ? 'Süre doldu! Sınav otomatik olarak gönderildi.' : 'Sınav başarıyla gönderildi!');
                
                // Dashboard'u yenile
                loadData();
            }
        } catch (err) {
            alert(err.message || 'Sınav gönderilirken bir hata oluştu.');
        } finally {
            setSubmittingExam(false);
        }
    };

    const handleCloseExamModal = async () => {
        if (confirm('Sınavdan çıkmak istediğinizden emin misiniz? Cevaplarınız kaydedilmeyecek ve bir daha bu sınava giremeyeceksiniz.')) {
            if (timerInterval) {
                clearInterval(timerInterval);
            }
            
            // Eğer aktif bir sınav varsa, abandon endpoint'ini çağır
            if (currentExam) {
                try {
                    await api.post(`/exams/exams/${currentExam.id}/abandon/`);
                    
                    // Session'ları yeniden yükle
                    try {
                        const sessionsData = await api.get('/exams/sessions/');
                        const sessionsArray = Array.isArray(sessionsData) ? sessionsData : 
                                            (sessionsData.results || sessionsData.data || []);
                        setExamSessions(sessionsArray);
                    } catch (e) {
                        console.error('Sessions reload error:', e);
                    }
                    
                    // Dashboard'u yenile
                    loadData();
                } catch (err) {
                    console.error('Abandon exam error:', err);
                    // Hata olsa bile modal'ı kapat
                }
            }
            
            setShowExamModal(false);
            setCurrentExam(null);
            setExamQuestions([]);
            setExamAnswers({});
            setRemainingTime(0);
            setCurrentQuestionIndex(0);
        }
    };

    const handleNextQuestion = () => {
        // Mevcut sorunun cevaplanıp cevaplanmadığını kontrol et
        const currentQuestion = examQuestions[currentQuestionIndex];
        if (!currentQuestion) return;
        
        const answerStatus = examAnswers[currentQuestion.id];
        // undefined = henüz işlem yapılmamış, null = boş bırakılmış, number = cevaplanmış
        
        if (answerStatus === undefined) {
            // Soru cevaplanmamış ve boş bırakılmamış, uyarı göster
            setExamNotification({ type: 'warning', message: 'Lütfen bir şık işaretleyiniz veya "Bu soruyu boş bırakmak istiyorum" butonuna tıklayınız.' });
            setTimeout(() => setExamNotification(null), 3000);
            return;
        }
        
        // Soru cevaplanmış veya boş bırakılmış, bir sonraki soruya geç
        if (currentQuestionIndex < examQuestions.length - 1) {
            setCurrentQuestionIndex(currentQuestionIndex + 1);
        }
    };

    const handlePreviousQuestion = () => {
        if (currentQuestionIndex > 0) {
            setCurrentQuestionIndex(currentQuestionIndex - 1);
        }
    };

    // Sınav için session durumunu kontrol et
    const getExamSessionStatus = (examId) => {
        const session = examSessions.find(s => s.exam?.id === examId || s.exam === examId);
        if (!session) return null;
        return session.status;
    };

    // Sınav tamamlanmış mı?
    const isExamCompleted = (examId) => {
        const status = getExamSessionStatus(examId);
        return status === 'completed' || status === 'auto_submitted';
    };

    const handleViewResults = (examId, event) => {
        // Event propagation'ı durdur
        if (event) {
            event.preventDefault();
            event.stopPropagation();
        }
        // Dashboard'a examId parametresi ile yönlendir
        window.location.href = `/dashboard/?role=student&examId=${examId}&view=results`;
    };

    const handleViewQuestions = async (examId, event) => {
        // Event propagation'ı durdur
        if (event) {
            event.preventDefault();
            event.stopPropagation();
        }
        
        setLoadingQuestions(true);
        try {
            const response = await api.get(`/exams/exams/${examId}/view_questions/`);
            setSelectedExamQuestions({
                examId: examId,
                questions: response.questions || [],
                exam: response.exam || null
            });
        } catch (err) {
            let errorMessage = 'Sorular yüklenirken bir hata oluştu.';
            if (err.message) {
                if (err.message.includes('404') || err.message.includes('bulunamadı') || err.message.includes('katılmadınız')) {
                    errorMessage = 'Bu sınava katılmadınız veya sorular bulunamadı.';
                } else if (err.message.includes('401') || err.message.includes('authentication')) {
                    errorMessage = 'Oturum süreniz dolmuş. Lütfen tekrar giriş yapın.';
                } else {
                    errorMessage = err.message;
                }
            }
            setSelectedExamQuestions({
                examId: examId,
                error: errorMessage
            });
        } finally {
            setLoadingQuestions(false);
        }
    };

    if (loading) {
        return React.createElement('div', { className: 'dashboard-content' },
            React.createElement('div', { className: 'loading' }, 'Yükleniyor...')
        );
    }

    if (error) {
        return React.createElement('div', { className: 'dashboard-content' },
            React.createElement('div', { className: 'error-message' }, error),
            React.createElement('button', {
                onClick: loadData,
                className: 'btn btn-primary'
            }, 'Tekrar Dene')
        );
    }

    // Tab content'lerini oluştur
    const coursesTab = React.createElement('div', { className: 'tab-content', style: { display: activeTab === 'courses' ? 'block' : 'none' } },
        React.createElement('h2', null, 'Kayıtlı Derslerim'),
        enrollments.length === 0 ? (
            React.createElement('p', { className: 'empty-message' }, 'Henüz kayıtlı olduğunuz ders bulunmamaktadır.')
        ) : (
            React.createElement('div', { className: 'courses-grid' },
                enrollments.map(enrollment => 
                    React.createElement('div', { key: enrollment.id, className: 'course-card' },
                        React.createElement('h3', null, enrollment.course?.code || 'N/A'),
                        React.createElement('p', { className: 'course-name' }, enrollment.course?.name || ''),
                        React.createElement('div', { className: 'course-info' },
                            React.createElement('span', null, `Dönem: ${formatSemester(enrollment.semester)}`),
                            React.createElement('span', null, `Kredi: ${enrollment.course?.credit || 0}`)
                        ),
                        React.createElement('p', { className: 'enrollment-date' }, 
                            `Kayıt Tarihi: ${formatDate(enrollment.enrollment_date)}`
                        )
                    )
                )
            )
        )
    );

    const examsTab = React.createElement('div', { className: 'tab-content', style: { display: activeTab === 'exams' ? 'block' : 'none' } },
        React.createElement('h2', null, 'Sınavlar'),
        
        // Aktif Sınavlar
        React.createElement('div', { className: 'exams-section' },
            React.createElement('h3', null, 'Aktif Sınavlar'),
            activeExams.length === 0 ? (
                React.createElement('p', { className: 'empty-message' }, 'Şu anda aktif sınav bulunmamaktadır.')
            ) : (
                React.createElement('div', { className: 'exams-list' },
                    activeExams.map(exam => {
                        const completed = isExamCompleted(exam.id);
                        return React.createElement('div', { key: exam.id, className: 'exam-card active' },
                            React.createElement('div', { className: 'exam-header' },
                                React.createElement('h4', null, exam.title),
                                React.createElement('span', { className: 'exam-badge active' }, 'Aktif')
                            ),
                            React.createElement('div', { className: 'exam-info' },
                                React.createElement('p', null,
                                    React.createElement('strong', null, 'Ders:'),
                                    React.createElement('span', null, `${exam.course?.code || 'N/A'} - ${exam.course?.name || 'N/A'}`)
                                ),
                                React.createElement('p', null,
                                    React.createElement('strong', null, 'Tip:'),
                                    React.createElement('span', null, exam.exam_type === 'vize' ? 'Vize' : 'Final')
                                ),
                                React.createElement('p', null,
                                    React.createElement('strong', null, 'Süre:'),
                                    React.createElement('span', null, `${exam.duration_minutes} dakika`)
                                ),
                                exam.weight && React.createElement('p', null,
                                    React.createElement('strong', null, 'Ağırlık:'),
                                    React.createElement('span', null, `%${exam.weight}`)
                                ),
                                React.createElement('p', null,
                                    React.createElement('strong', null, 'Başlangıç:'),
                                    React.createElement('span', null, formatDate(exam.start_time))
                                ),
                                React.createElement('p', null,
                                    React.createElement('strong', null, 'Bitiş:'),
                                    React.createElement('span', null, formatDate(exam.end_time))
                                )
                            ),
                            completed ? (
                                React.createElement('div', { 
                                    style: { 
                                        padding: '10px', 
                                        background: '#e0e0e0', 
                                        borderRadius: '4px',
                                        textAlign: 'center',
                                        color: '#666'
                                    } 
                                }, 'Bu sınavı tamamladınız')
                            ) : (
                                React.createElement('button', {
                                    className: 'btn btn-primary',
                                    onClick: () => handleStartExam(exam.id)
                                }, 'Sınava Başla')
                            )
                        );
                    })
                )
            )
        ),

        // Yaklaşan Sınavlar
        React.createElement('div', { className: 'exams-section' },
            React.createElement('h3', null, 'Yaklaşan Sınavlar'),
            upcomingExams.length === 0 ? (
                React.createElement('p', { className: 'empty-message' }, 'Yaklaşan sınav bulunmamaktadır.')
            ) : (
                React.createElement('div', { className: 'exams-list' },
                    upcomingExams.map(exam =>
                        React.createElement('div', { key: exam.id, className: 'exam-card upcoming' },
                            React.createElement('div', { className: 'exam-header' },
                                React.createElement('h4', null, exam.title),
                                React.createElement('span', { className: 'exam-badge upcoming' }, 'Yaklaşan')
                            ),
                            React.createElement('div', { className: 'exam-info' },
                                React.createElement('p', null,
                                    React.createElement('strong', null, 'Ders:'),
                                    React.createElement('span', null, `${exam.course?.code || 'N/A'} - ${exam.course?.name || 'N/A'}`)
                                ),
                                React.createElement('p', null,
                                    React.createElement('strong', null, 'Tip:'),
                                    React.createElement('span', null, exam.exam_type === 'vize' ? 'Vize' : 'Final')
                                ),
                                React.createElement('p', null,
                                    React.createElement('strong', null, 'Başlangıç:'),
                                    React.createElement('span', null, formatDate(exam.start_time))
                                ),
                                React.createElement('p', null,
                                    React.createElement('strong', null, 'Bitiş:'),
                                    React.createElement('span', null, formatDate(exam.end_time))
                                )
                            )
                        )
                    )
                )
            )
        ),

        // Geçmiş Sınavlar
        React.createElement('div', { className: 'exams-section' },
            React.createElement('h3', null, 'Geçmiş Sınavlar'),
            pastExams.length === 0 ? (
                React.createElement('p', { className: 'empty-message' }, 'Geçmiş sınav bulunmamaktadır.')
            ) : (
                React.createElement('div', { className: 'exams-list' },
                    pastExams.map(exam =>
                        React.createElement('div', { key: exam.id, className: 'exam-card past' },
                            React.createElement('div', { className: 'exam-header' },
                                React.createElement('h4', null, exam.title),
                                React.createElement('span', { className: 'exam-badge past' }, 'Geçmiş')
                            ),
                            React.createElement('div', { className: 'exam-info' },
                                React.createElement('p', null,
                                    React.createElement('strong', null, 'Ders:'),
                                    React.createElement('span', null, `${exam.course?.code || 'N/A'} - ${exam.course?.name || 'N/A'}`)
                                ),
                                React.createElement('p', null,
                                    React.createElement('strong', null, 'Tip:'),
                                    React.createElement('span', null, exam.exam_type === 'vize' ? 'Vize' : 'Final')
                                ),
                                exam.weight && React.createElement('p', null,
                                    React.createElement('strong', null, 'Ağırlık:'),
                                    React.createElement('span', null, `%${exam.weight}`)
                                ),
                                React.createElement('p', null,
                                    React.createElement('strong', null, 'Bitiş:'),
                                    React.createElement('span', null, formatDate(exam.end_time))
                                )
                            ),
                            React.createElement('div', { style: { display: 'flex', gap: '10px', flexWrap: 'wrap', marginTop: '10px' } },
                                React.createElement('button', {
                                    className: 'btn btn-secondary',
                                    onClick: (e) => handleViewResults(exam.id, e),
                                    style: {
                                        width: '200px',
                                        minWidth: '200px',
                                        maxWidth: '200px',
                                        height: '40px',
                                        padding: '10px 20px',
                                        fontSize: '14px',
                                        boxSizing: 'border-box',
                                        cursor: 'pointer',
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        textAlign: 'center',
                                        flexShrink: 0,
                                        margin: 0
                                    }
                                }, 'Sonuçları Görüntüle'),
                                React.createElement('button', {
                                    className: 'btn btn-primary',
                                    onClick: (e) => handleViewQuestions(exam.id, e),
                                    style: {
                                        width: '200px',
                                        minWidth: '200px',
                                        maxWidth: '200px',
                                        height: '40px',
                                        padding: '10px 20px',
                                        fontSize: '14px',
                                        boxSizing: 'border-box',
                                        cursor: 'pointer',
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        textAlign: 'center',
                                        flexShrink: 0,
                                        margin: 0
                                    }
                                }, 'Soruları Görüntüle')
                            )
                        )
                    )
                )
            )
        )
    );

    const gradesTab = React.createElement('div', { className: 'tab-content', style: { display: activeTab === 'grades' ? 'block' : 'none' } },
        React.createElement('h2', null, 'Notlarım'),
        mergedGrades.length === 0 ? (
            React.createElement('p', { className: 'empty-message' }, 'Henüz notunuz bulunmamaktadır.')
        ) : (
            React.createElement('div', { className: 'grades-table-container' },
                React.createElement('table', { className: 'grades-table' },
                    React.createElement('thead', null,
                        React.createElement('tr', null,
                            React.createElement('th', null, 'Ders Kodu'),
                            React.createElement('th', null, 'Ders Adı'),
                            React.createElement('th', null, 'Vize'),
                            React.createElement('th', null, 'Final'),
                            React.createElement('th', null, 'Başarı Notu'),
                            React.createElement('th', null, 'Sınıf Ortalaması')
                        )
                    ),
                    React.createElement('tbody', null,
                        mergedGrades.map(grade => {
                            const vizeScore = grade.vize_score !== null && grade.vize_score !== undefined ? parseFloat(grade.vize_score).toFixed(2) : null;
                            const finalScore = grade.final_score !== null && grade.final_score !== undefined ? parseFloat(grade.final_score).toFixed(2) : null;
                            const vizeWeight = grade.vize_weight !== null && grade.vize_weight !== undefined ? parseFloat(grade.vize_weight).toFixed(2) : '40.00';
                            const finalWeight = grade.final_weight !== null && grade.final_weight !== undefined ? parseFloat(grade.final_weight).toFixed(2) : '60.00';
                            
                            const vizeDisplay = vizeScore ? `${vizeScore} (%${vizeWeight} ağırlık)` : '-';
                            const finalDisplay = finalScore ? `${finalScore} (%${finalWeight} ağırlık)` : '-';
                            
                            return React.createElement('tr', { key: grade.id || `grade-${grade.course?.id || grade.course}` },
                                React.createElement('td', null, grade.course?.code || 'N/A'),
                                React.createElement('td', null, grade.course?.name || 'N/A'),
                                React.createElement('td', null, vizeDisplay),
                                React.createElement('td', null, finalDisplay),
                                React.createElement('td', { className: grade.final_grade ? 'grade-value' : '' }, 
                                    grade.final_grade !== null && grade.final_grade !== undefined ? parseFloat(grade.final_grade).toFixed(2) : '-'
                                ),
                                React.createElement('td', null, 
                                    grade.class_average !== null && grade.class_average !== undefined ? parseFloat(grade.class_average).toFixed(2) : '-'
                                )
                            );
                        })
                    )
                )
            )
        )
    );

    return React.createElement('div', null,
        React.createElement('div', { className: 'dashboard-content' },
            React.createElement('div', { className: 'student-dashboard' },
                // Tab Navigation
                React.createElement('div', { className: 'tabs' },
                    React.createElement('button', {
                        className: `tab ${activeTab === 'courses' ? 'active' : ''}`,
                        onClick: () => setActiveTab('courses')
                    }, 'Kayıtlı Derslerim'),
                    React.createElement('button', {
                        className: `tab ${activeTab === 'exams' ? 'active' : ''}`,
                        onClick: () => setActiveTab('exams')
                    }, 'Sınavlar'),
                    React.createElement('button', {
                        className: `tab ${activeTab === 'grades' ? 'active' : ''}`,
                        onClick: () => setActiveTab('grades')
                    }, 'Notlarım')
                ),

                coursesTab,
                examsTab,
                gradesTab
            )
        ),
        // Sınav Modal
        showExamModal && currentExam ? React.createElement('div', {
            className: 'modal-overlay',
            style: {
                position: 'fixed',
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
                background: 'rgba(0, 0, 0, 0.7)',
                zIndex: 10000,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '20px'
            },
            onClick: (e) => {
                if (e.target.className === 'modal-overlay') {
                    handleCloseExamModal();
                }
            }
        },
            React.createElement('div', {
                className: 'exam-modal',
                style: {
                    background: 'white',
                    borderRadius: '8px',
                    padding: '30px',
                    maxWidth: '900px',
                    width: '100%',
                    maxHeight: '90vh',
                    overflow: 'auto',
                    position: 'relative'
                },
                onClick: (e) => e.stopPropagation()
            },
                // Header
                React.createElement('div', {
                    style: {
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        marginBottom: '20px',
                        paddingBottom: '15px',
                        borderBottom: '2px solid #e0e0e0'
                    }
                },
                    React.createElement('div', null,
                        React.createElement('h2', { style: { margin: 0, color: '#333' } }, currentExam.title),
                        React.createElement('p', { style: { margin: '5px 0 0 0', color: '#666' } },
                            `${currentExam.course?.code || 'N/A'} - ${currentExam.course?.name || 'N/A'}`
                        )
                    ),
                    React.createElement('div', {
                        style: {
                            textAlign: 'right'
                        }
                    },
                        React.createElement('div', {
                            style: {
                                fontSize: '24px',
                                fontWeight: 'bold',
                                color: remainingTime < 60 ? '#f44336' : '#4caf50',
                                marginBottom: '5px'
                            }
                        }, formatTime(remainingTime)),
                        React.createElement('button', {
                            onClick: handleCloseExamModal,
                            style: {
                                background: 'none',
                                border: 'none',
                                fontSize: '24px',
                                cursor: 'pointer',
                                color: '#666',
                                padding: '5px 10px'
                            }
                        }, '×')
                    )
                ),
                // Question Progress
                React.createElement('div', {
                    style: {
                        marginBottom: '20px',
                        padding: '15px',
                        background: '#f5f5f5',
                        borderRadius: '8px',
                        textAlign: 'center'
                    }
                },
                    React.createElement('div', {
                        style: {
                            color: '#666',
                            fontSize: '14px',
                            marginBottom: '5px'
                        }
                    }, `Soru ${currentQuestionIndex + 1} / ${examQuestions.length}`),
                    React.createElement('div', {
                        style: {
                            display: 'flex',
                            gap: '5px',
                            justifyContent: 'center',
                            flexWrap: 'wrap'
                        }
                    },
                        examQuestions.map((q, idx) =>
                            React.createElement('div', {
                                key: q.id,
                                style: {
                                    width: '30px',
                                    height: '30px',
                                    borderRadius: '50%',
                                    background: idx === currentQuestionIndex ? '#2196F3' : 
                                               (examAnswers[q.id] === null ? '#ff9800' : 
                                               (examAnswers[q.id] ? '#4caf50' : '#e0e0e0')),
                                    color: idx === currentQuestionIndex ? 'white' : 
                                          (examAnswers[q.id] === null ? 'white' : 
                                          (examAnswers[q.id] ? 'white' : '#666')),
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    fontSize: '12px',
                                    fontWeight: 'bold',
                                    cursor: 'pointer',
                                    border: idx === currentQuestionIndex ? '2px solid #1976D2' : 'none'
                                },
                                onClick: () => setCurrentQuestionIndex(idx)
                            }, idx + 1)
                        )
                    )
                ),
                // Current Question
                examQuestions.length > 0 && examQuestions[currentQuestionIndex] ? React.createElement('div', { className: 'exam-question' },
                    React.createElement('div', {
                        style: {
                            padding: '20px',
                            border: '1px solid #e0e0e0',
                            borderRadius: '8px',
                            background: examAnswers[examQuestions[currentQuestionIndex].id] !== undefined ? '#f5f5f5' : 'white'
                        }
                    },
                        React.createElement('div', {
                            style: {
                                display: 'flex',
                                alignItems: 'start',
                                marginBottom: '15px'
                            }
                        },
                            React.createElement('span', {
                                style: {
                                    background: '#2196F3',
                                    color: 'white',
                                    padding: '5px 10px',
                                    borderRadius: '4px',
                                    marginRight: '10px',
                                    fontWeight: 'bold',
                                    minWidth: '30px',
                                    textAlign: 'center'
                                }
                            }, currentQuestionIndex + 1),
                            React.createElement('p', {
                                style: {
                                    margin: 0,
                                    fontSize: '16px',
                                    fontWeight: '500',
                                    flex: 1
                                }
                            }, examQuestions[currentQuestionIndex].text),
                            React.createElement('span', {
                                style: {
                                    background: '#e0e0e0',
                                    padding: '5px 10px',
                                    borderRadius: '4px',
                                    fontSize: '12px',
                                    marginLeft: '10px'
                                }
                            }, `${examQuestions[currentQuestionIndex].points} puan`)
                        ),
                        React.createElement('div', { className: 'choices' },
                            examQuestions[currentQuestionIndex].choices && examQuestions[currentQuestionIndex].choices.map(choice =>
                                React.createElement('label', {
                                    key: choice.id,
                                    style: {
                                        display: 'block',
                                        padding: '12px',
                                        marginBottom: '8px',
                                        border: examAnswers[examQuestions[currentQuestionIndex].id] === choice.id ? '2px solid #2196F3' : '1px solid #e0e0e0',
                                        borderRadius: '6px',
                                        cursor: 'pointer',
                                        background: examAnswers[examQuestions[currentQuestionIndex].id] === choice.id ? '#E3F2FD' : 'white',
                                        transition: 'all 0.2s'
                                    },
                                    onMouseEnter: (e) => {
                                        if (examAnswers[examQuestions[currentQuestionIndex].id] !== choice.id) {
                                            e.currentTarget.style.background = '#f5f5f5';
                                        }
                                    },
                                    onMouseLeave: (e) => {
                                        if (examAnswers[examQuestions[currentQuestionIndex].id] !== choice.id) {
                                            e.currentTarget.style.background = 'white';
                                        }
                                    }
                                },
                                    React.createElement('input', {
                                        type: 'radio',
                                        name: `question-${examQuestions[currentQuestionIndex].id}`,
                                        value: choice.id,
                                        checked: examAnswers[examQuestions[currentQuestionIndex].id] === choice.id,
                                        onChange: () => handleAnswerChange(examQuestions[currentQuestionIndex].id, choice.id),
                                        style: {
                                            marginRight: '10px'
                                        }
                                    }),
                                    choice.text
                                )
                            ),
                            React.createElement('button', {
                                onClick: () => handleSkipQuestion(examQuestions[currentQuestionIndex].id),
                                style: {
                                    width: '100%',
                                    padding: '12px',
                                    marginTop: '10px',
                                    background: examAnswers[examQuestions[currentQuestionIndex].id] === null ? '#ff9800' : '#f5f5f5',
                                    color: examAnswers[examQuestions[currentQuestionIndex].id] === null ? 'white' : '#666',
                                    border: examAnswers[examQuestions[currentQuestionIndex].id] === null ? '2px solid #f57c00' : '1px solid #e0e0e0',
                                    borderRadius: '6px',
                                    cursor: 'pointer',
                                    fontSize: '14px',
                                    fontWeight: examAnswers[examQuestions[currentQuestionIndex].id] === null ? 'bold' : 'normal',
                                    transition: 'all 0.2s'
                                },
                                onMouseEnter: (e) => {
                                    if (examAnswers[examQuestions[currentQuestionIndex].id] !== null) {
                                        e.currentTarget.style.background = '#e0e0e0';
                                    }
                                },
                                onMouseLeave: (e) => {
                                    if (examAnswers[examQuestions[currentQuestionIndex].id] !== null) {
                                        e.currentTarget.style.background = '#f5f5f5';
                                    }
                                }
                            }, examAnswers[examQuestions[currentQuestionIndex].id] === null ? '✓ Bu soruyu boş bırakıyorum' : 'Bu soruyu boş bırakmak istiyorum')
                        )
                    )
                ) : null,
                // Exam Notification
                examNotification ? React.createElement('div', {
                    style: {
                        position: 'fixed',
                        top: '20px',
                        left: '50%',
                        transform: 'translateX(-50%)',
                        background: examNotification.type === 'warning' ? '#ff9800' : 
                                   (examNotification.type === 'success' ? '#4caf50' : '#f44336'),
                        color: 'white',
                        padding: '16px 24px',
                        borderRadius: '8px',
                        boxShadow: '0 4px 12px rgba(0, 0, 0, 0.3)',
                        zIndex: 10002,
                        display: 'flex',
                        alignItems: 'center',
                        gap: '12px',
                        minWidth: '300px',
                        animation: 'slideInRight 0.3s ease-out'
                    },
                    onClick: () => setExamNotification(null)
                },
                    React.createElement('span', { style: { flex: 1 } }, examNotification.message),
                    React.createElement('button', {
                        onClick: (e) => {
                            e.stopPropagation();
                            setExamNotification(null);
                        },
                        style: {
                            background: 'none',
                            border: 'none',
                            color: 'white',
                            fontSize: '20px',
                            cursor: 'pointer',
                            padding: '0',
                            width: '24px',
                            height: '24px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center'
                        }
                    }, '×')
                ) : null,
                // Navigation Footer
                React.createElement('div', {
                    style: {
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        marginTop: '30px',
                        paddingTop: '20px',
                        borderTop: '2px solid #e0e0e0',
                        gap: '30px'
                    }
                },
                    React.createElement('button', {
                        onClick: handlePreviousQuestion,
                        disabled: currentQuestionIndex === 0,
                        className: 'btn btn-nav-prev',
                        style: {
                            opacity: currentQuestionIndex === 0 ? 0.5 : 1
                        }
                    }, '← Önceki Soru'),
                    React.createElement('div', {
                        style: {
                            color: '#666',
                            fontSize: '14px'
                        }
                    }, `${Object.keys(examAnswers).filter(key => examAnswers[key] !== null).length}/${examQuestions.length} soru cevaplandı`),
                    currentQuestionIndex === examQuestions.length - 1 ? (
                        React.createElement('button', {
                            onClick: () => handleSubmitExam(false),
                            disabled: submittingExam,
                            className: 'btn btn-primary',
                            style: {
                                fontWeight: 'bold'
                            }
                        }, submittingExam ? 'Gönderiliyor...' : 'Sınavı Gönder')
                    ) : (
                        React.createElement('button', {
                            onClick: handleNextQuestion,
                            className: 'btn btn-primary'
                        }, 'Diğer Soruya Geç →')
                    )
                )
            )
        ) : null,
        // Sonuç Modal
        selectedExamResults ? React.createElement('div', {
            className: 'modal-overlay',
            style: {
                position: 'fixed',
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
                background: 'rgba(0, 0, 0, 0.7)',
                zIndex: 10000,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '20px'
            },
            onClick: (e) => {
                if (e.target.className === 'modal-overlay') {
                    setSelectedExamResults(null);
                    // URL'den parametreleri temizle
                    const url = new URL(window.location);
                    url.searchParams.delete('examId');
                    url.searchParams.delete('view');
                    window.history.replaceState({}, '', url);
                }
            }
        },
            React.createElement('div', {
                className: 'results-modal',
                style: {
                    background: 'white',
                    borderRadius: '8px',
                    padding: '30px',
                    maxWidth: '600px',
                    width: '100%',
                    maxHeight: '90vh',
                    overflow: 'auto',
                    position: 'relative'
                },
                onClick: (e) => e.stopPropagation()
            },
                // Header
                React.createElement('div', {
                    style: {
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        marginBottom: '20px',
                        paddingBottom: '15px',
                        borderBottom: '2px solid #e0e0e0'
                    }
                },
                    React.createElement('h2', { style: { margin: 0, color: '#333' } }, 'Sınav Sonuçları'),
                    React.createElement('button', {
                        onClick: () => {
                            setSelectedExamResults(null);
                            // URL'den parametreleri temizle
                            const url = new URL(window.location);
                            url.searchParams.delete('examId');
                            url.searchParams.delete('view');
                            window.history.replaceState({}, '', url);
                        },
                        style: {
                            background: 'none',
                            border: 'none',
                            fontSize: '24px',
                            cursor: 'pointer',
                            color: '#666',
                            padding: '5px 10px'
                        }
                    }, '×')
                ),
                // Content
                loadingResults ? (
                    React.createElement('div', { style: { textAlign: 'center', padding: '40px' } },
                        React.createElement('div', { className: 'loading' }, 'Sonuçlar yükleniyor...')
                    )
                ) : selectedExamResults.error ? (
                    React.createElement('div', { style: { textAlign: 'center', padding: '40px' } },
                        React.createElement('div', { className: 'error-message' }, selectedExamResults.error)
                    )
                ) : (
                    React.createElement('div', null,
                        React.createElement('div', {
                            style: {
                                display: 'grid',
                                gridTemplateColumns: '1fr 1fr',
                                gap: '20px',
                                marginBottom: '20px'
                            }
                        },
                            // Puanınız Kutusu
                            React.createElement('div', {
                                style: {
                                    background: '#f0f7ff',
                                    borderRadius: '8px',
                                    padding: '20px',
                                    border: '2px solid #4caf50'
                                }
                            },
                                React.createElement('div', { style: { fontSize: '14px', color: '#666', marginBottom: '10px' } }, 'Puanınız'),
                                React.createElement('div', {
                                    style: {
                                        fontSize: '36px',
                                        fontWeight: 'bold',
                                        color: '#4caf50'
                                    }
                                }, selectedExamResults.myScore !== null && selectedExamResults.myScore !== undefined 
                                    ? selectedExamResults.myScore.toFixed(2) 
                                    : '0')
                            ),
                            // Sınıf Ortalaması Kutusu
                            React.createElement('div', {
                                style: {
                                    background: '#fff5e6',
                                    borderRadius: '8px',
                                    padding: '20px',
                                    border: '2px solid #ff9800'
                                }
                            },
                                React.createElement('div', { style: { fontSize: '14px', color: '#666', marginBottom: '10px' } }, 'Sınıf Ortalaması'),
                                React.createElement('div', {
                                    style: {
                                        fontSize: '36px',
                                        fontWeight: 'bold',
                                        color: '#ff9800'
                                    }
                                }, selectedExamResults.averageScore !== null && selectedExamResults.averageScore !== undefined 
                                    ? selectedExamResults.averageScore.toFixed(2) 
                                    : '-'),
                                (() => {
                                    const myScore = selectedExamResults.myScore !== null && selectedExamResults.myScore !== undefined 
                                        ? parseFloat(selectedExamResults.myScore) 
                                        : null;
                                    const avgScore = selectedExamResults.averageScore !== null && selectedExamResults.averageScore !== undefined 
                                        ? parseFloat(selectedExamResults.averageScore) 
                                        : null;
                                    
                                    if (myScore !== null && avgScore !== null) {
                                        let message = '';
                                        if (myScore > avgScore) {
                                            message = 'Notunuz sınıf ortalamasından yüksek';
                                        } else if (myScore < avgScore) {
                                            message = 'Öğrencinin notu sınıf ortalamasından düşük';
                                        } else {
                                            message = 'Öğrencinin notu sınıf ortalamasıyla aynı';
                                        }
                                        
                                        return React.createElement('div', {
                                            style: {
                                                fontSize: '14px',
                                                color: '#666',
                                                marginTop: '10px',
                                                fontStyle: 'italic'
                                            }
                                        }, `(${message})`);
                                    }
                                    return null;
                                })()
                            )
                        ),
                        selectedExamResults.session && (
                            React.createElement('div', { style: { marginTop: '20px' } },
                                React.createElement('h3', { style: { marginBottom: '15px', fontSize: '18px' } }, 'Detaylar'),
                                React.createElement('div', { style: { display: 'grid', gap: '10px' } },
                                    React.createElement('div', { style: { display: 'flex', justifyContent: 'space-between', padding: '10px', background: '#f9f9f9', borderRadius: '4px' } },
                                        React.createElement('span', { style: { color: '#666' } }, 'Toplam Soru:'),
                                        React.createElement('span', { style: { fontWeight: 'bold', color: '#2196F3' } }, 
                                            (() => {
                                                const correct = selectedExamResults.session.correct_count !== null && selectedExamResults.session.correct_count !== undefined 
                                                    ? selectedExamResults.session.correct_count 
                                                    : 0;
                                                const incorrect = selectedExamResults.session.incorrect_count !== null && selectedExamResults.session.incorrect_count !== undefined 
                                                    ? selectedExamResults.session.incorrect_count 
                                                    : 0;
                                                const blank = selectedExamResults.session.blank_count !== null && selectedExamResults.session.blank_count !== undefined 
                                                    ? selectedExamResults.session.blank_count 
                                                    : 0;
                                                return correct + incorrect + blank;
                                            })()
                                        )
                                    ),
                                    React.createElement('div', { style: { display: 'flex', justifyContent: 'space-between', padding: '10px', background: '#f9f9f9', borderRadius: '4px' } },
                                        React.createElement('span', { style: { color: '#666' } }, 'Doğru Cevap:'),
                                        React.createElement('span', { style: { fontWeight: 'bold' } }, 
                                            selectedExamResults.session.correct_count !== null && selectedExamResults.session.correct_count !== undefined 
                                                ? selectedExamResults.session.correct_count 
                                                : '0'
                                        )
                                    ),
                                    React.createElement('div', { style: { display: 'flex', justifyContent: 'space-between', padding: '10px', background: '#f9f9f9', borderRadius: '4px' } },
                                        React.createElement('span', { style: { color: '#666' } }, 'Yanlış Cevap:'),
                                        React.createElement('span', { style: { fontWeight: 'bold', color: '#f44336' } }, 
                                            selectedExamResults.session.incorrect_count !== null && selectedExamResults.session.incorrect_count !== undefined 
                                                ? selectedExamResults.session.incorrect_count 
                                                : '0'
                                        )
                                    ),
                                    React.createElement('div', { style: { display: 'flex', justifyContent: 'space-between', padding: '10px', background: '#f9f9f9', borderRadius: '4px' } },
                                        React.createElement('span', { style: { color: '#666' } }, 'Boş Cevap:'),
                                        React.createElement('span', { style: { fontWeight: 'bold', color: '#ff9800' } }, 
                                            selectedExamResults.session.blank_count !== null && selectedExamResults.session.blank_count !== undefined 
                                                ? selectedExamResults.session.blank_count 
                                                : '0'
                                        )
                                    )
                                )
                            )
                        )
                    )
                )
            )
        ) : null,
        // Soruları Görüntüle Modal
        selectedExamQuestions ? React.createElement('div', {
            className: 'modal-overlay',
            style: {
                position: 'fixed',
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
                background: 'rgba(0, 0, 0, 0.7)',
                zIndex: 10000,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '20px'
            },
            onClick: (e) => {
                if (e.target.className === 'modal-overlay') {
                    setSelectedExamQuestions(null);
                }
            }
        },
            React.createElement('div', {
                className: 'questions-view-modal',
                style: {
                    background: 'white',
                    borderRadius: '8px',
                    padding: '30px',
                    maxWidth: '900px',
                    width: '100%',
                    maxHeight: '90vh',
                    overflow: 'auto',
                    position: 'relative'
                },
                onClick: (e) => e.stopPropagation()
            },
                // Header
                React.createElement('div', {
                    style: {
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        marginBottom: '20px',
                        paddingBottom: '15px',
                        borderBottom: '2px solid #e0e0e0'
                    }
                },
                    React.createElement('div', null,
                        React.createElement('h2', { style: { margin: 0, color: '#333' } }, 
                            selectedExamQuestions.exam ? selectedExamQuestions.exam.title : 'Sınav Soruları'),
                        selectedExamQuestions.exam && React.createElement('p', { style: { margin: '5px 0 0 0', color: '#666' } },
                            `${selectedExamQuestions.exam.course?.code || 'N/A'} - ${selectedExamQuestions.exam.course?.name || 'N/A'}`
                        )
                    ),
                    React.createElement('button', {
                        onClick: () => setSelectedExamQuestions(null),
                        style: {
                            background: 'none',
                            border: 'none',
                            fontSize: '24px',
                            cursor: 'pointer',
                            color: '#666',
                            padding: '5px 10px'
                        }
                    }, '×')
                ),
                // Content
                loadingQuestions ? (
                    React.createElement('div', { style: { textAlign: 'center', padding: '40px' } },
                        React.createElement('div', { className: 'loading' }, 'Sorular yükleniyor...')
                    )
                ) : selectedExamQuestions.error ? (
                    React.createElement('div', { style: { textAlign: 'center', padding: '40px' } },
                        React.createElement('div', { className: 'error-message' }, selectedExamQuestions.error)
                    )
                ) : selectedExamQuestions.questions && selectedExamQuestions.questions.length > 0 ? (
                    React.createElement('div', null,
                        React.createElement('div', {
                            style: {
                                background: '#f0f7ff',
                                padding: '15px',
                                borderRadius: '8px',
                                marginBottom: '20px',
                                border: '1px solid #2196F3'
                            }
                        },
                            React.createElement('p', { style: { margin: 0, color: '#333', fontSize: '14px' } },
                                '📌 Bu sorular sadece görüntüleme amaçlıdır. Soruları veya şıkları değiştiremezsiniz.'
                            )
                        ),
                        selectedExamQuestions.questions.map((question, index) =>
                            React.createElement('div', {
                                key: question.id,
                                style: {
                                    marginBottom: '30px',
                                    padding: '20px',
                                    border: '1px solid #e0e0e0',
                                    borderRadius: '8px',
                                    background: '#fafafa'
                                }
                            },
                                React.createElement('div', {
                                    style: {
                                        display: 'flex',
                                        alignItems: 'start',
                                        marginBottom: '15px'
                                    }
                                },
                                    React.createElement('span', {
                                        style: {
                                            background: '#2196F3',
                                            color: 'white',
                                            padding: '5px 10px',
                                            borderRadius: '4px',
                                            marginRight: '10px',
                                            fontWeight: 'bold',
                                            minWidth: '30px',
                                            textAlign: 'center'
                                        }
                                    }, index + 1),
                                    React.createElement('p', {
                                        style: {
                                            margin: 0,
                                            fontSize: '16px',
                                            fontWeight: '500',
                                            flex: 1
                                        }
                                    }, question.text),
                                    React.createElement('span', {
                                        style: {
                                            background: '#e0e0e0',
                                            padding: '5px 10px',
                                            borderRadius: '4px',
                                            fontSize: '12px',
                                            marginLeft: '10px'
                                        }
                                    }, `${question.points} puan`)
                                ),
                                React.createElement('div', { style: { marginLeft: '50px' } },
                                    question.choices && question.choices.map(choice => {
                                        const isStudentAnswer = question.student_answer === choice.id;
                                        const isCorrectAnswer = question.correct_answer === choice.id;
                                        const isStudentCorrect = isStudentAnswer && isCorrectAnswer;
                                        
                                        // Border ve background renkleri
                                        let borderColor = '1px solid #e0e0e0';
                                        let backgroundColor = 'white';
                                        if (isStudentCorrect) {
                                            borderColor = '2px solid #4caf50';
                                            backgroundColor = '#e8f5e9';
                                        } else if (isStudentAnswer) {
                                            borderColor = '2px solid #f44336';
                                            backgroundColor = '#ffebee';
                                        } else if (isCorrectAnswer) {
                                            borderColor = '2px solid #2196F3';
                                            backgroundColor = '#e3f2fd';
                                        }
                                        
                                        return React.createElement('div', {
                                            key: choice.id,
                                            style: {
                                                padding: '12px',
                                                marginBottom: '8px',
                                                border: borderColor,
                                                borderRadius: '6px',
                                                background: backgroundColor,
                                                display: 'flex',
                                                alignItems: 'center',
                                                pointerEvents: 'none',
                                                cursor: 'default'
                                            }
                                        },
                                            React.createElement('input', {
                                                type: 'radio',
                                                checked: isStudentAnswer,
                                                disabled: true,
                                                readOnly: true,
                                                style: {
                                                    marginRight: '10px',
                                                    cursor: 'default',
                                                    pointerEvents: 'none'
                                                }
                                            }),
                                            React.createElement('span', {
                                                style: {
                                                    flex: 1,
                                                    color: isStudentAnswer || isCorrectAnswer ? 
                                                        (isStudentCorrect ? '#2e7d32' : isStudentAnswer ? '#c62828' : '#1565c0') : '#333',
                                                    fontWeight: isStudentAnswer || isCorrectAnswer ? 'bold' : 'normal'
                                                }
                                            }, choice.text),
                                            React.createElement('div', {
                                                style: {
                                                    marginLeft: '10px',
                                                    display: 'flex',
                                                    gap: '8px',
                                                    alignItems: 'center'
                                                }
                                            },
                                                isStudentAnswer && React.createElement('span', {
                                                    style: {
                                                        color: isStudentCorrect ? '#4caf50' : '#f44336',
                                                        fontWeight: 'bold',
                                                        fontSize: '12px'
                                                    }
                                                }, isStudentCorrect ? '✓ Doğru' : '✗ Yanlış'),
                                                isCorrectAnswer && !isStudentAnswer && React.createElement('span', {
                                                    style: {
                                                        color: '#2196F3',
                                                        fontWeight: 'bold',
                                                        fontSize: '12px'
                                                    }
                                                }, '✓ Doğru Cevap')
                                            )
                                        );
                                    })
                                )
                            )
                        )
                    )
                ) : (
                    React.createElement('div', { style: { textAlign: 'center', padding: '40px' } },
                        React.createElement('p', { style: { color: '#666' } }, 'Bu sınav için soru bulunmamaktadır.')
                    )
                )
            )
        ) : null
    );
}

const root = ReactDOM.createRoot(document.getElementById('dashboard-container'));
root.render(React.createElement(Dashboard));

