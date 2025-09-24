import React from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import Layout from './components/Layout/Layout';
import Dashboard from './pages/Dashboard';
import Upload from './pages/Upload';
import Search from './pages/Search';
import Mapping from './pages/Mapping';
import Bundles from './pages/Bundles';
import Consent from './pages/Consent';
import Audit from './pages/Audit';
import Sync from './pages/Sync';
import './index.css';

function App() {
  return (
    <Router>
      <div className="min-h-screen bg-gray-50 font-medical">
        <Routes>
          <Route path="/" element={<Layout />}>
            <Route index element={<Dashboard />} />
            <Route path="/upload" element={<Upload />} />
            <Route path="/search" element={<Search />} />
            <Route path="/mapping" element={<Mapping />} />
            <Route path="/bundles" element={<Bundles />} />
            <Route path="/consent" element={<Consent />} />
            <Route path="/audit" element={<Audit />} />
            <Route path="/sync" element={<Sync />} />
          </Route>
        </Routes>
      </div>
    </Router>
  );
}

export default App;
