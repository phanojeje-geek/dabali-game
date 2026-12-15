param(
    [Parameter(Mandatory=$true)][string]$InputJpg,
    [Parameter(Mandatory=$true)][string]$OutputJpg,
    [switch]$PreserveWhiteCenter
)

Add-Type -AssemblyName System.Drawing

$code = @"
using System;
using System.Drawing;
using System.Drawing.Imaging;

public class EdgeBleeder {
    public static void Clean(string inPath, string outPath, bool preserveWhiteCenter) {
        using (Bitmap src = new Bitmap(inPath)) {
            int w = src.Width;
            int h = src.Height;
            int halfW = w / 2;

            // Traiter chaque moitié (Face 0..halfW et Dos halfW..w) indépendamment
            int[,] r = new int[w, h];
            int[,] g = new int[w, h];
            int[,] b = new int[w, h];
            bool[,] solid = new bool[w, h];

            for (int y = 0; y < h; y++) {
                for (int x = 0; x < w; x++) {
                    Color c = src.GetPixel(x, y);
                    r[x, y] = c.R; g[x, y] = c.G; b[x, y] = c.B;
                    int sat = Math.Max(c.R, Math.Max(c.G, c.B)) - Math.Min(c.R, Math.Min(c.G, c.B));
                    int lum = (c.R + c.G + c.B) / 3;
                    int lx = x % halfW;
                    // Fond gris studio : faible saturation + lumineux (>= 172)
                    bool isGrayBg = (sat < 18 && lum >= 172);
                    // Protéger la toque / chemise blanche au centre des humains (x entre 26% et 74%, y < 52%)
                    if (preserveWhiteCenter && isGrayBg && lx > halfW * 0.26 && lx < halfW * 0.74 && y < h * 0.52 && lum > 224) {
                        isGrayBg = false;
                    }
                    solid[x, y] = !isGrayBg;
                }
            }

            // Flood-fill depuis les bords de chaque moitié pour marquer UNIQUEMENT le fond extérieur (jamais l'intérieur d'un vêtement blanc !)
            bool[,] isBg = new bool[w, h];
            int[] qx = new int[w * h];
            int[] qy = new int[w * h];
            int head = 0, tail = 0;

            for (int half = 0; half < 2; half++) {
                int xStart = half * halfW;
                int xEnd = xStart + halfW - 1;
                for (int x = xStart; x <= xEnd; x++) {
                    if (!solid[x, 0] && !isBg[x, 0]) { isBg[x, 0] = true; qx[tail] = x; qy[tail++] = 0; }
                    if (!solid[x, h - 1] && !isBg[x, h - 1]) { isBg[x, h - 1] = true; qx[tail] = x; qy[tail++] = h - 1; }
                }
                for (int y = 0; y < h; y++) {
                    if (!solid[xStart, y] && !isBg[xStart, y]) { isBg[xStart, y] = true; qx[tail] = xStart; qy[tail++] = y; }
                    if (!solid[xEnd, y] && !isBg[xEnd, y]) { isBg[xEnd, y] = true; qx[tail] = xEnd; qy[tail++] = y; }
                }
            }

            int[] dx = { -1, 1, 0, 0 };
            int[] dy = { 0, 0, -1, 1 };
            while (head < tail) {
                int cx = qx[head];
                int cy = qy[head++];
                int half = cx / halfW;
                int xMin = half * halfW;
                int xMax = xMin + halfW - 1;
                for (int d = 0; d < 4; d++) {
                    int nx = cx + dx[d];
                    int ny = cy + dy[d];
                    if (nx < xMin || nx > xMax || ny < 0 || ny >= h) continue;
                    if (!isBg[nx, ny] && !solid[nx, ny]) {
                        isBg[nx, ny] = true;
                        qx[tail] = nx; qy[tail++] = ny;
                    }
                }
            }

            // Dilater 3 pixels de sécurité pour avaler le liseré gris d'antialiasing
            bool[,] dilatedBg = (bool[,])isBg.Clone();
            for (int pass = 0; pass < 3; pass++) {
                bool[,] nextBg = (bool[,])dilatedBg.Clone();
                for (int y = 1; y < h - 1; y++) {
                    for (int x = 1; x < w - 1; x++) {
                        if (dilatedBg[x, y]) continue;
                        if (dilatedBg[x - 1, y] || dilatedBg[x + 1, y] || dilatedBg[x, y - 1] || dilatedBg[x, y + 1]) {
                            int sat = Math.Max(r[x, y], Math.Max(g[x, y], b[x, y])) - Math.Min(r[x, y], Math.Min(g[x, y], b[x, y]));
                            int lum = (r[x, y] + g[x, y] + b[x, y]) / 3;
                            if (sat < 26 && lum > 155) nextBg[x, y] = true;
                        }
                    }
                }
                dilatedBg = nextBg;
            }

            // Propagation BFS multi-source des VRAIES couleurs du sujet vers tout le fond (Edge-Bleed intégral !)
            bool[,] filled = new bool[w, h];
            head = 0; tail = 0;
            for (int y = 0; y < h; y++) {
                for (int x = 0; x < w; x++) {
                    if (!dilatedBg[x, y]) {
                        filled[x, y] = true;
                        // Enfiler uniquement les pixels de bordure
                        if ((x > 0 && dilatedBg[x - 1, y]) || (x < w - 1 && dilatedBg[x + 1, y]) || (y > 0 && dilatedBg[x, y - 1]) || (y < h - 1 && dilatedBg[x, y + 1])) {
                            qx[tail] = x; qy[tail++] = y;
                        }
                    }
                }
            }

            while (head < tail) {
                int cx = qx[head];
                int cy = qy[head++];
                int half = cx / halfW;
                int xMin = half * halfW;
                int xMax = xMin + halfW - 1;
                for (int d = 0; d < 4; d++) {
                    int nx = cx + dx[d];
                    int ny = cy + dy[d];
                    if (nx < xMin || nx > xMax || ny < 0 || ny >= h) continue;
                    if (!filled[nx, ny]) {
                        filled[nx, ny] = true;
                        r[nx, ny] = r[cx, cy];
                        g[nx, ny] = g[cx, cy];
                        b[nx, ny] = b[cx, cy];
                        qx[tail] = nx; qy[tail++] = ny;
                    }
                }
            }

            using (Bitmap dst = new Bitmap(w, h, PixelFormat.Format24bppRgb)) {
                for (int y = 0; y < h; y++) {
                    for (int x = 0; x < w; x++) {
                        dst.SetPixel(x, y, Color.FromArgb(255, r[x, y], g[x, y], b[x, y]));
                    }
                }
                ImageCodecInfo jpgEncoder = null;
                foreach (var codec in ImageCodecInfo.GetImageEncoders()) {
                    if (codec.FormatID == ImageFormat.Jpeg.Guid) { jpgEncoder = codec; break; }
                }
                EncoderParameters ep = new EncoderParameters(1);
                ep.Param[0] = new EncoderParameter(Encoder.Quality, 88L);
                dst.Save(outPath, jpgEncoder, ep);
            }
        }
    }
}
"@

Add-Type -TypeDefinition $code -ReferencedAssemblies System.Drawing
[EdgeBleeder]::Clean((Resolve-Path $InputJpg).Path, $OutputJpg, [bool]$PreserveWhiteCenter)
