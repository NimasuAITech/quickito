import { createContext, useContext } from "react";

export interface AuthContextValue {
  authed: boolean;
  setAuthed: (v: boolean) => void;
}

export const AuthContext = createContext<AuthContextValue>({
  authed: false,
  setAuthed: () => {},
});

export function useAuth(): AuthContextValue {
  return useContext(AuthContext);
}

