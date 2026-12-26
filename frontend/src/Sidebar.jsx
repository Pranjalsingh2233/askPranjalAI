import React, { useContext, useEffect, useCallback } from "react";
import { toast } from "react-toastify";
import { MyContext } from "./MyContext";
import { API_URL } from "./config";

export default function Sidebar() {
  const {
    allThreads,
    setAllThreads,
    currThreadId,
    setNewChat,
    setPrompt,
    setReply,
    setCurrThreadId,
    setPrevChats,
    isCollapsed,
    setIsCollapsed,
  } = useContext(MyContext);

  const getAllThreads = useCallback(async () => {
    try {
      const res = await fetch(`${API_URL}/api/thread`, {
        credentials: "include",
      });
      if (!res.ok) return;
      const data = await res.json();
      if (!Array.isArray(data)) return;
      const filteredData = data.map((thread) => ({
        title: thread.title,
        threadId: thread._id,
      }));
      setAllThreads(filteredData);
    } catch (err) {
      console.log(err);
    }
  }, [setAllThreads]);

  useEffect(() => {
    getAllThreads();
  }, [currThreadId, getAllThreads]);

  const createNewChat = () => {
    setNewChat(true);
    setPrompt("");
    setReply(null);
    setCurrThreadId("new");
    setPrevChats([]);
    setIsCollapsed(false);
  };

  const changeThread = async (id) => {
    setIsCollapsed(false);

    try {
      const res = await fetch(`${API_URL}/api/thread/${id}`, {
        credentials: "include",
      });
      if (!res.ok) {
        toast.error("Failed to load chat", { position: "bottom-left" });
        return;
      }
      const data = await res.json();
      setCurrThreadId(id);
      setPrevChats(Array.isArray(data) ? data : []);
      setNewChat(false);
      setReply(null);
    } catch (err) {
      console.log(err);
      toast.error("Failed to load chat", { position: "bottom-left" });
    }
  };

  const deleteThread = async (id) => {
    try {
      const res = await fetch(`${API_URL}/api/thread/${id}`, {
        method: "DELETE",
        credentials: "include",
      });
      if (!res.ok) {
        toast.error("Failed to delete chat", { position: "bottom-left" });
        return;
      }
      setAllThreads((prev) => prev.filter((thread) => thread.threadId !== id));
      if (id === currThreadId) {
        createNewChat();
      }
    } catch (err) {
      console.log(err);
      toast.error("Failed to delete chat", { position: "bottom-left" });
    }
  };

  return (
    <>
      <div
        className={isCollapsed ? "sidebarBackdrop open" : "sidebarBackdrop"}
        onClick={() => setIsCollapsed(false)}
      />
      <aside className={isCollapsed ? "sidebar open" : "sidebar"}>
        <div className="sidebarHeader">
          <div className="brandLockup" onClick={createNewChat}>
            <img
              src="/askpranjal-mark.svg"
              alt="AskPranjal"
              className="brandMark sidebarMark"
            />
            <span className="brandName">AskPranjal</span>
          </div>
          <button
            type="button"
            className="close-btn"
            aria-label="Close sidebar"
            onClick={() => setIsCollapsed(false)}
          >
            <i className="fa-solid fa-xmark"></i>
          </button>
        </div>

        <button type="button" className="start-btn" onClick={createNewChat}>
          <span className="start-btn-left">
            <i className="fa-solid fa-plus"></i>
            New chat
          </span>
          <i className="fa-regular fa-pen-to-square"></i>
        </button>

        <ul className="history">
          <span className="historyLabel">Recent</span>
          {allThreads.length === 0 ? (
            <div className="historyEmpty">No conversations yet</div>
          ) : (
            allThreads.map((thread) => (
              <li
                key={thread.threadId}
                onClick={() => changeThread(thread.threadId)}
                className={
                  thread.threadId === currThreadId ? "highlighted" : ""
                }
              >
                <span className="historyItemTitle">{thread.title}</span>
                <button
                  type="button"
                  className="deleteThreadBtn"
                  aria-label="Delete conversation"
                  onClick={(e) => {
                    e.stopPropagation();
                    deleteThread(thread.threadId);
                  }}
                >
                  <i className="fa-regular fa-trash-can"></i>
                </button>
              </li>
            ))
          )}
        </ul>

        <div className="sign">
          <p>By Pranjal Singh</p>
        </div>
      </aside>
    </>
  );
}
