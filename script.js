/* ===========================
   StudyFlow — script.js
   =========================== */

// --- DATA ---
// Load subjects from localStorage (stays after page refresh)
let subjects = JSON.parse(localStorage.getItem('subjects') || '[]');
let editId = null;  // which subject is being edited

// Run on page load
window.onload = function () {
  // Set minimum date to tomorrow
  let tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  let minDate = tomorrow.toISOString().split('T')[0];
  document.getElementById('examDate').min = minDate;
  document.getElementById('editDate').min = minDate;

  renderAll();
};


// --- DARK MODE ---
// Remember preference across sessions
if (localStorage.getItem('dark') === 'true') document.body.classList.add('dark');

function toggleDark() {
  document.body.classList.toggle('dark');
  let isDark = document.body.classList.contains('dark');
  document.getElementById('darkBtn').textContent = isDark ? '☀️' : '🌙';
  localStorage.setItem('dark', isDark);
}


// --- HELPERS ---

// How many days until a date?
function daysLeft(dateStr) {
  let today = new Date();
  today.setHours(0, 0, 0, 0);
  let exam = new Date(dateStr);
  return Math.ceil((exam - today) / 86400000); // 86400000ms = 1 day
}

// Format date nicely: "15 Aug 2025"
function niceDate(dateStr) {
  return new Date(dateStr + 'T00:00:00').toLocaleDateString('en-IN', {
    day: '2-digit', month: 'short', year: 'numeric'
  });
}

// Convert numbers to words
function diffWord(v) { return v == 1 ? 'Easy' : v == 2 ? 'Medium' : 'Hard'; }
function prepWord(v) { return v == 1 ? 'High' : v == 2 ? 'Medium' : 'Low'; }

// Priority formula: higher score = study this first
// Hard + Low prep + close exam date = highest priority
function score(sub) {
  let days = Math.max(daysLeft(sub.examDate), 0.5);
  return (sub.difficulty * 2) + (sub.prep * 2) + (10 / days);
}

// Save to localStorage
function save() {
  localStorage.setItem('subjects', JSON.stringify(subjects));
}

// Show a small popup message at the bottom
function toast(msg) {
  let t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.remove('hidden');
  t.classList.add('show');
  setTimeout(function () {
    t.classList.remove('show');
    setTimeout(function () { t.classList.add('hidden'); }, 300);
  }, 2500);
}


// --- RENDER EVERYTHING ---
function renderAll() {
  renderSubjects();
  updateStats();
  updateSidePanels();
}

// Draw all subject cards
function renderSubjects() {
  let grid  = document.getElementById('subjectsGrid');
  let empty = document.getElementById('emptyState');

  // Remove old cards
  grid.querySelectorAll('.subject-card').forEach(function (c) { c.remove(); });

  if (subjects.length === 0) {
    empty.classList.remove('hidden');
    return;
  }

  empty.classList.add('hidden');

  subjects.forEach(function (sub) {
    let days   = daysLeft(sub.examDate);
    let dClass = ['', 'easy', 'medium', 'hard'][sub.difficulty];
    let dLabel = diffWord(sub.difficulty);
    let pLabel = prepWord(sub.prep);

    // Days left text
    let daysText = days <= 0 ? '⚠️ Exam passed'
                 : days === 1 ? '🔴 Tomorrow!'
                 : days + ' days left';

    // Build the card element
    let card = document.createElement('div');
    card.className = 'subject-card diff-' + dClass;
    card.dataset.id = sub.id;

    card.innerHTML =
      '<div class="sc-top">' +
        '<div class="sc-name">' + sub.name + '</div>' +
        '<div style="display:flex;gap:4px">' +
          '<button class="sc-btn sc-edit" onclick="openEdit(\'' + sub.id + '\')">✏️</button>' +
          '<button class="sc-btn sc-del"  onclick="deleteSubject(\'' + sub.id + '\')">🗑️</button>' +
        '</div>' +
      '</div>' +
      '<div class="badges">' +
        '<span class="badge b-' + dClass + '">' + dLabel + '</span>' +
        '<span class="badge b-prep">Prep: ' + pLabel + '</span>' +
      '</div>' +
      '<div class="sc-info">' +
        '📅 ' + niceDate(sub.examDate) + '<br>' +
        '⏳ ' + daysText +
      '</div>';

    grid.appendChild(card);
  });
}

