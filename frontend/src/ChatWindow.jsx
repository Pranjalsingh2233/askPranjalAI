import React, { useContext, useState, useEffect, useRef } from "react";
import Chat from "./Chat";
import { MyContext } from "./MyContext";
import { useCookies } from "react-cookie";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { toast } from "react-toastify";
import { API_URL } from "./config";

const ALLOWED_IMAGE_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
]);
const ALLOWED_TEXT_EXTENSIONS = new Set([
  "txt",
  "md",
  "csv",
  "json",
  "xml",
  "js",
  "jsx",
  "mjs",
  "cjs",
  "ts",
  "tsx",
  "py",
  "java",
  "c",
  "cpp",
  "h",
  "cs",
  "go",
  "rs",
  "php",
  "rb",
  "html",
  "css",
  "scss",
  "sql",
  "sh",
  "yml",
  "yaml",
  "log",
  "ini",
  "toml",
]);
const MAX_IMAGE_BYTES = 4 * 1024 * 1024;
const MAX_TEXT_BYTES = 1 * 1024 * 1024;
const FILE_ACCEPT =
  "image/png,image/jpeg,image/webp,image/gif,.txt,.md,.csv,.json,.xml,.js,.jsx,.mjs,.cjs,.ts,.tsx,.py,.java,.c,.cpp,.h,.cs,.go,.rs,.php,.rb,.html,.css,.scss,.sql,.sh,.yml,.yaml,.log,.ini,.toml";

const formatBytes = (bytes) => {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

const readAsDataURL = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error("Failed to read image"));
    reader.readAsDataURL(file);
  });

