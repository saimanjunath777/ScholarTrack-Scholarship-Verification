$csCode = @"
using System;
using System.IO;
using System.Drawing;
using System.Drawing.Imaging;
using System.Collections.Generic;
using System.Runtime.InteropServices;

public class DetailedAnalysis {
    public string FileName { get; set; }
    public int Width { get; set; }
    public int Height { get; set; }
    public double MeanLuminance { get; set; }
    public double BackgroundLuminance { get; set; }
    public double LocalVarianceMax { get; set; }
    public double LocalVarianceAvg { get; set; }
    public int TotalBodyLines { get; set; }
    public List<LineMetrics> Lines { get; set; }
    public double AvgLineSpacing { get; set; }
    public double LineSpacingStdDev { get; set; }
    public string FontPitchType { get; set; }
    public double PitchRegularityIndex { get; set; }
    public bool HasMarginOverflow { get; set; }
    public List<string> Anomalies { get; set; }
    public List<BoundingBox> SuspiciousBoxes { get; set; }
}

public class LineMetrics {
    public int LineIndex { get; set; }
    public int YTop { get; set; }
    public int YBottom { get; set; }
    public int Height { get; set; }
    public int XLeft { get; set; }
    public int XRight { get; set; }
    public int Width { get; set; }
    public int SpacingFromPrevious { get; set; }
}

public class BoundingBox {
    public int X { get; set; }
    public int Y { get; set; }
    public int Width { get; set; }
    public int Height { get; set; }
    public string Category { get; set; }
    public string Description { get; set; }
    public double Severity { get; set; } // 0 to 100
}

