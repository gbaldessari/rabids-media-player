import { useEffect } from "react";
import { LucideProvider } from "lucide-react";
import { Tooltip } from "./commons/components/Tooltip";
import { applyCursorSize } from "./commons/cursor";
import { I18nProvider } from "./commons/i18n";
import { startTrail } from "./commons/trail";
import { ViewerPage } from "./pages/viewer/ViewerPage";
import "./commons/styles/app.css";

export default function App() {
  useEffect(() => {
    void applyCursorSize();
    return startTrail();
  }, []);

  return (
    <I18nProvider>
      <LucideProvider size={16} strokeWidth={2}>
        <svg width="0" height="0" aria-hidden="true" style={{ position: "absolute" }}>
          <filter id="light-mark" colorInterpolationFilters="sRGB">
            <feColorMatrix in="SourceGraphic" result="mask" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0.4 0.4 0.2 0 0" />
            <feComposite in="SourceGraphic" in2="mask" operator="in" />
          </filter>
        </svg>
        <ViewerPage />
        <Tooltip />
      </LucideProvider>
    </I18nProvider>
  );
}
