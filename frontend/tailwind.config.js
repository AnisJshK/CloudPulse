/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#17243a",
        muted: "#77849a",
        canvas: "#f6f8fc",
        brand: "#5146e5",
      },
      boxShadow: {
        panel: "0 12px 35px rgba(27, 44, 80, 0.06)",
      },
    },
  },
  plugins: [],
};
