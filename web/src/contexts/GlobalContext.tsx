
import { createContext, useContext, useState } from "react";

interface AuthContextType {
  notifications: boolean
  setNotifications: React.Dispatch<React.SetStateAction<boolean>>
  isDarkMode: boolean
  setIsDarkMode: React.Dispatch<boolean>
  loading: boolean
  setLoading: React.Dispatch<React.SetStateAction<boolean>>
  refresh: boolean
  setRefresh: React.Dispatch<React.SetStateAction<boolean>>
  expanded: boolean
  setExpanded: React.Dispatch<React.SetStateAction<boolean>>
  numberNotif: number
  setNumberNotif: React.Dispatch<React.SetStateAction<number>>
}

interface AuthContextProviderProps {
  children: JSX.Element
}

export const GlobalContext = createContext({} as AuthContextType);

export function GlobalContextProvider({ children }: AuthContextProviderProps) {

  const [loading, setLoading] = useState(false);
  const [numberNotif, setNumberNotif] = useState(0);
  const [notifications, setNotifications] = useState(false);
  const [refresh, setRefresh] = useState(false);
  const [expanded, setExpanded] = useState(true);
  const [isDarkMode, setIsDarkMode] = useState(() => {
    const storedTheme = localStorage.getItem('theme');
    return storedTheme ? JSON.parse(storedTheme) : false;
  });



  return (
    <GlobalContext.Provider value={{ notifications, numberNotif, setNumberNotif, setNotifications, isDarkMode, setIsDarkMode, loading, setLoading, expanded, setExpanded, refresh, setRefresh }}>
      {children}
    </GlobalContext.Provider>
  )
}

export function useGlobal() {
  return useContext(GlobalContext);
}