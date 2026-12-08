import { useEffect, useRef, useState } from 'react';
import { Download, HeartPulse } from 'lucide-react';
import type { Profile } from '@crumb/core';
import { refs, useLiveDoc } from '../../data/hooks';
import { refreshDays } from '../../data/day';
import { Card, CardHeader } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Pill } from '../../components/ui/Badge';
import { useToast } from '../../components/ui/Toast';
import {
  connectHealthConnect,
  healthConnectAuthorized,
  isAndroidApp,
  syncHealthConnect,
} from '../../lib/healthConnect';

type Integration = { connected?: boolean; lastSyncAt?: string } | null;

async function syncAndRefresh(uid: string, profile: Profile) {
  const res = await syncHealthConnect(profile);
  await refreshDays(uid, res.changedDates, profile);
  return res;
}

/** In the Android app: quietly pulls fresh Health Connect data when the app opens. */
export function useHealthConnectAutoSync(uid: string, profile: Profile) {
  const integration = useLiveDoc<Integration>(refs.integration(uid, 'health_connect'), null);
  const ran = useRef(false);
  useEffect(() => {
    if (!isAndroidApp || ran.current || integration.loading || !integration.data?.connected) return;
    const last = integration.data.lastSyncAt ? Date.parse(integration.data.lastSyncAt) : 0;
    ran.current = true;
    if (Date.now() - last < 10 * 60_000) return;
    void healthConnectAuthorized().then((ok) => {
      if (ok) void syncAndRefresh(uid, profile).catch(() => undefined);
    });
  }, [integration.loading, integration.data, uid, profile]);
}

export function HealthConnectCard({ uid, profile }: { uid: string; profile: Profile }) {
  const toast = useToast();
  const integration = useLiveDoc<Integration>(refs.integration(uid, 'health_connect'), null);
  const [busy, setBusy] = useState(false);
  const [summary, setSummary] = useState<string | null>(null);
  const connected = Boolean(integration.data?.connected);

  async function run() {
    setBusy(true);
    setSummary(null);
    try {
      // Ask again whenever access is missing (first time, or revoked in Health Connect).
      if (!(await healthConnectAuthorized()) && !(await connectHealthConnect())) {
        setSummary('Steps access was not granted in Health Connect.');
        toast({ message: 'Allow Steps in Health Connect to sync your activity.', tone: 'warning' });
        return;
      }
      const res = await syncAndRefresh(uid, profile);
      setSummary(res.summary);
      toast({
        message: res.imported
          ? `Synced ${res.changedDates.length} day${res.changedDates.length === 1 ? '' : 's'} from Health Connect`
          : 'Connected, but Health Connect has no activity for the last 2 weeks.',
      });
    } catch (err) {
      setSummary(err instanceof Error ? err.message : String(err));
      toast({
        message: err instanceof Error ? err.message : 'Health Connect sync failed',
        tone: 'warning',
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <CardHeader
        title="Health Connect"
        subtitle="Steps, distance, active calories and workouts from your Android phone and watch"
        icon={<HeartPulse className="size-5" />}
        action={connected && isAndroidApp ? <Pill tone="teal">Connected</Pill> : undefined}
      />
      {isAndroidApp ? (
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" variant="secondary" loading={busy} onClick={() => void run()}>
            {connected ? 'Sync now' : 'Connect Health Connect'}
          </Button>
          {integration.data?.lastSyncAt && (
            <span className="text-[12px] font-medium text-muted">
              Last sync{' '}
              {new Date(integration.data.lastSyncAt).toLocaleString('en-IN', {
                dateStyle: 'medium',
                timeStyle: 'short',
              })}
            </span>
          )}
          {summary && (
            <p className="w-full rounded-control bg-surface-2 p-2.5 text-[12px] font-medium text-muted">
              {summary}
            </p>
          )}
          <p className="w-full text-[12px] font-normal text-muted">
            No steps showing? In Google Fit, Samsung Health or your watch app, turn on sharing with
            Health Connect. Read-only. Syncs the last 14 days each time you open Crumb. Health
            Connect merges your phone and watch so nothing is counted twice.
          </p>
        </div>
      ) : (
        <>
          <a
            href="https://github.com/HridayJain01/Crumb/releases/latest/download/crumb.apk"
            className="inline-flex h-10 items-center gap-2 rounded-full bg-surface px-4 text-[14px] font-semibold ring-1 ring-line transition hover:bg-surface-2"
          >
            <Download className="size-4" aria-hidden /> Get the Android app
          </a>
          <p className="mt-2 text-[12px] font-normal text-muted">
            Health Connect only shares data with apps installed on the phone. On iPhone, add steps
            from the Home screen.
          </p>
        </>
      )}
    </Card>
  );
}
