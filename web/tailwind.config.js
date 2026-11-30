/** @type {import('tailwindcss').Config} */
export default {
  content: ["./src/**/*.tsx", "./index.html"],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        backgroundLight: "#f9f9f9",
        backgroundDark: "#181832",
        // primary: "#6f34ff",
        primary: "#9042FB",
        secondary: "#42A7FB",
        cardDark: "#212445",
        cardLigth: "#fff",
        headerLight: "#FEFEFE",
        headerDark: "#1D1E3C",
        tabsDark: "#171731",
        tabsLigth: "#FAFBFC",
        drawerLigth: "#fff",
        drawerDark: "#2B2E4F",
        despesa: "#E85C70",
        receita: "#22C55E",
        transferencia: "#F6BA60",
      },
      fontFamily: {
        ubuntu: ["Ubuntu", "sans-serif"],
      },
    },
  },
  plugins: [],
};
