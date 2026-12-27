import React, { useContext, useState, useEffect, useRef } from "react";
import { MyContext } from "./MyContext";
import { PulseLoader } from "react-spinners";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeHighlight from "rehype-highlight";
import "highlight.js/styles/github.css";

const STARTER_PROMPTS = [
  {
    icon: "fa-solid fa-code",
    title: "Debug async code",
    desc: "Spot issues or explain tricky logic",
    prompt: "Help me debug a JavaScript async/await function step by step.",
  },
  {
    icon: "fa-solid fa-book-open",
    title: "Explain JWT auth",
    desc: "Break down concepts clearly",
    prompt: "Explain how JWT authentication works in simple terms with an example.",
  },
  {
    icon: "fa-regular fa-file-lines",
    title: "Draft a README",
    desc: "Write clean project docs quickly",
    prompt: "Write a clean, concise README template for a full-stack web app.",
  },
  {
    icon: "fa-solid fa-database",
    title: "MongoDB indexing",
    desc: "Speed up common queries",
    prompt: "Give me practical MongoDB indexing tips for faster chat thread queries.",
  },
];

const extractText = (node) => {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(extractText).join("");
  if (React.isValidElement(node)) return extractText(node.props.children);
  return "";
};

function CopyButton({ text, className = "copy-btn", label = "Copy" }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch (err) {
      console.log(err);
    }
  };

  return (
    <button
      type="button"
      className={className}
      onClick={handleCopy}
      title={copied ? "Copied" : label}
      aria-label={copied ? "Copied" : label}
    >
      <i className={copied ? "fa-solid fa-check" : "fa-regular fa-copy"}></i>
      <span>{copied ? "Copied" : label}</span>
    </button>
  );
}

function CodeBlock({ children, ...props }) {
  const codeText = extractText(children).replace(/\n$/, "");

  return (
    <div className="codeBlockWrapper">
      <CopyButton text={codeText} className="copy-btn code-copy-btn" />
      <pre {...props}>{children}</pre>
    </div>
  );
}

const markdownComponents = {
  pre: CodeBlock,
  a: (props) => <a {...props} target="_blank" rel="noopener noreferrer" />,
  table: (props) => (
    <div className="tableWrapper">
      <table {...props} />
    </div>
  ),
};

export default function Chat({ loading, onSelectStarter }) {
  const { newChat, prevChats, reply } = useContext(MyContext);
  const [latestReply, setLatestReply] = useState(null);
  const bottomRef = useRef(null);

  useEffect(() => {
    if (reply === null) {
      setLatestReply(null);
      return;
    }

    const content = reply.split(" ");
    let idx = 0;
    setLatestReply("");
    const interval = setInterval(() => {
      setLatestReply(content.slice(0, idx + 1).join(" "));
      idx++;
      if (idx >= content.length) clearInterval(interval);
    }, 30);

    return () => clearInterval(interval);
  }, [reply]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "auto" });
  }, [prevChats, latestReply, loading, newChat]);

  return (
    <div className="chatScrollArea">
      {newChat && prevChats.length === 0 ? (
        <section className="newChat">
          <img
            src="/askpranjal-mark.svg"
            alt="AskPranjal"
            className="brandMark heroMark"
          />
          <h1>How can I help today?</h1>
          <p className="heroSubtitle">
            Ask a question, debug code, or draft something quick.
          </p>
          <div className="starterGrid">
            {STARTER_PROMPTS.map((item) => (
              <button
                key={item.title}
                type="button"
                className="starterCard"
                onClick={() => onSelectStarter?.(item.prompt)}
              >
                <span className="starterIcon">
                  <i className={item.icon}></i>
                </span>
                <span className="starterText">
                  <strong>{item.title}</strong>
                  <span>{item.desc}</span>
                </span>
              </button>
            ))}
          </div>
        </section>
      ) : (
        <div className="chats">
          {prevChats.map((chat, idx) => {
            const isLastMessage = idx === prevChats.length - 1;
            const isTypingAssistant =
              isLastMessage && chat.role === "assistant" && latestReply !== null;
            const contentToRender = isTypingAssistant
              ? latestReply
              : chat.content;

            return (
              <div
                className={chat.role === "user" ? "userDiv" : "gptDiv"}
                key={idx}
              >
                {chat.role === "user" ? (
                  <div className="userMessage">
                    {chat.attachments?.length > 0 && (
                      <div className="msgAttachments">
                        {chat.attachments.map((att, attIdx) => (
                          <span className="msgAttachmentChip" key={attIdx}>
                            <i
                              className={
                                att.kind === "image"
                                  ? "fa-regular fa-image"
                                  : "fa-regular fa-file-code"
                              }
                            ></i>
                            <span>{att.name}</span>
                          </span>
                        ))}
                      </div>
                    )}
                    <p className="userMessageText">{chat.content}</p>
                  </div>
                ) : (
                  <>
                    <img
                      src="/askpranjal-mark.svg"
                      alt="AskPranjal"
                      className="brandMark assistantMark"
                    />
                    <div className="assistantBody">
                      <ReactMarkdown
                        remarkPlugins={[remarkGfm]}
                        rehypePlugins={[rehypeHighlight]}
                        components={markdownComponents}
                      >
                        {contentToRender}
                      </ReactMarkdown>
                      {!isTypingAssistant || latestReply === chat.content ? (
                        <div className="messageActions">
                          <CopyButton
                            text={chat.content}
                            className="copy-btn msg-copy-btn"
                          />
                        </div>
                      ) : null}
                    </div>
                  </>
                )}
              </div>
            );
          })}

          {loading && (
            <div className="thinkingRow">
              <img
                src="/askpranjal-mark.svg"
                alt="AskPranjal"
                className="brandMark assistantMark"
              />
              <div className="thinkingBubble">
                <PulseLoader color="#c96442" size={5} speedMultiplier={0.75} />
                <span>Thinking...</span>
              </div>
            </div>
          )}

          <div ref={bottomRef} />
        </div>
      )}
    </div>
  );
}
