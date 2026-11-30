import { createContext, useContext } from "react";
export const FinancialAccess = createContext(false);
export const useFinancialReadOnly = () => useContext(FinancialAccess);
