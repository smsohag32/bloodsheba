import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { getApiErrorMessage } from '@/lib/utils';
import { useRequestOtpMutation, useResetPasswordMutation } from '@/store/api';

export function ForgotPasswordPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();

  const [target, setTarget] = useState('');
  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [otpSent, setOtpSent] = useState(false);

  const [requestOtp, { isLoading: requesting }] = useRequestOtpMutation();
  const [resetPassword, { isLoading: resetting }] = useResetPasswordMutation();

  async function handleRequestCode() {
    try {
      const channel = target.includes('@') ? 'email' : 'sms';
      await requestOtp({ target, channel, purpose: 'password_reset' }).unwrap();
      setOtpSent(true);
      toast.success('If an account matches, a 6-digit reset code has been sent.');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Unable to request reset code'));
    }
  }

  async function handleReset(e: FormEvent) {
    e.preventDefault();
    try {
      await resetPassword({ target, code, newPassword }).unwrap();
      toast.success('Password updated. Please sign in.');
      navigate('/login');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Password reset failed'));
    }
  }

  return (
    <div className="mx-auto max-w-md py-8">
      <Card>
        <CardHeader>
          <CardTitle>{t('auth.forgotTitle')}</CardTitle>
          <CardDescription>Request a 6-digit OTP to set a new password.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="reset-target">Phone Number or Email</Label>
            <div className="flex gap-2">
              <Input
                id="reset-target"
                value={target}
                onChange={(e) => setTarget(e.target.value)}
                placeholder="01712345678"
              />
              <Button type="button" variant="outline" onClick={handleRequestCode} disabled={requesting || !target}>
                {requesting ? 'Sending...' : otpSent ? 'Resend' : 'Send OTP'}
              </Button>
            </div>
          </div>

          <form onSubmit={handleReset} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="reset-code">6-Digit Code</Label>
              <Input
                id="reset-code"
                inputMode="numeric"
                maxLength={6}
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="123456"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="new-password">New Password</Label>
              <Input
                id="new-password"
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Min 8 characters with letters & numbers"
              />
            </div>

            <Button type="submit" className="w-full" disabled={resetting || code.length !== 6}>
              {resetting ? 'Updating...' : 'Reset Password'}
            </Button>

            <p className="text-center text-xs text-muted-foreground">
              <Link to="/login" className="text-primary hover:underline">
                Back to sign in
              </Link>
            </p>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
