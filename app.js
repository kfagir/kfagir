// ============================================
// HabitFlow - ADHD-Friendly Habit Tracker
// All data stored in localStorage
// ============================================

(function () {
  'use strict';

  // --- Constants ---
  const STORAGE_KEY = 'habitflow_data';
  const THEME_KEY = 'habitflow_theme';
  const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  const MOTIVATIONS = [
    "You don't have to be perfect. You just have to show up.",
    "Done is better than perfect. Check off one thing today.",
    "Your brain works differently - that's a superpower, not a flaw.",
    "Streaks are cool, but starting again is brave.",
    "1 minute counts. Seriously. Just do 1 minute.",
    "You're not lazy. You're fighting an invisible battle every day.",
    "Small steps still move you forward.",
    "If you can only do one habit today, that's still a win.",
    "Progress isn't linear. Bad days don't erase good ones.",
    "The fact that you're here means you care. That matters.",
    "Forgive yesterday. Focus on right now.",
    "You don't need motivation. You need a system - and you're building one.",
    "Every check mark is proof that you can do hard things.",
    "Your ADHD brain craves novelty - treat each day as a fresh start.",
    "Consistency isn't about never missing. It's about never quitting.",
  ];

  const STREAK_REWARDS = [
    { at: 3, emoji: '🌱', title: 'Sprouting!', msg: '3-day streak! A new habit is forming.' },
    { at: 7, emoji: '🔥', title: 'On Fire!', msg: '7 days! Your brain is building new pathways.' },
    { at: 14, emoji: '⭐', title: 'Superstar!', msg: '2 weeks strong! This is becoming automatic.' },
    { at: 21, emoji: '🏆', title: 'Habit Formed!', msg: '21 days! Science says this is a real habit now.' },
    { at: 30, emoji: '💎', title: 'Diamond!', msg: '30 days! You are unstoppable.' },
    { at: 50, emoji: '🚀', title: 'Legendary!', msg: '50 days! You\'ve proven you can do anything.' },
    { at: 100, emoji: '👑', title: 'Centurion!', msg: '100 DAYS! You are an absolute legend.' },
  ];

  const NUDGE_MESSAGES = [
    "Just do it for 1 minute?",
    "Can you do the tiniest version?",
    "What if you just start?",
    "2 minutes. That's it.",
    "Your future self will thank you.",
    "Just the first step?",
  ];

  // --- State ---
  let state = {
    habits: [],
    completions: {}, // { "YYYY-MM-DD": { habitId: true } }
    currentFilter: 'all',
  };

  // --- Helpers ---
  function todayStr() {
    return new Date().toISOString().split('T')[0];
  }

  function generateId() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  function getWeekDates() {
    const today = new Date();
    const dayOfWeek = today.getDay();
    const dates = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(today);
      d.setDate(today.getDate() - dayOfWeek + i);
      dates.push(d.toISOString().split('T')[0]);
    }
    return dates;
  }

  function isHabitScheduledToday(habit) {
    const day = new Date().getDay(); // 0=Sun
    switch (habit.frequency) {
      case 'daily': return true;
      case 'weekdays': return day >= 1 && day <= 5;
      case 'weekends': return day === 0 || day === 6;
      case '3x-week': return day === 1 || day === 3 || day === 5; // Mon, Wed, Fri
      default: return true;
    }
  }

  function isHabitScheduledOnDate(habit, dateStr) {
    const d = new Date(dateStr + 'T12:00:00');
    const day = d.getDay();
    switch (habit.frequency) {
      case 'daily': return true;
      case 'weekdays': return day >= 1 && day <= 5;
      case 'weekends': return day === 0 || day === 6;
      case '3x-week': return day === 1 || day === 3 || day === 5;
      default: return true;
    }
  }

  function getStreak(habitId) {
    let streak = 0;
    const d = new Date();
    // Check today first
    const todayKey = todayStr();
    const todayDone = state.completions[todayKey] && state.completions[todayKey][habitId];
    const habit = state.habits.find(h => h.id === habitId);
    if (!habit) return 0;

    if (!todayDone) {
      // If not done today, check from yesterday
      d.setDate(d.getDate() - 1);
    }

    for (let i = 0; i < 365; i++) {
      const key = d.toISOString().split('T')[0];
      if (isHabitScheduledOnDate(habit, key)) {
        if (state.completions[key] && state.completions[key][habitId]) {
          streak++;
        } else {
          break;
        }
      }
      d.setDate(d.getDate() - 1);
    }
    return streak;
  }

  function getBestStreak(habitId) {
    const habit = state.habits.find(h => h.id === habitId);
    if (!habit) return 0;
    let best = 0;
    let current = 0;
    const d = new Date();
    d.setDate(d.getDate()); // start from today
    for (let i = 0; i < 365; i++) {
      const key = d.toISOString().split('T')[0];
      if (isHabitScheduledOnDate(habit, key)) {
        if (state.completions[key] && state.completions[key][habitId]) {
          current++;
          best = Math.max(best, current);
        } else {
          current = 0;
        }
      }
      d.setDate(d.getDate() - 1);
    }
    return best;
  }

  function getTotalCompletions() {
    let total = 0;
    for (const day of Object.values(state.completions)) {
      total += Object.keys(day).length;
    }
    return total;
  }

  function getOverallBestStreak() {
    let best = 0;
    for (const habit of state.habits) {
      best = Math.max(best, getBestStreak(habit.id));
    }
    return best;
  }

  // --- Storage ---
  function save() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }

  function load() {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        state.habits = parsed.habits || [];
        state.completions = parsed.completions || {};
      } catch (e) {
        console.error('Failed to parse saved data', e);
      }
    }
  }

  // --- Theme ---
  function initTheme() {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved) {
      document.documentElement.setAttribute('data-theme', saved);
    } else if (window.matchMedia('(prefers-color-scheme: dark)').matches) {
      document.documentElement.setAttribute('data-theme', 'dark');
    }
  }

  function toggleTheme() {
    const current = document.documentElement.getAttribute('data-theme');
    const next = current === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    localStorage.setItem(THEME_KEY, next);
  }

  // --- Confetti ---
  function launchConfetti() {
    const canvas = document.getElementById('confetti-canvas');
    const ctx = canvas.getContext('2d');
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;

    const particles = [];
    const colors = ['#6c5ce7', '#00b894', '#fdcb6e', '#e17055', '#a29bfe', '#55efc4', '#fab1a0'];

    for (let i = 0; i < 80; i++) {
      particles.push({
        x: canvas.width / 2 + (Math.random() - 0.5) * 200,
        y: canvas.height / 2,
        vx: (Math.random() - 0.5) * 16,
        vy: (Math.random() - 1) * 18 - 4,
        color: colors[Math.floor(Math.random() * colors.length)],
        size: Math.random() * 8 + 4,
        rotation: Math.random() * 360,
        rotSpeed: (Math.random() - 0.5) * 12,
        life: 1,
      });
    }

    let frame = 0;
    function animate() {
      frame++;
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.4; // gravity
        p.rotation += p.rotSpeed;
        p.life -= 0.012;

        if (p.life <= 0) continue;

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate((p.rotation * Math.PI) / 180);
        ctx.fillStyle = p.color;
        ctx.globalAlpha = p.life;
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.6);
        ctx.restore();
      }

      if (frame < 90) {
        requestAnimationFrame(animate);
      } else {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
    }
    animate();
  }

  // --- Reward Popup ---
  function showReward(reward) {
    const existing = document.querySelector('.reward-popup');
    if (existing) existing.remove();

    const div = document.createElement('div');
    div.className = 'reward-popup';
    div.innerHTML = `
      <div class="reward-emoji">${reward.emoji}</div>
      <h3>${reward.title}</h3>
      <p>${reward.msg}</p>
    `;
    document.body.appendChild(div);
    launchConfetti();

    setTimeout(() => {
      div.style.transition = 'opacity 0.5s, transform 0.5s';
      div.style.opacity = '0';
      div.style.transform = 'translate(-50%, -50%) scale(0.8)';
      setTimeout(() => div.remove(), 500);
    }, 2800);
  }

  // --- Render ---
  function renderHabits() {
    const list = document.getElementById('habit-list');
    const emptyState = document.getElementById('empty-state');
    const today = todayStr();

    const todayHabits = state.habits.filter(h => {
      if (!isHabitScheduledToday(h)) return false;
      if (state.currentFilter === 'build') return h.type === 'build';
      if (state.currentFilter === 'break') return h.type === 'break';
      return true;
    });

    if (state.habits.length === 0) {
      list.innerHTML = '';
      emptyState.classList.remove('hidden');
      return;
    }

    emptyState.classList.add('hidden');

    if (todayHabits.length === 0) {
      list.innerHTML = '<p style="text-align:center;color:var(--text-muted);padding:24px;">No habits scheduled for today with this filter.</p>';
      return;
    }

    list.innerHTML = todayHabits.map(habit => {
      const isDone = state.completions[today] && state.completions[today][habit.id];
      const streak = getStreak(habit.id);
      const streakClass = streak >= 7 ? 'high' : '';
      const nudgeMsg = NUDGE_MESSAGES[Math.floor(Math.random() * NUDGE_MESSAGES.length)];
      const showNudge = !isDone && habit.isMicro;

      return `
        <div class="habit-card ${isDone ? 'completed' : ''} ${habit.type}-habit" data-id="${habit.id}">
          <div class="habit-check" data-action="toggle" data-id="${habit.id}">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="3"><polyline points="20 6 9 17 4 12"/></svg>
          </div>
          <div class="habit-info">
            <div class="habit-name">${escapeHtml(habit.name)}</div>
            <div class="habit-meta">
              <span class="habit-tag tag-${habit.type}">${habit.type === 'build' ? '+ Build' : '- Break'}</span>
              ${habit.isMicro ? '<span class="habit-tag tag-micro">Micro</span>' : ''}
              ${streak > 0 ? `<span class="habit-streak"><span class="streak-fire">🔥</span> <span class="streak-count ${streakClass}">${streak} day${streak !== 1 ? 's' : ''}</span></span>` : ''}
            </div>
          </div>
          <div class="habit-actions">
            <button class="habit-action-btn" data-action="delete" data-id="${habit.id}" title="Delete habit">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
            </button>
          </div>
          ${showNudge ? `
            <div class="nudge-bar">
              <span>${nudgeMsg}</span>
              <button data-action="toggle" data-id="${habit.id}">Do it!</button>
            </div>
          ` : ''}
        </div>
      `;
    }).join('');
  }

  function renderStats() {
    const today = todayStr();
    const todayHabits = state.habits.filter(h => isHabitScheduledToday(h));
    const completedToday = todayHabits.filter(h =>
      state.completions[today] && state.completions[today][h.id]
    ).length;
    const percent = todayHabits.length > 0 ? Math.round((completedToday / todayHabits.length) * 100) : 0;

    document.getElementById('stat-today').textContent = completedToday;
    document.getElementById('stat-streak').textContent = getOverallBestStreak();
    document.getElementById('stat-total').textContent = getTotalCompletions();
    document.getElementById('stat-percent').textContent = percent + '%';
    document.getElementById('progress-fill').style.width = percent + '%';
  }

  function renderWeekly() {
    const grid = document.getElementById('weekly-grid');
    const weekDates = getWeekDates();
    const today = todayStr();

    if (state.habits.length === 0) {
      grid.innerHTML = '';
      return;
    }

    let html = `<div class="weekly-row">
      <div class="weekly-habit-name"></div>
      ${weekDates.map(d => `<div class="weekly-day-header">${DAY_NAMES[new Date(d + 'T12:00:00').getDay()]}</div>`).join('')}
    </div>`;

    for (const habit of state.habits) {
      html += `<div class="weekly-row">
        <div class="weekly-habit-name" title="${escapeHtml(habit.name)}">${escapeHtml(habit.name)}</div>
        ${weekDates.map(d => {
          const isDone = state.completions[d] && state.completions[d][habit.id];
          const isToday = d === today;
          const isFuture = d > today;
          const scheduled = isHabitScheduledOnDate(habit, d);
          let cls = 'weekly-cell';
          if (isDone) cls += ' done';
          if (isToday) cls += ' today';
          if (isFuture) cls += ' future';
          if (!scheduled) cls += ' future'; // dim unscheduled days
          return `<div class="${cls}"></div>`;
        }).join('')}
      </div>`;
    }

    grid.innerHTML = html;
  }

  function renderAll() {
    renderHabits();
    renderStats();
    renderWeekly();
  }

  // --- Actions ---
  function toggleHabit(habitId) {
    const today = todayStr();
    if (!state.completions[today]) state.completions[today] = {};

    const wasDone = state.completions[today][habitId];

    if (wasDone) {
      delete state.completions[today][habitId];
    } else {
      state.completions[today][habitId] = true;

      // Check for streak rewards
      const streak = getStreak(habitId);
      const reward = STREAK_REWARDS.find(r => r.at === streak);
      if (reward) {
        setTimeout(() => showReward(reward), 300);
      }

      // Check for all-done celebration
      const todayHabits = state.habits.filter(h => isHabitScheduledToday(h));
      const allDone = todayHabits.every(h => state.completions[today] && state.completions[today][h.id]);
      if (allDone && todayHabits.length > 1) {
        setTimeout(() => {
          launchConfetti();
          showReward({ emoji: '🎉', title: 'All Done!', msg: 'You crushed every habit today. Incredible!' });
        }, 400);
      }

      // Animate the card
      const card = document.querySelector(`.habit-card[data-id="${habitId}"]`);
      if (card) {
        card.classList.add('just-completed');
        setTimeout(() => card.classList.remove('just-completed'), 600);
      }
    }

    save();
    renderAll();
  }

  function addHabit(name, type, frequency, isMicro) {
    const habit = {
      id: generateId(),
      name: name.trim(),
      type,
      frequency,
      isMicro,
      createdAt: todayStr(),
    };
    state.habits.push(habit);
    save();
    renderAll();
  }

  function deleteHabit(habitId) {
    if (!confirm('Delete this habit? Your streak history will be lost.')) return;
    state.habits = state.habits.filter(h => h.id !== habitId);
    // Clean up completions
    for (const day of Object.keys(state.completions)) {
      delete state.completions[day][habitId];
      if (Object.keys(state.completions[day]).length === 0) {
        delete state.completions[day];
      }
    }
    save();
    renderAll();
  }

  // --- Escape HTML ---
  function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }

  // --- Event Listeners ---
  function initEvents() {
    // Theme toggle
    document.getElementById('theme-toggle').addEventListener('click', toggleTheme);

    // Focus mode
    document.getElementById('focus-mode-btn').addEventListener('click', function () {
      document.body.classList.toggle('focus-mode');
      this.classList.toggle('active');
    });

    // Motivation dismiss
    document.getElementById('dismiss-motivation').addEventListener('click', function () {
      document.getElementById('motivation-banner').classList.add('hidden');
    });

    // Filter tabs
    document.querySelectorAll('.filter-tab').forEach(tab => {
      tab.addEventListener('click', function () {
        document.querySelectorAll('.filter-tab').forEach(t => t.classList.remove('active'));
        this.classList.add('active');
        state.currentFilter = this.dataset.filter;
        renderHabits();
      });
    });

    // Add habit toggle
    document.getElementById('add-habit-toggle').addEventListener('click', function () {
      this.classList.add('hidden');
      document.getElementById('add-habit-form').classList.remove('hidden');
      document.getElementById('habit-name').focus();
    });

    document.getElementById('cancel-add').addEventListener('click', function () {
      document.getElementById('add-habit-form').classList.add('hidden');
      document.getElementById('add-habit-toggle').classList.remove('hidden');
      document.getElementById('add-habit-form').reset();
      // Reset type buttons
      document.querySelectorAll('.type-btn').forEach(b => b.classList.remove('active'));
      document.querySelector('.type-btn[data-type="build"]').classList.add('active');
    });

    // Type selector buttons
    document.querySelectorAll('.type-btn').forEach(btn => {
      btn.addEventListener('click', function () {
        document.querySelectorAll('.type-btn').forEach(b => b.classList.remove('active'));
        this.classList.add('active');
      });
    });

    // Submit habit form
    document.getElementById('add-habit-form').addEventListener('submit', function (e) {
      e.preventDefault();
      const name = document.getElementById('habit-name').value.trim();
      if (!name) return;

      const type = document.querySelector('.type-btn.active').dataset.type;
      const frequency = document.getElementById('habit-frequency').value;
      const isMicro = document.getElementById('habit-micro').checked;

      addHabit(name, type, frequency, isMicro);

      // Reset form
      this.reset();
      document.querySelectorAll('.type-btn').forEach(b => b.classList.remove('active'));
      document.querySelector('.type-btn[data-type="build"]').classList.add('active');
      document.getElementById('add-habit-form').classList.add('hidden');
      document.getElementById('add-habit-toggle').classList.remove('hidden');
    });

    // Habit list click delegation
    document.getElementById('habit-list').addEventListener('click', function (e) {
      const target = e.target.closest('[data-action]');
      if (!target) {
        // Click on the card itself (not a specific action) - toggle it
        const card = e.target.closest('.habit-card');
        if (card) {
          toggleHabit(card.dataset.id);
        }
        return;
      }

      const action = target.dataset.action;
      const id = target.dataset.id;

      if (action === 'toggle') toggleHabit(id);
      if (action === 'delete') {
        e.stopPropagation();
        deleteHabit(id);
      }
    });

    // Micro-habit tooltip
    document.querySelectorAll('.micro-hint').forEach(el => {
      el.addEventListener('click', function (e) {
        e.preventDefault();
        e.stopPropagation();
        document.getElementById('micro-tooltip').classList.toggle('hidden');
      });
    });

    document.getElementById('close-tooltip').addEventListener('click', function () {
      document.getElementById('micro-tooltip').classList.add('hidden');
    });

    // Keyboard shortcut: Escape to close things
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        document.getElementById('micro-tooltip').classList.add('hidden');
        const form = document.getElementById('add-habit-form');
        if (!form.classList.contains('hidden')) {
          form.classList.add('hidden');
          document.getElementById('add-habit-toggle').classList.remove('hidden');
        }
      }
    });
  }

  // --- Motivation Banner ---
  function showMotivation() {
    const text = MOTIVATIONS[Math.floor(Math.random() * MOTIVATIONS.length)];
    document.getElementById('motivation-text').textContent = text;
  }

  // --- Init ---
  function init() {
    initTheme();
    load();
    showMotivation();
    initEvents();
    renderAll();
  }

  // Boot
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
