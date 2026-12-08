'use client';

import { createTheme, CssBaseline, ThemeProvider } from "@mui/material";
import { ReactNode, useMemo } from "react";

export function AppTheme({ children }: { children: ReactNode }) {
  const theme = useMemo(() => createTheme({
    palette: {
      mode: "light",
      primary: { main: "#465D91", dark: "#304675", light: "#D9E2FF", contrastText: "#FFFFFF" },
      secondary: { main: "#565F71" },
      background: { default: "#F7F7FA", paper: "#FFFFFF" },
      text: { primary: "#191C22", secondary: "#5D606A" },
      success: { main: "#386A4A" },
      warning: { main: "#8A6100" },
      divider: "#E3E5EC"
    },
    shape: { borderRadius: 18 },
    typography: {
      fontFamily: 'var(--font-roboto), Roboto, "Helvetica Neue", Arial, sans-serif',
      h4: { fontWeight: 700, letterSpacing: "-0.04em" },
      h5: { fontWeight: 700, letterSpacing: "-0.03em" },
      h6: { fontWeight: 650, letterSpacing: "-0.02em" },
      button: { textTransform: "none", fontWeight: 600 }
    },
    components: {
      MuiCard: { styleOverrides: { root: { border: "1px solid #E8E9EF", boxShadow: "0 1px 2px rgba(25,28,34,.04)" } } },
      MuiButton: { styleOverrides: { root: { borderRadius: 999, paddingInline: 18, minHeight: 40 } } },
      MuiOutlinedInput: { styleOverrides: { root: { borderRadius: 14 } } }
    }
  }), []);
  return <ThemeProvider theme={theme}><CssBaseline />{children}</ThemeProvider>;
}
