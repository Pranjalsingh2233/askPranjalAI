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
const MAX_ATTACHMENT_TEXT_CHARS = 12000;
const MAX_IMAGE_BYTES = 4 * 1024 * 1024;
const MAX_IMAGE_DATA_URL_LENGTH = Math.ceil((MAX_IMAGE_BYTES * 4) / 3) + 128;
const ALLOWED_IMAGE_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
]);

const validateAttachment = (raw) => {
  if (!raw) return null;

  const kind = raw.kind;
  const name = String(raw.name || "attachment")
    .replace(/[\r\n]/g, " ")
    .trim()
    .slice(0, 120);
  const mimeType = String(raw.mimeType || "").trim().toLowerCase();
  const size =
    typeof raw.size === "number" && Number.isFinite(raw.size) && raw.size >= 0
      ? raw.size
      : 0;

  if (kind === "image") {
    if (!ALLOWED_IMAGE_TYPES.has(mimeType)) {
      throw new Error("Unsupported image type. Use PNG, JPG, WebP, or GIF.");
    }
    if (
      typeof raw.data !== "string" ||
      !raw.data.startsWith(`data:${mimeType};base64,`)
    ) {
      throw new Error("Invalid image data.");
    }
    if (raw.data.length > MAX_IMAGE_DATA_URL_LENGTH) {
      throw new Error("Image must be 4 MB or smaller.");
    }
    return {
      meta: { name: name || "image", kind: "image", mimeType, size },
      data: raw.data,
    };
  }

  if (kind === "text") {
    if (typeof raw.data !== "string") {
      throw new Error("Invalid text file data.");
    }
    const truncated = raw.data.length > MAX_ATTACHMENT_TEXT_CHARS;
    const textContent = truncated
      ? raw.data.slice(0, MAX_ATTACHMENT_TEXT_CHARS) +
        "\n\n[...file truncated to fit token limits]"
      : raw.data;

    return {
      meta: {
        name: name || "file.txt",
        kind: "text",
        mimeType: mimeType || "text/plain",
        size,
      },
      data: textContent,
    };
  }

  throw new Error("Unsupported attachment type.");
};

const buildHistoryMessages = (threadMessages = []) => {
  const recent = threadMessages.slice(-MAX_HISTORY_MESSAGES);
  const history = [];
  let totalChars = 0;

  for (let i = recent.length - 1; i >= 0; i--) {
    const { role, content, attachments } = recent[i];
    if (!role || !content) continue;

    const attachmentNote =
      attachments && attachments.length > 0
        ? `[Attached: ${attachments.map((a) => a.name).join(", ")}] `
        : "";
    const combined = `${attachmentNote}${content}`;

    const trimmed =
      combined.length > MAX_MESSAGE_CHARS
        ? combined.slice(0, MAX_MESSAGE_CHARS) + "..."
        : combined;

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
  const { id, message, attachment: rawAttachment } = req.body;
  const userPrompt = typeof message === "string" ? message.trim() : "";

  if (!id || (!userPrompt && !rawAttachment)) {
    return res
      .status(400)
      .json({ error: "Please provide a message or attachment" });
  }

  let attachment = null;
  try {
    attachment = validateAttachment(rawAttachment);
  } catch (validationErr) {
    return res.status(400).json({ error: validationErr.message });
  }

  const savedContent =
    userPrompt ||
    (attachment.meta.kind === "image"
      ? "Analyze this image."
      : `Review ${attachment.meta.name}`);

  let aiUserContent = savedContent;
  if (attachment?.meta.kind === "image") {
    aiUserContent = [
      { type: "text", text: savedContent },
      { type: "image_url", image_url: { url: attachment.data } },
    ];
  } else if (attachment?.meta.kind === "text") {
    aiUserContent = `Attached file: ${attachment.meta.name}\n\`\`\`\n${attachment.data}\n\`\`\`\n\n${savedContent}`;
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
    const messages = [...history, { role: "user", content: aiUserContent }];
    const response = await getOpenAIApiRes(messages);

    const savedUserMessage = {
      role: "user",
      content: savedContent,
      ...(attachment ? { attachments: [attachment.meta] } : {}),
    };

    if (id === "new") {
      thread = new Thread({
        title: savedContent.slice(0, 24),
        messages: [
          savedUserMessage,
          { role: "assistant", content: response },
        ],
        user: req.user._id,
      });
      await thread.save();
    } else {
      thread.messages.push(savedUserMessage);
      thread.messages.push({ role: "assistant", content: response });
      await thread.save();
    }

    res.status(200).json({
      success: "Fetched response successfully",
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
