// ---------------------------------------------------------------
// Data model
// ---------------------------------------------------------------
function uid(prefix) {
  return prefix + "_" + Math.random().toString(36).slice(2, 9);
}

let categories = [
  { id: uid("cat"), name: "Quiz", weight: 20, items: [1, 2, 3, 4, 5].map(n => ({ id: uid("it"), name: "Quiz " + n, max: 10 })) },
  { id: uid("cat"), name: "Assignment", weight: 20, items: [1, 2, 3].map(n => ({ id: uid("it"), name: "Assn " + n, max: 10 })) },
  { id: uid("cat"), name: "Activity", weight: 20, items: [1, 2, 3].map(n => ({ id: uid("it"), name: "Act " + n, max: 10 })) },
  { id: uid("cat"), name: "Term Exam", weight: 40, items: [{ id: uid("it"), name: "Exam", max: 100 }] }
];

let students = [];

// ---------------------------------------------------------------
// Calculations
// ---------------------------------------------------------------
// Linear transmutation formula: a raw score of 0 transmutes to 50%,
// a perfect raw score transmutes to 100%, scaling linearly in between.
function transmute(rawPercent) {
  return 50 + 0.5 * rawPercent;
}

function categoryPercent(student, category) {
  let sumScore = 0, sumMax = 0;
  category.items.forEach(item => {
    const max = Number(item.max) || 0;
    const raw = student.scores[item.id];
    const score = raw === undefined || raw === "" ? 0 : Number(raw);
    sumScore += score;
    sumMax += max;
  });
  if (sumMax === 0) return 0;
  const rawPercent = (sumScore / sumMax) * 100;
  return transmute(rawPercent);
}

function totalWeight() {
  return categories.reduce((sum, c) => sum + (Number(c.weight) || 0), 0);
}

function totalAverage(student) {
  return categories.reduce((sum, c) => {
    const pct = categoryPercent(student, c);
    const w = Number(c.weight) || 0;
    return sum + (pct * w) / 100;
  }, 0);
}

// ---------------------------------------------------------------
// Rendering
// ---------------------------------------------------------------
function fullRender() {
  renderHead();
  renderBody();
  updateWeightPill();
}

function renderHead() {
  const thead = document.getElementById("gradeTableHead");

  let row1 = `<tr><th class="student-cell" rowspan="2">Student</th>`;
  let row2 = `<tr>`;

  categories.forEach(cat => {
    const colspan = cat.items.length + 1; // +1 for avg column
    row1 += `
      <th class="cat-head" colspan="${colspan}">
        <input class="cat-name-input" data-cat-name="${cat.id}" value="${escapeHtml(cat.name)}">
        <br>
        <input type="number" class="cat-weight-input" data-cat-weight="${cat.id}" value="${cat.weight}">%
        ${categories.length > 1 ? `<button class="icon-btn-mini" data-remove-cat="${cat.id}" title="Remove column">✕</button>` : ""}
      </th>`;

    cat.items.forEach(item => {
      row2 += `
        <th>
          <input class="item-name-input" data-item-name="${cat.id}:${item.id}" value="${escapeHtml(item.name)}">
          <br>
          <input type="number" class="item-max-input" data-item-max="${cat.id}:${item.id}" value="${item.max}">
          ${cat.items.length > 1 ? `<button class="icon-btn-mini" data-remove-item="${cat.id}:${item.id}" title="Remove">✕</button>` : ""}
        </th>`;
    });
    row2 += `<th>Avg %<br><button class="add-item-btn" data-add-item="${cat.id}">+ item</button></th>`;
  });

  row1 += `<th rowspan="2">Total Avg</th><th rowspan="2">Remarks</th><th rowspan="2"></th></tr>`;
  row2 += `</tr>`;

  thead.innerHTML = row1 + row2;
}

function totalColumnCount() {
  return 1 + categories.reduce((sum, c) => sum + c.items.length + 1, 0) + 3;
}

