import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider, useAuth } from './AuthProvider';
import { Layout } from './Layout';
import { ToastProvider, Loading } from '@/components/ui';
import { isConfigured } from '@/lib/supabase';
import { LoginPage, ResetPasswordPage, UpdatePasswordPage } from '@/features/auth/AuthPages';
import { lazy, Suspense, type ComponentType, type ReactNode } from 'react';

/** Chargement à la demande des écrans (un fichier JS par module fonctionnel). */
function lazyNamed<M extends Record<string, unknown>>(load: () => Promise<M>, name: keyof M) {
  return lazy(async () => ({ default: (await load())[name] as ComponentType }));
}
const DashboardPage = lazyNamed(() => import('@/features/dashboard/DashboardPage'), 'DashboardPage');
const EquipmentListPage = lazyNamed(() => import('@/features/equipment/EquipmentListPage'), 'EquipmentListPage');
const EquipmentDetailPage = lazyNamed(() => import('@/features/equipment/EquipmentDetailPage'), 'EquipmentDetailPage');
const EquipmentFormPage = lazyNamed(() => import('@/features/equipment/EquipmentFormPage'), 'EquipmentFormPage');
const WorkOrderListPage = lazyNamed(() => import('@/features/work-orders/WorkOrderListPage'), 'WorkOrderListPage');
const WorkOrderEditPage = lazyNamed(() => import('@/features/work-orders/WorkOrderEditPage'), 'WorkOrderEditPage');
const WorkOrderDetailPage = lazyNamed(() => import('@/features/work-orders/WorkOrderDetailPage'), 'WorkOrderDetailPage');
const WorkRequestsPage = lazyNamed(() => import('@/features/work-requests/WorkRequestsPage'), 'WorkRequestsPage');
const PlanningListPage = lazyNamed(() => import('@/features/planning/PlanningListPage'), 'PlanningListPage');
const PlanBoardPage = lazyNamed(() => import('@/features/planning/PlanBoardPage'), 'PlanBoardPage');
const MyTasksPage = lazyNamed(() => import('@/features/technician/MyTasksPage'), 'MyTasksPage');
const MyTaskDetailPage = lazyNamed(() => import('@/features/technician/MyTaskDetailPage'), 'MyTaskDetailPage');
const NotificationsPage = lazyNamed(() => import('@/features/notifications/NotificationsPage'), 'NotificationsPage');
const UsersPage = lazyNamed(() => import('@/features/admin/UsersPage'), 'UsersPage');
const StaffPage = lazyNamed(() => import('@/features/admin/StaffPage'), 'StaffPage');
const AuditPage = lazyNamed(() => import('@/features/admin/AuditPage'), 'AuditPage');
const InventoryPage = lazyNamed(() => import('@/features/inventory/InventoryPage'), 'InventoryPage');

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
    return <div className="setup-missing"><h1>Configuration manquante</h1><p>Définir <code>VITE_SUPABASE_URL</code> et <code>VITE_SUPABASE_PUBLISHABLE_KEY</code> (voir <code>.env.example</code>).</p><p><small>Variables Supabase vues lors de la compilation : {__SUPABASE_ENV_NAMES__ || 'aucune'}. Après un ajout de variable, il faut redéployer.</small></p></div>;
  }
  return (
    <QueryClientProvider client={qc}>
      <ToastProvider>
        <AuthProvider>
          <BrowserRouter basename={import.meta.env.BASE_URL}>
            <Suspense fallback={<Loading />}>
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
            </Suspense>
          </BrowserRouter>
        </AuthProvider>
      </ToastProvider>
    </QueryClientProvider>
  );
}
