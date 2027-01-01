let columns = [];
let stock = [];
let completed = 0;
let moves = 0;
let seconds = 0;
let timerInterval = null;
let history = [];
let difficulty = parseInt(localStorage.getItem("difficulty") || "1");

const SUITS = ["♠", "♥", "♦", "♣"];
const RANK_NAMES = { 1: "A", 11: "J", 12: "Q", 13: "K" };

function rankText(r) {
  return RANK_NAMES[r] || String(r);
}

function createDeck() {
  const deck = [];
  const suits = difficulty === 1 ? [0] : difficulty === 2 ? [0, 1] : [0, 1, 2, 3];
  const copies = difficulty === 1 ? 8 : difficulty === 2 ? 4 : 2;
  for (const s of suits) {
    for (let c = 0; c < copies; c++) {
      for (let r = 1; r <= 13; r++) {
        deck.push({ suit: s, rank: r, faceUp: false });
      }
    }
  }
  return deck;
}

function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function newGame() {
  location.href = "/rules.html";
}

function pushHistory() {
  history.push({
    columns: JSON.parse(JSON.stringify(columns)),
    stock: JSON.parse(JSON.stringify(stock)),
    completed: completed,
    moves: moves
  });
}

function initGame() {
  clearInterval(timerInterval);
  seconds = 0;
  moves = 0;
  completed = 0;
  history = [];
  document.getElementById("timer").textContent = "00:00";

  const deck = shuffle(createDeck());
  columns = Array.from({ length: 10 }, () => []);

  for (let i = 0; i < 10; i++) {
    const count = i < 4 ? 6 : 5;
    for (let j = 0; j < count; j++) {
      const card = deck.pop();
      card.faceUp = j === count - 1;
      columns[i].push(card);
    }
  }

  stock = deck;
  render();

  timerInterval = setInterval(() => {
    seconds++;
    const m = String(Math.floor(seconds / 60)).padStart(2, "0");
    const s = String(seconds % 60).padStart(2, "0");
    document.getElementById("timer").textContent = `${m}:${s}`;
  }, 1000);
}

function render() {
  const board = document.getElementById("board");
  board.innerHTML = "";

  // 更新顶部待发牌与已收牌统计
  const dealsLeftEl = document.getElementById("deals-left");
  const completedEl = document.getElementById("completed-count");
  if (dealsLeftEl) dealsLeftEl.textContent = Math.floor(stock.length / 10);
  if (completedEl) completedEl.textContent = completed;

  const boardHeight = Math.max(300, window.innerHeight - 110);
  const cardHeight = 122;

  columns.forEach((col, ci) => {
    const colEl = document.createElement("div");
    colEl.className = "column";
    colEl.dataset.col = ci;

    const faceDownCount = col.filter(c => !c.faceUp).length;
    const faceUpCount = col.length - faceDownCount;
    const maxTotalHeight = Math.max(220, boardHeight - cardHeight - 20);

    const faceDownStep = 20;
    const faceDownHeight = faceDownCount * faceDownStep;

    let faceUpStep = 34;
    if (faceUpCount > 1) {
      const remain = maxTotalHeight - faceDownHeight;
      faceUpStep = Math.min(34, Math.floor(remain / (faceUpCount - 1)));
      faceUpStep = Math.max(18, faceUpStep);
    }

    const getMarginBottom = (idx) => {
      const isFaceDown = !col[idx].faceUp;
      const step = isFaceDown ? faceDownStep : faceUpStep;
      if (idx === col.length - 1) return 0;
      return step - cardHeight;
    };

    colEl.ondragover = (e) => {
      e.preventDefault();
      colEl.style.background = "rgba(255,255,255,0.12)";
    };
    colEl.ondragleave = () => {
      colEl.style.background = "";
    };
    colEl.ondrop = (e) => {
      e.preventDefault();
      colEl.style.background = "";
      const raw = e.dataTransfer.getData("text/plain");
      if (!raw) return;
      const payload = JSON.parse(raw);
      handleDrop(payload, ci);
    };

    col.forEach((card, idx) => {
      const el = document.createElement("div");
      el.className = "card" + (card.faceUp ? "" : " face-down");
      el.style.marginBottom = getMarginBottom(idx) + "px";

      if (card.faceUp) {
        const isRed = card.suit === 1 || card.suit === 2;
        el.style.color = isRed ? "#c00" : "#000";

        const corner = document.createElement("div");
        corner.className = "corner";
        corner.textContent = `${rankText(card.rank)}${SUITS[card.suit]}`;
        el.appendChild(corner);
      }

      if (card.faceUp && canMove(ci, idx)) {
        el.draggable = true;
        el.ondragstart = (e) => {
          e.dataTransfer.setData("text/plain", JSON.stringify({ col: ci, idx }));
          e.dataTransfer.effectAllowed = "move";
          setTimeout(() => { el.style.opacity = "0.4"; }, 0);
        };
        el.ondragend = () => {
          el.style.opacity = "1";
        };
      } else {
        el.draggable = false;
      }

      el.ondragover = (e) => {
        e.preventDefault();
      };

      colEl.appendChild(el);
    });

    board.appendChild(colEl);
  });
}

