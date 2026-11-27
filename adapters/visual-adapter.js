(() => {
  const STYLE_ID = "webadapt-reading-style";

  globalThis.webadaptVisualAdapter = {
    toggle() {
      const existingStyle = document.getElementById(STYLE_ID);

      // Remove the adaptation if it is already active.
      if (existingStyle) {
        existingStyle.remove();
        return false;
      }

      const style = document.createElement("style");
      style.id = STYLE_ID;

      style.textContent = `
        html {
          font-size: 120% !important;
        }

        body {
          line-height: 1.6 !important;
        }

        :focus-visible {
          outline: 3px solid #005fcc !important;
          outline-offset: 3px !important;
        }

        @media (prefers-reduced-motion: reduce) {
          *,
          *::before,
          *::after {
            animation-duration: 0.01ms !important;
            transition-duration: 0.01ms !important;
            scroll-behavior: auto !important;
          }
        }
      `;

      document.documentElement.appendChild(style);

      return true;
    }
  };
})();