// ---------------------------------------------------------------
// Password requirement live-check
// ---------------------------------------------------------------
function updateRequirements() {
  const pw = document.getElementById("newPassword").value;
  const confirm = document.getElementById("confirmPassword").value;

  const lenOk = pw.length >= 8;
  const matchOk = pw.length > 0 && pw === confirm;

  document.getElementById("reqLen").classList.toggle("met", lenOk);
  document.getElementById("reqMatch").classList.toggle("met", matchOk);

  return lenOk && matchOk;
}

document.getElementById("newPassword").addEventListener("input", updateRequirements);
document.getElementById("confirmPassword").addEventListener("input", updateRequirements);

document.querySelectorAll(".toggle-visibility").forEach(btn => {
  btn.addEventListener("click", () => {
    const input = document.getElementById(btn.dataset.toggle);
    input.type = input.type === "password" ? "text" : "password";
  });
});

// ---------------------------------------------------------------
// Message helper
// ---------------------------------------------------------------
function pwMessage(text, isError) {
  const el = document.getElementById("pwMessage");
  el.textContent = text;
  el.className = "form-msg show " + (isError ? "error" : "info");
}

function setSubmitting(isSubmitting) {
  document.getElementById("pwSubmit").disabled = isSubmitting;
  document.getElementById("pwSpinner").classList.toggle("show", isSubmitting);
  document.getElementById("pwSubmitLabel").textContent = isSubmitting ? "Updating…" : "Update Password";
}

// ---------------------------------------------------------------
// Submit
// ---------------------------------------------------------------
document.getElementById("pwForm").addEventListener("submit", async e => {
  e.preventDefault();

  const pw = document.getElementById("newPassword").value;
  const confirm = document.getElementById("confirmPassword").value;

  if (pw.length < 8) {
    pwMessage("Password must be at least 8 characters.", true);
    return;
  }
  if (pw !== confirm) {
    pwMessage("Passwords don't match.", true);
    return;
  }

  setSubmitting(true);
  pwMessage("", false);
  document.getElementById("pwMessage").className = "form-msg";

  const { error } = await client.auth.updateUser({ password: pw });

  setSubmitting(false);

  if (error) {
    pwMessage("Couldn't update password: " + error.message, true);
    return;
  }

  document.getElementById("pwForm").reset();
  updateRequirements();
  pwMessage("Password updated.");
});

// ---------------------------------------------------------------
// Session / sidebar + account info
// ---------------------------------------------------------------
async function initSession() {
  const { data: { session } } = await client.auth.getSession();
  if (!session) {
    window.location.href = "index.html";
    return;
  }
  const email = session.user.email;
  const initial = email.charAt(0).toUpperCase();

  document.getElementById("userEmail").textContent = email;
  document.getElementById("userInitial").textContent = initial;
  document.getElementById("acctEmail").textContent = email;
  document.getElementById("acctInitial").textContent = initial;
}

document.getElementById("logoutBtn").addEventListener("click", async () => {
  await client.auth.signOut();
  window.location.href = "index.html";
});

// ---------------------------------------------------------------
// Init
// ---------------------------------------------------------------
initSession();
