/**
 * Scheduler module for study planner.
 * Handles dates, scheduling algorithms, and rescheduling.
 */

const Scheduler = {
  /**
   * Generates a list of date strings (YYYY-MM-DD) between startDate and endDate (exclusive of endDate, since exam day is the end).
   * @param {string} startDateStr - YYYY-MM-DD
   * @param {string} endDateStr - YYYY-MM-DD
   * @returns {string[]} List of dates
   */
  getDatesBetween(startDateStr, endDateStr) {
    const dates = [];
    const start = new Date(startDateStr);
    const end = new Date(endDateStr);
    
    // Set hours to 0 to avoid timezone issues
    start.setHours(0, 0, 0, 0);
    end.setHours(0, 0, 0, 0);
    
    const current = new Date(start);
    while (current < end) {
      dates.push(current.toISOString().split('T')[0]);
      current.setDate(current.getDate() + 1);
    }
    
    return dates;
  },

  /**
   * Filters dates to exclude chosen dates.
   * @param {string[]} dates - List of YYYY-MM-DD strings
   * @param {string[]} excludeDates - List of YYYY-MM-DD strings to exclude
   * @returns {string[]} Filtered list of dates
   */
  filterStudyDates(dates, excludeDates = []) {
    const excludeSet = new Set(excludeDates);
    return dates.filter(date => !excludeSet.has(date));
  },

  /**
   * Generates study schedules.
   * @param {Object} params
   * @param {string} params.startDate - YYYY-MM-DD
   * @param {string} params.endDate - YYYY-MM-DD
   * @param {number} params.totalAmount - Total chapters/pages
   * @param {string[]} params.excludeDates - Dates to exclude
   * @param {'equal'|'weighted'} params.mode - Scheduling mode
   * @returns {Object[]} Array of { date, amount, completedAmount, completed }
   */
  generateSchedule({ startDate, endDate, totalAmount, excludeDates = [], mode = 'equal' }) {
    const rawDates = this.getDatesBetween(startDate, endDate);
    const studyDates = this.filterStudyDates(rawDates, excludeDates);
    const N = studyDates.length;

    if (N === 0) {
      return []; // No study days available
    }

    const schedule = [];
    const amounts = this.distributeAmount(totalAmount, N, mode);

    for (let i = 0; i < N; i++) {
      schedule.push({
        date: studyDates[i],
        amount: amounts[i],
        completedAmount: 0,
        completed: false
      });
    }

    return schedule;
  },

  /**
   * Distributes integer amounts across N days based on selected mode.
   * @param {number} totalAmount 
   * @param {number} N 
   * @param {'equal'|'weighted'} mode 
   * @returns {number[]} Array of allocated amounts
   */
  distributeAmount(totalAmount, N, mode) {
    if (N <= 0) return [];
    if (N === 1) return [totalAmount];

    const allocated = new Array(N).fill(0);

    if (mode === 'equal') {
      // Base allocation
      const base = Math.floor(totalAmount / N);
      const remainder = totalAmount % N;
      
      for (let i = 0; i < N; i++) {
        allocated[i] = base + (i < remainder ? 1 : 0);
      }
    } else {
      // Weighted mode: weight w_i goes from 1.0 (day 1) to 2.0 (day N)
      // w_i = 1 + (i / (N - 1)) for i in 0..N-1
      const weights = [];
      let totalWeight = 0;
      for (let i = 0; i < N; i++) {
        const w = 1 + (i / (N - 1));
        weights.push(w);
        totalWeight += w;
      }

      // Distribute using cumulative rounded targets to ensure exact sum matching totalAmount
      let cumulativeTarget = 0;
      let cumulativeAllocated = 0;

      for (let i = 0; i < N; i++) {
        const targetShare = totalAmount * (weights[i] / totalWeight);
        cumulativeTarget += targetShare;
        const currentTotalAllocated = Math.round(cumulativeTarget);
        allocated[i] = currentTotalAllocated - cumulativeAllocated;
        cumulativeAllocated = currentTotalAllocated;
      }
    }

    return allocated;
  },

  /**
   * Reschedules remaining study amounts.
   * Takes existing schedule, calculates uncompleted amounts from the past and today,
   * and redistributes them across today and future days.
   * @param {Object[]} currentSchedule - Array of schedule objects
   * @param {string} todayStr - YYYY-MM-DD (typically today's date)
   * @param {string} endDateStr - YYYY-MM-DD
   * @param {string[]} excludeDates - Excluded dates
   * @param {'equal'|'weighted'} mode - Scheduling mode
   * @returns {Object[]} Updated schedule
   */
  rescheduleRemaining(currentSchedule, todayStr, endDateStr, excludeDates = [], mode = 'equal') {
    // 1. Calculate how much has been completed vs what was planned up to yesterday
    let incompleteAmount = 0;
    const completedScheduleDays = [];
    const remainingDaysOriginal = [];

    currentSchedule.forEach(day => {
      if (day.date < todayStr) {
        // Past days: keep as is, but if there's unfinished amount, add it to incompleteAmount pool
        const unpaid = day.amount - day.completedAmount;
        if (unpaid > 0) {
          incompleteAmount += unpaid;
        }
        completedScheduleDays.push({ ...day });
      } else {
        // Today and future days: we will rebuild these days
        remainingDaysOriginal.push(day);
      }
    });

    // 2. Sum up total remaining amount we need to schedule.
    let remainingAmountToSchedule = incompleteAmount;
    remainingDaysOriginal.forEach(day => {
      remainingAmountToSchedule += day.amount;
      remainingAmountToSchedule -= day.completedAmount;
    });

    if (remainingAmountToSchedule <= 0) {
      return currentSchedule;
    }

    // 3. Find study dates from todayStr to the day before exam date
    const rawDates = this.getDatesBetween(todayStr, endDateStr);
    const studyDates = this.filterStudyDates(rawDates, excludeDates);
    const N = studyDates.length;

    if (N === 0) {
      // No study days left! We must put all remaining amount on today if today exists in the schedule.
      const todaySchedule = currentSchedule.find(d => d.date === todayStr);
      if (todaySchedule) {
        todaySchedule.amount = todaySchedule.completedAmount + remainingAmountToSchedule;
      }
      return currentSchedule;
    }

    // 4. Distribute remaining amount over N days
    const newAllocations = this.distributeAmount(remainingAmountToSchedule, N, mode);

    // 5. Build new schedule for today & future
    const newScheduleDays = [];
    for (let i = 0; i < N; i++) {
      const date = studyDates[i];
      const originalDay = remainingDaysOriginal.find(d => d.date === date);
      const completedAmount = originalDay ? originalDay.completedAmount : 0;
      const completed = originalDay ? originalDay.completed : false;

      newScheduleDays.push({
        date,
        amount: newAllocations[i] + completedAmount,
        completedAmount,
        completed
      });
    }

    // Combine past and newly scheduled days, sort by date
    const combined = [...completedScheduleDays, ...newScheduleDays];
    combined.sort((a, b) => a.date.localeCompare(b.date));

    return combined;
  }
};
