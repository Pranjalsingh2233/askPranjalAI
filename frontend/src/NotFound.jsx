import React from "react";
import { Link } from "react-router-dom";

export default function NotFound() {
  return (
    <div className="wrapper">
      <div className="child">
        <img
          src="/askpranjal-mark.svg"
          alt="AskPranjal"
          className="brandMark heroMark"
        />
        <h1>404 Not Found</h1>
        <p>
          Where we are, there's only air,
          <br /> A page misplaced, it isn't there.
          <br /> In the void where data fades,
          <br /> Questions linger, answers evade.
          <br /> Not all paths lead where we care.
        </p>
        <Link to="/" className="homeLink">
          <i className="fa-solid fa-arrow-left"></i>
          Back to AskPranjal
        </Link>
      </div>
    </div>
  );
}
