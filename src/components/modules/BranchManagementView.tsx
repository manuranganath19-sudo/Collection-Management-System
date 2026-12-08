import React, { useEffect, useRef, useState } from 'react';
import { APIProvider, AdvancedMarker, Map as GoogleMap, useMap } from '@vis.gl/react-google-maps';
import { Building2, Edit3, Plus, Power, ShieldAlert, X } from 'lucide-react';
import { useApp } from '../../store/AppContext';
import { Branch } from '../../types/domain';
import { StatusText } from '../ui/KpiCard';

const MAPS_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined;

function GeofenceCircleOverlay({ lat, lng, radiusKm }: { lat: number; lng: number; radiusKm: number }) {
  const map = useMap();
  const circleRef = useRef<google.maps.Circle | null>(null);

  useEffect(() => {
    if (!map || typeof google === 'undefined' || !google.maps) return;
    if (circleRef.current) {
      circleRef.current.setMap(null);
    }
    const circle = new google.maps.Circle({
      map,
      center: { lat, lng },
      radius: radiusKm * 1000,
      strokeColor: '#0052CC',
      strokeOpacity: 0.85,
      strokeWeight: 2,
      fillColor: '#0052CC',
      fillOpacity: 0.14,
    });
    circleRef.current = circle;
    map.panTo({ lat, lng });

    return () => {
      circle.setMap(null);
      circleRef.current = null;
    };
  }, [map, lat, lng, radiusKm]);

  return null;
}