function renderBody() {
  const tbody = document.getElementById("gradeTableBody");

  if (students.length === 0) {
    tbody.innerHTML = `<tr><td colspan="${totalColumnCount()}" style="text-align:center; color:var(--ink-soft); padding:20px; white-space:normal;">
      No students yet — type a section above to auto-load its roster, or use <strong>+ Add Student</strong>.
    </td></tr>`;
    return;
  }

  tbody.innerHTML = students.map(st => {
    let cells = `<td class="student-cell">
      <input class="student-no-input" data-student-no="${st.id}" placeholder="Student No." value="${escapeHtml(st.studentNo || "")}">
      <input class="student-name-input" data-student-name="${st.id}" value="${escapeHtml(st.name)}">
    </td>`;

    categories.forEach(cat => {
      cat.items.forEach(item => {
        const val = st.scores[item.id] ?? "";
        cells += `<td><input type="number" class="score-input" data-score="${cat.id}:${item.id}:${st.id}" value="${val}"></td>`;
      });
      cells += `<td class="avg-cell" data-cat-avg="${cat.id}:${st.id}">${categoryPercent(st, cat).toFixed(1)}%</td>`;
    });

    const total = totalAverage(st);
    const passing = Number(document.getElementById("f-passing").value) || 75;
    const pass = total >= passing;

    cells += `<td class="total-cell" data-total="${st.id}">${total.toFixed(1)}%</td>`;
    cells += `<td data-remarks="${st.id}"><span class="pill ${pass ? "ok" : "danger"}">${pass ? "Passed" : "Failed"}</span></td>`;
    cells += `<td><button class="icon-btn-mini" data-remove-student="${st.id}" title="Remove student">✕</button></td>`;

    return `<tr>${cells}</tr>`;
  }).join("");
}

function updateWeightPill() {
  const w = totalWeight();
  const pill = document.getElementById("weightPill");
  if (!pill) return;
  pill.textContent = `Total weight: ${w}%`;
  pill.className = "gs-weight-pill " + (w === 100 ? "ok" : "bad");
}

// Recalculate only the numbers for one student (keeps focus intact while typing scores)
function updateStudentRow(sid) {
  const student = students.find(s => s.id === sid);
  if (!student) return;
  categories.forEach(cat => {
    const cell = document.querySelector(`[data-cat-avg="${cat.id}:${sid}"]`);
    if (cell) cell.textContent = categoryPercent(student, cat).toFixed(1) + "%";
  });
  const total = totalAverage(student);
  const totalCell = document.querySelector(`[data-total="${sid}"]`);
  if (totalCell) totalCell.textContent = total.toFixed(1) + "%";

  const passing = Number(document.getElementById("f-passing").value) || 75;
  const pass = total >= passing;
  const remarksCell = document.querySelector(`[data-remarks="${sid}"]`);
  if (remarksCell) remarksCell.innerHTML = `<span class="pill ${pass ? "ok" : "danger"}">${pass ? "Passed" : "Failed"}</span>`;
}

function updateAllRows() {
  students.forEach(s => updateStudentRow(s.id));
  updateWeightPill();
}

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, m => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));
}

// ---------------------------------------------------------------
// Event delegation
// ---------------------------------------------------------------
document.addEventListener("input", e => {
  const t = e.target;

  if (t.dataset.score) {
    const [catId, itemId, sid] = t.dataset.score.split(":");
    const student = students.find(s => s.id === sid);
    student.scores[itemId] = t.value;
    updateStudentRow(sid);
  }

  if (t.dataset.catWeight) {
    const cat = categories.find(c => c.id === t.dataset.catWeight);
    cat.weight = t.value;
    updateAllRows();
  }

  if (t.dataset.itemMax) {
    const [catId, itemId] = t.dataset.itemMax.split(":");
    const cat = categories.find(c => c.id === catId);
    const item = cat.items.find(i => i.id === itemId);
    item.max = t.value;
    updateAllRows();
  }

  if (t.dataset.catName) {
    const cat = categories.find(c => c.id === t.dataset.catName);
    cat.name = t.value;
  }

  if (t.dataset.itemName) {
    const [catId, itemId] = t.dataset.itemName.split(":");
    const item = categories.find(c => c.id === catId).items.find(i => i.id === itemId);
    item.name = t.value;
  }

  if (t.dataset.studentName) {
    const student = students.find(s => s.id === t.dataset.studentName);
    student.name = t.value;
  }

  if (t.dataset.studentNo) {
    const student = students.find(s => s.id === t.dataset.studentNo);
    student.studentNo = t.value;
  }

  if (t.id === "f-passing") {
    updateAllRows();
  }
});

