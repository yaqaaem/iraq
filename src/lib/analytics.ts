import {
  collection,
  doc,
  getDocs,
  increment,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { auth, db } from './firebase';

export interface ToolClickStat {
  toolId: string;
  clicks: number;
  lastClickedAt?: string;
}

const LOCAL_CLICKS_KEY = 'iraqyar_tool_clicks_v1';
const sessionRecorded = new Map<string, number>();

function loadLocalClicks(): Record<string, number> {
  try {
    const raw = localStorage.getItem(LOCAL_CLICKS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, number>) : {};
  } catch {
    return {};
  }
}

function saveLocalClicks(map: Record<string, number>) {
  try {
    localStorage.setItem(LOCAL_CLICKS_KEY, JSON.stringify(map));
  } catch {
    // ignore storage errors
  }
}

/**
 * Records a click on a tool/section:
 * 1) Always persists locally (instant feedback)
 * 2) Sends to server `/api/stats/click` (tracks all visitors globally)
 * 3) If user is signed in with verified email, also increments Firestore `toolStats/{toolId}`
 */
export async function recordToolClick(toolId: string): Promise<void> {
  const cleanId = toolId.trim();
  if (!/^[a-zA-Z0-9_-]{1,40}$/.test(cleanId)) return;

  const now = Date.now();
  const prevHit = sessionRecorded.get(cleanId) ?? 0;
  if (now - prevHit < 8_000) return;
  sessionRecorded.set(cleanId, now);

  // 1. Local increment
  const local = loadLocalClicks();
  local[cleanId] = (local[cleanId] ?? 0) + 1;
  saveLocalClicks(local);

  // 2. Server-side global counter (works for guests & authenticated users)
  try {
    void fetch('/api/stats/click', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
      },
      body: JSON.stringify({ toolId: cleanId }),
    }).catch(() => undefined);
  } catch {
    // ignore network errors
  }

  // 3. Firestore cloud sync (for verified signed-in users)
  if (auth.currentUser?.emailVerified) {
    const ref = doc(db, 'toolStats', cleanId);
    try {
      await updateDoc(ref, {
        clicks: increment(1),
        lastClickedAt: serverTimestamp(),
      });
    } catch {
      try {
        await setDoc(ref, {
          toolId: cleanId,
          clicks: 1,
          lastClickedAt: serverTimestamp(),
        });
      } catch {
        // Non-blocking analytics failure
      }
    }
  }
}

/**
 * Loads combined global tool click rankings from server + Firestore + localStorage.
 */
export async function fetchPopularToolStats(): Promise<Record<string, number>> {
  const merged: Record<string, number> = { ...loadLocalClicks() };

  // Server global counts
  try {
    const res = await fetch('/api/stats/popular', { cache: 'no-store' });
    if (res.ok) {
      const data = (await res.json()) as {
        ok?: boolean;
        items?: Array<{ toolId: string; clicks: number }>;
      };
      if (data.ok && Array.isArray(data.items)) {
        for (const item of data.items) {
          merged[item.toolId] = Math.max(merged[item.toolId] ?? 0, item.clicks);
        }
      }
    }
  } catch {
    // offline or static build fallback
  }

  // Firestore cloud counts
  try {
    const q = query(collection(db, 'toolStats'), where('clicks', '>=', 1), limit(100));
    const snap = await getDocs(q);
    snap.forEach((docSnap) => {
      const d = docSnap.data();
      if (typeof d.toolId === 'string' && typeof d.clicks === 'number') {
        merged[d.toolId] = Math.max(merged[d.toolId] ?? 0, d.clicks);
      }
    });
  } catch {
    // Firestore unavailable or offline
  }

  return merged;
}
