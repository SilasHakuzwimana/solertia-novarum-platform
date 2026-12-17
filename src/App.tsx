import { Suspense, lazy } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import Layout from "./site/Layout";
import { PRODUCTS, SERVICE_AREAS } from "./site/content";
import { AcademyPage, ApplyPage, PlacementPage } from "./site/pages/Academy";
import { InternshipsPage } from "./site/pages/Internships";
import { AboutPage, ContactPage, NotFoundPage, PrivacyPage, StartPage } from "./site/pages/Company";
import { CareersPage } from "./site/pages/Careers";
import Home from "./site/pages/Home";
import { PricingPage } from "./site/pages/Pricing";
import { DashboardProductPage, ProductPage, ProductsPage } from "./site/pages/Products";
import { ServicePage, ServicesPage } from "./site/pages/Services";

// Staff screens load separately, so visitors never download them.
const AdminDashboard = lazy(() => import("./components/AdminDashboard"));
const Register = lazy(() => import("./components/dashboard/Register"));
const VerifyEmail = lazy(() => import("./components/dashboard/VerifyEmail"));

export default function App() {
  return (
    <Suspense fallback={null}>
      <Routes>
        <Route path="/admin" element={<AdminDashboard />} />
        <Route path="/register" element={<Register />} />
        <Route path="/verify-email" element={<VerifyEmail />} />
        <Route path="/login" element={<Navigate to="/admin" replace />} />
        <Route element={<Layout />}>
          <Route path="/" element={<Home />} />
          <Route path="/services" element={<ServicesPage />} />
          {SERVICE_AREAS.map((s) => (
            <Route key={s.slug} path={`/services/${s.slug}`} element={<ServicePage area={s} />} />
          ))}
          <Route path="/products" element={<ProductsPage />} />
          {PRODUCTS.map((p) => (
            <Route key={p.slug} path={`/products/${p.slug}`} element={<ProductPage product={p} />} />
          ))}
          <Route path="/products/:slug" element={<DashboardProductPage />} />
          <Route path="/academy" element={<AcademyPage />} />
          <Route path="/academy/placement" element={<PlacementPage />} />
          <Route path="/academy/internships" element={<InternshipsPage />} />
          <Route path="/academy/apply" element={<ApplyPage />} />
          <Route path="/pricing" element={<PricingPage />} />
          <Route path="/careers" element={<CareersPage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/start" element={<StartPage />} />
          <Route path="/contact" element={<ContactPage />} />
          <Route path="/privacy" element={<PrivacyPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </Suspense>
  );
}
