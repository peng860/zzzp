const express = require("express");
const serverless = require("serverless-http");
const { Pool } = require("pg");
const OpenAI = require("openai");
const crypto = require("crypto");

const app = express();
app.use(express.json());

// 兼容 Netlify 可能传入的两种路径前缀
app.use((req, res, next) => {
  const prefixes = ["/.netlify/functions/api", "/api"];
  for (const prefix of prefixes) {
    if (req.url.startsWith(prefix)) {
      req.url = req.url.slice(prefix.length) || "/";
      break;
    }
  }
  next();
});

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
  max: 1,
  idleTimeoutMillis: 10000,
  connectionTimeoutMillis: 5000
});

function hashPassword(password) {
  return crypto.createHash("sha256").update(password).digest("hex");
}

// 注册
app.post("/register", async (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) {
    return res.status(400).json({ error: "用户名和密码不能为空" });
  }
  try {
    const hash = hashPassword(password);
    const result = await pool.query(
      "INSERT INTO users (username, password_hash) VALUES ($1, $2) RETURNING id, username",
      [username, hash]
    );
    res.json({ ok: true, user: result.rows[0] });
  } catch (e) {
    console.error("register error:", e);
    if (e.code === "23505") {
      return res.status(409).json({ error: "用户名已存在" });
    }
    res.status(500).json({ error: "服务器错误" });
  }
});

// 登录
app.post("/login", async (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) {
      return res.status(400).json({ error: "用户名和密码不能为空" });
    }
    const hash = hashPassword(password);
    const result = await pool.query(
      "SELECT id, username FROM users WHERE username = $1 AND password_hash = $2",
      [username, hash]
    );
    if (result.rows.length === 0) {
      return res.status(401).json({ error: "用户名或密码错误" });
    }
    res.json({ ok: true, user: result.rows[0] });
  } catch (e) {
    console.error("login error:", e);
    res.status(500).json({ error: "服务器错误" });
  }
});

// 保存游戏记录
app.post("/record", async (req, res) => {
  try {
    const { userId, difficulty, durationSeconds, moves, completed } = req.body;
    await pool.query(
      "INSERT INTO game_records (user_id, difficulty, duration_seconds, moves, completed) VALUES ($1,$2,$3,$4,$5)",
      [userId || null, difficulty, durationSeconds, moves, completed]
    );
    res.json({ ok: true });
  } catch (e) {
    console.error("record error:", e);
    res.status(500).json({ error: "服务器错误" });
  }
});

// 统计数据
app.get("/stats/:userId", async (req, res) => {
  try {
    const result = await pool.query(
      "SELECT difficulty, COUNT(*) as plays, SUM(CASE WHEN completed THEN 1 ELSE 0 END) as wins FROM game_records WHERE user_id = $1 GROUP BY difficulty",
      [parseInt(req.params.userId)]
    );
    res.json(result.rows);
  } catch (e) {
    console.error("stats error:", e);
    res.status(500).json({ error: "服务器错误" });
  }
});

// DeepSeek 问答
app.post("/chat", async (req, res) => {
  const { message } = req.body;
  if (!message) return res.status(400).json({ error: "消息不能为空" });

  const client = new OpenAI({
    baseURL: "https://api.deepseek.com",
    apiKey: process.env.DEEPSEEK_API_KEY,
  });

  try {
    const completion = await client.chat.completions.create({
      model: "deepseek-chat",
      messages: [
        { role: "system", content: "你是蜘蛛纸牌游戏的助手，回答关于规则、操作、难度的问题。" },
        { role: "user", content: message },
      ],
    });
    res.json({ reply: completion.choices[0].message.content });
  } catch (e) {
    console.error("chat error:", e);
    res.status(500).json({ error: "AI 服务暂时不可用" });
  }
});

module.exports.handler = serverless(app);