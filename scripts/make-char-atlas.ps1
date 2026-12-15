param(
    [Parameter(Mandatory=$true)][string]$InputImage,
    [Parameter(Mandatory=$true)][string]$OutputAtlas,
    [switch]$IsCreature
)

Add-Type -AssemblyName System.Drawing

$code = @"
using System;
using System.Drawing;
using System.Drawing.Imaging;
using System.Drawing.Drawing2D;

public class AtlasBuilder {
    public static void Build(string inputPath, string outputPath, bool isCreature) {
        using (Bitmap src = new Bitmap(inputPath)) {
            int w = src.Width;
            int h = src.Height;
            Color bg = src.GetPixel(4, 4);

            // 1. Trouver la bounding box exacte du personnage en comparant chaque pixel au bord de SA propre ligne (insensible au dégradé du fond !)
            int minX = w, maxX = 0, minY = h, maxY = 0;
            for (int y = 2; y < h - 2; y += 2) {
                Color bgL = src.GetPixel(4, y);
                Color bgR = src.GetPixel(w - 5, y);
                int bgR_avg = (bgL.R + bgR.R) / 2;
                int bgG_avg = (bgL.G + bgR.G) / 2;
                int bgB_avg = (bgL.B + bgR.B) / 2;
                for (int x = 10; x < w - 10; x += 2) {
                    Color c = src.GetPixel(x, y);
                    int sat = Math.Max(c.R, Math.Max(c.G, c.B)) - Math.Min(c.R, Math.Min(c.G, c.B));
                    int diff = Math.Abs(c.R - bgR_avg) + Math.Abs(c.G - bgG_avg) + Math.Abs(c.B - bgB_avg);
                    bool isTopHat = (y < h * 0.25 && x > w * 0.30 && x < w * 0.70 && c.R > bgR_avg + 14);
                    bool isSubject = sat > 22 || diff > 55 || isTopHat;
                    // Ignorer l'ombre douce sous les chaussures (faible saturation tout en bas)
                    if (y > h * 0.93 && sat < 18 && c.R > 95) isSubject = false;
                    if (isSubject) {
                        if (x < minX) minX = x;
                        if (x > maxX) maxX = x;
                        if (y < minY) minY = y;
                        if (y > maxY) maxY = y;
                    }
                }
            }

            int cropW = Math.Max(16, maxX - minX + 1);
            int cropH = Math.Max(16, maxY - minY + 1);
            Console.WriteLine("Detected character bbox: x=" + minX + ".." + maxX + " y=" + minY + ".." + maxY + " (" + cropW + "x" + cropH + ")");

            // 2. Créer un atlas 1024x512 : Moitié gauche (0..512) = Face, Moitié droite (512..1024) = Dos propre
            int halfW = 512;
            int outH = 512;
            using (Bitmap front = new Bitmap(halfW, outH, PixelFormat.Format32bppArgb)) {
                using (Graphics g = Graphics.FromImage(front)) {
                    g.InterpolationMode = InterpolationMode.HighQualityBicubic;
                    g.DrawImage(src, new Rectangle(0, 0, halfW, outH), new Rectangle(minX, minY, cropW, cropH), GraphicsUnit.Pixel);
                }

                // Copier front -> back et remplacer la zone visage par cheveux/nuque propres (humains uniquement)
                using (Bitmap back = (Bitmap)front.Clone()) {
                    if (!isCreature) {
                        int fx0 = (int)(halfW * 0.41);
                        int fx1 = (int)(halfW * 0.59);
                        int fy0 = (int)(outH * 0.14);
                        int fy1 = (int)(outH * 0.28);
                        int fMidY = (int)(outH * 0.235);

                        for (int y = fy0; y <= fy1; y++) {
                            for (int x = fx0; x <= fx1; x++) {
                                double nx = (x - (fx0 + fx1) * 0.5) / ((fx1 - fx0) * 0.5);
                                double ny = (y - (fy0 + fy1) * 0.5) / ((fy1 - fy0) * 0.5);
                                if (nx * nx + ny * ny <= 1.05) {
                                    Color fill = (y < fMidY) ? Color.FromArgb(255, 36, 26, 22) : Color.FromArgb(255, 118, 68, 38);
                                    back.SetPixel(x, y, fill);
                                }
                            }
                        }
                    }

                    using (Bitmap atlas = new Bitmap(halfW * 2, outH, PixelFormat.Format24bppRgb)) {
                        using (Graphics ga = Graphics.FromImage(atlas)) {
                            ga.DrawImage(front, 0, 0, halfW, outH);
                            ga.DrawImage(back, halfW, 0, halfW, outH);
                        }

                        ImageCodecInfo jpgEncoder = null;
                        foreach (var codec in ImageCodecInfo.GetImageEncoders()) {
                            if (codec.FormatID == ImageFormat.Jpeg.Guid) { jpgEncoder = codec; break; }
                        }
                        EncoderParameters ep = new EncoderParameters(1);
                        ep.Param[0] = new EncoderParameter(Encoder.Quality, 88L);
                        atlas.Save(outputPath, jpgEncoder, ep);
                    }
                }
            }
        }
    }
}
"@

Add-Type -TypeDefinition $code -ReferencedAssemblies System.Drawing
[AtlasBuilder]::Build((Resolve-Path $InputImage).Path, $OutputAtlas, [bool]$IsCreature)
Write-Output "Atlas saved: $OutputAtlas"
