import { useEffect, useState } from "react";
import { Outlet } from "react-router";
import Header from "./Header";
import Footer from "./Footer";

export default function Layout() {
  const [isDarkTheme, setIsDarkTheme] = useState(
    () => window.localStorage.getItem("carrental-theme") === "dark",
  );

  useEffect(() => {
    const theme = isDarkTheme ? "dark" : "light";
    document.documentElement.dataset.theme = theme;
    window.localStorage.setItem("carrental-theme", theme);
  }, [isDarkTheme]);

  return (
    <div className="app">
      <Header
        isDarkTheme={isDarkTheme}
        onToggleTheme={() => setIsDarkTheme((current) => !current)}
      />
      <main className="main">
        <Outlet />
      </main>
      <Footer />
    </div>
  );
}