export default function ChatWindow() {
  const {
    prompt,
    setPrompt,
    setReply,
    currThreadId,
    setCurrThreadId,
    allThreads,
    prevChats,
    setPrevChats,
    setNewChat,
    user,
    setUser,
    setIsCollapsed,
  } = useContext(MyContext);
  const [loading, setLoading] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [attachment, setAttachment] = useState(null);

  const textareaRef = useRef(null);
  const fileInputRef = useRef(null);
  const navigate = useNavigate();
  const [cookies, removeCookie] = useCookies([]);

  const activeThread = allThreads.find((t) => t.threadId === currThreadId);

  const createNewChat = () => {
    setNewChat(true);
    setPrompt("");
    setReply(null);
    setAttachment(null);
    setCurrThreadId("new");
    setPrevChats([]);
  };

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 180)}px`;
  }, [prompt]);

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    const ext = file.name.includes(".")
      ? file.name.split(".").pop().toLowerCase()
      : "";
    const isImage = ALLOWED_IMAGE_TYPES.has(file.type);
    const isText =
      !isImage &&
      (file.type.startsWith("text/") ||
        file.type === "application/json" ||
        ALLOWED_TEXT_EXTENSIONS.has(ext));

    if (!isImage && !isText) {
      toast.error("Only images (PNG/JPG/WebP/GIF) and text/code files are supported.");
      return;
    }

    if (isImage && file.size > MAX_IMAGE_BYTES) {
      toast.error("Image must be 4 MB or smaller.");
      return;
    }

    if (isText && file.size > MAX_TEXT_BYTES) {
      toast.error("Text/code file must be 1 MB or smaller.");
      return;
    }

    try {
      const data = isImage ? await readAsDataURL(file) : await file.text();
      setAttachment({
        name: file.name,
        kind: isImage ? "image" : "text",
        mimeType: file.type || (isImage ? "image/png" : "text/plain"),
        size: file.size,
        data,
      });
    } catch (err) {
      console.log(err);
      toast.error("Could not read the selected file.");
    }
  };

  const getReply = async (overridePrompt) => {
    const usingOverride = typeof overridePrompt === "string";
    const rawPrompt = usingOverride ? overridePrompt : prompt;
    const trimmedPrompt = rawPrompt.trim();
    const activeAttachment = usingOverride ? null : attachment;

    if ((!trimmedPrompt && !activeAttachment) || loading) return;

    const displayPrompt =
      trimmedPrompt ||
      (activeAttachment.kind === "image"
        ? "Analyze this image."
        : `Review ${activeAttachment.name}`);
    const attachmentMeta = activeAttachment
      ? {
          name: activeAttachment.name,
          kind: activeAttachment.kind,
          mimeType: activeAttachment.mimeType,
          size: activeAttachment.size,
        }
      : undefined;

    const wasNewChat = prevChats.length === 0;
    setLoading(true);
    setNewChat(false);
    setReply(null);
    setPrompt("");
    if (!usingOverride) setAttachment(null);

    setPrevChats((prev) => [
      ...prev,
      {
        role: "user",
        content: displayPrompt,
        ...(attachmentMeta ? { attachments: [attachmentMeta] } : {}),
      },
    ]);

    const options = {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        message: trimmedPrompt,
        id: currThreadId,
        ...(activeAttachment ? { attachment: activeAttachment } : {}),
      }),
      credentials: "include",
    };

    try {
      const res = await fetch(`${API_URL}/api/chat`, options);
      const data = await res.json().catch(() => null);

      if (!res.ok || !data?.data) {
        throw new Error(data?.error || data?.message || "Failed to get response");
      }

      setPrevChats((prev) => [
        ...prev,
        { role: "assistant", content: data.data },
      ]);
      setReply(data.data);

      if (currThreadId === "new" && data.threadId) {
        setCurrThreadId(data.threadId);
      }
    } catch (err) {
      console.log(err);
      setPrevChats((prev) => prev.slice(0, -1));
      setPrompt(trimmedPrompt);
      if (activeAttachment) setAttachment(activeAttachment);
      if (wasNewChat) {
        setNewChat(true);
      }
      toast.error(err.message || "Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      getReply();
    }
  };

  useEffect(() => {
    setIsLoggingOut(false);
  }, []);

  useEffect(() => {
    const handleOutsideClick = () => setIsOpen(false);

    document.addEventListener("click", handleOutsideClick);
    return () => document.removeEventListener("click", handleOutsideClick);
  }, []);

  useEffect(() => {
    if (isLoggingOut) return;

    const verifyCookie = async () => {
      try {
        const { data } = await axios.post(
          `${API_URL}/api`,
          {},
          { withCredentials: true }
        );
        const { status, user: verifiedUser } = data;
        if (status) {
          setUser(verifiedUser);
        } else {
          await axios.post(
            `${API_URL}/api/logout`,
            {},
            { withCredentials: true }
          );
          createNewChat();
          toast.error("You should login first");
          setTimeout(() => {
            navigate("/login");
          }, 500);
        }
      } catch (err) {
        console.log(err);
      }
    };
    verifyCookie();
  }, [cookies, user, removeCookie]); // eslint-disable-line react-hooks/exhaustive-deps

  const Logout = async () => {
    setIsLoggingOut(true);
    try {
      const { data } = await axios.post(
        `${API_URL}/api/logout`,
        {},
        { withCredentials: true }
      );
      const { success, message } = data;
      if (success) {
        toast.success(message);
        createNewChat();
        setUser(null);
        setTimeout(() => {
          navigate("/login");
        }, 500);
      }
    } catch (err) {
      console.log(err);
      setIsLoggingOut(false);
      toast.error("Failed to log out");
    }
  };

  const canSend = (Boolean(prompt.trim()) || Boolean(attachment)) && !loading;

  return (
    <main className="chatWindow">
      <header className="navbar">
        <div className="navbarLeft">
          <button
            type="button"
            className="menuBtn"
            aria-label="Open sidebar"
            onClick={() => setIsCollapsed(true)}
          >
            <i className="fa-solid fa-bars"></i>
          </button>
          <span className="navTitle">
            {activeThread ? activeThread.title : "AskPranjal"}
          </span>
        </div>

        <div className="navbarRight">
          <span className="statusPill">
            <span className="statusDot"></span>
            Auto
          </span>
          <div className="userIconDiv">
            <div
              className="userIcon"
              role="button"
              tabIndex={0}
              aria-label="Open account menu"
              onClick={(e) => {
                e.stopPropagation();
                setIsOpen((prev) => !prev);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.stopPropagation();
                  setIsOpen((prev) => !prev);
                }
              }}
            >
              {user ? (
                user[0].toUpperCase()
              ) : (
                <i className="fa-solid fa-user"></i>
              )}
            </div>
          </div>
        </div>
      </header>

      {isOpen && (
        <div className="dropdown" onClick={(e) => e.stopPropagation()}>
          <div className="dropdownUser">
            <i className="fa-solid fa-circle-user"></i>
            <span>{user || "Account"}</span>
          </div>
          <div className="dropdownItem">
            <i className="fa-solid fa-gear"></i>
            Settings
          </div>
          <div className="dropdownItem danger" onClick={Logout}>
            <i className="fa-solid fa-arrow-right-from-bracket"></i>
            Log out
          </div>
        </div>
      )}

      <Chat loading={loading} onSelectStarter={getReply} />

      <div className="chatInput">
        <div className="inputBox">
          {attachment && (
            <div className="attachmentPreviewRow">
              <div className="attachmentPreviewChip">
                {attachment.kind === "image" ? (
                  <img
                    src={attachment.data}
                    alt={attachment.name}
                    className="attachmentThumb"
                  />
                ) : (
                  <span className="attachmentFileIcon">
                    <i className="fa-regular fa-file-code"></i>
                  </span>
                )}
                <div className="attachmentMeta">
                  <span className="attachmentName">{attachment.name}</span>
                  <span className="attachmentSize">
                    {formatBytes(attachment.size)}
                  </span>
                </div>
                <button
                  type="button"
                  className="attachmentRemoveBtn"
                  aria-label="Remove attachment"
                  onClick={() => setAttachment(null)}
                >
                  <i className="fa-solid fa-xmark"></i>
                </button>
              </div>
            </div>
          )}

          <div className="inputRow">
            <input
              ref={fileInputRef}
              type="file"
              accept={FILE_ACCEPT}
              onChange={handleFileChange}
              hidden
            />
            <button
              type="button"
              className="attachBtn"
              aria-label="Attach image or text/code file"
              title="Attach image or text/code file"
              disabled={loading}
              onClick={() => fileInputRef.current?.click()}
            >
              <i className="fa-solid fa-paperclip"></i>
            </button>
            <textarea
              ref={textareaRef}
              rows={1}
              placeholder="Message AskPranjal..."
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              onKeyDown={handleKeyDown}
            />
            <button
              id="submit"
              type="button"
              onClick={() => getReply()}
              disabled={!canSend}
              aria-label="Send message"
            >
              <i className="fa-solid fa-arrow-up"></i>
            </button>
          </div>
        </div>
        <p className="info">
          AskPranjal can make mistakes. Attached files are not saved after the
          request.
        </p>
      </div>
    </main>
  );
}