// Update the subject count pill in the header
function updateStats() {
  document.getElementById('totalSubjects').textContent = subjects.length + ' subjects';
}

// Update Today's Focus and Nearest Exam cards
function updateSidePanels() {
  // --- Nearest Exam ---
  let examText = document.getElementById('examText');
  let examName = document.getElementById('examName');
  let examDays = document.getElementById('examDays');

  // --- Today's Focus ---
  let focusText = document.getElementById('focusText');
  let focusName = document.getElementById('focusName');
  let focusMeta = document.getElementById('focusMeta');

  if (subjects.length === 0) {
    // Show default empty text
    examText.classList.remove('hidden');
    examName.classList.add('hidden');
    examDays.classList.add('hidden');
    focusText.classList.remove('hidden');
    focusName.classList.add('hidden');
    focusMeta.classList.add('hidden');
    return;
  }

  // Nearest exam = subject with fewest days left
  let nearest = [...subjects].sort(function (a, b) {
    return daysLeft(a.examDate) - daysLeft(b.examDate);
  })[0];

  examText.classList.add('hidden');
  examName.classList.remove('hidden');
  examDays.classList.remove('hidden');
  examName.textContent = nearest.name;
  let d = daysLeft(nearest.examDate);
  examDays.textContent = d <= 0 ? 'Exam passed' : niceDate(nearest.examDate) + ' · ' + d + ' days away';

  // Today's focus = subject with highest priority score
  let top = [...subjects].sort(function (a, b) { return score(b) - score(a); })[0];

  focusText.classList.add('hidden');
  focusName.classList.remove('hidden');
  focusMeta.classList.remove('hidden');
  focusName.textContent = top.name;
  focusMeta.textContent = diffWord(top.difficulty) + ' · Prep: ' + prepWord(top.prep) + ' · ' + daysLeft(top.examDate) + ' days left';
}


// --- ADD SUBJECT ---
function addSubject() {
  let name = document.getElementById('subjectName').value.trim();
  let diff = document.getElementById('difficulty').value;
  let prep = document.getElementById('prepLevel').value;
  let date = document.getElementById('examDate').value;

  // Validate each field
  let ok = true;

  function err(id, msg) {
    let el = document.getElementById(id);
    el.textContent = msg;
    if (msg) {
      ok = false;
      setTimeout(function () { el.textContent = ''; }, 2500);
    }
  }

  err('errName', name ? '' : 'Subject name required.');
  err('errDiff', diff ? '' : 'Select difficulty.');
  err('errPrep', prep ? '' : 'Select preparation level.');
  err('errDate', !date ? 'Pick an exam date.' : daysLeft(date) <= 0 ? 'Date must be future.' : '');

  if (!ok) return;

  // Add new subject object to the array
  subjects.push({
    id: Date.now().toString(),   // simple unique id
    name: name,
    difficulty: parseInt(diff),
    prep: parseInt(prep),
    examDate: date
  });

  save();

  // Clear form
  document.getElementById('subjectName').value = '';
  document.getElementById('difficulty').value  = '';
  document.getElementById('prepLevel').value   = '';
  document.getElementById('examDate').value    = '';

  // Hide old plan (subjects changed)
  document.getElementById('planSection').classList.add('hidden');

  renderAll();
  toast('"' + name + '" added!');
}


// --- DELETE SUBJECT ---
function deleteSubject(id) {
  let card = document.querySelector('.subject-card[data-id="' + id + '"]');
  card.classList.add('removing');

  // Wait for the animation, then remove
  setTimeout(function () {
    subjects = subjects.filter(function (s) { return s.id !== id; });
    save();
    document.getElementById('planSection').classList.add('hidden');
    renderAll();
    toast('Subject removed.');
  }, 300);
}


// --- EDIT SUBJECT ---
function openEdit(id) {
  let sub = subjects.find(function (s) { return s.id === id; });
  editId = id;

  // Fill the edit form
  document.getElementById('editName').value = sub.name;
  document.getElementById('editDiff').value = sub.difficulty;
  document.getElementById('editPrep').value = sub.prep;
  document.getElementById('editDate').value = sub.examDate;

  document.getElementById('modal').classList.remove('hidden');
}

