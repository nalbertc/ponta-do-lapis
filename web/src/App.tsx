import "../src/styles/tailwind.css"
import { AuthContextProvider } from "./contexts/AuthContext"
import { GlobalContextProvider } from "./contexts/GlobalContext"
import { WebRoutes } from "./routes"

function App() {

  return (
    <GlobalContextProvider>
      <AuthContextProvider>
        <WebRoutes />
      </AuthContextProvider>
    </GlobalContextProvider>
  )
}

export default App
