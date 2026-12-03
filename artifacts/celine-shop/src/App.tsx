import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from '@/components/ui/toaster';
import { TooltipProvider } from '@/components/ui/tooltip';
import NotFound from '@/pages/not-found';
import { Route, Switch, Router as WouterRouter } from 'wouter';
import { Layout } from './components/layout';

// Lazy loading pages or direct imports. Direct imports for simplicity
import Login from './pages/login';
import Dashboard from './pages/dashboard';
import Products from './pages/products/index';
import NewProduct from './pages/products/new';
import ProductDetail from './pages/products/[id]';
import EditProduct from './pages/products/edit';
import Sales from './pages/sales/index';
import SalesToday from './pages/sales/today';
import NewSale from './pages/sales/new';
import SaleDetail from './pages/sales/[id]';
import Customers from './pages/customers/index';
import CustomerDetail from './pages/customers/[id]';
import Reports from './pages/reports/index';
import Inventory from './pages/inventory';
import CategoryCatalogue from './pages/catalogue/[category]';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: (failureCount, error: any) => {
        if (error?.status === 401 || error?.response?.status === 401) return false;
        return failureCount < 2;
      },
    },
  },
});

function Router() {
  return (
    <Switch>
      <Route path="/login" component={Login} />
      <Route path="/">
        <Layout><Dashboard /></Layout>
      </Route>
      <Route path="/catalogue/:category">
        <Layout><CategoryCatalogue /></Layout>
      </Route>
      <Route path="/products/new">
        <Layout><NewProduct /></Layout>
      </Route>
      <Route path="/products/:id/edit">
        <Layout><EditProduct /></Layout>
      </Route>
      <Route path="/products/:id">
        <Layout><ProductDetail /></Layout>
      </Route>
      <Route path="/products">
        <Layout><Products /></Layout>
      </Route>
      <Route path="/inventory">
        <Layout><Inventory /></Layout>
      </Route>
      <Route path="/sales/today">
        <Layout><SalesToday /></Layout>
      </Route>
      <Route path="/sales/new">
        <Layout><NewSale /></Layout>
      </Route>
      <Route path="/sales/:id">
        <Layout><SaleDetail /></Layout>
      </Route>
      <Route path="/sales">
        <Layout><Sales /></Layout>
      </Route>
      <Route path="/customers/:id">
        <Layout><CustomerDetail /></Layout>
      </Route>
      <Route path="/customers">
        <Layout><Customers /></Layout>
      </Route>
      <Route path="/reports">
        <Layout><Reports /></Layout>
      </Route>
      <Route>
        <Layout><NotFound /></Layout>
      </Route>
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, '')}>
          <Router />
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
