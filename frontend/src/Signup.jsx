import React, { useContext, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import axios from "axios";
import { toast } from "react-toastify";
import "./auth.css";
import { MyContext } from "./MyContext";
import { API_URL } from "./config";

const Signup = () => {
  const { setUser } = useContext(MyContext);
  const navigate = useNavigate();
  const [inputValue, setInputValue] = useState({
    email: "",
    password: "",
    username: "",
  });
  const { email, password, username } = inputValue;

  const handleOnChange = (e) => {
    const { name, value } = e.target;
    setInputValue({
      ...inputValue,
      [name]: value,
    });
  };

  const handleError = (err) =>
    toast.error(err, {
      position: "bottom-left",
    });
  const handleSuccess = (msg) =>
    toast.success(msg, {
      position: "bottom-left",
    });

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const { data } = await axios.post(
        `${API_URL}/api/signup`,
        {
          ...inputValue,
        },
        { withCredentials: true }
      );
      const { success, message, user } = data;
      if (success) {
        handleSuccess(message);
        setUser(user);
        setTimeout(() => {
          navigate("/");
        }, 500);
      } else {
        handleError(message);
      }
    } catch (error) {
      console.log(error);
      handleError("Unable to create account right now.");
    }
    setInputValue({
      email: "",
      password: "",
      username: "",
    });
  };

  return (
    <div className="container">
      <Link to="/" className="top-text">
        <img
          src="/askpranjal-mark.svg"
          alt="AskPranjal"
          className="brandMark sidebarMark"
        />
        AskPranjal
      </Link>
      <div className="authCenter">
        <div className="form_container">
          <h2>Create account</h2>
          <p className="authSubtitle">Start chatting inside AskPranjal.</p>
          <form onSubmit={handleSubmit}>
            <div className="formField">
              <label htmlFor="signup-email">Email</label>
              <input
                id="signup-email"
                type="email"
                name="email"
                value={email}
                placeholder="you@example.com"
                onChange={handleOnChange}
                autoComplete="email"
              />
            </div>
            <div className="formField">
              <label htmlFor="signup-username">Username</label>
              <input
                id="signup-username"
                type="text"
                name="username"
                value={username}
                placeholder="Choose a username"
                onChange={handleOnChange}
                autoComplete="username"
              />
            </div>
            <div className="formField">
              <label htmlFor="signup-password">Password</label>
              <input
                id="signup-password"
                type="password"
                name="password"
                value={password}
                placeholder="Create a password"
                onChange={handleOnChange}
                autoComplete="new-password"
              />
            </div>
            <button type="submit">Create account</button>
            <span className="fix-color">
              Already have an account? <Link to="/login">Sign in</Link>
            </span>
          </form>
        </div>
      </div>
    </div>
  );
};

export default Signup;
