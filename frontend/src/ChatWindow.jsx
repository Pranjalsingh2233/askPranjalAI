import React, { useContext, useState, useEffect, useRef } from "react";
import Chat from "./Chat";
import { MyContext } from "./MyContext";
import { useCookies } from "react-cookie";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { toast } from "react-toastify";
import { API_URL } from "./config";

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

  const textareaRef = useRef(null);
  const navigate = useNavigate();
  const [cookies, removeCookie] = useCookies([]);

  const activeThread = allThreads.find((t) => t.threadId === currThreadId);

  const createNewChat = () => {
    setNewChat(true);
    setPrompt("");
    setReply(null);
    setCurrThreadId("new");
    setPrevChats([]);
  };

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 180)}px`;
  }, [prompt]);

  const getReply = async (overridePrompt) => {
    const rawPrompt = typeof overridePrompt === "string" ? overridePrompt : prompt;
    const trimmedPrompt = rawPrompt.trim();
    if (!trimmedPrompt || loading) return;

    const wasNewChat = prevChats.length === 0;
    setLoading(true);
    setNewChat(false);
    setReply(null);
    setPrompt("");
    setPrevChats((prev) => [...prev, { role: "user", content: trimmedPrompt }]);

    const options = {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        message: trimmedPrompt,
        id: currThreadId,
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
      if (wasNewChat) {
        setNewChat(true);
      }
      toast.error(err.message || "Something went wrong. Please try again.", {
        position: "bottom-left",
      });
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
          toast.error("You should login first", {
            position: "bottom-left",
          });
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
        toast.success(message, {
          position: "bottom-left",
        });
        createNewChat();
        setUser(null);
        setTimeout(() => {
          navigate("/login");
        }, 500);
      }
    } catch (err) {
      console.log(err);
      setIsLoggingOut(false);
      toast.error("Failed to log out", { position: "bottom-left" });
    }
  };

  const canSend = Boolean(prompt.trim()) && !loading;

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
        <p className="info">
          AskPranjal can make mistakes. Verify important details.
        </p>
      </div>
    </main>
  );
}
