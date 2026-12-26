import React, { useContext, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import axios from "axios";
import { toast } from "react-toastify";
import "./auth.css";
import { MyContext } from "./MyContext";
import { API_URL } from "./config";

const Login = () => {
  const { setUser } = useContext(MyContext);
  const navigate = useNavigate();
  const [inputValue, setInputValue] = useState({
    email: "",
    password: "",
  });
  const { email, password } = inputValue;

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
        `${API_URL}/api/login`,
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
      handleError("Unable to sign in right now.");
    }
    setInputValue({
      email: "",
      password: "",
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
          <h2>Welcome back</h2>
          <p className="authSubtitle">Sign in to continue to AskPranjal.</p>
          <form onSubmit={handleSubmit}>
            <div className="formField">
              <label htmlFor="login-email">Email</label>
              <input
                id="login-email"
                type="email"
                name="email"
                value={email}
                placeholder="you@example.com"
                onChange={handleOnChange}
                autoComplete="email"
              />
            </div>
            <div className="formField">
              <label htmlFor="login-password">Password</label>
              <input
                id="login-password"
                type="password"
                name="password"
                value={password}
                placeholder="Enter your password"
                onChange={handleOnChange}
                autoComplete="current-password"
              />
            </div>
            <button type="submit">Sign in</button>
            <span className="fix-color">
              Don't have an account? <Link to="/signup">Create one</Link>
            </span>
          </form>
        </div>
      </div>
    </div>
  );
};

export default Login;
