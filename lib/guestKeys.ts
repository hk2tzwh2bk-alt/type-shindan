/** ログインせずに作った診断の編集キー(このブラウザに保存する) */
const STORE = "shindan:guest-keys";

export function readGuestKeys(): Record<string, string> {
  try {
    const v = JSON.parse(localStorage.getItem(STORE) ?? "{}");
    return v && typeof v === "object" ? v : {};
  } catch {
    return {};
  }
}

export function getGuestKey(id: string): string | null {
  return readGuestKeys()[id] ?? null;
}

export function setGuestKey(id: string, key: string) {
  try {
    localStorage.setItem(STORE, JSON.stringify({ ...readGuestKeys(), [id]: key }));
  } catch {
    /* 保存できなくても編集用リンクで開ける */
  }
}

export function removeGuestKeys(ids: string[]) {
  const all = readGuestKeys();
  ids.forEach((id) => delete all[id]);
  try {
    localStorage.setItem(STORE, JSON.stringify(all));
  } catch {
    /* 無視 */
  }
}

export function editLink(origin: string, id: string, key: string) {
  return `${origin}/edit/${encodeURIComponent(id)}#key=${key}`;
}
