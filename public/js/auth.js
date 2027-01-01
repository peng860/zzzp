const msgEl = document.getElementById("msg");

function showMsg(t) {
  msgEl.textContent = t;
}

async function register() {
  const username = document.getElementById("username").value.trim();
  const password = document.getElementById("password").value.trim();
  if (!username || !password) return showMsg("请填写用户名和密码");

  const res = await fetch("/api/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, password }),
  });
  const data = await res.json();

  if (data.ok) {
    localStorage.setItem("user", JSON.stringify(data.user));
    localStorage.removeItem("guest");
    location.href = "/rules.html";
  } else {
    showMsg(data.error || "注册失败");
  }
}

async function login() {
  const username = document.getElementById("username").value.trim();
  const password = document.getElementById("password").value.trim();

  const res = await fetch("/api/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, password }),
  });
  const data = await res.json();

  if (data.ok) {
    localStorage.setItem("user", JSON.stringify(data.user));
    localStorage.removeItem("guest");
    location.href = "/rules.html";
  } else {
    showMsg(data.error || "登录失败");
  }
}

function guestPlay() {
  localStorage.removeItem("user");
  localStorage.setItem("guest", "true");
  location.href = "/rules.html";
}