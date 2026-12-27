const express = require("express");
const app = express();
require("dotenv").config();
const cors = require("cors");
const port = process.env.PORT || 8080;
const mongoose = require("mongoose");
const openAiChat = require("./routes/chat");
const userRouter = require("./routes/authRoute");
const cookieParser = require("cookie-parser");

const allowedOrigins = process.env.FRONTEND_URL
  ? process.env.FRONTEND_URL.split(",")
      .map((url) => url.trim().replace(/\/+$/, ""))
      .filter(Boolean)
  : [
      "https://chatgpt-ai-chat.netlify.app",
      "http://localhost:5173",
      "http://127.0.0.1:5173",
    ];

app.use(express.json({ limit: "8mb" }));
app.use(
  cors({
    origin: allowedOrigins,
    methods: ["GET", "POST", "PUT", "DELETE"],
    credentials: true,
  })
);
app.use(cookieParser());

app.get("/health", (req, res) => {
  res.status(200).json({ status: "ok" });
});

app.use("/api", openAiChat);
app.use("/api", userRouter);

mongoose
  .connect(process.env.MONGODB_URI)
  .then(() => console.log("MongoDB Connected"))
  .catch((err) => console.log(err));

app.listen(port, () => {
  console.log(`Server listening on port ${port}`);
});
