import React, { useState, useEffect } from 'react';
import { socket } from './services/socket';
import { Shield, Flame, HeartPulse, Radio, AlertTriangle, PlusCircle, CheckCircle2 } from 'lucide-react';

export default function App() {
  const [activeTab, setActiveTab] = useState('dispatcher');
  const [isConnected, setIsConnected] = useState(socket.connected);
  const [incidents, setIncidents] = useState([
    {
      _id: '1',
      title: 'Multi-Vehicle Collision on Highway 1',
      type: 'accident',
      severity: 'critical',
      status: 'pending',
      location: { address: 'A1 Highway, Sector 4' },
      assignedAgencies: ['police', 'medical'],
      createdAt: new Date().toISOString(),
    },
    {
      _id: '2',
      title: 'Commercial Building Fire',
      type: 'fire',
      severity: 'high',
      status: 'dispatched',
      location: { address: 'Main Street, Block B' },
      assignedAgencies: ['fire', 'police'],
      createdAt: new Date().toISOString(),
    },
  ]);

  const [newTitle, setNewTitle] = useState('');
  const [newType, setNewType] = useState('accident');
  const [newSeverity, setNewSeverity] = useState('high');
  const [newAddress, setNewAddress] = useState('');
  const [selectedAgencies, setSelectedAgencies] = useState(['police', 'medical']);

  useEffect(() => {
    function onConnect() {
      setIsConnected(true);
    }
    function onDisconnect() {
      setIsConnected(false);
    }
    function onNewIncident(incident) {
      setIncidents((prev) => [incident, ...prev]);
    }
    function onIncidentUpdated(updated) {
      setIncidents((prev) =>
        prev.map((inc) => (inc._id === updated._id ? updated : inc))
      );
    }

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('incident:new', onNewIncident);
    socket.on('incident:updated', onIncidentUpdated);

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('incident:new', onNewIncident);
      socket.off('incident:updated', onIncidentUpdated);
    };
  }, []);

  const handleCreateIncident = (e) => {
    e.preventDefault();
    if (!newTitle || !newAddress) return;

    const incident = {
      _id: Date.now().toString(),
      title: newTitle,
      type: newType,
      severity: newSeverity,
      status: 'pending',
      location: { address: newAddress },
      assignedAgencies: selectedAgencies,
      createdAt: new Date().toISOString(),
    };

    setIncidents([incident, ...incidents]);
    socket.emit('incident:new', incident);

    setNewTitle('');
    setNewAddress('');
  };

  const updateStatus = (id, newStatus) => {
    setIncidents((prev) =>
      prev.map((inc) => (inc._id === id ? { ...inc, status: newStatus } : inc))
    );
  };

  return (
    <div style={{ maxWidth: '1200px', margin: '0 auto', padding: '24px', fontFamily: 'sans-serif' }}>
      {/* Header */}
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #334155', paddingBottom: '16px', marginBottom: '24px' }}>
        <div>
          <h1 style={{ fontSize: '24px', fontWeight: 'bold', color: '#f8fafc', margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Radio color="#ef4444" size={28} /> Emergency Response & Dispatch System
          </h1>
          <p style={{ color: '#94a3b8', margin: '4px 0 0 0', fontSize: '14px' }}>
            Multi-Agency Real-Time Coordination Hub (PUSL3120)
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', background: isConnected ? '#064e3b' : '#7f1d1d', padding: '6px 14px', borderRadius: '20px', fontSize: '13px', fontWeight: 600 }}>
          <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: isConnected ? '#10b981' : '#ef4444' }}></span>
          {isConnected ? 'WebSocket Live' : 'Reconnecting...'}
        </div>
      </header>

      {/* Agency Navigation Tabs */}
      <nav style={{ display: 'flex', gap: '8px', marginBottom: '24px' }}>
        {[
          { id: 'dispatcher', label: 'Call Intake / Dispatcher', icon: AlertTriangle, color: '#f59e0b' },
          { id: 'police', label: 'Police Dispatch', icon: Shield, color: '#3b82f6' },
          { id: 'medical', label: 'Ambulance / Hospital', icon: HeartPulse, color: '#10b981' },
          { id: 'fire', label: 'Fire & Rescue', icon: Flame, color: '#ef4444' },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                padding: '10px 18px',
                borderRadius: '8px',
                border: 'none',
                cursor: 'pointer',
                fontWeight: 600,
                fontSize: '14px',
                backgroundColor: isActive ? tab.color : '#1e293b',
                color: isActive ? '#ffffff' : '#94a3b8',
                transition: 'all 0.2s',
              }}
            >
              <Icon size={18} /> {tab.label}
            </button>
          );
        })}
      </nav>

      {/* Main Grid: Intake Form + Incident Feed */}
      <div style={{ display: 'grid', gridTemplateColumns: activeTab === 'dispatcher' ? '1fr 2fr' : '1fr', gap: '24px' }}>
        {/* Incident Form (Only on Dispatcher Tab) */}
        {activeTab === 'dispatcher' && (
          <div style={{ background: '#1e293b', padding: '20px', borderRadius: '12px', height: 'fit-content', border: '1px solid #334155' }}>
            <h2 style={{ fontSize: '18px', fontWeight: 'bold', margin: '0 0 16px 0', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <PlusCircle size={20} color="#38bdf8" /> Log New Emergency
            </h2>

            <form onSubmit={handleCreateIncident} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '13px', color: '#cbd5e1', marginBottom: '4px' }}>Incident Title</label>
                <input
                  type="text"
                  placeholder="e.g. Armed Robbery / Road Crash"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  style={{ width: '100%', padding: '8px 12px', borderRadius: '6px', border: '1px solid #475569', background: '#0f172a', color: '#fff', boxSizing: 'border-box' }}
                  required
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '13px', color: '#cbd5e1', marginBottom: '4px' }}>Location Address</label>
                <input
                  type="text"
                  placeholder="Street / Junction / Landmark"
                  value={newAddress}
                  onChange={(e) => setNewAddress(e.target.value)}
                  style={{ width: '100%', padding: '8px 12px', borderRadius: '6px', border: '1px solid #475569', background: '#0f172a', color: '#fff', boxSizing: 'border-box' }}
                  required
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '13px', color: '#cbd5e1', marginBottom: '4px' }}>Type</label>
                  <select
                    value={newType}
                    onChange={(e) => setNewType(e.target.value)}
                    style={{ width: '100%', padding: '8px', borderRadius: '6px', border: '1px solid #475569', background: '#0f172a', color: '#fff' }}
                  >
                    <option value="accident">Accident</option>
                    <option value="crime">Crime / Police</option>
                    <option value="fire">Fire Incident</option>
                    <option value="medical_emergency">Medical Urgent</option>
                  </select>
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '13px', color: '#cbd5e1', marginBottom: '4px' }}>Severity</label>
                  <select
                    value={newSeverity}
                    onChange={(e) => setNewSeverity(e.target.value)}
                    style={{ width: '100%', padding: '8px', borderRadius: '6px', border: '1px solid #475569', background: '#0f172a', color: '#fff' }}
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                    <option value="critical">Critical</option>
                  </select>
                </div>
              </div>

              <button
                type="submit"
                style={{
                  marginTop: '12px',
                  background: '#ef4444',
                  color: '#fff',
                  border: 'none',
                  padding: '10px',
                  borderRadius: '6px',
                  fontWeight: 'bold',
                  cursor: 'pointer',
                }}
              >
                Broadcast Incident (Socket.IO)
              </button>
            </form>
          </div>
        )}

        {/* Live Feed */}
        <div>
          <h2 style={{ fontSize: '18px', fontWeight: 'bold', margin: '0 0 16px 0' }}>
            Active Emergency Incidents ({incidents.length})
          </h2>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {incidents.map((inc) => (
              <div
                key={inc._id}
                style={{
                  background: '#1e293b',
                  borderRadius: '10px',
                  padding: '16px',
                  border: '1px solid #334155',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
              >
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
                    <span
                      style={{
                        fontSize: '11px',
                        textTransform: 'uppercase',
                        fontWeight: 700,
                        padding: '2px 8px',
                        borderRadius: '4px',
                        background: inc.severity === 'critical' ? '#991b1b' : inc.severity === 'high' ? '#c2410c' : '#0369a1',
                        color: '#fff',
                      }}
                    >
                      {inc.severity}
                    </span>
                    <h3 style={{ margin: 0, fontSize: '16px', color: '#f8fafc' }}>{inc.title}</h3>
                  </div>

                  <p style={{ margin: '4px 0', fontSize: '13px', color: '#94a3b8' }}>
                    📍 {inc.location?.address} • Status: <strong style={{ color: '#38bdf8' }}>{inc.status}</strong>
                  </p>

                  <div style={{ display: 'flex', gap: '6px', marginTop: '8px' }}>
                    {inc.assignedAgencies?.map((agency) => (
                      <span key={agency} style={{ fontSize: '11px', background: '#334155', color: '#cbd5e1', padding: '2px 6px', borderRadius: '4px' }}>
                        {agency.toUpperCase()}
                      </span>
                    ))}
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '8px' }}>
                  {inc.status === 'pending' && (
                    <button
                      onClick={() => updateStatus(inc._id, 'dispatched')}
                      style={{ background: '#2563eb', color: '#fff', border: 'none', padding: '6px 12px', borderRadius: '6px', cursor: 'pointer', fontSize: '13px' }}
                    >
                      Dispatch Units
                    </button>
                  )}
                  {inc.status === 'dispatched' && (
                    <button
                      onClick={() => updateStatus(inc._id, 'resolved')}
                      style={{ background: '#16a34a', color: '#fff', border: 'none', padding: '6px 12px', borderRadius: '6px', cursor: 'pointer', fontSize: '13px', display: 'flex', alignItems: 'center', gap: '4px' }}
                    >
                      <CheckCircle2 size={14} /> Resolve
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
