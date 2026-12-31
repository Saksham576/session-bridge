(() => {
  "use strict";

  // --- Two-state color-scheme toggle (follows dark-mode-toggle guidance) ---
  const metaScheme = document.querySelector('meta[name="color-scheme"]');
  const themeBtn = document.getElementById("theme-toggle");
  const systemDark = window.matchMedia("(prefers-color-scheme: dark)");

  function getRenderedScheme() {
    if (metaScheme.content === "dark" || metaScheme.content === "light") {
      return metaScheme.content;
    }
    return systemDark.matches ? "dark" : "light";
  }

  function applyStoredScheme(value) {
    metaScheme.content = value === "light" || value === "dark" ? value : "light dark";
  }

  if (themeBtn && metaScheme) {
    themeBtn.addEventListener("click", () => {
      const target = getRenderedScheme() === "dark" ? "light" : "dark";
      const systemValue = systemDark.matches ? "dark" : "light";
      try {
        if (target === systemValue) {
          localStorage.removeItem("color-scheme");
          applyStoredScheme("light dark");
        } else {
          localStorage.setItem("color-scheme", target);
          applyStoredScheme(target);
        }
      } catch {
        applyStoredScheme(target === systemValue ? "light dark" : target);
      }
    });

    window.addEventListener("storage", (event) => {
      if (event.key === "color-scheme") {
        applyStoredScheme(event.newValue);
      }
    });
  }

  // --- Copy buttons (Invoker Commands + single fallback path) ---
  const timers = new WeakMap();
  let lastMessage = "";

  function reportCopy(button, ok) {
    const tip = button.nextElementSibling;
    if (!tip) return;
    clearTimeout(timers.get(button));
    button.removeAttribute("data-copied");
    button.removeAttribute("data-failed");
    let message = ok ? "Copied" : "Copy failed";
    if (message === lastMessage) message += "\u00A0";
    lastMessage = message;
    tip.textContent = "";
    void button.offsetWidth;
    button.setAttribute(ok ? "data-copied" : "data-failed", "");
    requestAnimationFrame(() => {
      tip.textContent = message;
    });
    timers.set(
      button,
      setTimeout(() => {
        button.removeAttribute("data-copied");
        button.removeAttribute("data-failed");
        tip.textContent = "";
      }, 2000)
    );
  }

  async function copyFromTarget(button, target) {
    const text = target.matches("input, textarea")
      ? target.value
      : target.innerText.trim();
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      reportCopy(button, true);
    } catch {
      reportCopy(button, false);
    }
  }

  if ("CommandEvent" in window) {
    document.addEventListener(
      "command",
      (event) => {
        if (event.command === "--copy" && event.source && event.target) {
          copyFromTarget(event.source, event.target);
        }
      },
      true
    );
  } else {
    document.addEventListener("click", (event) => {
      if (event.defaultPrevented) return;
      const button = event.target.closest('button[command="--copy"]');
      if (!button) return;
      const target = document.getElementById(button.getAttribute("commandfor") || "");
      if (target) copyFromTarget(button, target);
    });
  }

  // --- Accessible tabs (focusgroup + hidden="until-found" + beforematch) ---
  const hasFocusGroup = Object.hasOwn(HTMLElement.prototype, "focusGroup");

  document.querySelectorAll("[data-tabs]").forEach((root) => {
    const tabs = Array.from(root.querySelectorAll('[role="tab"]'));
    const panels = Array.from(root.querySelectorAll('[role="tabpanel"]'));

    function selectTab(selected, { moveFocus = false } = {}) {
      tabs.forEach((tab, idx) => {
        const isActive = tab === selected;
        tab.setAttribute("aria-selected", String(isActive));
        tab.toggleAttribute("focusgroupstart", isActive);
        if (!hasFocusGroup) {
          tab.tabIndex = isActive ? 0 : -1;
        }
        const panel = panels[idx];
        if (panel) {
          if (isActive) {
            panel.hidden = false;
            panel.tabIndex = 0;
          } else {
            panel.hidden = "until-found";
            panel.removeAttribute("tabindex");
          }
        }
      });
      selected.scrollIntoView({ block: "nearest", inline: "nearest" });
      if (moveFocus) selected.focus();
    }

    tabs.forEach((tab) => {
      tab.addEventListener("click", () => selectTab(tab));
      if (!hasFocusGroup) {
        tab.tabIndex = tab.getAttribute("aria-selected") === "true" ? 0 : -1;
        tab.addEventListener("keydown", (event) => {
          const idx = tabs.indexOf(tab);
          let nextIdx = -1;
          if (event.key === "ArrowRight") nextIdx = (idx + 1) % tabs.length;
          else if (event.key === "ArrowLeft") nextIdx = (idx - 1 + tabs.length) % tabs.length;
          else if (event.key === "Home") nextIdx = 0;
          else if (event.key === "End") nextIdx = tabs.length - 1;
          if (nextIdx >= 0) {
            event.preventDefault();
            selectTab(tabs[nextIdx], { moveFocus: true });
          }
        });
      }
    });

    panels.forEach((panel, idx) => {
      panel.addEventListener("beforematch", () => {
        if (tabs[idx]) selectTab(tabs[idx]);
      });
    });
  });
})();
