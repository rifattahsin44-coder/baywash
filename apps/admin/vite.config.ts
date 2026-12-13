import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// BayWash Console: the owner and manager website (PC first, phones too).
export default defineConfig({
  plugins: [react()],
  build: { target: "es2020", sourcemap: false, chunkSizeWarningLimit: 900 },
});
