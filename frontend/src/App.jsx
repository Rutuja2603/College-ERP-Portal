import { BrowserRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";

import { AuthProvider } from "./context/AuthContext";
import AppRoutes from "./routes/AppRoutes";
import SessionGuard from "./components/common/SessionGuard";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
      staleTime: 30_000,
    },
  },
});

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AuthProvider>
          <AppRoutes />
          <SessionGuard />
          <ToastContainer position="top-right" autoClose={3500} newestOnTop />
        </AuthProvider>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
