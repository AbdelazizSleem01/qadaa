import { sendNotification, setVapidDetails } from 'web-push';
import mongoose from 'mongoose';
import { PushSubscription } from '@/models/PushSubscription';

export interface PushPayload {
  title: string;
  body: string;
  url?: string;
}

export function isWebPushConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim() &&
      process.env.VAPID_PRIVATE_KEY?.trim()
  );
}

function ensureVapidConfigured(): boolean {
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim();
  const privateKey = process.env.VAPID_PRIVATE_KEY?.trim();
  if (!publicKey || !privateKey) return false;

  const subject =
    process.env.VAPID_SUBJECT?.trim() || 'mailto:admin@qadaa.app';
  setVapidDetails(subject, publicKey, privateKey);
  return true;
}

/**
 * Send a Web Push notification to all subscribed devices of the target users.
 * Automatically removes expired (404/410) subscriptions and never throws to callers.
 */
export async function sendPushToUsers(
  target: 'all' | string[],
  payload: PushPayload
): Promise<void> {
  try {
    if (!ensureVapidConfigured()) return;

    const filter =
      target === 'all'
        ? {}
        : {
            userId: {
              $in: target
                .filter((id) => mongoose.Types.ObjectId.isValid(id))
                .map((id) => new mongoose.Types.ObjectId(id)),
            },
          };

    const subscriptions = await PushSubscription.find(filter).lean();
    if (!subscriptions.length) return;

    const bodyJson = JSON.stringify({
      title: payload.title,
      body: payload.body,
      url: payload.url || '/',
    });

    const expiredEndpoints: string[] = [];

    await Promise.allSettled(
      subscriptions.map(async (sub) => {
        try {
          await sendNotification(
            {
              endpoint: sub.endpoint,
              keys: {
                p256dh: sub.keys.p256dh,
                auth: sub.keys.auth,
              },
            },
            bodyJson
          );
        } catch (err: unknown) {
          const statusCode = (err as { statusCode?: number })?.statusCode;
          if (statusCode === 404 || statusCode === 410) {
            expiredEndpoints.push(sub.endpoint);
          }
        }
      })
    );

    if (expiredEndpoints.length > 0) {
      await PushSubscription.deleteMany({
        endpoint: { $in: expiredEndpoints },
      });
    }
  } catch (err) {
    console.error('sendPushToUsers error:', err);
  }
}
