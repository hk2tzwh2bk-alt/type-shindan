/**
 * ブラウザで画像を縮小して WebP にする。
 * square: 中央を正方形に切り抜いて max×max にする。省略時は長い辺を max に収める(縦横比はそのまま)
 */
export async function resizeImage(file: File, opts: { max: number; square?: boolean }): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const { width: w, height: h } = bitmap;
  let sx = 0, sy = 0, sw = w, sh = h, dw: number, dh: number;
  if (opts.square) {
    const side = Math.min(w, h);
    sx = (w - side) / 2;
    sy = (h - side) / 2;
    sw = sh = side;
    dw = dh = Math.min(opts.max, side);
  } else {
    const scale = Math.min(1, opts.max / Math.max(w, h));
    dw = Math.round(w * scale);
    dh = Math.round(h * scale);
  }
  const canvas = document.createElement("canvas");
  canvas.width = dw;
  canvas.height = dh;
  canvas.getContext("2d")!.drawImage(bitmap, sx, sy, sw, sh, 0, 0, dw, dh);
  bitmap.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("画像を変換できませんでした"))), "image/webp", 0.85),
  );
}
