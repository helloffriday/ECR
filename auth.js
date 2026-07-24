const message = document.getElementById("message");
const loginBtn = document.getElementById("loginBtn");
const loginSpinner = document.getElementById("loginSpinner");

function showMessage(text, isError = false) {
  message.textContent = text;
  message.className = "form-msg show " + (isError ? "error" : "info");
}

function setLoading(isLoading) {
  loginBtn.disabled = isLoading;
  loginSpinner.classList.toggle("show", isLoading);
}

async function checkSession() {
  const { data: { session } } = await client.auth.getSession();
  if (session) {
    window.location.href = "dashboard.html";
  }
}

loginBtn.addEventListener("click", async () => {
  const email = document.getElementById("email").value.trim();
  const password = document.getElementById("password").value;

  if (!email || !password) {
    showMessage("Please enter your email and password.", true);
    return;
  }

  setLoading(true);
  const { data, error } = await client.auth.signInWithPassword({ email, password });
  setLoading(false);

  if (error) {
    showMessage(error.message, true);
  } else {
    showMessage("Logged in — redirecting…");
    window.location.href = "dashboard.html";
  }
});

checkSession();
