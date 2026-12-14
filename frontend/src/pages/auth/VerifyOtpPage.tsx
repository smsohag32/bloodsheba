import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { getApiErrorMessage } from '@/lib/utils';
import { useRequestOtpMutation, useVerifyOtpMutation } from '@/store/api';
import { useAppSelector } from '@/store/hooks';

export function VerifyOtpPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const user = useAppSelector((s) => s.auth.user);

  const [target, setTarget] = useState(user?.phone ?? '');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);

  const [requestOtp, { isLoading: requesting }] = useRequestOtpMutation();
  const [verifyOtp, { isLoading: verifying }] = useVerifyOtpMutation();

  async function handleSendOtp() {
    try {
      await requestOtp({ target, channel: 'sms', purpose: 'phone_verification' }).unwrap();
      setSent(true);
      toast.success('Verification code dispatched');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Could not send OTP'));
    }
  }

  async function handleVerify(e: FormEvent) {
    e.preventDefault();
    try {
      await verifyOtp({ target, purpose: 'phone_verification', code }).unwrap();
      toast.success('Phone number verified');
      navigate('/donor/profile');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Invalid verification code'));
    }
  }

  return (
    <div className="mx-auto max-w-md py-8">
      <Card>
        <CardHeader>
          <CardTitle>{t('auth.verifyOtpTitle')}</CardTitle>
          <CardDescription>Verify your phone number to earn the Phone Verified badge.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="otp-target">Phone Number</Label>
            <div className="flex gap-2">
              <Input
                id="otp-target"
                value={target}
                onChange={(e) => setTarget(e.target.value)}
                placeholder="01712345678"
              />
              <Button type="button" variant="outline" onClick={handleSendOtp} disabled={requesting || !target}>
                {requesting ? 'Sending...' : sent ? 'Resend' : 'Send Code'}
              </Button>
            </div>
          </div>

          <form onSubmit={handleVerify} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="otp-code">6-Digit Code</Label>
              <Input
                id="otp-code"
                inputMode="numeric"
                maxLength={6}
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="123456"
              />
            </div>

            <Button type="submit" className="w-full" disabled={verifying || code.length !== 6}>
              {verifying ? 'Verifying...' : 'Verify Phone'}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
