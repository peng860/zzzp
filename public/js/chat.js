function toggleChat() {
  const p = document.getElementById("chat-panel");
  p.style.display = p.style.display === "flex" ? "none" : "flex";
}

async function sendChat() {
  const input = document.getElementById("chat-input");
  const msg = input.value.trim();
  if (!msg) return;
  input.value = "";
  const box = document.getElementById("chat-messages");
  box.innerHTML += `<div style="text-align:right;margin:4px 0;"><b>你：</b>${msg}</div>`;
  box.scrollTop = box.scrollHeight;

  try {
    const res = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: msg }),
    });
    const data = await res.json();
    box.innerHTML += `<div style="margin:4px 0;"><b>助手：</b>${data.reply || data.error}</div>`;
  } catch (e) {
    box.innerHTML += `<div style="color:red;">请求失败</div>`;
  }
  box.scrollTop = box.scrollHeight;
}