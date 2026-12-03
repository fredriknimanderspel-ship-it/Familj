import { nhost } from './nhost'
import { savePushSubscription, deletePushSubscription } from './api'

/**
 * VAPID public key for web push (pair generated for this app; the private key
 * lives only in the Nhost `send-push` function env, never in the client).
 */
export const VAPID_PUBLIC_KEY =
  'BIzmxrVm9UftYbyxC16UykXB-G5t1E430NApGpf0dNrF_yF96t7VoJr600WxSd9z4EpTOK47spkfDTvbBrOQglc'

export function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4)
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/')
  const rawData = atob(base64)
  const outputArray = new Uint8Array(rawData.length)
  for (let i = 0; i < rawData.length; i++) outputArray[i] = rawData.charCodeAt(i)
  return outputArray
}

export const pushSupported = () =>
  typeof window !== 'undefined' &&
  'serviceWorker' in navigator &&
  'PushManager' in window &&
  'Notification' in window

/** Register the service worker and subscribe this device to web push; stores it in the DB. */
export async function subscribePush(): Promise<void> {
  if (!pushSupported()) throw new Error('Push notifications are not supported in this browser.')
  const reg = await navigator.serviceWorker.register('/sw.js')
  await navigator.serviceWorker.ready
  void reg
  const perm = await Notification.requestPermission()
  if (perm !== 'granted') throw new Error('Notification permission was not granted.')
  const sub = await reg.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY) as BufferSource,
  })
  const json = sub.toJSON()
  if (!json.endpoint || !json.keys?.p256dh || !json.keys?.auth) throw new Error('Could not read push subscription keys.')
  await savePushSubscription(json.endpoint, json.keys.p256dh, json.keys.auth)
}

/** Remove this device's push subscription (DB + browser). */
export async function unsubscribePush(endpoint: string): Promise<void> {
  await deletePushSubscription(endpoint)
  if ('serviceWorker' in navigator) {
    const reg = await navigator.serviceWorker.getRegistration('/sw.js')
    const sub = await reg?.pushManager.getSubscription()
    if (sub && sub.endpoint === endpoint) await sub.unsubscribe()
  }
}

// Push sender endpoint: the Nhost `send-push` function by default; can be
// overridden with VITE_PUSH_FUNCTION_URL (e.g. a Cloudflare Worker fallback).
const PUSH_FUNCTION_URL =
  (import.meta.env.VITE_PUSH_FUNCTION_URL as string | undefined) ??
  'https://dbugtcbbuhghnrntctct.functions.eu-north-1.nhost.run/v1/send-push'

/** Ask the backend push function to notify all subscriptions (optionally skipping one user). */
export function notify(title: string, body: string, excludeUserId?: string): Promise<unknown> {
  return fetch(PUSH_FUNCTION_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(nhost.auth.getAccessToken()
        ? { Authorization: `Bearer ${nhost.auth.getAccessToken()}` }
        : {}),
    },
    body: JSON.stringify({ title, body, url: '/', excludeUserId }),
  })
    .then(() => null)
    .catch(() => null)
}
