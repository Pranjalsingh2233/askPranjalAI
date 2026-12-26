const express = require("express");
const Thread = require("../models/thread");
const router = express.Router();
const { getOpenAIApiRes } = require("../utils/openAi");
const { userVerification } = require("../middlewares/verifyUser");

//Get all threads
router.get("/thread", userVerification, async (req, res) => {
  try {
    const allThreads = await Thread.find({ user: req.user._id }).sort({
      updatedAt: -1,
    });
    res.status(200).json(allThreads);
  } catch (err) {
    console.log(err);
    res.status(500).json({ error: "Failed to fetch threads" });
  }
});

//Get specific thread
router.get("/thread/:id", userVerification, async (req, res) => {
  const { id } = req.params;
  try {
    const thread = await Thread.findOne({ _id: id, user: req.user._id });
    if (!thread) {
      return res.status(404).json({ error: "Chats not found" });
    }
    res.status(200).json(thread.messages);
  } catch (err) {
    console.log(err);
    res.status(500).json({ error: "Failed to fetch chats" });
  }
});

//Destroy specific thread
router.delete("/thread/:id", userVerification, async (req, res) => {
  const { id } = req.params;
  try {
    const thread = await Thread.findOneAndDelete({
      _id: id,
      user: req.user._id,
    });
    if (!thread) {
      return res.status(404).json({ error: "Failed to delete chats" });
    }
    res.status(200).json({ success: "Chats deleted successfully" });
  } catch (err) {
    console.log(err);
    res.status(500).json({ error: "Failed to delete chats" });
  }
});

const MAX_HISTORY_MESSAGES = 5;
const MAX_MESSAGE_CHARS = 1000;
const MAX_HISTORY_CHARS = 4000;

const buildHistoryMessages = (threadMessages = []) => {
  const recent = threadMessages.slice(-MAX_HISTORY_MESSAGES);
  const history = [];
  let totalChars = 0;

  for (let i = recent.length - 1; i >= 0; i--) {
    const { role, content } = recent[i];
    if (!role || !content) continue;

    const trimmed =
      content.length > MAX_MESSAGE_CHARS
        ? content.slice(0, MAX_MESSAGE_CHARS) + "..."
        : content;

    if (totalChars + trimmed.length > MAX_HISTORY_CHARS) {
      break;
    }

    history.unshift({ role, content: trimmed });
    totalChars += trimmed.length;
  }

  return history;
};

//To create threads and chats
router.post("/chat", userVerification, async (req, res) => {
  const { message, id } = req.body;
  if (!id || !message) {
    return res
      .status(400)
      .json({ error: "Please provide all required fields" });
  }
  try {
    let thread = null;
    if (id !== "new") {
      thread = await Thread.findOne({ _id: id, user: req.user._id });
      if (!thread) {
        return res.status(404).json({ error: "Thread not found" });
      }
    }

    const history = thread ? buildHistoryMessages(thread.messages) : [];
    const messages = [...history, { role: "user", content: message }];
    const response = await getOpenAIApiRes(messages);

    if (id === "new") {
      thread = new Thread({
        title: message.slice(0, 24),
        messages: [
          { role: "user", content: message },
          { role: "assistant", content: response },
        ],
        user: req.user._id,
      });
      await thread.save();
    } else {
      thread.messages.push({ role: "user", content: message });
      thread.messages.push({ role: "assistant", content: response });
      await thread.save();
    }

    res.status(200).json({
      success: "Fetched response from openAi successfully",
      data: response,
      threadId: thread._id,
    });
  } catch (err) {
    console.log(err);
    res.status(500).json({ error: "Something went wrong" });
  }
});

router.post("/test", userVerification, async (req, res) => {
  const { mssg } = req.body;
  if (!mssg) {
    return res.status(400).json({ error: "Please provide mssg" });
  }
  try {
    const response = await getOpenAIApiRes(mssg);
    res.json(response);
  } catch (err) {
    console.log(err);
    res.status(500).json({ error: "Something went wrong" });
  }
});

module.exports = router;
