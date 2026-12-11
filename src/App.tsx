import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom';
import { useEffect } from 'react';
import { AuthProvider } from '@/lib/auth-context';
import { CartProvider } from '@/lib/cart-context';
import { Layout } from '@/components/Layout';
import { NotFound } from '@/components/NotFound';
import { HomePage } from '@/pages/HomePage';
import { CatalogPage } from '@/pages/CatalogPage';
import { CategoryPage } from '@/pages/CategoryPage';
import { CourseDetailPage } from '@/pages/CourseDetailPage';
import { InstructorsPage } from '@/pages/InstructorsPage';
import { InstructorPage } from '@/pages/InstructorPage';
import { BlogListPage } from '@/pages/BlogListPage';
import { BlogPostPage } from '@/pages/BlogPostPage';
import { SearchPage } from '@/pages/SearchPage';
import { CartPage } from '@/pages/CartPage';
import { AuthPage } from '@/pages/AuthPage';
import { AccountPage } from '@/pages/AccountPage';
import { MyCoursesPage } from '@/pages/MyCoursesPage';
import { AboutPage } from '@/pages/AboutPage';
import { ContactPage } from '@/pages/ContactPage';
import { LegalPage } from '@/pages/LegalPage';
import { CheckoutPage } from '@/pages/CheckoutPage';
import { PaymentSuccessPage } from '@/pages/PaymentSuccessPage';
import { PaymentCancelPage } from '@/pages/PaymentCancelPage';
import { AdminPage } from '@/pages/admin/AdminPage';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

export default function App() {
  return (
    <AuthProvider>
      <CartProvider>
        <BrowserRouter>
          <ScrollToTop />
          <Routes>
            <Route element={<Layout />}>
              <Route path="/" element={<HomePage />} />
              <Route path="/formations" element={<CatalogPage />} />
              <Route path="/formations/:slug" element={<CategoryPage />} />
              <Route path="/formation/:slug" element={<CourseDetailPage />} />
              <Route path="/formateurs" element={<InstructorsPage />} />
              <Route path="/formateur/:slug" element={<InstructorPage />} />
              <Route path="/blog" element={<BlogListPage />} />
              <Route path="/blog/:slug" element={<BlogPostPage />} />
              <Route path="/recherche" element={<SearchPage />} />
              <Route path="/panier" element={<CartPage />} />
              <Route path="/checkout" element={<CheckoutPage />} />
              <Route path="/paiement/success" element={<PaymentSuccessPage />} />
              <Route path="/paiement/cancel" element={<PaymentCancelPage />} />
              <Route path="/connexion" element={<AuthPage />} />
              <Route path="/compte" element={<AccountPage />} />
              <Route path="/mes-formations" element={<MyCoursesPage />} />
              <Route path="/a-propos" element={<AboutPage />} />
              <Route path="/contact" element={<ContactPage />} />
              <Route path="/cgv" element={<LegalPage type="cgv" />} />
              <Route path="/confidentialite" element={<LegalPage type="confidentialite" />} />
              <Route path="/remboursement" element={<LegalPage type="remboursement" />} />
              <Route path="/mentions-legales" element={<LegalPage type="mentions" />} />
              <Route path="/admin/*" element={<AdminPage />} />
              <Route path="*" element={<NotFound />} />
            </Route>
          </Routes>
        </BrowserRouter>
      </CartProvider>
    </AuthProvider>
  );
}
