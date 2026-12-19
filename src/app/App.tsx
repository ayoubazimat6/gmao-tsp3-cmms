import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider, useAuth } from './AuthProvider';
import { Layout } from './Layout';
import { ToastProvider, Loading } from '@/components/ui';
import { isConfigured } from '@/lib/supabase';
import { LoginPage, ResetPasswordPage, UpdatePasswordPage } from '@/features/auth/AuthPages';
import { DashboardPage } from '@/features/dashboard/DashboardPage';
import { EquipmentListPage } from '@/features/equipment/EquipmentListPage';
import { EquipmentDetailPage } from '@/features/equipment/EquipmentDetailPage';
import { EquipmentFormPage } from '@/features/equipment/EquipmentFormPage';
import { WorkOrderListPage } from '@/features/work-orders/WorkOrderListPage';
import { WorkOrderEditPage } from '@/features/work-orders/WorkOrderEditPage';
import { WorkOrderDetailPage } from '@/features/work-orders/WorkOrderDetailPage';
import { WorkRequestsPage } from '@/features/work-requests/WorkRequestsPage';
import { PlanningListPage } from '@/features/planning/PlanningListPage';
import { PlanBoardPage } from '@/features/planning/PlanBoardPage';
import { MyTasksPage } from '@/features/technician/MyTasksPage';
import { MyTaskDetailPage } from '@/features/technician/MyTaskDetailPage';
import { NotificationsPage } from '@/features/notifications/NotificationsPage';
import { UsersPage } from '@/features/admin/UsersPage';
import { StaffPage } from '@/features/admin/StaffPage';
import { AuditPage } from '@/features/admin/AuditPage';
import { InventoryPage } from '@/features/inventory/InventoryPage';
import type { ReactNode } from 'react';

const qc = new QueryClient({ defaultOptions: { queries: { staleTime: 30_000, retry: 1, refetchOnWindowFocus: true } } });

function Protected({ perm, children }: { perm?: string; children: ReactNode }) {
  const { session, loading, can } = useAuth();
  if (loading) return <Loading />;
  if (!session) return <Navigate to="/connexion" replace />;
  if (perm && !can(perm)) return <div className="alert alert-warn">Accès non autorisé pour votre rôle.</div>;
  return <>{children}</>;
}

function Home() {
  const { can, staff } = useAuth();
  // Un technicien arrive directement sur son espace personnel
  if (!can('planning.read') && !can('work_orders.read_all') && staff) return <Navigate to="/mes-taches" replace />;
  return <DashboardPage />;
}

export function App() {
  if (!isConfigured) {
    return <div className="setup-missing"><h1>Configuration manquante</h1><p>Définir <code>VITE_SUPABASE_URL</code> et <code>VITE_SUPABASE_PUBLISHABLE_KEY</code> (voir <code>.env.example</code>).</p></div>;
  }
  return (
    <QueryClientProvider client={qc}>
      <ToastProvider>
        <AuthProvider>
          <BrowserRouter basename={import.meta.env.BASE_URL}>
            <Routes>
              <Route path="/connexion" element={<LoginPage />} />
              <Route path="/mot-de-passe-oublie" element={<ResetPasswordPage />} />
              <Route path="/nouveau-mot-de-passe" element={<UpdatePasswordPage />} />
              <Route element={<Protected><Layout /></Protected>}>
                <Route index element={<Home />} />
                <Route path="equipements" element={<Protected perm="equipment.read"><EquipmentListPage /></Protected>} />
                <Route path="equipements/nouveau" element={<Protected perm="equipment.create"><EquipmentFormPage /></Protected>} />
                <Route path="equipements/:id" element={<Protected perm="equipment.read"><EquipmentDetailPage /></Protected>} />
                <Route path="equipements/:id/modifier" element={<Protected perm="equipment.update"><EquipmentFormPage /></Protected>} />
                <Route path="di" element={<WorkRequestsPage />} />
                <Route path="ot" element={<Protected perm="work_orders.read_all"><WorkOrderListPage /></Protected>} />
                <Route path="ot/nouveau" element={<Protected perm="work_orders.create"><WorkOrderEditPage /></Protected>} />
                <Route path="ot/:id" element={<WorkOrderDetailPage />} />
                <Route path="ot/:id/modifier" element={<Protected perm="work_orders.update"><WorkOrderEditPage /></Protected>} />
                <Route path="planning" element={<Protected perm="planning.read"><PlanningListPage /></Protected>} />
                <Route path="planning/:id" element={<Protected perm="planning.read"><PlanBoardPage /></Protected>} />
                <Route path="mes-taches" element={<MyTasksPage />} />
                <Route path="mes-taches/:assignmentId" element={<MyTaskDetailPage />} />
                <Route path="notifications" element={<NotificationsPage />} />
                <Route path="magasin" element={<Protected perm="inventory.read"><InventoryPage /></Protected>} />
                <Route path="admin/utilisateurs" element={<Protected perm="users.manage"><UsersPage /></Protected>} />
                <Route path="admin/personnel" element={<Protected perm="teams.read"><StaffPage /></Protected>} />
                <Route path="admin/audit" element={<Protected perm="audit.read"><AuditPage /></Protected>} />
                <Route path="*" element={<div className="empty">Page introuvable.</div>} />
              </Route>
            </Routes>
          </BrowserRouter>
        </AuthProvider>
      </ToastProvider>
    </QueryClientProvider>
  );
}
