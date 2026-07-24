// ---------------------------------------------------------------
// State
// ---------------------------------------------------------------
let roster = [];
let editingId = null; // id of row currently in edit mode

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
  return new Date(iso).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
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
async function fetchRoster() {
  const tbody = document.getElementById("stuBody");
  tbody.innerHTML = `<tr><td colspan="5" style="text-align:center; color:var(--ink-soft); padding:24px;">Loading…</td></tr>`;

  const { data, error } = await client
    .from("students")
    .select("id, student_no, name, cys, created_at")
    .order("name", { ascending: true });

  if (error) {
    tbody.innerHTML = "";
    document.getElementById("emptyState").style.display = "block";
    document.getElementById("emptyTitle").textContent = "Couldn't load students";
    document.getElementById("emptyBody").textContent = error.message + " — make sure the students table exists.";
    document.getElementById("stuCount").textContent = "";
    return;
  }

  roster = data || [];
  render();
}

// ---------------------------------------------------------------
// Render
// ---------------------------------------------------------------
function currentQuery() {
  return document.getElementById("searchInput").value.trim();
}

function filtered() {
  const q = currentQuery().toLowerCase();
  if (!q) return roster;
  return roster.filter(r => {
    const haystack = [r.name, r.student_no, r.cys].map(v => (v || "").toLowerCase());
    return haystack.some(v => v.includes(q));
  });
}

function render() {
  const q = currentQuery();
  const rows = filtered();
  const tbody = document.getElementById("stuBody");
  const empty = document.getElementById("emptyState");
  const count = document.getElementById("stuCount");

  count.textContent = `${rows.length} of ${roster.length} student${roster.length === 1 ? "" : "s"}`;

  if (roster.length === 0) {
    tbody.innerHTML = "";
    empty.style.display = "block";
    document.getElementById("emptyTitle").textContent = "No students yet";
    document.getElementById("emptyBody").textContent = "Add your first student using the form above.";
    return;
  }

  if (rows.length === 0) {
    tbody.innerHTML = "";
    empty.style.display = "block";
    document.getElementById("emptyTitle").textContent = "No matches";
    document.getElementById("emptyBody").textContent = "Try a different search term.";
    return;
  }

  empty.style.display = "none";

  tbody.innerHTML = rows.map(r => {
    if (editingId === r.id) {
      return `
        <tr data-row-id="${r.id}">
          <td class="editable-cell"><input data-edit-no value="${escapeHtml(r.student_no || "")}"></td>
          <td class="editable-cell"><input data-edit-name value="${escapeHtml(r.name || "")}"></td>
          <td class="editable-cell"><input data-edit-cys value="${escapeHtml(r.cys || "")}"></td>
          <td class="cell-sub">${formatDate(r.created_at)}</td>
          <td class="cell-actions">
            <button class="btn-icon" data-save="${r.id}" title="Save">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 6 9 17l-5-5"/></svg>
            </button>
            <button class="btn-icon" data-cancel="${r.id}" title="Cancel">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 6 6 18"/><path d="M6 6l12 12"/></svg>
            </button>
          </td>
        </tr>`;
    }
    return `
      <tr data-row-id="${r.id}">
        <td class="mono">${highlight(r.student_no || "—", q)}</td>
        <td class="cell-primary">${highlight(r.name || "Unnamed", q)}</td>
        <td>${highlight(r.cys || "—", q)}</td>
        <td class="cell-sub">${formatDate(r.created_at)}</td>
        <td class="cell-actions">
          <button class="btn-icon" data-edit="${r.id}" title="Edit">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.12 2.12 0 0 1 3 3L12 15l-4 1 1-4Z"/></svg>
          </button>
          <button class="btn-icon" data-delete="${r.id}" title="Delete">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/></svg>
          </button>
        </td>
      </tr>`;
  }).join("");
}

// ---------------------------------------------------------------
// Add
// ---------------------------------------------------------------
document.getElementById("addForm").addEventListener("submit", async e => {
  e.preventDefault();
  const student_no = document.getElementById("newNo").value.trim();
  const name = document.getElementById("newName").value.trim();
  const cys = document.getElementById("newCys").value.trim();
  if (!name) return;

  const { data, error } = await client
    .from("students")
    .insert([{ student_no: student_no || null, name, cys: cys || null }])
    .select()
    .single();

  if (error) {
    showToast("Couldn't add student: " + error.message, true);
    return;
  }

  roster.unshift(data);
  roster.sort((a, b) => (a.name || "").localeCompare(b.name || ""));
  document.getElementById("newNo").value = "";
  document.getElementById("newName").value = "";
  document.getElementById("newCys").value = "";
  document.getElementById("newNo").focus();
  render();
  showToast("Student added.");
});

// ---------------------------------------------------------------
// Edit / Save / Cancel / Delete
// ---------------------------------------------------------------
document.getElementById("stuBody").addEventListener("click", async e => {
  const editBtn = e.target.closest("[data-edit]");
  const saveBtn = e.target.closest("[data-save]");
  const cancelBtn = e.target.closest("[data-cancel]");
  const delBtn = e.target.closest("[data-delete]");

  if (editBtn) { editingId = editBtn.dataset.edit; render(); return; }
  if (cancelBtn) { editingId = null; render(); return; }

  if (saveBtn) {
    const id = saveBtn.dataset.save;
    const row = document.querySelector(`tr[data-row-id="${id}"]`);
    const student_no = row.querySelector("[data-edit-no]").value.trim();
    const name = row.querySelector("[data-edit-name]").value.trim();
    const cys = row.querySelector("[data-edit-cys]").value.trim();
    if (!name) { row.querySelector("[data-edit-name]").focus(); return; }

    const { data, error } = await client
      .from("students")
      .update({ student_no: student_no || null, name, cys: cys || null })
      .eq("id", id)
      .select()
      .single();

    if (error) {
      showToast("Save failed: " + error.message, true);
      return;
    }

    const idx = roster.findIndex(r => r.id === id);
    if (idx !== -1) roster[idx] = data;
    editingId = null;
    render();
    showToast("Saved.");
    return;
  }

  if (delBtn) {
    const id = delBtn.dataset.delete;
    const r = roster.find(x => x.id === id);
    const label = r ? (r.name || "this student") : "this student";
    if (!confirm(`Remove ${label} from the roster?`)) return;

    const { error } = await client.from("students").delete().eq("id", id);
    if (error) {
      showToast("Delete failed: " + error.message, true);
      return;
    }
    roster = roster.filter(x => x.id !== id);
    render();
    showToast("Student removed.");
  }
});

document.getElementById("searchInput").addEventListener("input", render);
document.getElementById("refreshBtn").addEventListener("click", fetchRoster);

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

  fetchRoster();
}

document.getElementById("logoutBtn").addEventListener("click", async () => {
  await client.auth.signOut();
  window.location.href = "index.html";
});

// ---------------------------------------------------------------
// Init
// ---------------------------------------------------------------
initSession();
