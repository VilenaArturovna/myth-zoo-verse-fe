import { createBrowserRouter } from 'react-router';
import Layout from '@/components/Layout';
import { RouteError, StatusPage } from '@/components/StatusPage';
import { ProtectedRoute } from '@/auth/guards';
import '@/auth/linkToken';
import WorldPage from '@/pages/WorldPage';
import ProfilePage from '@/pages/ProfilePage';
import ReviewPage from '@/pages/ReviewPage';
import ReportsPage from '@/pages/ReportsPage';
import ReportPage, { NewReportPage } from '@/pages/ReportPage';
import LoginPage from '@/pages/LoginPage';
import RegisterPage from '@/pages/RegisterPage';
import { EmailRequestPage, TokenPage } from '@/pages/RecoveryPage';
import GalleryPage from '@/pages/GalleryPage';
import GalleryReportPage from '@/pages/GalleryReportPage';
import MyEmbroideryPage from '@/embroidery/MyEmbroideryPage';
import NewEmbroideryPage from '@/embroidery/ProjectForm';
import EmbroideryProjectPage from '@/embroidery/EmbroideryProjectPage';
import EmbroideryStatisticsPage from '@/embroidery/EmbroideryStatisticsPage';
import EmbroideryCatalogPage from '@/embroidery/EmbroideryCatalogPage';
import PublicEmbroideryProjectPage from '@/embroidery/PublicEmbroideryProjectPage';

export const router = createBrowserRouter([{
  element: <Layout />, errorElement: <RouteError />, children: [
    { path: '/', element: <WorldPage /> },
    { path: '/login', element: <LoginPage /> },
    { path: '/register', element: <RegisterPage /> },
    { path: '/forgot-password', element: <EmailRequestPage /> },
    { path: '/auth/resend-verification', element: <EmailRequestPage verification /> },
    { path: '/auth/verify-email', element: <TokenPage /> },
    { path: '/auth/reset-password', element: <TokenPage reset /> },
    { path: '/gallery', element: <GalleryPage /> },
    { path: '/gallery/:id', element: <GalleryReportPage /> },
    { path: '/embroidery/catalog', element: <EmbroideryCatalogPage /> },
    { path: '/embroidery/catalog/:id', element: <PublicEmbroideryProjectPage /> },
    { element: <ProtectedRoute />, children: [
      { path: '/embroidery/my', element: <MyEmbroideryPage /> },
      { path: '/embroidery/new', element: <NewEmbroideryPage /> },
      { path: '/embroidery/statistics', element: <EmbroideryStatisticsPage /> },
      { path: '/embroidery/projects/:id', element: <EmbroideryProjectPage /> },
      { path: '/profile', element: <ProfilePage /> },
      { path: '/reports', element: <ReportsPage /> },
      { path: '/reports/new', element: <NewReportPage /> },
      { path: '/reports/:id', element: <ReportPage /> },
    ] },
    { element: <ProtectedRoute roles={['reviewer', 'admin']} />, children: [
      { path: '/review', element: <ReviewPage /> },
    ] },
    { path: '*', element: <StatusPage title="Страница не найдена" description="Проверьте адрес или выберите раздел в меню." /> },
  ],
}]);
