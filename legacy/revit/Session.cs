using System;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Runtime.InteropServices;
using Autodesk.Revit.DB;
using Autodesk.Revit.UI;

namespace TitikRancang.Revit;

internal sealed class Session(Document doc) : IDisposable
{
    public Document Doc { get; } = doc;
    public Exchange Exchange { get; } = Exchange.Create();
    public Snapshot? Data { get; private set; }
    public Scope? Scope { get; private set; }
    public bool Auto { get; set; } = true;
    public long Due { get; private set; }
    public bool Pending { get; private set; }
    public bool Outdated { get; private set; }
    public bool Launch { get; private set; }
    public Scope? Restart { get; private set; }
    public ModelScan? Scan { get; private set; }
    Process? desktop;

    public void Dirty()
    {
        if (Scan == null && Scope == null && Restart == null) return;
        Pending = true;
        Due = Environment.TickCount64 + 750;
        if (Scan != null) Restart = Scan.Scope;
        Scan = null;
    }
    public void Invalidate(string reason)
    {
        if (Data == null || Outdated) return;
        var old = Data.Outdated(reason);
        Exchange.Publish(old);
        Data = old;
        Outdated = true;
    }
    public void Begin(Scope scope, bool open)
    {
        var scan = new ModelScan(Doc, scope);
        Launch = open;
        Pending = false;
        Restart = null;
        Scan = scan;
    }
    public void Cancel()
    {
        Launch = Pending = false;
        Scan = null;
        Restart = null;
    }
    public void Commit()
    {
        var snapshot = Scan!.Finish(Doc, Data);
        Exchange.Publish(snapshot);
        Data = snapshot;
        Scope = Scan.Scope;
        Outdated = false;
        Scan = null;
    }

    [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr window);
    [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr window, int mode);
    [DllImport("user32.dll")] static extern bool IsIconic(IntPtr window);
    public void Open()
    {
        Launch = false;
        if (desktop is { HasExited: false })
        {
            desktop.Refresh();
            var handle = desktop.MainWindowHandle;
            if (IsIconic(handle)) ShowWindow(handle, 9);
            SetForegroundWindow(handle);
            return;
        }
        desktop?.Dispose();
        var assembly = typeof(App).Assembly.Location;
        var exe = Path.GetFullPath(Path.Combine(Path.GetDirectoryName(assembly)!, "..", "tr_estimator.exe"));
        var studio = Path.Combine(Path.GetDirectoryName(exe)!, "tr_studio.exe");
        if (File.Exists(studio)) exe = studio;
        if (!File.Exists(exe)) throw new FileNotFoundException($"Estimator tidak ditemukan di {exe}.");
        desktop = Process.Start(new ProcessStartInfo(exe)
        {
            UseShellExecute = false, WorkingDirectory = Path.GetDirectoryName(exe)!,
            ArgumentList = { "--revit", Exchange.FileName }
        });
    }

    public void Show(UIDocument ui, string? key)
    {
        if (Data == null || !ui.Document.Equals(Doc) || Data.ModelId != ModelScan.Key(Doc))
            throw new InvalidOperationException("Dokumen tidak sesuai dengan sumber.");
        var source = Data.Rows.FirstOrDefault(r => r.Key == key) ??
            throw new InvalidOperationException("Pilih sumber yang tersedia.");
        if (source.Stale || Pending) throw new InvalidOperationException("Data lama. Sinkronkan dokumen terlebih dahulu.");
        if (source.Link.Length == 0)
        {
            var target = Doc.GetElement(source.Uid) ?? throw new InvalidOperationException("Elemen tidak ditemukan.");
            ui.Selection.SetElementIds([target.Id]);
            ui.ShowElements(target.Id);
            return;
        }
        var link = Doc.GetElement(source.Link) as RevitLinkInstance;
        var linked = link?.GetLinkDocument();
        if (link == null || linked == null || source.Key.Split('/')[2] != ModelScan.Key(linked))
            throw new InvalidOperationException("Tautan berubah atau belum termuat.");
        var child = linked.GetElement(source.Uid) ?? throw new InvalidOperationException("Elemen tautan tidak ditemukan.");
        ui.Selection.SetReferences([new Reference(child).CreateLinkReference(link)]);
        var bounds = child.get_BoundingBox(null);
        var view = ui.GetOpenUIViews().FirstOrDefault(v => v.ViewId == ui.ActiveView.Id);
        if (bounds == null || view == null) return;
        var transform = link.GetTotalTransform().Multiply(bounds.Transform);
        var pts = (from x in new[] { bounds.Min.X, bounds.Max.X }
                   from y in new[] { bounds.Min.Y, bounds.Max.Y }
                   from z in new[] { bounds.Min.Z, bounds.Max.Z }
                   select transform.OfPoint(new XYZ(x, y, z))).ToArray();
        view.ZoomAndCenterRectangle(new XYZ(pts.Min(p => p.X), pts.Min(p => p.Y), pts.Min(p => p.Z)),
            new XYZ(pts.Max(p => p.X), pts.Max(p => p.Y), pts.Max(p => p.Z)));
    }
    public void Dispose()
    {
        Cancel();
        try { Invalidate("Sesi Revit ditutup. Baca ulang model sebelum menerbitkan."); }
        catch (Exception ex) { Trace.TraceError("Titik Rancang · " + ex.Message); }
        desktop?.Dispose();
    }
}