document.addEventListener("click", e => {
  const t = e.target;

  if (t.dataset.removeItem) {
    const [catId, itemId] = t.dataset.removeItem.split(":");
    const cat = categories.find(c => c.id === catId);
    if (cat.items.length > 1) {
      cat.items = cat.items.filter(i => i.id !== itemId);
      fullRender();
    }
  }

  if (t.dataset.addItem) {
    const cat = categories.find(c => c.id === t.dataset.addItem);
    cat.items.push({ id: uid("it"), name: "Item " + (cat.items.length + 1), max: 10 });
    fullRender();
  }

  if (t.dataset.removeCat) {
    if (categories.length > 1 && confirm("Remove this column? This deletes all its scores.")) {
      categories = categories.filter(c => c.id !== t.dataset.removeCat);
      fullRender();
    }
  }

  if (t.dataset.removeStudent) {
    if (confirm("Remove this student row?")) {
      students = students.filter(s => s.id !== t.dataset.removeStudent);
      fullRender();
    }
  }
});

// ---------------------------------------------------------------
// Add Student — roster picker modal
// Pulls from a shared Supabase "students" table (id, student_no,
// name, cys, created_at) so names/IDs never need retyping by hand.
// Also usable from the standalone Students (roster) page.
// ---------------------------------------------------------------
let rosterCache = [];
let rosterSelected = new Set();

function currentSheetStudentNos() {
  return new Set(students.map(s => (s.studentNo || "").trim().toLowerCase()).filter(Boolean));
}

async function openStudentModal() {
  document.getElementById("studentModal").classList.add("open");
  document.getElementById("rosterSearch").value = "";
  rosterSelected = new Set();
  updateRosterSelCount();
  await loadRoster();
}

function closeStudentModal() {
  document.getElementById("studentModal").classList.remove("open");
}

async function loadRoster() {
  const list = document.getElementById("rosterList");
  list.innerHTML = `<div class="roster-empty">Loading roster…</div>`;
  const { data, error } = await client
    .from("students")
    .select("id, student_no, name, cys")
    .order("name", { ascending: true });

  if (error) {
    list.innerHTML = `<div class="roster-empty">Couldn't load roster: ${escapeHtml(error.message)}</div>`;
    rosterCache = [];
    return;
  }
  rosterCache = data || [];
  renderRosterList();
  populateModalSectionSelect();
}

function populateModalSectionSelect() {
  const select = document.getElementById("modalSectionSelect");
  if (!select) return;
  const current = select.value;
  const unique = [...new Set(rosterCache.map(r => (r.cys || "").trim()).filter(Boolean))].sort();
  select.innerHTML = `<option value="">Add everyone from a section…</option>` +
    unique.map(c => `<option value="${escapeHtml(c)}">${escapeHtml(c)} (${rosterCache.filter(r => (r.cys || "").trim() === c).length})</option>`).join("");
  if (unique.includes(current)) select.value = current;
}

function renderRosterList() {
  const list = document.getElementById("rosterList");
  const q = document.getElementById("rosterSearch").value.trim().toLowerCase();
  const already = currentSheetStudentNos();

  const rows = rosterCache.filter(r => {
    if (q && !((r.name || "").toLowerCase().includes(q) || (r.student_no || "").toLowerCase().includes(q))) return false;
    return true;
  });

  if (rows.length === 0) {
    list.innerHTML = `<div class="roster-empty">${rosterCache.length === 0 ? "Your roster is empty — add a student below." : "No matches."}</div>`;
    return;
  }

  list.innerHTML = rows.map(r => {
    const onSheet = r.student_no && already.has(r.student_no.trim().toLowerCase());
    const checked = rosterSelected.has(r.id);
    return `
      <label class="roster-row" style="${onSheet ? "opacity:.5;" : ""}">
        <input type="checkbox" data-roster-id="${r.id}" ${checked ? "checked" : ""} ${onSheet ? "disabled" : ""}>
        <span>
          <span class="r-name">${escapeHtml(r.name || "Unnamed")}</span>
          ${r.student_no ? `<span class="r-no"> · ${escapeHtml(r.student_no)}</span>` : ""}
          ${onSheet ? `<span class="r-no"> · already on sheet</span>` : ""}
        </span>
      </label>`;
  }).join("");
}

function updateRosterSelCount() {
  document.getElementById("rosterSelCount").textContent = `${rosterSelected.size} selected`;
}

document.getElementById("addStudentBtn").addEventListener("click", openStudentModal);
document.getElementById("studentModalClose").addEventListener("click", closeStudentModal);
document.getElementById("studentModalCancel").addEventListener("click", closeStudentModal);
document.getElementById("studentModal").addEventListener("click", e => {
  if (e.target.id === "studentModal") closeStudentModal();
});

