/** ログイン後の戻り先。自分のサイト内のパスだけを許す */
export function safeNext(next: string | null | undefined): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return "/my";
  return next;
}
