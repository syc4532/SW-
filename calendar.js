/**
 * Calendar module for study planner.
 * Renders the monthly calendar and weekly timeline.
 */

const CalendarRenderer = {
  currentYear: new Date().getFullYear(),
  currentMonth: new Date().getMonth(), // 0-indexed

  init(state, onDayClickCallback) {
    this.state = state;
    this.onDayClick = onDayClickCallback;
  },

  setMonth(year, month) {
    this.currentYear = year;
    this.currentMonth = month;
    this.render();
  },

  prevMonth() {
    this.currentMonth--;
    if (this.currentMonth < 0) {
      this.currentMonth = 11;
      this.currentYear--;
    }
    this.render();
  },

  nextMonth() {
    this.currentMonth++;
    if (this.currentMonth > 11) {
      this.currentMonth = 0;
      this.currentYear++;
    }
    this.render();
  },

  /**
   * Main render function for the monthly calendar.
   */
  render() {
    const calendarContainer = document.getElementById('calendar-container');
    if (!calendarContainer) return;

    calendarContainer.innerHTML = '';

    // Create Calendar Wrapper
    const wrapper = document.createElement('div');
    wrapper.className = 'calendar-wrapper glass-card';

    // 1. Calendar Header
    const header = document.createElement('div');
    header.className = 'calendar-header';

    const prevBtn = document.createElement('button');
    prevBtn.className = 'btn-icon';
    prevBtn.innerHTML = '<i class="lucide-chevron-left"></i>';
    prevBtn.onclick = () => this.prevMonth();

    const title = document.createElement('h3');
    title.className = 'calendar-title';
    title.innerText = `${this.currentYear}년 ${this.currentMonth + 1}월`;

    const nextBtn = document.createElement('button');
    nextBtn.className = 'btn-icon';
    nextBtn.innerHTML = '<i class="lucide-chevron-right"></i>';
    nextBtn.onclick = () => this.nextMonth();

    header.appendChild(prevBtn);
    header.appendChild(title);
    header.appendChild(nextBtn);
    wrapper.appendChild(header);

    // 2. Weekday Header (Sun - Sat)
    const weekdays = ['일', '월', '화', '수', '목', '금', '토'];
    const weekdaysRow = document.createElement('div');
    weekdaysRow.className = 'calendar-weekdays';
    weekdays.forEach(day => {
      const dayEl = document.createElement('div');
      dayEl.className = 'weekday';
      dayEl.innerText = day;
      if (day === '일') dayEl.classList.add('sunday');
      if (day === '토') dayEl.classList.add('saturday');
      weekdaysRow.appendChild(dayEl);
    });
    wrapper.appendChild(weekdaysRow);

    // 3. Grid of Days
    const grid = document.createElement('div');
    grid.className = 'calendar-grid';

    const firstDayIndex = new Date(this.currentYear, this.currentMonth, 1).getDay();
    const totalDays = new Date(this.currentYear, this.currentMonth + 1, 0).getDate();
    const prevTotalDays = new Date(this.currentYear, this.currentMonth, 0).getDate();

    // Fill previous month's trailing days
    for (let i = firstDayIndex - 1; i >= 0; i--) {
      const dayVal = prevTotalDays - i;
      const dayEl = document.createElement('div');
      dayEl.className = 'calendar-day prev-month-day';
      dayEl.innerHTML = `<span class="day-number">${dayVal}</span>`;
      grid.appendChild(dayEl);
    }

    // Prepare helper maps for rendering schedules/exams
    const scheduleMap = {};
    const examMap = {};
    
    if (this.state.exams) {
      this.state.exams.forEach(exam => {
        examMap[exam.date] = exam;
        if (exam.schedule) {
          exam.schedule.forEach(item => {
            if (!scheduleMap[item.date]) {
              scheduleMap[item.date] = [];
            }
            scheduleMap[item.date].push({
              examId: exam.id,
              subject: exam.subject,
              amount: item.amount,
              completedAmount: item.completedAmount,
              completed: item.completed
            });
          });
        }
      });
    }

    const todayStr = new Date().toISOString().split('T')[0];

    // Fill current month's days
    for (let day = 1; day <= totalDays; day++) {
      const monthStr = String(this.currentMonth + 1).padStart(2, '0');
      const dayStr = String(day).padStart(2, '0');
      const fullDateStr = `${this.currentYear}-${monthStr}-${dayStr}`;
      
      const dayEl = document.createElement('div');
      dayEl.className = 'calendar-day';
      
      const dateObj = new Date(this.currentYear, this.currentMonth, day);
      const isSunday = dateObj.getDay() === 0;
      const isSaturday = dateObj.getDay() === 6;

      if (isSunday) dayEl.classList.add('sunday');
      if (isSaturday) dayEl.classList.add('saturday');
      if (fullDateStr === todayStr) dayEl.classList.add('today');

      // Date number
      const numEl = document.createElement('span');
      numEl.className = 'day-number';
      numEl.innerText = day;
      dayEl.appendChild(numEl);

      // 1) Check if this day is an exam day
      if (examMap[fullDateStr]) {
        dayEl.classList.add('exam-day-cell');
        const badge = document.createElement('div');
        badge.className = 'exam-badge';
        badge.innerText = `🔥 ${examMap[fullDateStr].subject} 시험`;
        dayEl.appendChild(badge);
      }

      // 2) Check if this day has study schedules
      const dayTasks = scheduleMap[fullDateStr] || [];
      
      // Also check if this day is a globally excluded date for any of the exams
      let isExcluded = false;
      if (this.state.exams) {
        this.state.exams.forEach(exam => {
          if (exam.excludeDates && exam.excludeDates.includes(fullDateStr)) {
            // Check if study start and end envelopes this date
            if (fullDateStr >= exam.startDate && fullDateStr < exam.date) {
              isExcluded = true;
            }
          }
        });
      }

      if (isExcluded) {
        dayEl.classList.add('excluded-day-cell');
        const restBadge = document.createElement('div');
        restBadge.className = 'rest-badge';
        restBadge.innerText = '☕ 휴식일';
        dayEl.appendChild(restBadge);
      } else if (dayTasks.length > 0) {
        const taskListEl = document.createElement('div');
        taskListEl.className = 'day-tasks-container';

        dayTasks.forEach(task => {
          const taskEl = document.createElement('div');
          taskEl.className = `day-task-item ${task.completed ? 'completed' : ''}`;
          taskEl.innerHTML = `
            <span class="task-dot ${task.completed ? 'done' : 'pending'}"></span>
            <span class="task-text">${task.subject}: ${task.amount}</span>
          `;
          taskListEl.appendChild(taskEl);
        });
        dayEl.appendChild(taskListEl);
      }

      // Day click event
      dayEl.onclick = () => {
        if (this.onDayClick) {
          this.onDayClick(fullDateStr);
        }
      };

      grid.appendChild(dayEl);
    }

    // Fill next month's starting days to complete the 6x7 grid (42 blocks)
    const gridTotalCells = 42;
    const filledCells = firstDayIndex + totalDays;
    const remainingCells = gridTotalCells - filledCells;
    for (let day = 1; day <= remainingCells; day++) {
      const dayEl = document.createElement('div');
      dayEl.className = 'calendar-day next-month-day';
      dayEl.innerHTML = `<span class="day-number">${day}</span>`;
      grid.appendChild(dayEl);
    }

    wrapper.appendChild(grid);
    calendarContainer.appendChild(wrapper);
  },

  /**
   * Renders a timeline representation (great for mobile views or quick glance at upcoming week).
   */
  renderWeeklyTimeline(containerId, todayStr) {
    const container = document.getElementById(containerId);
    if (!container) return;

    container.innerHTML = '';

    const header = document.createElement('h3');
    header.className = 'section-title';
    header.innerHTML = '<i class="lucide-hourglass"></i> 타임라인 (다가오는 5일)';
    container.appendChild(header);

    const timelineWrapper = document.createElement('div');
    timelineWrapper.className = 'timeline-wrapper';

    // Calculate next 5 days starting from today
    const dates = [];
    const today = new Date(todayStr || new Date());
    for (let i = 0; i < 5; i++) {
      const d = new Date(today);
      d.setDate(today.getDate() + i);
      dates.push(d.toISOString().split('T')[0]);
    }

    // Build timeline card for each of the 5 days
    dates.forEach(dateStr => {
      const dateObj = new Date(dateStr);
      const isToday = dateStr === todayStr;
      
      const dayTasks = [];
      const examNames = [];
      let isRestDay = false;

      if (this.state.exams) {
        this.state.exams.forEach(exam => {
          if (exam.date === dateStr) {
            examNames.push(exam.subject);
          }
          if (exam.excludeDates && exam.excludeDates.includes(dateStr)) {
            if (dateStr >= exam.startDate && dateStr < exam.date) {
              isRestDay = true;
            }
          }
          if (exam.schedule) {
            exam.schedule.forEach(item => {
              if (item.date === dateStr) {
                dayTasks.push({
                  subject: exam.subject,
                  amount: item.amount,
                  completedAmount: item.completedAmount,
                  completed: item.completed
                });
              }
            });
          }
        });
      }

      const timelineNode = document.createElement('div');
      timelineNode.className = `timeline-node ${isToday ? 'active-node' : ''}`;
      
      // Date Info block
      const dateInfo = document.createElement('div');
      dateInfo.className = 'timeline-date-info';
      const dayNames = ['일', '월', '화', '수', '목', '금', '토'];
      dateInfo.innerHTML = `
        <span class="timeline-day-num">${dateObj.getDate()}</span>
        <span class="timeline-day-name">${dayNames[dateObj.getDay()]}요일</span>
      `;

      // Content block
      const content = document.createElement('div');
      content.className = 'timeline-content glass-card';

      if (isToday) {
        const todayBadge = document.createElement('span');
        todayBadge.className = 'badge badge-today';
        todayBadge.innerText = '오늘';
        content.appendChild(todayBadge);
      }

      if (examNames.length > 0) {
        examNames.forEach(name => {
          const badge = document.createElement('div');
          badge.className = 'badge badge-danger';
          badge.innerText = `🔥 ${name} 시험 당일!`;
          content.appendChild(badge);
        });
      }

      if (isRestDay) {
        const badge = document.createElement('div');
        badge.className = 'badge badge-info';
        badge.innerText = '☕ 휴식일';
        content.appendChild(badge);
      } else if (dayTasks.length > 0) {
        const tasksList = document.createElement('ul');
        tasksList.className = 'timeline-task-list';
        dayTasks.forEach(task => {
          const item = document.createElement('li');
          item.className = task.completed ? 'completed' : '';
          item.innerHTML = `
            <span class="task-status-icon"><i class="${task.completed ? 'lucide-check-circle' : 'lucide-circle'}"></i></span>
            <span class="task-desc">${task.subject}: <strong>${task.amount}</strong> 공부하기</span>
          `;
          tasksList.appendChild(item);
        });
        content.appendChild(tasksList);
      } else {
        const noTaskMsg = document.createElement('p');
        noTaskMsg.className = 'no-tasks-msg';
        noTaskMsg.innerText = '예정된 학습 일정이 없습니다.';
        content.appendChild(noTaskMsg);
      }

      timelineNode.appendChild(dateInfo);
      timelineNode.appendChild(content);
      
      // Click handler
      timelineNode.onclick = () => {
        if (this.onDayClick) this.onDayClick(dateStr);
      };

      timelineWrapper.appendChild(timelineNode);
    });

    container.appendChild(timelineWrapper);

    // Initialize Lucide icons if available
    if (window.lucide) {
      window.lucide.createIcons();
    }
  }
};