document.getElementById("rosterSearch").addEventListener("input", renderRosterList);

document.getElementById("addSectionBtn").addEventListener("click", async () => {
  const section = document.getElementById("modalSectionSelect").value;
  if (!section) return;
  await loadStudentsForSection(section);
  renderRosterList();
});

document.getElementById("rosterList").addEventListener("change", e => {
  const t = e.target;
  if (t.dataset.rosterId) {
    if (t.checked) rosterSelected.add(t.dataset.rosterId);
    else rosterSelected.delete(t.dataset.rosterId);
    updateRosterSelCount();
  }
});

document.getElementById("rosterAddBtn").addEventListener("click", () => {
  const already = currentSheetStudentNos();
  rosterCache.forEach(r => {
    if (!rosterSelected.has(r.id)) return;
    if (r.student_no && already.has(r.student_no.trim().toLowerCase())) return; // skip dupes
    students.push({ id: uid("st"), studentNo: r.student_no || "", name: r.name || "New Student", scores: {} });
  });
  fullRender();
  closeStudentModal();
});

document.getElementById("quickAddBtn").addEventListener("click", async () => {
  const no = document.getElementById("quickAddNo").value.trim();
  const name = document.getElementById("quickAddName").value.trim();
  if (!name) { document.getElementById("quickAddName").focus(); return; }

  const { data, error } = await client
    .from("students")
    .insert([{ student_no: no || null, name, cys: val("f-cys") || null }])
    .select()
    .single();

  if (error) {
    alert("Couldn't save new student: " + error.message);
    return;
  }

  students.push({ id: uid("st"), studentNo: data.student_no || "", name: data.name, scores: {} });
  document.getElementById("quickAddNo").value = "";
  document.getElementById("quickAddName").value = "";
  rosterCache.push(data);
  renderRosterList();
  fullRender();
});

document.getElementById("addCategoryBtn").addEventListener("click", () => {
  categories.push({ id: uid("cat"), name: "New Column", weight: 0, items: [{ id: uid("it"), name: "Item 1", max: 10 }] });
  fullRender();
});

// ---------------------------------------------------------------
// Auto-populate students by section (CYS)
// Typing/selecting a Course, Year & Section pulls every roster
// student in that section onto the sheet automatically — no need
// to add them one by one. Only adds students not already on the
// sheet, so it never overwrites scores already entered.
// ---------------------------------------------------------------
function sameStudent(sheetStudent, rosterRow) {
  const aNo = (sheetStudent.studentNo || "").trim().toLowerCase();
  const bNo = (rosterRow.student_no || "").trim().toLowerCase();
  if (aNo && bNo) return aNo === bNo;
  return (sheetStudent.name || "").trim().toLowerCase() === (rosterRow.name || "").trim().toLowerCase();
}

async function loadStudentsForSection(cys) {
  const section = (cys || "").trim();
  if (!section) return;

  const { data, error } = await client
    .from("students")
    .select("id, student_no, name, cys")
    .ilike("cys", section);

  if (error) {
    gsMessage("Couldn't load section roster: " + error.message, true);
    return;
  }
  if (!data || data.length === 0) {
    gsMessage(`No roster students found for "${section}" yet — add them on the Students page.`);
    return;
  }

  let added = 0;
  data.forEach(r => {
    if (!students.some(s => sameStudent(s, r))) {
      students.push({ id: uid("st"), studentNo: r.student_no || "", name: r.name || "Unnamed", scores: {} });
      added++;
    }
  });

  if (added > 0) {
    fullRender();
    gsMessage(`Loaded ${added} student${added === 1 ? "" : "s"} for "${section}".`);
  } else {
    gsMessage(`All students for "${section}" are already on this sheet.`);
  }
}

async function populateCysSuggestions() {
  const { data, error } = await client.from("students").select("cys");
  if (error || !data) return;
  const unique = [...new Set(data.map(r => (r.cys || "").trim()).filter(Boolean))].sort();
  const dl = document.getElementById("cysList");
  if (dl) dl.innerHTML = unique.map(c => `<option value="${escapeHtml(c)}">`).join("");
}

document.getElementById("f-cys").addEventListener("change", () => {
  loadStudentsForSection(document.getElementById("f-cys").value);
});

const loadSectionBtn = document.getElementById("loadSectionBtn");
if (loadSectionBtn) {
  loadSectionBtn.addEventListener("click", () => {
    loadStudentsForSection(document.getElementById("f-cys").value);
  });
}

