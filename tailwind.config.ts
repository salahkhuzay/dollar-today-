import type { Config } from "tailwindcss";
const config: Config = { content: ["./app/**/*.{js,ts,jsx,tsx,mdx}", "./components/**/*.{js,ts,jsx,tsx,mdx}"], theme: { extend: { colors: { ink: "#111827", gold: "#d7a94b", sand: "#f6f7f9" } } }, plugins: [] };
export default config;
