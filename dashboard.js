// ---------------------------------------------------------------
// Helpers — mirror the grading math used in gradesheet.js so the
// dashboard's "Average Grade" and per-student grades match exactly.
// ---------------------------------------------------------------
function escapeHtml(str) {
  return String(str ?? "").replace(/[&<>"']/g, m => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));
}

function categoryPercent(student, category) {
  let sumScore = 0, sumMax = 0;
  (category.items || []).forEach(item => {
    const max = Number(item.max) || 0;
    const raw = student.scores ? student.scores[item.id] : undefined;
    const score = raw === undefined || raw === "" ? 0 : Number(raw);
    sumScore += score;
    sumMax += max;
  });
  if (sumMax === 0) return 0;
  return (sumScore / sumMax) * 100;
}

function totalAverage(student, categories) {
  return (categories || []).reduce((sum, c) => {
    const pct = categoryPercent(student, c);
    const w = Number(c.weight) || 0;
    return sum + (pct * w) / 100;
  }, 0);
}

// ---------------------------------------------------------------
// Load dashboard data
// ---------------------------------------------------------------
async function loadDashboard() {
  const tbody = document.getElementById("recordsBody");

  const [{ data: sheets, error: sheetsError }, { count: studentCount, error: rosterError }] = await Promise.all([
    client
      .from("grade_sheets")
      .select("id, campus, cys, subject, subject_code, term, passing_grade, data, created_at")
      .order("created_at", { ascending: false }),
    client
      .from("students")
      .select("id", { count: "exact", head: true })
  ]);

  document.getElementById("statStudents").textContent = rosterError ? "—" : (studentCount ?? 0);

  if (sheetsError) {
    document.getElementById("statClasses").textContent = "—";
    document.getElementById("statAvgGrade").textContent = "—";
    tbody.innerHTML = `<tr><td colspan="4" class="cell-sub">Couldn't load records: ${escapeHtml(sheetsError.message)}</td></tr>`;
    return;
  }

  const rows = sheets || [];
  document.getElementById("statClasses").textContent = rows.length;

  // Flatten every student, in every saved sheet, into one record list.
  let allGrades = [];
  let recordRows = [];

  rows.forEach(sheet => {
    const categories = sheet.data?.categories || [];
    const students = sheet.data?.students || [];
    const passing = Number(sheet.passing_grade) || 75;
    const className = [sheet.subject || "Untitled", sheet.cys].filter(Boolean).join(" · ");

    students.forEach(st => {
      const grade = totalAverage(st, categories);
      allGrades.push(grade);
      recordRows.push({
        sheetId: sheet.id,
        student: st.name || "Unnamed",
        studentNo: st.studentNo || "",
        className,
        term: sheet.term || "",
        grade,
        pass: grade >= passing
      });
    });
  });

  document.getElementById("statAvgGrade").textContent = allGrades.length
    ? (allGrades.reduce((a, b) => a + b, 0) / allGrades.length).toFixed(1) + "%"
    : "—";

  if (recordRows.length === 0) {
    tbody.innerHTML = `<tr><td colspan="4" class="cell-sub">No records yet — save a grade sheet to see it here.</td></tr>`;
    return;
  }

  recordRows.sort((a, b) => a.student.localeCompare(b.student));

  tbody.innerHTML = recordRows.map(r => `
    <tr data-sheet-id="${r.sheetId}" style="cursor:pointer;">
      <td class="cell-primary">${escapeHtml(r.student)}${r.studentNo ? `<div class="cell-sub mono">${escapeHtml(r.studentNo)}</div>` : ""}</td>
      <td>${escapeHtml(r.className || "—")}<div class="cell-sub">${escapeHtml(r.term)}</div></td>
      <td class="mono">${r.grade.toFixed(1)}%</td>
      <td><span class="pill ${r.pass ? "ok" : "danger"}">${r.pass ? "Passed" : "Failed"}</span></td>
    </tr>
  `).join("");
}

document.getElementById("recordsBody").addEventListener("click", e => {
  const row = e.target.closest("tr[data-sheet-id]");
  if (row) window.location.href = `gradesheet.html?id=${encodeURIComponent(row.dataset.sheetId)}`;
});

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

  const chip = document.getElementById("userIdChip");
  if (chip) chip.textContent = email;

  loadDashboard();
}

document.getElementById("logoutBtn").addEventListener("click", async () => {
  await client.auth.signOut();
  window.location.href = "index.html";
});

// ---------------------------------------------------------------
// Init
// ---------------------------------------------------------------
initSession();