// ---------------------------------------------------------------
// Session / sidebar user info
// ---------------------------------------------------------------
async function initSession() {
  const { data: { session } } = await client.auth.getSession();
  if (!session) {
    window.location.href = "index.html";
    return;
  }
  const email = session.user.email;
  document.getElementById("userEmail").textContent = email;
  document.getElementById("userInitial").textContent = email.charAt(0).toUpperCase();

  await loadSavedSheetsList();
  await loadFromUrlIfPresent();
}

document.getElementById("logoutBtn").addEventListener("click", async () => {
  await client.auth.signOut();
  window.location.href = "index.html";
});

// ---------------------------------------------------------------
// Save / Load — expects a Supabase table:
//   grade_sheets (id uuid default gen_random_uuid() primary key,
//     campus text, cys text, subject text, subject_code text,
//     term text, instructor_id text, instructor_name text,
//     passing_grade numeric, data jsonb, created_at timestamp default now())
// ---------------------------------------------------------------
function gsMessage(text, isError) {
  const el = document.getElementById("gsMessage");
  el.textContent = text;
  el.className = "form-msg show " + (isError ? "error" : "info");
}

function showToast(text, isError) {
  const el = document.getElementById("toast");
  if (!el) return;
  el.textContent = text;
  el.className = "toast show" + (isError ? " error" : " success");
  setTimeout(() => { el.className = "toast"; }, 2600);
}

document.getElementById("saveBtn").addEventListener("click", async () => {
  const payload = {
    campus: val("f-campus"),
    cys: val("f-cys"),
    subject: val("f-subject"),
    subject_code: val("f-subcode"),
    term: val("f-term"),
    instructor_id: val("f-instid"),
    instructor_name: val("f-instname"),
    passing_grade: Number(val("f-passing")) || 75,
    data: { categories, students }
  };

  const { error } = await client.from("grade_sheets").insert([payload]);

  if (error) {
    gsMessage("Save failed: " + error.message + " — make sure the grade_sheets table exists.", true);
  } else {
    gsMessage("Saved.");
    showToast("Grade sheet saved.");
    loadSavedSheetsList();
  }
});

async function loadSavedSheetsList() {
  const { data, error } = await client
    .from("grade_sheets")
    .select("id, subject, subject_code, term, created_at")
    .order("created_at", { ascending: false })
    .limit(50);

  const select = document.getElementById("savedSheets");
  if (error || !data) {
    select.innerHTML = `<option value="">No saved sheets yet</option>`;
    return;
  }

  select.innerHTML = `<option value="">Saved sheets…</option>` + data.map(row =>
    `<option value="${row.id}">${escapeHtml(row.subject || "Untitled")} (${escapeHtml(row.term || "")})</option>`
  ).join("");
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function loadSheetById(id) {
  if (!id || !UUID_RE.test(id)) {
    gsMessage("Please choose a saved sheet from the dropdown first.", true);
    return;
  }
  const { data, error } = await client.from("grade_sheets").select("*").eq("id", id).single();
  if (error || !data) {
    gsMessage("Load failed: " + (error ? error.message : "not found"), true);
    return;
  }

  setVal("f-campus", data.campus);
  setVal("f-cys", data.cys);
  setVal("f-subject", data.subject);
  setVal("f-subcode", data.subject_code);
  setVal("f-term", data.term);
  setVal("f-instid", data.instructor_id);
  setVal("f-instname", data.instructor_name);
  setVal("f-passing", data.passing_grade);

  categories = data.data.categories;
  students = data.data.students;
  fullRender();

  const select = document.getElementById("savedSheets");
  if (select) select.value = id;

  gsMessage("Loaded.");
}

document.getElementById("loadBtn").addEventListener("click", async () => {
  const id = document.getElementById("savedSheets").value;
  if (!id) return;
  loadSheetById(id);
});

// Deep-link support: gradesheet.html?id=<uuid> opens straight to that saved sheet
// (e.g. linked from the "View" action on the Records page).
async function loadFromUrlIfPresent() {
  const params = new URLSearchParams(window.location.search);
  const id = params.get("id");
  if (id) {
    await loadSheetById(id);
  }
}

function val(id) { return document.getElementById(id).value; }
function setVal(id, v) { if (v !== undefined && v !== null) document.getElementById(id).value = v; }

// ---------------------------------------------------------------
// Init
// ---------------------------------------------------------------
fullRender();
initSession();
populateCysSuggestions();