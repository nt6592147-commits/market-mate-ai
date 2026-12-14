/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { DemoSwitcherBar } from './components/DemoSwitcherBar';
import { ToastContainer } from './components/ToastContainer';
import { AppProvider, useApp } from './context/AppContext';
import { AdminPortal } from './pages/admin/AdminPortal';
import { CartPage, CheckoutPage } from './pages/customer/CartCheckoutPages';
import { CustomerAccountPage } from './pages/customer/CustomerAccountPage';
import { CustomerHomePage } from './pages/customer/CustomerHomePage';
import { CustomerLayout } from './pages/customer/CustomerLayout';
import { ExploreProductsPage } from './pages/customer/ExploreProductsPage';
import { MarketMateAssistantPage } from './pages/customer/MarketMateAssistantPage';
import { MarketDetailPage, MarketsExplorerPage } from './pages/customer/MarketsPages';
import { OrderConfirmationPage, OrdersPage } from './pages/customer/OrdersPages';
import { PriceComparisonPage } from './pages/customer/PriceComparisonPage';
import { PriceReportsPage } from './pages/customer/PriceReportsPage';
import { ProductDetailPage } from './pages/customer/ProductDetailPage';
import { SellerDetailPage, SellerDirectoryPage } from './pages/customer/SellersPages';
import { ShoppingPlannerPage } from './pages/customer/ShoppingPlannerPage';
import { SellerPortal } from './pages/seller/SellerPortal';

const AppRouter: React.FC = () => {
  const { nav } = useApp();

  const renderCustomerPage = () => {
    switch (nav.page) {
      case 'home':
        return <CustomerHomePage />;
      case 'explore':
        return <ExploreProductsPage />;
      case 'product-detail':
        return <ProductDetailPage />;
      case 'markets':
        return <MarketsExplorerPage />;
      case 'market-detail':
        return <MarketDetailPage />;
      case 'sellers':
        return <SellerDirectoryPage />;
      case 'seller-detail':
        return <SellerDetailPage />;
      case 'compare':
        return <PriceComparisonPage />;
      case 'assistant':
        return <MarketMateAssistantPage />;
      case 'planner':
        return <ShoppingPlannerPage />;
      case 'cart':
        return <CartPage />;
      case 'checkout':
        return <CheckoutPage />;
      case 'order-confirmation':
        return <OrderConfirmationPage />;
      case 'orders':
        return <OrdersPage />;
      case 'price-reports':
        return <PriceReportsPage />;
      case 'account':
        return <CustomerAccountPage />;
      default:
        return <CustomerHomePage />;
    }
  };

  return (
    <div className="min-h-screen flex flex-col">
      <DemoSwitcherBar />
      {nav.role === 'seller' ? (
        <SellerPortal />
      ) : nav.role === 'admin' ? (
        <AdminPortal />
      ) : (
        <CustomerLayout>{renderCustomerPage()}</CustomerLayout>
      )}
      <ToastContainer />
    </div>
  );
};

export default function App() {
  return (
    <AppProvider>
      <AppRouter />
    </AppProvider>
  );
}
