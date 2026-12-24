import React, { useEffect, useState } from 'react';
import type { InstitutionSettings } from '@seatforge/shared-types';
import { ApiError, apiRequest } from '../lib/api';
import { useAuth, useTheme } from '../lib/auth';
import { Banner, Button, FormField, PageHeader, Tabs, useToast } from '../components/UI';

export default function SettingsScreen() {
  const { user } = useAuth();
  const { themePref, setThemePref } = useTheme();
  const { pushToast } = useToast();
  const isAdmin = user?.role === 'ADMINISTRATOR';

  const [tab, setTab] = useState<'personal' | 'institution'>('personal');
  const [curPw, setCurPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [pwMsg, setPwMsg] = useState<string | null>(null);
  const [settings, setSettings] = useState<InstitutionSettings | null>(null);

  useEffect(() => {
    if (isAdmin || user?.role === 'EXAM_COORDINATOR') {
      apiRequest<InstitutionSettings>('/settings/institution')
        .then(setSettings)
        .catch(() => {});
    }
  }, [isAdmin, user]);

  const handlePw = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwMsg(null);
    try {
      await apiRequest('/auth/password', { method: 'POST', body: { currentPassword: curPw, newPassword: newPw } });
      setCurPw('');
      setNewPw('');
      pushToast('Password updated successfully');
    } catch (err) {
      setPwMsg(err instanceof ApiError ? err.message : 'Password update failed');
    }
  };

  const handleSaveInst = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    try {
      await apiRequest('/settings/institution', {
        method: 'PUT',
        body: { institutionName: settings.institutionName, timeZone: settings.timeZone, policy: settings.policy },
      });
      pushToast('Institution settings saved');
    } catch (err) {
      pushToast(err instanceof ApiError ? err.message : 'Save failed', 'danger');
    }
  };

  return (
    <div className="sf-stack">
      <PageHeader title="Settings" description="Personal appearance, account security, and institutional examination policies." />

      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'personal', label: 'Personal Preferences' },
          ...(settings ? [{ id: 'institution' as const, label: 'Institution Policy' }] : []),
        ]}
      />

      {tab === 'personal' && (
        <div className="sf-grid-2">
          <div className="sf-card sf-stack">
            <h2 className="sf-card-title">Appearance</h2>
            <FormField label="Theme" htmlFor="theme-sel">
              <select id="theme-sel" className="sf-select" value={themePref} onChange={(e) => setThemePref(e.target.value as any)}>
                <option value="system">System default</option>
                <option value="light">Light</option>
                <option value="dark">Dark</option>
              </select>
            </FormField>
            <p className="muted" style={{ fontSize: 12.5, margin: 0 }}>
              Both themes are WCAG AA verified for text and seat-map borders.
            </p>
          </div>

          <form onSubmit={handlePw} className="sf-card sf-stack">
            <h2 className="sf-card-title">Change Password</h2>
            {pwMsg && <Banner tone="danger" title="Password error">{pwMsg}</Banner>}
            <FormField label="Current password" htmlFor="cur-pw" required>
              <input id="cur-pw" type="password" className="sf-input" required value={curPw} onChange={(e) => setCurPw(e.target.value)} />
            </FormField>
            <FormField label="New password (min 12 chars)" htmlFor="nxt-pw" required>
              <input id="nxt-pw" type="password" className="sf-input" required minLength={12} value={newPw} onChange={(e) => setNewPw(e.target.value)} />
            </FormField>
            <Button type="submit" variant="primary">Update password</Button>
          </form>
        </div>
      )}

      {tab === 'institution' && settings && (
        <form onSubmit={handleSaveInst} className="sf-card sf-stack" style={{ maxWidth: 640 }}>
          <h2 className="sf-card-title">Institution Defaults</h2>
          <FormField label="Institution name" htmlFor="inst-name">
            <input
              id="inst-name"
              className="sf-input"
              disabled={!isAdmin}
              value={settings.institutionName}
              onChange={(e) => setSettings({ ...settings, institutionName: e.target.value })}
            />
          </FormField>
          <div className="sf-grid-2">
            <FormField label="Time zone" htmlFor="inst-tz">
              <input
                id="inst-tz"
                className="sf-input"
                disabled={!isAdmin}
                value={settings.timeZone}
                onChange={(e) => setSettings({ ...settings, timeZone: e.target.value })}
              />
            </FormField>
            <FormField label="Seats per invigilator" htmlFor="inst-spi">
              <input
                id="inst-spi"
                type="number"
                className="sf-input"
                disabled={!isAdmin}
                value={settings.policy.seatsPerInvigilator}
                onChange={(e) => setSettings({ ...settings, policy: { ...settings.policy, seatsPerInvigilator: Number(e.target.value) } })}
              />
            </FormField>
            <FormField label="Max duties per day" htmlFor="inst-max">
              <input
                id="inst-max"
                type="number"
                className="sf-input"
                disabled={!isAdmin}
                value={settings.policy.maxDutiesPerDay}
                onChange={(e) => setSettings({ ...settings, policy: { ...settings.policy, maxDutiesPerDay: Number(e.target.value) } })}
              />
            </FormField>
            <FormField label="Min duty gap (minutes)" htmlFor="inst-gap">
              <input
                id="inst-gap"
                type="number"
                className="sf-input"
                disabled={!isAdmin}
                value={settings.policy.minDutyGapMinutes}
                onChange={(e) => setSettings({ ...settings, policy: { ...settings.policy, minDutyGapMinutes: Number(e.target.value) } })}
              />
            </FormField>
          </div>
          {isAdmin && <Button type="submit" variant="primary">Save institution policy</Button>}
        </form>
      )}
    </div>
  );
}