export function BranchManagementView() {
  const { branches, zones, addBranch, updateBranch, toggleBranchStatus, canPerform, quotaExceeded, pushToast } = useApp();
  const [selectedId, setSelectedId] = useState<string>(branches[0]?.id || 'BR-001');
  const [modalMode, setModalMode] = useState<'add' | 'edit' | null>(null);
  const [form, setForm] = useState<Branch>({
    id: '',
    name: '',
    zoneId: 'Z-SOUTH',
    state: 'Karnataka',
    district: '',
    lat: 12.9141,
    lng: 77.6101,
    address: '',
    radiusKm: 50,
    status: 'Active',
  });

  const selectedBranch = branches.find((b) => b.id === selectedId) || branches[0];
  const canCreate = canPerform('branch_management', 'create');
  const canEdit = canPerform('branch_management', 'edit');
  const canDelete = canPerform('branch_management', 'delete');

  const openAdd = () => {
    if (!canCreate) {
      pushToast('Adding a branch requires HO / Branch Admin permission', 'warning');
      return;
    }
    const nextNum = branches.length + 1;
    setForm({
      id: `BR-${String(nextNum).padStart(3, '0')}`,
      name: '',
      zoneId: 'Z-SOUTH',
      state: 'Karnataka',
      district: '',
      lat: 12.9716,
      lng: 77.5946,
      address: '',
      radiusKm: 50,
      status: 'Active',
    });
    setModalMode('add');
  };

  const openEdit = (b: Branch) => {
    if (!canEdit) {
      pushToast('Editing branch geofence requires HO / Branch Admin permission', 'warning');
      return;
    }
    setForm({ ...b });
    setModalMode('edit');
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.district.trim()) {
      pushToast('Branch Name and District are mandatory', 'error');
      return;
    }
    if (modalMode === 'add') {
      addBranch(form);
      setSelectedId(form.id);
    } else if (modalMode === 'edit') {
      updateBranch(form);
    }
    setModalMode(null);
  };

  const zoneStates = zones.find((z) => z.id === form.zoneId)?.states || [];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
            Branch Network &amp; Geofence Configuration
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Configure operational branches, HQ coverage coordinates, and 50 KM default geofence boundaries. Changes propagate immediately across all modules.
          </p>
        </div>
        <button
          type="button"
          onClick={openAdd}
          disabled={!canCreate}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#0052CC] text-white hover:bg-[#0747A6] disabled:opacity-45 transition-colors"
        >
          <Plus className="w-4 h-4" />
          Add Branch
        </button>
      </div>

      {/* Top Split: Branch Geofence Map + Selected Branch Inspector */}
      {selectedBranch && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                Geofence Operational Coverage — {selectedBranch.name} ({selectedBranch.radiusKm} KM Radius)
              </div>
              <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                {selectedBranch.lat.toFixed(4)}, {selectedBranch.lng.toFixed(4)}
              </div>
            </div>
            <div className="h-[360px] w-full relative">
              {MAPS_KEY && !quotaExceeded ? (
                <APIProvider apiKey={MAPS_KEY} language="en" region="IN">
                  <GoogleMap
                    defaultCenter={{ lat: selectedBranch.lat, lng: selectedBranch.lng }}
                    defaultZoom={9}
                    mapId="DEMO_MAP_ID"
                    gestureHandling="greedy"
                    internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
                    style={{ width: '100%', height: '100%' }}
                  >
                    <AdvancedMarker position={{ lat: selectedBranch.lat, lng: selectedBranch.lng }} title={selectedBranch.name}>
                      <div className="px-2.5 py-1 rounded-md bg-[#0052CC] text-white text-[11px] font-semibold shadow-md border border-white">
                        {selectedBranch.name}
                      </div>
                    </AdvancedMarker>
                    <GeofenceCircleOverlay
                      lat={selectedBranch.lat}
                      lng={selectedBranch.lng}
                      radiusKm={selectedBranch.radiusKm}
                    />
                  </GoogleMap>
                </APIProvider>
              ) : (
                <div className="w-full h-full bg-slate-100 dark:bg-slate-950 flex flex-col items-center justify-center p-6 text-center">
                  <div className="w-48 h-48 rounded-full border-2 border-dashed border-[#0052CC] bg-[#0052CC]/10 flex flex-col items-center justify-center">
                    <Building2 className="w-7 h-7 text-[#0052CC] mb-1" />
                    <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">{selectedBranch.name}</div>
                    <div className="text-[11px] font-mono text-[#0052CC]">{selectedBranch.radiusKm} KM Geofence</div>
                  </div>
                  <p className="mt-3 text-[11px] text-slate-500">
                    Schematic Geofence Coverage View · Coordinates {selectedBranch.lat}, {selectedBranch.lng}
                  </p>
                </div>
              )}
            </div>
          </div>

          <div className="lg:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 flex flex-col justify-between">
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-xs font-mono text-[#0052CC] dark:text-blue-400">{selectedBranch.id}</div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">{selectedBranch.name}</h3>
                  <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {selectedBranch.district}, {selectedBranch.state}
                  </div>
                </div>
                <StatusText
                  label={selectedBranch.status}
                  tone={selectedBranch.status === 'Active' ? 'success' : 'danger'}
                />
              </div>

              <div className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                {selectedBranch.address}
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-500">Quick Geofence Radius (KM)</span>
                  <span className="font-mono font-bold text-[#0052CC]">{selectedBranch.radiusKm} KM</span>
                </div>
                <input
                  type="range"
                  min={10}
                  max={100}
                  step={5}
                  disabled={!canEdit}
                  value={selectedBranch.radiusKm}
                  onChange={(e) => updateBranch({ ...selectedBranch, radiusKm: Number(e.target.value) })}
                  className="w-full accent-[#0052CC]"
                />
                <div className="flex justify-between text-[11px] text-slate-400 font-mono">
                  <span>10 KM</span>
                  <span>50 KM (Default)</span>
                  <span>100 KM</span>
                </div>
              </div>
            </div>

            <div className="pt-4 mt-4 border-t border-slate-100 dark:border-slate-800 flex items-center gap-2">
              <button
                type="button"
                disabled={!canEdit}
                onClick={() => openEdit(selectedBranch)}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-[#0052CC] text-white hover:bg-[#0747A6] disabled:opacity-45"
              >
                <Edit3 className="w-3.5 h-3.5" />
                Edit Details
              </button>
              <button
                type="button"
                disabled={!canDelete}
                onClick={() => toggleBranchStatus(selectedBranch.id)}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-45"
              >
                <Power className="w-3.5 h-3.5" />
                {selectedBranch.status === 'Active' ? 'Disable' : 'Enable'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Branch Master Data Grid */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <h3 className="text-sm font-semibold">Branch Master ({branches.length} Locations)</h3>
          <span className="text-xs text-slate-500">Click row to inspect geofence on map</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400 text-left border-b border-slate-200 dark:border-slate-800">
                <th className="py-2.5 px-4 font-semibold">Branch ID</th>
                <th className="py-2.5 px-4 font-semibold">Branch Name</th>
                <th className="py-2.5 px-4 font-semibold">Zone / State</th>
                <th className="py-2.5 px-4 font-semibold">District</th>
                <th className="py-2.5 px-4 font-semibold text-right">Lat / Lng</th>
                <th className="py-2.5 px-4 font-semibold text-right">Radius</th>
                <th className="py-2.5 px-4 font-semibold">Status</th>
                <th className="py-2.5 px-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {branches.map((b) => (
                <tr
                  key={b.id}
                  onClick={() => setSelectedId(b.id)}
                  className={`cursor-pointer transition-colors ${
                    b.id === selectedBranch?.id
                      ? 'bg-blue-50/60 dark:bg-blue-950/30'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                  }`}
                >
                  <td className="py-2.5 px-4 font-mono font-medium text-[#0052CC] dark:text-blue-400">{b.id}</td>
                  <td className="py-2.5 px-4 font-medium text-slate-900 dark:text-slate-100">
                    {b.name} {b.isHq && <span className="text-[10px] text-[#0052CC] font-semibold ml-1">HQ</span>}
                  </td>
                  <td className="py-2.5 px-4 text-slate-600 dark:text-slate-300">
                    {zones.find((z) => z.id === b.zoneId)?.name} · {b.state}
                  </td>
                  <td className="py-2.5 px-4 text-slate-600 dark:text-slate-300">{b.district}</td>
                  <td className="py-2.5 px-4 text-right font-mono text-[11px] text-slate-500">
                    {b.lat.toFixed(4)}, {b.lng.toFixed(4)}
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono">{b.radiusKm} KM</td>
                  <td className="py-2.5 px-4">
                    <StatusText label={b.status} tone={b.status === 'Active' ? 'success' : 'danger'} />
                  </td>
                  <td className="py-2.5 px-4 text-right">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        openEdit(b);
                      }}
                      className="text-xs font-medium text-[#0052CC] dark:text-blue-400 hover:underline mr-3"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (!canDelete) {
                          pushToast('Disable Branch requires HO Admin permission', 'warning');
                          return;
                        }
                        toggleBranchStatus(b.id);
                      }}
                      className="text-xs font-medium text-slate-500 hover:text-[#DE350B]"
                    >
                      {b.status === 'Active' ? 'Disable' : 'Enable'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Branch Modal */}
      {modalMode && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <form
            onSubmit={handleSave}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl w-full max-w-lg shadow-xl overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-sm font-semibold">{modalMode === 'add' ? 'Add New Branch' : `Edit Branch ${form.id}`}</h3>
              <button type="button" onClick={() => setModalMode(null)} className="text-slate-400 hover:text-slate-700">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-medium text-slate-600 dark:text-slate-400 mb-1">Branch ID</label>
                <input
                  value={form.id}
                  disabled={modalMode === 'edit'}
                  onChange={(e) => setForm({ ...form, id: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
                  required
                />
              </div>
              <div>
                <label className="block font-medium text-slate-600 dark:text-slate-400 mb-1">Branch Name</label>
                <input
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                  required
                />
              </div>
              <div>
                <label className="block font-medium text-slate-600 dark:text-slate-400 mb-1">Business Zone</label>
                <select
                  value={form.zoneId}
                  onChange={(e) => {
                    const nextZone = e.target.value;
                    const firstState = zones.find((z) => z.id === nextZone)?.states[0] || '';
                    setForm({ ...form, zoneId: nextZone, state: firstState });
                  }}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                >
                  {zones.map((z) => (
                    <option key={z.id} value={z.id}>
                      {z.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-medium text-slate-600 dark:text-slate-400 mb-1">State</label>
                <select
                  value={form.state}
                  onChange={(e) => setForm({ ...form, state: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                >
                  {zoneStates.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-medium text-slate-600 dark:text-slate-400 mb-1">District</label>
                <input
                  value={form.district}
                  onChange={(e) => setForm({ ...form, district: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                  required
                />
              </div>
              <div>
                <label className="block font-medium text-slate-600 dark:text-slate-400 mb-1">Geofence Radius (KM)</label>
                <input
                  type="number"
                  min={5}
                  max={150}
                  value={form.radiusKm}
                  onChange={(e) => setForm({ ...form, radiusKm: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-600 dark:text-slate-400 mb-1">Latitude</label>
                <input
                  type="number"
                  step="0.0001"
                  value={form.lat}
                  onChange={(e) => setForm({ ...form, lat: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-600 dark:text-slate-400 mb-1">Longitude</label>
                <input
                  type="number"
                  step="0.0001"
                  value={form.lng}
                  onChange={(e) => setForm({ ...form, lng: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-medium text-slate-600 dark:text-slate-400 mb-1">Branch Address</label>
                <input
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>
            </div>
            <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setModalMode(null)}
                className="px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#0052CC] text-white hover:bg-[#0747A6]"
              >
                Save Branch
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
