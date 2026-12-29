"use client";

import { useEffect, useState } from "react";

// Same key the admin panel uses, so the theme is shared
const THEME_KEY = "oxin_theme";

export function useTheme() {
  const [theme, setTheme] = useState("light");

  // When the page opens, read the saved theme and apply it
  useEffect(() => {
    const saved = localStorage.getItem(THEME_KEY) === "dark" ? "dark" : "light";
    setTheme(saved);
    document.documentElement.setAttribute("data-theme", saved);
  }, []);

  // Switch between dark and light, then save the choice
  function toggleTheme() {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    document.documentElement.setAttribute("data-theme", next);
    localStorage.setItem(THEME_KEY, next);
  }

  return { theme: theme, toggleTheme: toggleTheme };
}
