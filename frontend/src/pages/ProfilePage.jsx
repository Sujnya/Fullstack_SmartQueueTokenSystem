import { CheckCircle2, KeyRound, Loader2, Save, ShieldCheck, UserCircle2 } from 'lucide-react';
import { useState } from 'react';
import UserAvatar from '../components/UserAvatar';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import DashboardLayout from '../layouts/DashboardLayout';
import { extractErrorMessage } from '../services/api';
import { authService } from '../services/authService';

export const ProfilePage = () => {
  const { user, updateUserState } = useAuth();
  const { toast } = useToast();

  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [emailNotifications, setEmailNotifications] = useState(
    user?.emailNotifications ?? true
  );
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);

  const hasLocalPassword = user?.hasPassword !== false && user?.authProvider !== 'google';
  const isGoogleLinked = user?.authProvider === 'google' || user?.authProvider === 'both';

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    try {
      setSavingProfile(true);
      const res = await authService.updateProfile({ name, phone, emailNotifications });
      updateUserState(res.data.user);
      toast.success('Profile updated successfully.');
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to update profile.'));
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    try {
      setSavingPassword(true);
      const payload = hasLocalPassword
        ? { currentPassword, newPassword }
        : { newPassword };
      const res = await authService.changePassword(payload);
      if (res?.data) {
        updateUserState({
          ...user,
          hasPassword: true,
          authProvider: res.data.authProvider || user?.authProvider,
        });
      }
      setCurrentPassword('');
      setNewPassword('');
      toast.success(
        hasLocalPassword
          ? 'Password changed successfully.'
          : 'Local password set! You can now sign in with email or Google.'
      );
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to update password.'));
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <DashboardLayout title="My Profile">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Account Overview */}
        <div className="card-surface p-6 h-fit space-y-5">
          <div className="flex items-center gap-3.5">
            <UserAvatar user={user} size="lg" />
            <div className="min-w-0">
              <h2 className="font-bold text-slate-900 truncate">{user?.name}</h2>
              <p className="text-xs text-slate-500 truncate">{user?.email}</p>
              {isGoogleLinked && (
                <span className="mt-1.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-[11px] font-semibold text-emerald-700">
                  <CheckCircle2 className="h-3 w-3" />
                  Google Linked
                </span>
              )}
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 space-y-3 text-sm">
            <div className="flex justify-between items-center">
              <span className="text-slate-500">Account Role</span>
              <span className="px-2.5 py-0.5 rounded-lg bg-brand-50 text-brand-700 text-xs font-semibold capitalize">
                {user?.role}
              </span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-slate-500">Sign-In Method</span>
              <span className="font-semibold text-slate-800 text-xs capitalize">
                {user?.authProvider === 'both'
                  ? 'Google & Password'
                  : user?.authProvider === 'google'
                    ? 'Google OAuth'
                    : 'Email & Password'}
              </span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-slate-500">Priority Status</span>
              <span className="inline-flex items-center gap-1 font-semibold text-purple-700 text-xs">
                <ShieldCheck className="h-4 w-4" />
                {user?.isPriorityEligible ? 'Authorized' : 'Standard'}
              </span>
            </div>
            {user?.assignedCounter && (
              <div className="flex justify-between items-center">
                <span className="text-slate-500">Assigned Counter</span>
                <span className="font-semibold text-slate-900">
                  {user.assignedCounter.counterNumber}
                </span>
              </div>
            )}
          </div>
        </div>

        <div className="lg:col-span-2 space-y-6">
          {/* Edit Profile */}
          <form onSubmit={handleSaveProfile} className="card-surface p-6 space-y-4">
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <UserCircle2 className="h-4 w-4 text-brand-600" />
              Personal Information & Preferences
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="input-field"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Phone Number
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91-9876543210"
                  className="input-field"
                />
              </div>
            </div>

            <label className="inline-flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={emailNotifications}
                onChange={(e) => setEmailNotifications(e.target.checked)}
                className="rounded border-slate-300 text-brand-600 focus:ring-brand-500"
              />
              Receive email notifications when my token is approaching or called
            </label>

            <div>
              <button type="submit" disabled={savingProfile} className="btn-primary">
                {savingProfile ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
                Save Changes
              </button>
            </div>
          </form>

          {/* Change / Set Password */}
          <form onSubmit={handleChangePassword} className="card-surface p-6 space-y-4">
            <div>
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <KeyRound className="h-4 w-4 text-slate-600" />
                {hasLocalPassword ? 'Change Password' : 'Set a Local Password'}
              </h3>
              {!hasLocalPassword && (
                <p className="text-xs text-slate-500 mt-1">
                  You signed up with Google. Optionally set a password below to also sign in with
                  your email address.
                </p>
              )}
            </div>

            <div className={`grid grid-cols-1 ${hasLocalPassword ? 'sm:grid-cols-2' : ''} gap-4`}>
              {hasLocalPassword && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Current Password
                  </label>
                  <input
                    type="password"
                    required
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    className="input-field"
                  />
                </div>
              )}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  {hasLocalPassword ? 'New Password' : 'Create Password (min 6 characters)'}
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="input-field"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={savingPassword}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold disabled:opacity-60 transition-colors"
            >
              {savingPassword && <Loader2 className="h-4 w-4 animate-spin" />}
              {hasLocalPassword ? 'Update Password' : 'Set Password'}
            </button>
          </form>
        </div>
      </div>
    </DashboardLayout>
  );
};

export default ProfilePage;