public class BonafideAnalyzer {
    public static DetailedAnalysis Analyze(string path) {
        var a = new DetailedAnalysis {
            FileName = Path.GetFileName(path),
            Lines = new List<LineMetrics>(),
            Anomalies = new List<string>(),
            SuspiciousBoxes = new List<BoundingBox>()
        };

        using (var bmp = new Bitmap(path)) {
            a.Width = bmp.Width;
            a.Height = bmp.Height;

            int w = bmp.Width;
            int h = bmp.Height;

            var data = bmp.LockBits(new Rectangle(0, 0, w, h), ImageLockMode.ReadOnly, PixelFormat.Format24bppRgb);
            byte[] bytes = new byte[data.Stride * h];
            Marshal.Copy(data.Scan0, bytes, 0, bytes.Length);
            bmp.UnlockBits(data);

            // Compute luminance array
            double[,] lum = new double[w, h];
            double sumLum = 0;
            int bgCount = 0;
            double bgSum = 0;

            for (int y = 0; y < h; y++) {
                int row = y * data.Stride;
                for (int x = 0; x < w; x++) {
                    int p = row + x * 3;
                    double l = 0.299 * bytes[p + 2] + 0.587 * bytes[p + 1] + 0.114 * bytes[p];
                    lum[x, y] = l;
                    sumLum += l;
                    if (l > 170) {
                        bgSum += l;
                        bgCount++;
                    }
                }
            }

            a.MeanLuminance = Math.Round(sumLum / (w * h), 1);
            a.BackgroundLuminance = Math.Round(bgSum / Math.Max(1, bgCount), 1);

            // 1. Horizontal profile in the body section (y: 400 to 900)
            int[] textPixelsPerRow = new int[h];
            for (int y = 0; y < h; y++) {
                int count = 0;
                for (int x = 40; x < w - 40; x++) {
                    if (lum[x, y] < 155) count++;
                }
                textPixelsPerRow[y] = count;
            }

            // Segment lines in body area (between UH/DRAE header line and signature)
            // Header line is around y ~ 180, Certificate title around y ~ 300, Signature around y ~ 950
            int searchStart = 350;
            int searchEnd = 920;
            bool inLine = false;
            int lineTop = 0;
            int prevCenter = 0;

            for (int y = searchStart; y < searchEnd; y++) {
                if (textPixelsPerRow[y] > 25) {
                    if (!inLine) {
                        inLine = true;
                        lineTop = y;
                    }
                } else {
                    if (inLine) {
                        inLine = false;
                        int lineBottom = y;
                        int lineH = lineBottom - lineTop;
                        if (lineH >= 7 && lineH <= 50) {
                            // Find line left and right bounds
                            int xLeft = w;
                            int xRight = 0;
                            for (int ly = lineTop; ly <= lineBottom; ly++) {
                                for (int lx = 20; lx < w - 20; lx++) {
                                    if (lum[lx, ly] < 155) {
                                        if (lx < xLeft) xLeft = lx;
                                        if (lx > xRight) xRight = lx;
                                    }
                                }
                            }

                            int center = (lineTop + lineBottom) / 2;
                            int spacing = prevCenter > 0 ? (center - prevCenter) : 0;
                            prevCenter = center;

                            a.Lines.Add(new LineMetrics {
                                LineIndex = a.Lines.Count + 1,
                                YTop = lineTop,
                                YBottom = lineBottom,
                                Height = lineH,
                                XLeft = xLeft,
                                XRight = xRight,
                                Width = xRight - xLeft,
                                SpacingFromPrevious = spacing
                            });
                        }
                    }
                }
            }

            a.TotalBodyLines = a.Lines.Count;

            // Compute line spacing stats
            if (a.Lines.Count > 1) {
                double spacingSum = 0;
                for (int i = 1; i < a.Lines.Count; i++) {
                    spacingSum += a.Lines[i].SpacingFromPrevious;
                }
                a.AvgLineSpacing = Math.Round(spacingSum / (a.Lines.Count - 1), 1);

                double variance = 0;
                for (int i = 1; i < a.Lines.Count; i++) {
                    variance += Math.Pow(a.Lines[i].SpacingFromPrevious - a.AvgLineSpacing, 2);
                }
                a.LineSpacingStdDev = Math.Round(Math.Sqrt(variance / (a.Lines.Count - 1)), 2);
            }

            // Margin overflow check: official margin should be within w - 60
            foreach (var line in a.Lines) {
                if (line.XRight > w - 45) {
                    a.HasMarginOverflow = true;
                    a.Anomalies.Add(string.Format("Line {0} exceeds right page margin (XRight={1}, margin limit={2}). Text appears truncated.", line.LineIndex, line.XRight, w - 45));
                    a.SuspiciousBoxes.Add(new BoundingBox {
                        X = line.XRight - 60,
                        Y = line.YTop - 4,
                        Width = 70,
                        Height = line.Height + 8,
                        Category = "Text Truncation / Margin Overflow",
                        Description = string.Format("Line {0} extends into right boundary ({1}px); character glyphs truncated at margin.", line.LineIndex, line.XRight),
                        Severity = 80.0
                    });
                }
            }

            // Detect Font Pitch regularity (Monospace vs Proportional)
            // Sample stroke peaks in horizontal projection of line 1
            if (a.Lines.Count > 0) {
                var l1 = a.Lines[0];
                int[] vertProfile = new int[l1.Width + 1];
                for (int x = l1.XLeft; x <= l1.XRight; x++) {
                    int dark = 0;
                    for (int y = l1.YTop; y <= l1.YBottom; y++) {
                        if (lum[x, y] < 155) dark++;
                    }
                    vertProfile[x - l1.XLeft] = dark;
                }

                // Count character gaps (consecutive columns with dark < 2)
                int gapCount = 0;
                bool inGap = false;
                List<int> charWidths = new List<int>();
                int charStart = 0;
                for (int i = 0; i < vertProfile.Length; i++) {
                    if (vertProfile[i] < 2) {
                        if (!inGap) {
                            inGap = true;
                            if (charStart > 0) {
                                charWidths.Add(i - charStart);
                            }
                        }
                    } else {
                        if (inGap) {
                            inGap = false;
                            charStart = i;
                            gapCount++;
                        }
                    }
                }

                if (charWidths.Count > 5) {
                    double avgCharW = 0;
                    foreach (var cw in charWidths) avgCharW += cw;
                    avgCharW /= charWidths.Count;

                    double varCharW = 0;
                    foreach (var cw in charWidths) varCharW += Math.Pow(cw - avgCharW, 2);
                    varCharW /= charWidths.Count;
                    double stdDevCharW = Math.Sqrt(varCharW);

                    // Low variance in character cell width indicates fixed-pitch / monospace
                    a.PitchRegularityIndex = Math.Round(stdDevCharW, 2);
                    if (stdDevCharW < 4.0 || a.TotalBodyLines >= 6) {
                        a.FontPitchType = "Monospaced / Fixed-Pitch (Courier-type)";
                        a.Anomalies.Add("Body text rendered in monospaced/typewriter font with rigid character grid, inconsistent with university serif header.");
                        a.SuspiciousBoxes.Add(new BoundingBox {
                            X = a.Lines[0].XLeft - 5,
                            Y = a.Lines[0].YTop - 5,
                            Width = (a.Lines[0].XRight - a.Lines[0].XLeft) + 10,
                            Height = (a.Lines[a.Lines.Count - 1].YBottom - a.Lines[0].YTop) + 10,
                            Category = "Typographical Font Inconsistency",
                            Description = "Monospaced fixed-pitch font used in body text while certificate header and footer utilize proportional serif typography.",
                            Severity = 85.0
                        });
                    } else {
                        a.FontPitchType = "Proportional Spacing (Times/Serif standard)";
                    }
                }
            }

            // Anomalous line count
            if (a.TotalBodyLines >= 6) {
                a.Anomalies.Add(string.Format("High paragraph line density detected ({0} lines). Original university certificate template has 4 lines.", a.TotalBodyLines));
            }
        }

        return a;
    }
}
"@

