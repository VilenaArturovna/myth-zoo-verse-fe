import { useEffect } from 'react';
import { Outlet, ScrollRestoration } from 'react-router';
import { restoreSession } from '@/auth/bootstrap';
import { Toaster } from './Toast';
import { PlatformHeader } from './PlatformHeader';

export default function Layout() {
  useEffect(() => { void restoreSession(); }, []);
  return <div className="app-shell">
    <a className="skip-link" href="#main">Перейти к содержимому</a>
    <PlatformHeader />
    <main id="main" className="container main"><Outlet /></main>
    <footer className="footer"><div className="container footer-inner"><span>Платформа вышивки</span><span>Ваше творчество. Ваш темп.</span></div></footer>
    <Toaster />
    <ScrollRestoration />
  </div>;
}