function canMove(fromCol, cardIdx) {
  const col = columns[fromCol];
  const card = col[cardIdx];
  if (!card.faceUp) return false;
  for (let i = cardIdx; i < col.length - 1; i++) {
    if (col[i].suit !== col[i + 1].suit) return false;
    if (col[i].rank !== col[i + 1].rank + 1) return false;
  }
  return true;
}

function canPlace(targetCol, card) {
  const col = columns[targetCol];
  if (col.length === 0) return true;
  const top = col[col.length - 1];
  return top.faceUp && top.rank === card.rank + 1;
}

function handleDrop(payload, targetCol) {
  const { col: fromCol, idx } = payload;
  if (fromCol === targetCol) return;

  const movingCard = columns[fromCol][idx];
  if (!canPlace(targetCol, movingCard)) return;

  pushHistory();

  const moved = columns[fromCol].splice(idx);
  columns[targetCol].push(...moved);

  const srcCol = columns[fromCol];
  if (srcCol.length > 0 && !srcCol[srcCol.length - 1].faceUp) {
    srcCol[srcCol.length - 1].faceUp = true;
  }

  moves++;
  checkCompleted();
  render();
  checkWin();
}

function checkCompleted() {
  for (let ci = 0; ci < columns.length; ci++) {
    const col = columns[ci];
    if (col.length < 13) continue;

    const last13 = col.slice(-13);
    if (last13[0].rank !== 13 || !last13[0].faceUp) continue;

    let ok = true;
    for (let i = 0; i < 12; i++) {
      if (last13[i].suit !== last13[i + 1].suit ||
          last13[i].rank !== last13[i + 1].rank + 1) {
        ok = false;
        break;
      }
    }

    if (ok) {
      col.splice(-13);
      completed++;
      if (col.length > 0 && !col[col.length - 1].faceUp) {
        col[col.length - 1].faceUp = true;
      }
    }
  }
}

function undo() {
  if (history.length === 0) return;
  const snap = history.pop();
  columns = snap.columns;
  stock = snap.stock;
  completed = snap.completed;
  moves = snap.moves;
  render();
}

function dealRow() {
  if (stock.length < 10) return;

  pushHistory();

  for (let i = 0; i < 10; i++) {
    const card = stock.pop();
    card.faceUp = true;
    columns[i].push(card);
  }

  moves++;
  checkCompleted();
  render();
}

function checkWin() {
  if (completed === 8) {
    clearInterval(timerInterval);

    const user = JSON.parse(localStorage.getItem("user") || "null");
    const isGuest = localStorage.getItem("guest") === "true";

    const finish = () => {
      alert(`通关！用时 ${seconds} 秒，步数 ${moves}`);
      location.href = "/index.html";
    };

    if (!isGuest && user && user.id) {
      fetch("/api/record", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: user.id,
          difficulty: String(difficulty),
          durationSeconds: seconds,
          moves: moves,
          completed: true,
        }),
        keepalive: true
      })
        .then((res) => res.json())
        .then((data) => {
          console.log("record saved:", data);
          finish();
        })
        .catch((err) => {
          console.error("record save failed:", err);
          finish();
        });
    } else {
      finish();
    }
  }
}

initGame();