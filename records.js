// ---------------------------------------------------------------
// State
// ---------------------------------------------------------------
let records = [];          // raw rows from Supabase
let sortKey = "created_at";
let sortDir = "desc";      // "asc" | "desc"

// ---------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------
function escapeHtml(str) {
  return String(str ?? "").replace(/[&<>"']/g, m => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));
}

function highlight(text, query) {
  const safe = escapeHtml(text ?? "");
  if (!query) return safe;
  const idx = safe.toLowerCase().indexOf(query.toLowerCase());
  if (idx === -1) return safe;
  return safe.slice(0, idx) + "<mark>" + safe.slice(idx, idx + query.length) + "</mark>" + safe.slice(idx + query.length);
}

function formatDate(iso) {
  if (!iso) return "—";
  const d = new Date(iso);
  return d.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" }) +
    " · " + d.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
}

function studentCount(row) {
  return row?.data?.students?.length ?? 0;
}

function showToast(text, isError) {
  const el = document.getElementById("toast");
  el.textContent = text;
  el.className = "toast show" + (isError ? " error" : " success");
  setTimeout(() => { el.className = "toast"; }, 2600);
}

// ---------------------------------------------------------------
// Fetch
// ---------------------------------------------------------------
async function fetchRecords() {
  const tbody = document.getElementById("recBody");
  tbody.innerHTML = `<tr><td colspan="9" style="text-align:center; color:var(--ink-soft); padding:24px;">Loading…</td></tr>`;

  const { data, error } = await client
    .from("grade_sheets")
    .select("id, campus, cys, subject, subject_code, term, instructor_id, instructor_name, passing_grade, data, created_at")
    .order("created_at", { ascending: false });

  if (error) {
    tbody.innerHTML = "";
    document.getElementById("emptyState").style.display = "block";
    document.getElementById("emptyTitle").textContent = "Couldn't load records";
    document.getElementById("emptyBody").textContent = error.message;
    document.getElementById("recCount").textContent = "";
    return;
  }

  records = data || [];
  render();
}

// ---------------------------------------------------------------
// Render
// ---------------------------------------------------------------
function currentQuery() {
  return document.getElementById("searchInput").value.trim();
}

function filteredSorted() {
  const q = currentQuery().toLowerCase();
  const term = document.getElementById("termFilter").value;

  let rows = records.filter(r => {
    if (term && r.term !== term) return false;
    if (!q) return true;
    const haystack = [r.subject, r.subject_code, r.cys, r.campus, r.instructor_name, r.instructor_id]
      .map(v => (v || "").toLowerCase());
    return haystack.some(v => v.includes(q));
  });

  rows.sort((a, b) => {
    let av, bv;
    if (sortKey === "students") {
      av = studentCount(a); bv = studentCount(b);
    } else if (sortKey === "passing_grade") {
      av = Number(a.passing_grade) || 0; bv = Number(b.passing_grade) || 0;
    } else if (sortKey === "created_at") {
      av = new Date(a.created_at).getTime(); bv = new Date(b.created_at).getTime();
    } else {
      av = (a[sortKey] || "").toString().toLowerCase();
      bv = (b[sortKey] || "").toString().toLowerCase();
    }
    if (av < bv) return sortDir === "asc" ? -1 : 1;
    if (av > bv) return sortDir === "asc" ? 1 : -1;
    return 0;
  });

  return rows;
}

function render() {
  const q = currentQuery();
  const rows = filteredSorted();
  const tbody = document.getElementById("recBody");
  const empty = document.getElementById("emptyState");
  const count = document.getElementById("recCount");

  count.textContent = `${rows.length} of ${records.length} record${records.length === 1 ? "" : "s"}`;

  if (records.length === 0) {
    tbody.innerHTML = "";
    empty.style.display = "block";
    document.getElementById("emptyTitle").textContent = "No records yet";
    document.getElementById("emptyBody").textContent = "Save a grade sheet and it will show up here.";
    return;
  }

  if (rows.length === 0) {
    tbody.innerHTML = "";
    empty.style.display = "block";
    document.getElementById("emptyTitle").textContent = "No matches";
    document.getElementById("emptyBody").textContent = "Try a different search term or clear the filters.";
    return;
  }

  empty.style.display = "none";

  tbody.innerHTML = rows.map(r => `
    <tr data-row-id="${r.id}" style="cursor:pointer;">
      <td>
        <div class="rec-subject">${highlight(r.subject || "Untitled", q)}</div>
        <div class="rec-subcode">${highlight(r.subject_code || "", q)}</div>
      </td>
      <td>${highlight(r.cys || "—", q)}</td>
      <td>${highlight(r.campus || "—", q)}</td>
      <td><span class="pill neutral">${escapeHtml(r.term || "—")}</span></td>
      <td>${highlight(r.instructor_name || "—", q)}</td>
      <td class="mono">${escapeHtml(r.passing_grade ?? "—")}%</td>
      <td class="mono">${studentCount(r)}</td>
      <td class="cell-sub">${formatDate(r.created_at)}</td>
      <td class="cell-actions">
        <button class="btn-icon" data-view="${r.id}" title="Open">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7-11-7-11-7z"/><circle cx="12" cy="12" r="3"/></svg>
        </button>
        <button class="btn-icon" data-delete="${r.id}" title="Delete">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/></svg>
        </button>
      </td>
    </tr>
  `).join("");
}

function updateSortHeaders() {
  document.querySelectorAll("th.sortable").forEach(th => {
    const isActive = th.dataset.sort === sortKey;
    th.classList.toggle("active", isActive);
    const arrow = th.querySelector(".arrow");
    if (isActive) arrow.textContent = sortDir === "asc" ? "▲" : "▼";
    else arrow.textContent = "▲";
  });
}

function openRecord(id) {
  window.location.href = `gradesheet.html?id=${encodeURIComponent(id)}`;
}

async function deleteRecord(id) {
  const row = records.find(r => r.id === id);
  const label = row ? `${row.subject || "Untitled"} (${row.term || ""})` : "this record";
  if (!confirm(`Delete ${label}? This cannot be undone.`)) return;

  const { error } = await client.from("grade_sheets").delete().eq("id", id);
  if (error) {
    showToast("Delete failed: " + error.message, true);
    return;
  }
  records = records.filter(r => r.id !== id);
  render();
  showToast("Record deleted.");
}

// ---------------------------------------------------------------
// Events
// ---------------------------------------------------------------
document.getElementById("searchInput").addEventListener("input", render);
document.getElementById("termFilter").addEventListener("change", render);
document.getElementById("refreshBtn").addEventListener("click", fetchRecords);

document.querySelectorAll("th.sortable").forEach(th => {
  th.addEventListener("click", () => {
    const key = th.dataset.sort;
    if (sortKey === key) {
      sortDir = sortDir === "asc" ? "desc" : "asc";
    } else {
      sortKey = key;
      sortDir = "asc";
    }
    updateSortHeaders();
    render();
  });
});

document.getElementById("recBody").addEventListener("click", e => {
  const viewBtn = e.target.closest("[data-view]");
  const delBtn = e.target.closest("[data-delete]");
  if (viewBtn) { e.stopPropagation(); openRecord(viewBtn.dataset.view); return; }
  if (delBtn) { e.stopPropagation(); deleteRecord(delBtn.dataset.delete); return; }

  const row = e.target.closest("tr[data-row-id]");
  if (row) openRecord(row.dataset.rowId);
});

function csvEscape(val) {
  const s = String(val ?? "");
  if (/[",\n]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
  return s;
}

function downloadCsv() {
  const rows = filteredSorted();
  if (rows.length === 0) {
    showToast("Nothing to download.", true);
    return;
  }

  const headers = ["Subject", "Subject Code", "Section", "Campus", "Term", "Instructor", "Passing %", "Students", "Saved"];
  const lines = [headers.map(csvEscape).join(",")];

  rows.forEach(r => {
    lines.push([
      r.subject || "Untitled",
      r.subject_code || "",
      r.cys || "",
      r.campus || "",
      r.term || "",
      r.instructor_name || "",
      r.passing_grade ?? "",
      studentCount(r),
      formatDate(r.created_at)
    ].map(csvEscape).join(","));
  });

  const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `grade-sheet-records-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

document.getElementById("downloadBtn").addEventListener("click", downloadCsv);

// ---------------------------------------------------------------
// Session / sidebar user info
// ---------------------------------------------------------------
async function initSession() {
  let session = null;
  try {
    const result = await client.auth.getSession();
    session = result?.data?.session;
  } catch (err) {
    // If the session check itself fails, fall through and still try to
    // load records rather than leaving the page stuck on "Loading…".
  }

  if (!session) {
    window.location.href = "index.html";
    return;
  }
  const email = session.user.email;
  document.getElementById("userEmail").textContent = email;
  document.getElementById("userInitial").textContent = email.charAt(0).toUpperCase();

  fetchRecords();
}

// Browsers can restore this page from the back/forward cache (e.g. after
// clicking a record then hitting Back) without re-running any of the JS
// above, which left the table showing stale or "Loading…" content. Force
// a refetch whenever the page is shown this way.
window.addEventListener("pageshow", event => {
  if (event.persisted) {
    fetchRecords();
  }
});

document.getElementById("logoutBtn").addEventListener("click", async () => {
  await client.auth.signOut();
  window.location.href = "index.html";
});

// ---------------------------------------------------------------
// Init
// ---------------------------------------------------------------
updateSortHeaders();
initSession();
