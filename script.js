// =================================================
// ATTENDANCE PLANNER — STRICT TWO-LAYER ARCHITECTURE
// =================================================

const STORE_KEY = 'attendance_planner_v4';

/* -------------------------------
   AUTHORITATIVE STATE
-------------------------------- */
let state = {
  timetable: [],            // weekly, immutable after setup
  subjects: {},             // date-wise attendance only
  requiredPercentage: 75,   // global
  activeSubject: null,
  activeMode: 'lecture'     // lecture | lab
};

/* -------------------------------
   PERSISTENCE
-------------------------------- */
const Data = {
  save() {
    localStorage.setItem(STORE_KEY, JSON.stringify(state));
  },
  load() {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) state = JSON.parse(raw);
  },
  export() {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'attendance_backup.json';
    a.click();
  },
  import() {
    document.getElementById('importFile').click();
  }
};

document.getElementById('importFile').onchange = e => {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = ev => {
    const imported = JSON.parse(ev.target.result);
    state = imported;
    Data.save();
    UI.showOverview();
  };
  reader.readAsText(file);
};

/* -------------------------------
   DATE UTILITIES
-------------------------------- */
const Dates = {
  today() {
    return new Date().toISOString().slice(0, 10);
  }
};

/* -------------------------------
   LOCKED CALCULATION LOGIC
-------------------------------- */
const Calc = {
  stats(attendance) {
    let present = 0, absent = 0;
    Object.values(attendance).forEach(v => {
      if (v === 'present') present++;
      if (v === 'absent') absent++;
    });

    const conducted = present + absent;
    if (conducted === 0) {
      return { conducted:0, attended:0, percentage:0, buffer:0, status:'none' };
    }

    const attended = present;
    const percentage = (attended / conducted) * 100;
    const requiredMin = Math.ceil((state.requiredPercentage / 100) * conducted);
    const buffer = attended - requiredMin;

    let status = 'red';
    if (percentage >= state.requiredPercentage + 5) status = 'green';
    else if (percentage >= state.requiredPercentage) status = 'yellow';

    return { conducted, attended, percentage, buffer, status };
  }
};

/* -------------------------------
   UI CONTROLLER (NO LOGIC)
-------------------------------- */
const UI = {
  toggleSidebar() {
    document.getElementById('sidebar').classList.toggle('hidden');
  },

  showOverview() {
    const root = document.getElementById('screen');
    root.innerHTML = '';

    Object.entries(state.subjects).forEach(([key, subj]) => {
      const l = Calc.stats(subj.lecture);
      const lab = Calc.stats(subj.lab);

      let overall = 'green';
      if (l.status === 'red' || lab.status === 'red') overall = 'red';
      else if (l.status === 'yellow' || lab.status === 'yellow') overall = 'yellow';

      const card = document.createElement('div');
      card.className = 'card clickable';
      card.onclick = () => UI.showDetail(key);

      card.innerHTML = `
        <h3>${subj.name}</h3>
        <p>Lecture: ${l.conducted ? l.percentage.toFixed(1)+'%' : '—'}</p>
        <p>Lab: ${lab.conducted ? lab.percentage.toFixed(1)+'%' : '—'}</p>
        <p><span class="status-dot ${overall}"></span> ${overall.toUpperCase()}</p>
      `;

      root.appendChild(card);
    });
  },

  showDetail(key) {
    state.activeSubject = key;
    Data.save();

    const subj = state.subjects[key];
    const root = document.getElementById('screen');
    root.innerHTML = '';

    ['lecture','lab'].forEach(mode => {
      const s = Calc.stats(subj[mode]);

      const card = document.createElement('div');
      card.className = 'card';

      card.innerHTML = `
        <h3>${subj.name} — ${mode.toUpperCase()}</h3>
        <p>${s.conducted ? s.percentage.toFixed(1)+'%' : 'No classes yet'}</p>
        <p>Buffer: ${s.buffer}</p>
        <button class="action" onclick="Actions.mark('${mode}','present')">Present</button>
        <button class="action" onclick="Actions.mark('${mode}','absent')">Absent</button>
        <button class="action" onclick="Actions.cancel('${mode}')">Cancel</button>
      `;

      root.appendChild(card);
    });
  },

  openActiveSubject() {
    if (state.activeSubject) this.showDetail(state.activeSubject);
  },

  openTimetable() {
    const root = document.getElementById('screen');
    root.innerHTML = '<h2>Weekly Timetable (Read-only)</h2>';

    state.timetable.forEach(t => {
      const div = document.createElement('div');
      div.className = 'card';
      div.innerHTML = `
        <h3>${t.name}</h3>
        <p>Lectures/week: ${t.lecture}</p>
        <p>Labs/week: ${t.lab}</p>
        <p class="muted">Defines opportunities, not attendance.</p>
      `;
      root.appendChild(div);
    });
  },

  openSettings() {
    const root = document.getElementById('screen');
    root.innerHTML = `
      <div class="card">
        <h3>Required attendance</h3>
        <input type="range" min="60" max="90" value="${state.requiredPercentage}"
          oninput="Actions.setRequirement(this.value)" />
        <p>${state.requiredPercentage}%</p>
      </div>
    `;
  }
};

/* -------------------------------
   ACTIONS (STATE MUTATION ONLY)
-------------------------------- */
const Actions = {
  mark(mode, value) {
    const subj = state.subjects[state.activeSubject];
    subj[mode][Dates.today()] = value;
    Data.save();
    UI.showDetail(state.activeSubject);
  },
  cancel(mode) {
    const subj = state.subjects[state.activeSubject];
    delete subj[mode][Dates.today()];
    Data.save();
    UI.showDetail(state.activeSubject);
  },
  setRequirement(val) {
    state.requiredPercentage = parseInt(val);
    Data.save();
    UI.openSettings();
  }
};

/* -------------------------------
   INITIALIZATION
-------------------------------- */
(function init() {
  Data.load();

  if (!Object.keys(state.subjects).length) {
    // First-time seed with immutable timetable
    state.timetable = [
      { key:'math', name:'Mathematics', lecture:3, lab:1 }
    ];
    state.subjects = {
      math: { name:'Mathematics', lecture:{}, lab:{} }
    };
    Data.save();
  }

  UI.showOverview();
})();