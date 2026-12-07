import { Routes, Route, Navigate } from 'react-router-dom';
import Layout from './components/Layout.jsx';
import { RequireAuth, RequireRole } from './components/Guards.jsx';
import FileManager from './components/FileManager.jsx';
import Login, { ResetPassword } from './pages/Login.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Sites from './pages/Sites.jsx';
import SiteForm from './pages/SiteForm.jsx';
import SiteDetail from './pages/SiteDetail.jsx';
import ArchitectRecords from './pages/ArchitectRecords.jsx';
import Users from './pages/Users.jsx';
import Logs from './pages/Logs.jsx';
import Settings from './pages/Settings.jsx';

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/reset-password" element={<ResetPassword />} />
      <Route element={<RequireAuth />}>
        <Route element={<Layout />}>
          <Route index element={<Dashboard />} />
          <Route path="sites" element={<Sites />} />
          <Route element={<RequireRole roles={['superadmin', 'architect']} />}>
            <Route path="sites/new" element={<SiteForm />} />
            <Route path="sites/:id/edit" element={<SiteForm />} />
            <Route path="architect-records" element={<ArchitectRecords />} />
          </Route>
          <Route path="sites/:id" element={<SiteDetail />} />
          <Route path="gallery" element={<FileManager key="g" kind="images" gallery title="Image Gallery" subtitle="Photographs of every heritage site you can access, organised by site and category." />} />
          <Route path="bim" element={<FileManager key="b" kind="bim" title="BIM / 5D BIM" subtitle="Building models with geometry, schedule and cost data. IFC, GLB, GLTF, OBJ, STL, FBX and DAE preview in the browser; Revit and Navisworks files are download-only." />} />
          <Route path="arvr" element={<FileManager key="a" kind="arvr" platforms={['AR', 'VR']} title="AR / VR Assets" subtitle="3D assets prepared for augmented and virtual reality, linked to their heritage sites." />} />
          <Route path="metaverse" element={<FileManager key="m" kind="arvr" platforms={['Metaverse']} title="Metaverse Models" subtitle="Assets and asset bundles for metaverse environments." />} />
          <Route path="documents" element={<FileManager key="d" kind="documents" title="Documents" subtitle="Drawings, survey reports, historical records and research papers." />} />
          <Route element={<RequireRole roles={['superadmin']} />}>
            <Route path="users" element={<Users />} />
            <Route path="logs" element={<Logs />} />
          </Route>
          <Route path="settings" element={<Settings />} />
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
