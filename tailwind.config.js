/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        baseBlue: "#0052FF",
        ink: "#0f172a"
      },
      boxShadow: {
        card: "0 6px 30px rgba(0,0,0,0.08)"
      },
      borderRadius: {
        '2xl': '1rem',
      }
    },
  },
  plugins: [],
}
