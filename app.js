/**
 * Core application script for Study Planner (StudyFlow).
 * Manages SPA state, user session, LocalStorage, forms, and event listeners.
 */

// Application State
const AppState = {
  users: {},          // All users: { username: { password, name, focusHours, reminderTime } }
  currentUser: null,   // Active user info
  exams: [],          // Active user's exams: [ { id, subject, date, qty, excludeDates, mode, startDate, schedule: [...] } ]
  tempExcludeDates: [], // Temp list for dialog exclusions
  editingExamId: null  // Set when editing an existing exam
};

document.addEventListener('DOMContentLoaded', () => {
  App.init();
});

const App = {
  init() {
    this.loadState();
    this.bindEvents();
    
    // Check if user session already exists
    const loggedInUser = localStorage.getItem('study_current_user');
    if (loggedInUser && AppState.users[loggedInUser]) {
      AppState.currentUser = { username: loggedInUser, ...AppState.users[loggedInUser] };
      this.loadUserExams();
      this.setupUserUI();
      this.showView('dashboard-view');
      
      // Initialize Notifications
      StudyNotification.init(AppState.currentUser.reminderTime);
    } else {
      this.showView('auth-view');
    }

    // Initialize Lucide icons
    if (window.lucide) {
      window.lucide.createIcons();
    }
  },

  // --- STATE MANAGEMENT ---
  
  /**
   * Loads users list from localStorage.
   */
  loadState() {
    const savedUsers = localStorage.getItem('study_users');
    if (savedUsers) {
      AppState.users = JSON.parse(savedUsers);
    } else {
      AppState.users = {};
    }
  },

  /**
   * Saves users list to localStorage.
   */
  saveUsersState() {
    localStorage.setItem('study_users', JSON.stringify(AppState.users));
  },

  /**
   * Loads exams for the current user.
   */
  loadUserExams() {
    if (!AppState.currentUser) return;
    const key = `study_exams_${AppState.currentUser.username}`;
    const savedExams = localStorage.getItem(key);
    if (savedExams) {
      AppState.exams = JSON.parse(savedExams);
    } else {
      AppState.exams = [];
    }
  },

  /**
   * Saves exams for the current user.
   */
  saveExamsState() {
    if (!AppState.currentUser) return;
    const key = `study_exams_${AppState.currentUser.username}`;
    localStorage.setItem(key, JSON.stringify(AppState.exams));
  },

  /**
   * Pre-fills navigation header values.
   */
  setupUserUI() {
    const nav = document.getElementById('main-nav');
    const navUsername = document.getElementById('nav-username');
    const navFocusHours = document.getElementById('nav-focus-hours');
    const navAvatar = document.getElementById('nav-avatar');

    if (AppState.currentUser) {
      nav.style.display = 'flex';
      navUsername.innerText = AppState.currentUser.name || AppState.currentUser.username;
      navFocusHours.innerText = `하루 평균 ${AppState.currentUser.focusHours || 4}시간 집중 가능`;
      navAvatar.innerText = (AppState.currentUser.name || AppState.currentUser.username).substring(0, 1).toUpperCase();
    } else {
      nav.style.display = 'none';
    }
  },

  // --- NAVIGATION (SPA View Routing) ---
  
  /**
   * Switches screen view.
   * @param {string} viewId 
   */
  showView(viewId) {
    document.querySelectorAll('.view').forEach(view => {
      view.classList.remove('active');
    });

    const activeView = document.getElementById(viewId);
    if (activeView) {
      activeView.classList.add('active');
    }

    // Toggle navigation bar depending on view
    const nav = document.getElementById('main-nav');
    if (viewId === 'auth-view') {
      nav.style.display = 'none';
    } else {
      nav.style.display = 'flex';
      this.setupUserUI();
    }

    // Re-draw dashboard components if switching to dashboard
    if (viewId === 'dashboard-view') {
      this.renderDashboard();
    }

    if (window.lucide) {
      window.lucide.createIcons();
    }
  },

  // --- BIND HTML UI EVENTS ---
  
  bindEvents() {
    // 1. Authentication View
    const authToggleBtn = document.getElementById('auth-toggle-btn');
    authToggleBtn.addEventListener('click', (e) => {
      e.preventDefault();
      this.toggleAuthMode();
    });

    const authForm = document.getElementById('auth-form');
    authForm.addEventListener('submit', (e) => {
      e.preventDefault();
      this.handleAuthSubmit();
    });

    const btnLogout = document.getElementById('btn-logout');
    btnLogout.addEventListener('click', () => {
      this.handleLogout();
    });

    // 2. Profile View
    const profileForm = document.getElementById('profile-form');
    profileForm.addEventListener('submit', (e) => {
      e.preventDefault();
      this.handleProfileSubmit();
    });

    const btnOpenProfile = document.getElementById('btn-open-profile');
    btnOpenProfile.addEventListener('click', () => {
      this.openProfileEdit();
    });

    const btnProfileCancel = document.getElementById('btn-profile-cancel');
    btnProfileCancel.addEventListener('click', () => {
      this.showView('dashboard-view');
    });

    // 3. Exam Modals & Actions
    const btnCreateExam = document.getElementById('btn-create-exam');
    const btnCreateExamEmpty = document.getElementById('btn-create-exam-empty');
    
    const openExamModal = () => {
      this.openExamInputModal();
    };

    btnCreateExam.addEventListener('click', openExamModal);
    btnCreateExamEmpty.addEventListener('click', openExamModal);

    const btnCloseExamModal = document.getElementById('btn-close-exam-modal');
    const btnCancelExamModal = document.getElementById('btn-cancel-exam-modal');
    
    const closeExamModal = () => {
      document.getElementById('exam-modal').classList.remove('active');
    };

    btnCloseExamModal.addEventListener('click', closeExamModal);
    btnCancelExamModal.addEventListener('click', closeExamModal);

    const examForm = document.getElementById('exam-form');
    examForm.addEventListener('submit', (e) => {
      e.preventDefault();
      this.handleExamFormSubmit();
    });

    // Edit current active exam
    const btnEditExam = document.getElementById('btn-edit-exam');
    btnEditExam.addEventListener('click', () => {
      if (AppState.exams.length > 0) {
        this.openExamInputModal(AppState.exams[0].id);
      }
    });

    // Add excluded date chip trigger
    const btnAddExcludeDate = document.getElementById('btn-add-exclude-date');
    btnAddExcludeDate.addEventListener('click', () => {
      this.addExcludeDateFromPicker();
    });

    // Radio option card triggers
    const rcEqual = document.getElementById('rc-equal');
    const rcWeighted = document.getElementById('rc-weighted');
    
    rcEqual.addEventListener('click', () => {
      document.getElementById('mode-equal').checked = true;
      rcEqual.classList.add('selected');
      rcWeighted.classList.remove('selected');
    });

    rcWeighted.addEventListener('click', () => {
      document.getElementById('mode-weighted').checked = true;
      rcWeighted.classList.add('selected');
      rcEqual.classList.remove('selected');
    });

    // Rescheduling action
    const btnReschedule = document.getElementById('btn-reschedule');
    btnReschedule.addEventListener('click', () => {
      this.handleReschedule();
    });

    // Notification testing
    const btnTestNoti = document.getElementById('btn-test-noti');
    btnTestNoti.addEventListener('click', () => {
      StudyNotification.triggerTestNotification();
    });

    // Day details Modal closing
    const btnCloseDayModal = document.getElementById('btn-close-day-modal');
    const btnCloseDayModalOk = document.getElementById('btn-close-day-modal-ok');
    const closeDayModal = () => {
      document.getElementById('day-detail-modal').classList.remove('active');
    };
    btnCloseDayModal.addEventListener('click', closeDayModal);
    btnCloseDayModalOk.addEventListener('click', closeDayModal);
  },

  // --- AUTHENTICATION LOGIC ---
  
  toggleAuthMode() {
    const authTitle = document.getElementById('auth-title');
    const btnAuthSubmit = document.getElementById('btn-auth-submit');
    const toggleText = document.getElementById('auth-toggle-text');
    const groupName = document.getElementById('form-group-name');
    const groupFocus = document.getElementById('form-group-focus');
    const authName = document.getElementById('auth-name');

    if (authTitle.innerText === '로그인') {
      authTitle.innerText = '회원가입';
      btnAuthSubmit.innerText = '회원등록 완료';
      toggleText.innerHTML = '이미 계정이 있으신가요? <a href="#" id="auth-toggle-btn">로그인</a>';
      groupName.style.display = 'block';
      groupFocus.style.display = 'block';
      authName.required = true;
    } else {
      authTitle.innerText = '로그인';
      btnAuthSubmit.innerText = '로그인';
      toggleText.innerHTML = '아직 계정이 없으신가요? <a href="#" id="auth-toggle-btn">회원가입</a>';
      groupName.style.display = 'none';
      groupFocus.style.display = 'none';
      authName.required = false;
    }

    // Re-bind the dynamically altered link click
    document.getElementById('auth-toggle-btn').onclick = (e) => {
      e.preventDefault();
      this.toggleAuthMode();
    };
  },

  handleAuthSubmit() {
    const authTitle = document.getElementById('auth-title');
    const usernameInput = document.getElementById('auth-username').value.trim();
    const passwordInput = document.getElementById('auth-password').value;
    const nameInput = document.getElementById('auth-name').value.trim();
    const focusHoursInput = parseInt(document.getElementById('auth-focus-hours').value) || 4;

    if (!usernameInput || !passwordInput) {
      alert('아이디와 비밀번호를 입력해주세요.');
      return;
    }

    if (authTitle.innerText === '회원가입') {
      // 1. REGISTER
      if (AppState.users[usernameInput]) {
        alert('이미 존재하는 아이디입니다.');
        return;
      }

      AppState.users[usernameInput] = {
        password: passwordInput, // Hashing omitted for simplicity on local mockup
        name: nameInput,
        focusHours: focusHoursInput,
        reminderTime: '19:00'
      };

      this.saveUsersState();
      alert('회원가입이 완료되었습니다! 로그인해 주세요.');
      this.toggleAuthMode();
      
      // Clear password field
      document.getElementById('auth-password').value = '';
    } else {
      // 2. LOGIN
      const user = AppState.users[usernameInput];
      if (!user || user.password !== passwordInput) {
        alert('아이디 또는 비밀번호가 올바르지 않습니다.');
        return;
      }

      // Log in success
      localStorage.setItem('study_current_user', usernameInput);
      AppState.currentUser = { username: usernameInput, ...user };
      
      this.loadUserExams();
      this.setupUserUI();
      
      // Initialize Notifications
      StudyNotification.init(AppState.currentUser.reminderTime);

      // If user profile is incomplete, send them to settings. Else, go dashboard.
      if (!AppState.currentUser.name || !AppState.currentUser.focusHours) {
        this.openProfileEdit(true); // Is initial setup
      } else {
        this.showView('dashboard-view');
      }

      // Clear input fields
      document.getElementById('auth-username').value = '';
      document.getElementById('auth-password').value = '';
    }
  },

  handleLogout() {
    if (confirm('로그아웃 하시겠습니까?')) {
      localStorage.removeItem('study_current_user');
      AppState.currentUser = null;
      AppState.exams = [];
      this.showView('auth-view');
    }
  },

  // --- USER PROFILE LOGIC ---
  
  openProfileEdit(isInitial = false) {
    const profileName = document.getElementById('profile-name');
    const profileFocus = document.getElementById('profile-focus-hours');
    const profileReminder = document.getElementById('profile-reminder-time');
    const btnCancel = document.getElementById('btn-profile-cancel');

    if (AppState.currentUser) {
      profileName.value = AppState.currentUser.name || '';
      profileFocus.value = AppState.currentUser.focusHours || 4;
      profileReminder.value = AppState.currentUser.reminderTime || '19:00';
    }

    if (isInitial) {
      btnCancel.style.display = 'none'; // force setup
    } else {
      btnCancel.style.display = 'block';
    }

    this.showView('profile-view');
  },

  handleProfileSubmit() {
    const nameVal = document.getElementById('profile-name').value.trim();
    const focusVal = parseInt(document.getElementById('profile-focus-hours').value) || 4;
    const reminderVal = document.getElementById('profile-reminder-time').value || '19:00';

    if (AppState.currentUser) {
      const username = AppState.currentUser.username;
      
      // Update state
      AppState.currentUser.name = nameVal;
      AppState.currentUser.focusHours = focusVal;
      AppState.currentUser.reminderTime = reminderVal;

      AppState.users[username].name = nameVal;
      AppState.users[username].focusHours = focusVal;
      AppState.users[username].reminderTime = reminderVal;

      this.saveUsersState();
      this.setupUserUI();

      // Update active notification timer
      StudyNotification.setReminderTime(reminderVal);

      alert('프로필이 업데이트되었습니다.');
      this.showView('dashboard-view');
    }
  },

  // --- EXAM INFORMATION & SCHEDULING MANAGEMENT ---
  
  openExamInputModal(examId = null) {
    const modal = document.getElementById('exam-modal');
    const titleEl = document.getElementById('exam-modal-title');
    const form = document.getElementById('exam-form');
    
    // Form Inputs
    const subjectIn = document.getElementById('exam-subject');
    const dateIn = document.getElementById('exam-date');
    const qtyIn = document.getElementById('exam-qty');
    const modeEqual = document.getElementById('mode-equal');
    const modeWeighted = document.getElementById('mode-weighted');
    const rcEqual = document.getElementById('rc-equal');
    const rcWeighted = document.getElementById('rc-weighted');

    // Restrict date selector to today or later
    const todayStr = new Date().toISOString().split('T')[0];
    dateIn.min = todayStr;

    AppState.tempExcludeDates = [];
    AppState.editingExamId = examId;

    if (examId) {
      // EDIT MODE
      titleEl.innerText = '시험 계획 수정하기';
      const exam = AppState.exams.find(e => e.id === examId);
      if (exam) {
        subjectIn.value = exam.subject;
        dateIn.value = exam.date;
        qtyIn.value = exam.qty;
        
        AppState.tempExcludeDates = [...(exam.excludeDates || [])];
        
        if (exam.mode === 'weighted') {
          modeWeighted.checked = true;
          rcWeighted.classList.add('selected');
          rcEqual.classList.remove('selected');
        } else {
          modeEqual.checked = true;
          rcEqual.classList.add('selected');
          rcWeighted.classList.remove('selected');
        }

        document.getElementById('btn-submit-exam-modal').innerText = '수정 내용 저장';
      }
    } else {
      // CREATE MODE
      titleEl.innerText = '새 시험 스케줄 계획하기';
      form.reset();
      
      modeEqual.checked = true;
      rcEqual.classList.add('selected');
      rcWeighted.classList.remove('selected');
      
      document.getElementById('btn-submit-exam-modal').innerText = '플랜 생성';
    }

    this.renderExcludeDateChips();
    modal.classList.add('active');
  },

  addExcludeDateFromPicker() {
    const datePicker = document.getElementById('exclude-date-picker');
    const dateVal = datePicker.value;
    const targetDateVal = document.getElementById('exam-date').value;

    if (!dateVal) return;

    if (AppState.tempExcludeDates.includes(dateVal)) {
      alert('이미 추가된 날짜입니다.');
      return;
    }

    if (targetDateVal && dateVal >= targetDateVal) {
      alert('제외할 날짜는 시험 당일 또는 그 이후가 될 수 없습니다.');
      return;
    }

    const todayStr = new Date().toISOString().split('T')[0];
    if (dateVal < todayStr) {
      alert('과거 날짜는 제외할 수 없습니다.');
      return;
    }

    AppState.tempExcludeDates.push(dateVal);
    AppState.tempExcludeDates.sort(); // keep ordered
    this.renderExcludeDateChips();
    datePicker.value = '';
  },

  removeExcludeDate(dateStr) {
    AppState.tempExcludeDates = AppState.tempExcludeDates.filter(d => d !== dateStr);
    this.renderExcludeDateChips();
  },

  renderExcludeDateChips() {
    const container = document.getElementById('selected-ex-dates-container');
    container.innerHTML = '';

    if (AppState.tempExcludeDates.length === 0) {
      container.innerHTML = '<span style="color: var(--text-muted); font-size: 0.8rem;">지정된 휴식일 없음</span>';
      return;
    }

    AppState.tempExcludeDates.forEach(date => {
      const chip = document.createElement('span');
      chip.className = 'ex-date-chip';
      chip.innerHTML = `
        ${date}
        <button type="button" data-date="${date}"><i class="lucide-x" style="width: 12px; height: 12px;"></i></button>
      `;

      chip.querySelector('button').onclick = (e) => {
        const d = e.currentTarget.getAttribute('data-date');
        this.removeExcludeDate(d);
      };

      container.appendChild(chip);
    });

    if (window.lucide) {
      window.lucide.createIcons({ attrs: { class: 'lucide' } });
    }
  },

  handleExamFormSubmit() {
    const subjectVal = document.getElementById('exam-subject').value.trim();
    const dateVal = document.getElementById('exam-date').value;
    const qtyVal = parseInt(document.getElementById('exam-qty').value) || 0;
    const modeVal = document.querySelector('input[name="scheduling-mode"]:checked').value;

    const todayStr = new Date().toISOString().split('T')[0];

    if (dateVal <= todayStr) {
      alert('시험 날짜는 내일 이후여야 계획을 생성할 수 있습니다.');
      return;
    }

    let examId = AppState.editingExamId;
    let startDate = todayStr;
    let oldSchedule = [];

    if (examId) {
      // Fetch old properties to preserve start date and progress history if applicable
      const oldExam = AppState.exams.find(e => e.id === examId);
      if (oldExam) {
        startDate = oldExam.startDate;
        oldSchedule = oldExam.schedule || [];
      }
    } else {
      examId = 'exam_' + Date.now();
    }

    // Generate schedule days
    const freshSchedule = Scheduler.generateSchedule({
      startDate,
      endDate: dateVal,
      totalAmount: qtyVal,
      excludeDates: AppState.tempExcludeDates,
      mode: modeVal
    });

    if (freshSchedule.length === 0) {
      alert('시험일까지 공부 가능한 날짜가 하루도 없습니다. 제외한 날짜 또는 일정을 변경해 주세요.');
      return;
    }

    // If editing, try to map completed status/quantities from previous history for dates that match.
    if (AppState.editingExamId && oldSchedule.length > 0) {
      const completedMap = {};
      oldSchedule.forEach(day => {
        if (day.completedAmount > 0) {
          completedMap[day.date] = {
            completedAmount: day.completedAmount,
            completed: day.completed
          };
        }
      });

      // Overlay previous progress
      freshSchedule.forEach(day => {
        if (completedMap[day.date]) {
          day.completedAmount = Math.min(day.amount, completedMap[day.date].completedAmount);
          day.completed = day.completedAmount >= day.amount ? true : completedMap[day.date].completed;
        }
      });
    }

    const newExam = {
      id: examId,
      subject: subjectVal,
      date: dateVal,
      qty: qtyVal,
      excludeDates: [...AppState.tempExcludeDates],
      mode: modeVal,
      startDate,
      schedule: freshSchedule
    };

    if (AppState.editingExamId) {
      AppState.exams = AppState.exams.map(e => e.id === examId ? newExam : e);
    } else {
      // Support primary single exam overlay. Replace list or push.
      // To keep it simple and ultra-focused, we replace the exams list to focus on the main upcoming exam.
      // The user requested: "시험 계획을 짜는 데 어려움을 느끼는 학생... 나만의 맞춤형 학습 플래너"
      // Replacing list keeps the dashboard clean and focused. If multiple exams are needed, we can push them.
      // Let's replace the array so the student stays laser-focused on ONE active exam.
      AppState.exams = [newExam];
    }

    this.saveExamsState();
    document.getElementById('exam-modal').classList.remove('active');
    
    this.renderDashboard();
    
    alert(AppState.editingExamId ? '시험 일정이 수정되었습니다!' : '맞춤형 공부 스케줄러가 생성되었습니다!');
  },

  // --- AUTO-RESCHEDULING ENGINE ---
  
  handleReschedule() {
    if (AppState.exams.length === 0) return;
    
    const exam = AppState.exams[0];
    const todayStr = new Date().toISOString().split('T')[0];

    // Find if there are incomplete elements from yesterday or before
    let hasIncompletePast = false;
    exam.schedule.forEach(day => {
      if (day.date < todayStr && (day.amount > day.completedAmount)) {
        hasIncompletePast = true;
      }
    });

    if (!hasIncompletePast) {
      // Just check if today itself has remaining amount, otherwise no need
      const todayTask = exam.schedule.find(d => d.date === todayStr);
      const todayUnpaid = todayTask ? (todayTask.amount - todayTask.completedAmount) : 0;
      
      if (todayUnpaid <= 0) {
        alert('밀린 일정이나 진행 중인 미완료 분량이 없습니다! 현재 스케줄대로 정상 진행하세요.');
        return;
      }
    }

    if (confirm('어제까지 마치지 못한 공부 범위를 오늘부터 시험 전날까지 분량에 맞춰 자동으로 재배포하시겠습니까?')) {
      const updatedSchedule = Scheduler.rescheduleRemaining(
        exam.schedule,
        todayStr,
        exam.date,
        exam.excludeDates,
        exam.mode
      );

      exam.schedule = updatedSchedule;
      this.saveExamsState();
      this.renderDashboard();
      
      alert('스케줄 재조정이 완료되었습니다! 오늘의 할 일과 달력을 확인하세요.');
    }
  },

  // --- DASHBOARD UI RENDERING ---
  
  renderDashboard() {
    const activeExamContainer = document.getElementById('active-exam-container');
    const dashboardContent = document.getElementById('dashboard-content-grid');
    const emptyPlaceholder = document.getElementById('empty-dashboard-placeholder');
    const btnReschedule = document.getElementById('btn-reschedule');
    const btnCreateExam = document.getElementById('btn-create-exam');

    if (AppState.exams.length === 0) {
      // Show empty state
      emptyPlaceholder.style.display = 'block';
      activeExamContainer.style.display = 'none';
      dashboardContent.style.display = 'none';
      btnReschedule.style.display = 'none';
      btnCreateExam.style.display = 'none';
      return;
    }

    // Show active dashboard state
    emptyPlaceholder.style.display = 'none';
    activeExamContainer.style.display = 'flex';
    dashboardContent.style.display = 'grid';
    btnReschedule.style.display = 'inline-flex';
    btnCreateExam.style.display = 'inline-flex';

    const exam = AppState.exams[0]; // Primary exam

    // 1. Render Summary Card
    document.getElementById('summary-subject').innerText = exam.subject;
    
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const examDate = new Date(exam.date);
    examDate.setHours(0, 0, 0, 0);
    
    const timeDiff = examDate.getTime() - today.getTime();
    const ddayVal = Math.ceil(timeDiff / (1000 * 3600 * 24));
    const ddayText = ddayVal === 0 ? 'D-Day' : (ddayVal < 0 ? `지남 (D+${Math.abs(ddayVal)})` : `D-${ddayVal}`);
    
    document.getElementById('summary-dday').innerText = ddayText;
    document.getElementById('stat-dday').innerText = ddayText;

    const schedulingText = exam.mode === 'equal' ? '균등 배분' : '상승 가중치 배분';
    document.getElementById('summary-details').innerText = `시작: ${exam.startDate} | 시험일: ${exam.date} | 공부 모드: ${schedulingText} | 총량: ${exam.qty}단원/페이지`;

    // 2. Initialize and Draw Calendar
    CalendarRenderer.init(AppState, (clickedDate) => {
      this.handleDayClick(clickedDate);
    });
    // Set calendar month view to current selected exam month if calendar not initialized yet
    // To prevent resetting user navigation, only override the first render
    if (!this.calendarInitialized) {
      const examDateParts = exam.date.split('-');
      CalendarRenderer.currentYear = parseInt(examDateParts[0]);
      CalendarRenderer.currentMonth = parseInt(examDateParts[1]) - 1;
      this.calendarInitialized = true;
    }
    CalendarRenderer.render();

    // 3. Render Upcoming Timeline
    const todayStr = new Date().toISOString().split('T')[0];
    CalendarRenderer.renderWeeklyTimeline('timeline-container', todayStr);

    // 4. Render Today's Checklist & Chart
    this.renderTodayChecklist(todayStr, exam);
    this.renderProgressChart(exam);
  },

  renderTodayChecklist(todayStr, exam) {
    const container = document.getElementById('todo-list-container');
    container.innerHTML = '';

    const todayTask = exam.schedule.find(day => day.date === todayStr);

    if (!todayTask || todayTask.amount === 0) {
      container.innerHTML = `
        <div class="empty-todo-state">
          <i data-lucide="coffee" style="margin-bottom: 0.5rem; color: var(--text-muted);"></i>
          <p>오늘 예정된 공부 일정이 없습니다.<br>편안히 휴식하세요!</p>
        </div>
      `;
      if (window.lucide) window.lucide.createIcons();
      return;
    }

    // Create Today Todo card item
    const todoCard = document.createElement('div');
    todoCard.className = `todo-item ${todayTask.completed ? 'done' : ''}`;
    
    // We display study progress e.g. (Completed 4 / Plan 5)
    todoCard.innerHTML = `
      <div class="todo-checkbox">
        <i class="lucide-check" data-lucide="check"></i>
      </div>
      <div class="todo-text-content">
        <span class="todo-title">${exam.subject} 오늘의 진도</span>
        <span class="todo-sub">목표량: <strong>${todayTask.amount}</strong> 단위 | 현재 완료: <strong id="todo-completed-lbl">${todayTask.completedAmount}</strong></span>
      </div>
      <div class="todo-actions" style="display: flex; gap: 5px;">
        <button class="btn btn-secondary btn-icon" id="todo-btn-minus" style="padding: 3px;"><i data-lucide="minus" style="width: 14px; height: 14px;"></i></button>
        <button class="btn btn-secondary btn-icon" id="todo-btn-plus" style="padding: 3px;"><i data-lucide="plus" style="width: 14px; height: 14px;"></i></button>
      </div>
    `;

    // Click checkbox to complete all at once or toggle
    todoCard.querySelector('.todo-checkbox').onclick = (e) => {
      e.stopPropagation();
      this.toggleTodayComplete(todayTask, exam);
    };

    todoCard.querySelector('#todo-btn-minus').onclick = (e) => {
      e.stopPropagation();
      this.adjustTodayProgress(todayTask, exam, -1);
    };

    todoCard.querySelector('#todo-btn-plus').onclick = (e) => {
      e.stopPropagation();
      this.adjustTodayProgress(todayTask, exam, 1);
    };

    container.appendChild(todoCard);

    if (window.lucide) {
      window.lucide.createIcons();
    }
  },

  adjustTodayProgress(todayTask, exam, delta) {
    let current = todayTask.completedAmount || 0;
    current += delta;
    
    if (current < 0) current = 0;
    if (current > todayTask.amount) current = todayTask.amount;

    todayTask.completedAmount = current;
    todayTask.completed = (todayTask.completedAmount >= todayTask.amount);

    this.saveExamsState();
    
    // Fast partial render for responsive feel
    const lbl = document.getElementById('todo-completed-lbl');
    if (lbl) lbl.innerText = current;

    const todoCard = document.querySelector('.todo-item');
    if (todoCard) {
      if (todayTask.completed) {
        todoCard.classList.add('done');
      } else {
        todoCard.classList.remove('done');
      }
    }

    this.renderProgressChart(exam);
    CalendarRenderer.render(); // update dot highlights on calendar
  },

  toggleTodayComplete(todayTask, exam) {
    if (todayTask.completed) {
      todayTask.completedAmount = 0;
      todayTask.completed = false;
    } else {
      todayTask.completedAmount = todayTask.amount;
      todayTask.completed = true;
    }

    this.saveExamsState();
    this.renderDashboard();
  },

  renderProgressChart(exam) {
    let totalPlanned = 0;
    let totalCompleted = 0;

    exam.schedule.forEach(day => {
      totalPlanned += day.amount;
      totalCompleted += day.completedAmount;
    });

    const percent = totalPlanned > 0 ? Math.round((totalCompleted / totalPlanned) * 100) : 0;

    // Update center label
    document.getElementById('chart-pct').innerText = `${percent}%`;
    document.getElementById('stat-completed').innerText = `${totalCompleted} / ${totalPlanned}`;

    // Update SVG stroke-dasharray.
    // SVG path circumference is exactly 100 (radius 15.9155), so percent represents the dash stroke!
    const strokeEl = document.getElementById('chart-stroke');
    if (strokeEl) {
      strokeEl.setAttribute('stroke-dasharray', `${percent}, 100`);
    }
  },

  // --- DAY DETAILS MODAL LOGIC ---
  
  handleDayClick(dateStr) {
    if (AppState.exams.length === 0) return;
    const exam = AppState.exams[0];
    const examDate = exam.date;

    const modal = document.getElementById('day-detail-modal');
    const titleEl = document.getElementById('day-modal-title');
    const descEl = document.getElementById('day-modal-desc');
    const tasksContainer = document.getElementById('day-modal-tasks-container');

    titleEl.innerText = `${dateStr} 학습 일정`;
    tasksContainer.innerHTML = '';

    if (dateStr === examDate) {
      descEl.innerText = '🔥 오늘은 시험일입니다!';
      tasksContainer.innerHTML = `
        <div style="text-align: center; padding: 1rem; color: var(--color-danger); font-weight: 700; font-size: 1.1rem;">
          🏁 ${exam.subject} 시험 당일! 그동안 수고 많으셨습니다.
        </div>
      `;
      modal.classList.add('active');
      return;
    }

    const isExcluded = exam.excludeDates && exam.excludeDates.includes(dateStr);
    if (isExcluded) {
      descEl.innerText = '☕ 이날은 제외된 휴식일입니다.';
      tasksContainer.innerHTML = `
        <div style="text-align: center; padding: 1.5rem; color: var(--text-secondary); font-size: 0.95rem;">
          공부하지 않고 재충전하는 휴식 날짜입니다.
        </div>
      `;
      modal.classList.add('active');
      return;
    }

    const dayTask = exam.schedule.find(d => d.date === dateStr);
    if (!dayTask || dayTask.amount === 0) {
      descEl.innerText = '일정이 잡혀있지 않습니다.';
      tasksContainer.innerHTML = `
        <div style="text-align: center; padding: 1.5rem; color: var(--text-secondary);">
          이날은 별도의 공부 계획이 배정되지 않았습니다.
        </div>
      `;
    } else {
      descEl.innerText = `${exam.subject} 공부 계획:`;
      
      const itemEl = document.createElement('div');
      itemEl.className = `todo-item ${dayTask.completed ? 'done' : ''}`;
      itemEl.style.cursor = 'default';
      itemEl.innerHTML = `
        <div class="todo-checkbox" style="cursor: pointer;">
          <i class="lucide-check" data-lucide="check"></i>
        </div>
        <div class="todo-text-content">
          <span class="todo-title">${exam.subject} 진도</span>
          <span class="todo-sub">목표: ${dayTask.amount}페이지/단원 | 현재 완료: ${dayTask.completedAmount}</span>
        </div>
      `;

      // Allow toggling completion from this details dialog too!
      itemEl.querySelector('.todo-checkbox').onclick = () => {
        if (dayTask.completed) {
          dayTask.completedAmount = 0;
          dayTask.completed = false;
        } else {
          dayTask.completedAmount = dayTask.amount;
          dayTask.completed = true;
        }
        this.saveExamsState();
        this.renderDashboard();
        // Refresh details modal view
        this.handleDayClick(dateStr);
      };

      tasksContainer.appendChild(itemEl);
    }

    if (window.lucide) {
      window.lucide.createIcons();
    }
    
    modal.classList.add('active');
  }
};
