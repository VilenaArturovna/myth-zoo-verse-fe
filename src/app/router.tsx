import { createBrowserRouter } from "react-router";

import WorldPage from "@/pages/WorldPage";
import ProfilePage from "@/pages/ProfilePage";
import LoginPage from "@/pages/LoginPage.tsx";

export const router = createBrowserRouter([
    { path: "/", element: <WorldPage /> },
    { path: "/login", element: <LoginPage /> },
    { path: "/profile", element: <ProfilePage /> },
]);
