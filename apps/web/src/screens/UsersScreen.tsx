import React, { useEffect, useState } from 'react';
import type { Role, User } from '@seatforge/shared-types';
import { ApiError, apiRequest } from '../lib/api';
import { useAuth } from '../lib/auth';
import { ForbiddenPage } from '../components/AppShell';
import { IconPlus } from '../components/Icons';
import { Banner, Button, Drawer, FormField, PageHeader, StatusPill, useToast } from '../components/UI';

export default function UsersScreen() {
  const { user } = useAuth();
  const { pushToast } = useToast();

  const [users, setUsers] = useState<User[]>([]);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [role, setRole] = useState<Role>('INVIGILATOR');
  const [tempPw, setTempPw] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (user?.role !== 'ADMINISTRATOR') return <ForbiddenPage resource="user management" />;

  const load = () => {
    apiRequest<{ items: User[] }>('/users?pageSize=100')
      .then((r) => setUsers(r.items))
      .catch((e) => setError(e instanceof ApiError ? e.message : 'Failed to load users'));
  };
  useEffect(load, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiRequest<{ user: User; temporaryPassword: string }>('/users', {
        method: 'POST',
        body: { email, fullName, role },
      });
      setTempPw(res.temporaryPassword);
      setEmail('');
      setFullName('');
      setDrawerOpen(false);
      pushToast(`Created user ${res.user.email}`);
      load();
    } catch (err) {
      pushToast(err instanceof ApiError ? err.message : 'Create failed', 'danger');
    }
  };

  const toggleActive = async (u: User) => {
    try {
      await apiRequest(`/users/${u.id}/${u.status === 'ACTIVE' ? 'deactivate' : 'reactivate'}`, { method: 'POST' });
      pushToast(u.status === 'ACTIVE' ? 'User deactivated & sessions revoked' : 'User reactivated');
      load();
    } catch (err) {
      pushToast(err instanceof ApiError ? err.message : 'Action failed', 'danger');
    }
  };

  return (
    <div className="sf-stack">
      <PageHeader
        title="Users & Roles"
        description="Manage institutional accounts and enforce least-privilege role assignments."
        actions={<Button variant="primary" icon={<IconPlus />} onClick={() => setDrawerOpen(true)}>Create user</Button>}
      />

      {error && <Banner tone="danger" title="Error">{error}</Banner>}
      {tempPw && (
        <Banner tone="warning" title="One-time temporary password (shown once)">
          Share securely with the new user: <strong className="mono">{tempPw}</strong>. They will be prompted to change it on first sign-in.
        </Banner>
      )}

      <div className="sf-table-wrap">
        <table className="sf-table">
          <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th><th>Last Login</th><th /></tr></thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id}>
                <td><strong>{u.fullName}</strong></td>
                <td className="mono">{u.email}</td>
                <td><StatusPill tone="info">{u.role}</StatusPill></td>
                <td><StatusPill tone={u.status === 'ACTIVE' ? 'success' : 'danger'}>{u.status}</StatusPill></td>
                <td className="tabular muted">{u.lastLoginAt ? u.lastLoginAt.slice(0, 16).replace('T', ' ') : 'Never'}</td>
                <td style={{ textAlign: 'right' }}>
                  <Button size="sm" variant={u.status === 'ACTIVE' ? 'secondary' : 'primary'} onClick={() => toggleActive(u)}>
                    {u.status === 'ACTIVE' ? 'Deactivate' : 'Reactivate'}
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Drawer open={drawerOpen} title="Create user account" onClose={() => setDrawerOpen(false)}>
        <form onSubmit={handleCreate} className="sf-stack">
          <FormField label="Full name" htmlFor="u-name" required>
            <input id="u-name" className="sf-input" required value={fullName} onChange={(e) => setFullName(e.target.value)} />
          </FormField>
          <FormField label="Email" htmlFor="u-email" required>
            <input id="u-email" type="email" className="sf-input" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </FormField>
          <FormField label="Role" htmlFor="u-role" required>
            <select id="u-role" className="sf-select" value={role} onChange={(e) => setRole(e.target.value as Role)}>
              <option value="INVIGILATOR">INVIGILATOR</option>
              <option value="EXAM_COORDINATOR">EXAM_COORDINATOR</option>
              <option value="VIEWER_AUDITOR">VIEWER_AUDITOR</option>
              <option value="ADMINISTRATOR">ADMINISTRATOR</option>
            </select>
          </FormField>
          <Button type="submit" variant="primary">Create user</Button>
        </form>
      </Drawer>
    </div>
  );
}
