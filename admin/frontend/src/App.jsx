import { RouterProvider } from "react-router-dom";
import { Toaster } from "sonner";
import { Tooltip } from "radix-ui";
import { AuthProvider } from "./context/AuthContext";
import { ThemeProvider } from "./context/ThemeContext";
import useTheme from "./hooks/useTheme";
import { router } from "./routes/router";
import "./App.css";

function ThemedToaster() {
  const [theme] = useTheme();
  return <Toaster position="top-center" richColors closeButton theme={theme} />;
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <Tooltip.Provider delayDuration={300}>
          <RouterProvider router={router} />
        </Tooltip.Provider>
        <ThemedToaster />
      </AuthProvider>
    </ThemeProvider>
  );
}
