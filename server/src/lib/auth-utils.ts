const MAX_ARGON2_CONCURRENCY = 4;

let activeArgon2Count = 0;
const waitQueue: Array<() => void> = [];
let dummyHashPromise: Promise<string> | null = null;

async function acquireArgon2Slot(): Promise<void> {
  if (activeArgon2Count < MAX_ARGON2_CONCURRENCY) {
    activeArgon2Count += 1;
    return;
  }

  await new Promise<void>((resolve) => {
    waitQueue.push(() => {
      activeArgon2Count += 1;
      resolve();
    });
  });
}

function releaseArgon2Slot(): void {
  activeArgon2Count = Math.max(0, activeArgon2Count - 1);
  while (activeArgon2Count < MAX_ARGON2_CONCURRENCY && waitQueue.length > 0) {
    const next = waitQueue.shift();
    next?.();
  }
}

async function withArgon2Slot<T>(operation: () => Promise<T>): Promise<T> {
  await acquireArgon2Slot();
  try {
    return await operation();
  } finally {
    releaseArgon2Slot();
  }
}

export async function hashPassword(password: string): Promise<string> {
  return await withArgon2Slot(() =>
    Bun.password.hash(password, {
      algorithm: 'argon2id',
      memoryCost: 65536,
      timeCost: 3,
    })
  );
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  if (!password || !hash) return false;
  return await withArgon2Slot(() => Bun.password.verify(password, hash));
}

export function getDummyPasswordHash(): Promise<string> {
  if (!dummyHashPromise) {
    dummyHashPromise = hashPassword('kmutnb-innoaward-dummy-constant-time-password');
  }
  return dummyHashPromise;
}