function closeModal() {
  document.getElementById('modal').classList.add('hidden');
  editId = null;
}

// Close modal when clicking the dark background
document.getElementById('modal').addEventListener('click', function (e) {
  if (e.target === this) closeModal();
});

function saveEdit() {
  let name = document.getElementById('editName').value.trim();
  let diff = document.getElementById('editDiff').value;
  let prep = document.getElementById('editPrep').value;
  let date = document.getElementById('editDate').value;

  if (!name || !diff || !prep || !date) { toast('Please fill all fields.'); return; }

  // Find and update the subject
  let idx = subjects.findIndex(function (s) { return s.id === editId; });
  subjects[idx] = { id: editId, name: name, difficulty: parseInt(diff), prep: parseInt(prep), examDate: date };

  save();
  closeModal();
  document.getElementById('planSection').classList.add('hidden');
  renderAll();
  toast('Subject updated!');
}


// --- GENERATE STUDY PLAN ---
function generatePlan() {
  if (subjects.length === 0) { toast('Add at least one subject first!'); return; }

  let planSection = document.getElementById('planSection');
  let planList    = document.getElementById('planList');

  planList.innerHTML = 'Calculating...';
  planSection.classList.remove('hidden');

  // Small delay for effect
  setTimeout(function () {
    planList.innerHTML = '';

    // Sort by score (highest first)
    let sorted   = [...subjects].sort(function (a, b) { return score(b) - score(a); });
    let maxScore = score(sorted[0]);

    sorted.forEach(function (sub, i) {
      let s    = score(sub);
      let days = Math.max(daysLeft(sub.examDate), 0.5);
      let pct  = Math.min((s / maxScore) * 100, 100); // bar width %

      // Urgency level
      let urgency, barClass, labelClass;
      if (s >= 10 || days <= 3) {
        urgency = '🔴 Urgent';   barClass = 'bar-red';    labelClass = 'u-red';
      } else if (s >= 6 || days <= 10) {
        urgency = '🟡 Moderate'; barClass = 'bar-yellow'; labelClass = 'u-yellow';
      } else {
        urgency = '🟢 Relaxed';  barClass = 'bar-green';  labelClass = 'u-green';
      }

      // Score breakdown for the tooltip
      let tip = '💡 Difficulty +' + (sub.difficulty * 2)
              + ' · Prep +' + (sub.prep * 2)
              + ' · Time pressure +' + (10 / days).toFixed(1)
              + ' = Score ' + s.toFixed(1);

      let card = document.createElement('div');
      card.className = 'plan-card';
      card.style.animationDelay = (i * 0.08) + 's';

      card.innerHTML =
        '<div class="rank">' + (i + 1) + '</div>' +
        '<div class="plan-info">' +
          '<div class="plan-name">' + sub.name + '</div>' +
          '<div class="plan-meta">' +
            '<span>Score: <strong>' + s.toFixed(1) + '</strong></span>' +
            '<span class="urgency ' + labelClass + '">' + urgency + '</span>' +
          '</div>' +
          '<div class="bar-track"><div class="bar ' + barClass + '" data-w="' + pct + '"></div></div>' +
          '<div class="plan-tip">' + tip + '</div>' +
        '</div>';

      planList.appendChild(card);
    });

    // Animate bars — use requestAnimationFrame so the browser
    // paints the 0-width bar first, THEN animates to real width
    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        document.querySelectorAll('.bar[data-w]').forEach(function (b) {
          b.style.width = b.dataset.w + '%';
        });
      });
    });

    // Scroll down to show the plan
    planSection.scrollIntoView({ behavior: 'smooth' });

  }, 800);
}


// --- RESET ---
function resetPlanner() {
  if (subjects.length === 0) { toast('Nothing to reset!'); return; }
  if (!confirm('Reset all subjects?')) return;

  subjects = [];
  save();
  document.getElementById('planSection').classList.add('hidden');
  renderAll();
  toast('Planner reset!');
}