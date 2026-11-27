import { createBrowserRouter, createRoutesFromElements, Navigate, Route } from "react-router-dom";
import AppLayout from "../components/layout/AppLayout";
import AcademiesPage from "../pages/AcademiesPage";
import AcademyDetailPage from "../pages/AcademyDetailPage";
import AcademyFormPage from "../pages/AcademyFormPage";
import AccountPage from "../pages/AccountPage";
import ForgotPasswordPage from "../pages/ForgotPasswordPage";
import LoginPage from "../pages/LoginPage";
import LogsPage from "../pages/LogsPage";
import NotFoundPage from "../pages/NotFoundPage";
import ResetPasswordPage from "../pages/ResetPasswordPage";
import SettingsPage from "../pages/SettingsPage";
import { GuestRoute, ProtectedRoute } from "./guards";

export const router = createBrowserRouter(
  createRoutesFromElements(
    <>
      <Route element={<GuestRoute />}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      </Route>
      <Route path="/reset-password" element={<ResetPasswordPage />} />
      <Route element={<ProtectedRoute />}>
        <Route element={<AppLayout />}>
          <Route index element={<Navigate to="/academies" replace />} />
          <Route path="/academies" element={<AcademiesPage />} />
          <Route path="/academies/new" element={<AcademyFormPage />} />
          <Route path="/academies/:id" element={<AcademyDetailPage />} />
          <Route path="/logs" element={<LogsPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/account" element={<AccountPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Route>
    </>,
  ),
);
