/**
 * Notification module for study planner.
 * Uses Web Notifications API to alert users at designated times.
 */

const StudyNotification = {
  isEnabled: false,
  reminderTime: null, // "HH:MM"
  checkIntervalId: null,
  lastNotifiedDate: null, // YYYY-MM-DD to prevent multiple notifications in the same minute/day

  /**
   * Initializes notification system and requests browser permissions if enabled.
   */
  async init(savedTime = null) {
    this.reminderTime = savedTime;
    
    // Load last notified date from localStorage
    this.lastNotifiedDate = localStorage.getItem('study_planner_last_notified');

    if (this.reminderTime) {
      this.startChecking();
    }
  },

  /**
   * Request browser notification permission.
   * @returns {Promise<boolean>} Granted or not
   */
  async requestPermission() {
    if (!('Notification' in window)) {
      alert('이 브라우저는 웹 알림을 지원하지 않습니다.');
      return false;
    }

    if (Notification.permission === 'granted') {
      this.isEnabled = true;
      return true;
    }

    if (Notification.permission !== 'denied') {
      const permission = await Notification.requestPermission();
      if (permission === 'granted') {
        this.isEnabled = true;
        return true;
      }
    }

    return false;
  },

  /**
   * Sets or updates the reminder time and saves it.
   * @param {string} timeStr - "HH:MM" format
   */
  setReminderTime(timeStr) {
    this.reminderTime = timeStr;
    this.startChecking();
  },

  /**
   * Starts a interval timer to check the time every 30 seconds.
   */
  startChecking() {
    if (this.checkIntervalId) {
      clearInterval(this.checkIntervalId);
    }

    this.checkIntervalId = setInterval(() => {
      this.checkAndNotify();
    }, 30000); // Check every 30 seconds
  },

  /**
   * Core checker that triggers notification if time matches.
   */
  checkAndNotify() {
    if (!this.reminderTime) return;
    
    const now = new Date();
    const currentHour = String(now.getHours()).padStart(2, '0');
    const currentMinute = String(now.getMinutes()).padStart(2, '0');
    const currentTimeStr = `${currentHour}:${currentMinute}`;

    if (currentTimeStr === this.reminderTime) {
      const todayStr = now.toISOString().split('T')[0];
      if (this.lastNotifiedDate !== todayStr) {
        this.triggerNotification();
        this.lastNotifiedDate = todayStr;
        localStorage.setItem('study_planner_last_notified', todayStr);
      }
    }
  },

  /**
   * Instantly fire a test/demo notification.
   */
  triggerTestNotification() {
    this.requestPermission().then(granted => {
      if (granted) {
        new Notification('나만의 맞춤형 학습 플래너', {
          body: '🔔 알림이 정상적으로 설정되었습니다! 열공하세요!',
          icon: 'https://cdn-icons-png.flaticon.com/512/3254/3254932.png',
          requireInteraction: true
        });
      } else {
        alert('알림 권한이 거부되어 있습니다. 브라우저 설정에서 권한을 허용해 주세요.');
      }
    });
  },

  /**
   * Fire the daily study reminder notification.
   */
  triggerNotification() {
    if (Notification.permission === 'granted') {
      new Notification('오늘의 공부 시작 시간! ✍️', {
        body: '📝 계획된 일정이 기다리고 있습니다. 대시보드에서 체크해 보세요!',
        icon: 'https://cdn-icons-png.flaticon.com/512/3254/3254932.png',
        requireInteraction: true
      });
    }
  }
};