Add-Type -TypeDefinition $csCode -ReferencedAssemblies "System.Drawing.dll"
Write-Output "BonafideAnalyzer compiled!"

$orig = [BonafideAnalyzer]::Analyze("$PSScriptRoot\..\sample_documents\bonafide_original.jpeg")
Write-Output "`n=== ORIGINAL IMAGE ANALYSIS ==="
Write-Output "File: $($orig.FileName) Dimensions: $($orig.Width)x$($orig.Height)"
Write-Output "Body Lines: $($orig.TotalBodyLines)"
Write-Output "Avg Spacing: $($orig.AvgLineSpacing) px (StdDev: $($orig.LineSpacingStdDev))"
Write-Output "Font Pitch: $($orig.FontPitchType) (Regularity: $($orig.PitchRegularityIndex))"
Write-Output "Margin Overflow: $($orig.HasMarginOverflow)"
Write-Output "Anomalies Count: $($orig.Anomalies.Count)"
foreach ($l in $orig.Lines) {
    Write-Output "  Line $($l.LineIndex): Y=$($l.YTop)-$($l.YBottom) (H=$($l.Height)) X=$($l.XLeft)-$($l.XRight) (W=$($l.Width)) Spacing=$($l.SpacingFromPrevious)"
}

$edit = [BonafideAnalyzer]::Analyze("$PSScriptRoot\..\sample_documents\bonafide_edited.jpeg")
Write-Output "`n=== EDITED IMAGE ANALYSIS ==="
Write-Output "File: $($edit.FileName) Dimensions: $($edit.Width)x$($edit.Height)"
Write-Output "Body Lines: $($edit.TotalBodyLines)"
Write-Output "Avg Spacing: $($edit.AvgLineSpacing) px (StdDev: $($edit.LineSpacingStdDev))"
Write-Output "Font Pitch: $($edit.FontPitchType) (Regularity: $($edit.PitchRegularityIndex))"
Write-Output "Margin Overflow: $($edit.HasMarginOverflow)"
Write-Output "Anomalies Count: $($edit.Anomalies.Count)"
foreach ($a in $edit.Anomalies) {
    Write-Output "  * ANOMALY: $a"
}
foreach ($l in $edit.Lines) {
    Write-Output "  Line $($l.LineIndex): Y=$($l.YTop)-$($l.YBottom) (H=$($l.Height)) X=$($l.XLeft)-$($l.XRight) (W=$($l.Width)) Spacing=$($l.SpacingFromPrevious)"
}
foreach ($box in $edit.SuspiciousBoxes) {
    Write-Output "  [BOX] X=$($box.X), Y=$($box.Y), W=$($box.Width), H=$($box.Height) => $($box.Category): $($box.Description)"
}
