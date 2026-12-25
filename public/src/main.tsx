import { createRoot } from "react-dom/client";
import "@fontsource/metamorphous";
import "@fontsource-variable/saira/standard.css";
import "./index.css";
import { App } from "./App";

createRoot(document.getElementById("root")!).render(<App />);
