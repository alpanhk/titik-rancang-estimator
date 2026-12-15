using System;
using System.Collections.Generic;


using System.Linq;
using System.Reflection;


using System.Windows.Media;
using System.Windows.Media.Imaging;
using Autodesk.Revit.Attributes;
using Autodesk.Revit.DB;
using Autodesk.Revit.DB.Events;
using Autodesk.Revit.UI;
using Autodesk.Revit.UI.Events;
using Color = System.Windows.Media.Color;
using InvalidOperationException = System.InvalidOperationException;



namespace TitikRancang.Revit;

public sealed class App : IExternalApplication, IExternalEventHandler, IDockablePaneProvider
{
    static readonly DockablePaneId PaneId = new(new Guid("BB67745A-28EB-458A-9227-E2014C0997CE"));
    static App? instance;
    readonly List<Session> sessions = [];
    EstimatorPane pane = null!;
    ExternalEvent? external;
    Session? active;
    (Session Session, Input Input, HashSet<string> Selection, string View)? queued;
    HashSet<string> selected = [];
    string view = "";
    long pollAt;

    public Result OnStartup(UIControlledApplication app)
    {
        try
        {
            instance = this;
            pane = new();
            external = ExternalEvent.Create(this);
            pane.Requested += Queue;
            app.RegisterDockablePane(PaneId, "Titik Rancang · Estimator", this);
            const string tab = "Titik Rancang";
            try { app.CreateRibbonTab(tab); } catch (Autodesk.Revit.Exceptions.ArgumentException) { }
            var panel = app.CreateRibbonPanel(tab, "Estimator");
            void Command<T>(string title, string hint, string path)
            {
                var item = new PushButtonData("TRStudio_" + typeof(T).Name, title,
                    Assembly.GetExecutingAssembly().Location, typeof(T).FullName)
                    { ToolTip = hint, LargeImage = Icon(path, 32), Image = Icon(path, 16) };
                panel.AddItem(item);
            }
            Command<PanelCommand>("Panel\nvolume", "Atur lingkup dan tinjau sumber Revit.", "M5,4 H27 V28 H5 Z M5,11 H27 M18,11 V28");
            Command<ScanCommand>("Ambil\nvolume", "Terapkan lingkup di panel. Baca model tanpa mengubah RVT.", "M4,9 L16,3 28,9 16,15 Z M4,9 V23 L16,29 28,23 V9 M16,15 V29");
            Command<SyncCommand>("Sinkron\nsekarang", "Pindai ulang lingkup tetap untuk memeriksa perubahan.", "M4,15 A12,12 0 0 1 26,10 M26,3 V11 H18 M28,17 A12,12 0 0 1 6,22 M6,29 V21 H14");
            Command<OpenCommand>("Buka\nestimator", "Hubungkan model aktif ke aplikasi RAB di komputer ini.", "M4,27 V5 H28 V27 Z M4,12 H28 M12,12 V27 M4,19 H28");
            Command<SendCommand>("Kirim\nke RAB", "Baca elemen terpilih lalu buka estimator pada alur Ambil dari Revit tanpa filter parameter panel.", "M3,5 H17 V11 H3 Z M3,15 H13 V21 H3 Z M15,18 H22 V13 L30,21 L22,29 V24 H15 Z");
            Command<Setup5D>("Parameter\n5D","Pratinjau dan pasang parameter opsional.", "M4,4 H28 V28 H4 Z M16,9 V23 M9,16 H23");
            Command<Fill5D>("Isi data\n5D","Isi zona, gedung atau WBS kosong pada elemen terpilih.", "M4,4 H28 V28 H4 Z M8,11 H24 M8,19 H24");
            app.ControlledApplication.DocumentChanged += Changed;
            app.Idling += Idle;
            app.ViewActivated += Activated;
            app.SelectionChanged += Selection;
            return Result.Succeeded;
        }
        catch (Exception ex)
        {
            OnShutdown(app);
            TaskDialog.Show("Titik Rancang", "Estimator gagal dimuat. " + ex.Message);
            return Result.Failed;
        }
    }

    static BitmapSource Icon(string path, int size)
    {
        var visual = new DrawingVisual();
        using (var g = visual.RenderOpen())
        {
            g.PushTransform(new ScaleTransform(size / 32.0, size / 32.0));
            g.DrawGeometry(new SolidColorBrush(Color.FromRgb(217, 243, 236)),
                new Pen(new SolidColorBrush(Color.FromRgb(13, 113, 103)), 2.3), Geometry.Parse(path));
            g.Pop();
        }
        var bitmap = new RenderTargetBitmap(size, size, 96, 96, PixelFormats.Pbgra32);
        bitmap.Render(visual);
        bitmap.Freeze();
        return bitmap;
    }

    public void SetupDockablePane(DockablePaneProviderData data)
    {
        data.FrameworkElement = pane;
        data.InitialState = new DockablePaneState { DockPosition = DockPosition.Right };
        data.VisibleByDefault = false;
    }
    public Result OnShutdown(UIControlledApplication app)
    {
        app.ControlledApplication.DocumentChanged -= Changed;
        app.Idling -= Idle;
        app.ViewActivated -= Activated;
        app.SelectionChanged -= Selection;
        if (pane != null) pane.Requested -= Queue;
        external?.Dispose();
        foreach (var session in sessions) session.Dispose();
        sessions.Clear();
        instance = null;
        return Result.Succeeded;
    }
    public string GetName() => "Titik Rancang · pembacaan model";
    public void Execute(UIApplication app)
    {
        var request = queued;
        queued = null;
        if (request is not { } r) return;
        try
        {
            Activate(app.ActiveUIDocument?.Document);
            if (active == null || active != r.Session) throw new InvalidOperationException("Dokumen berganti. Ulangi perintah.");
            if (r.Input.Action == Intent.Send && app.ActiveUIDocument is UIDocument current)
                Run(current, r.Input, Scope.Selection(current.Document, current.Selection.GetReferences()), current.ActiveView.UniqueId);
            else Run(app.ActiveUIDocument!, r.Input, r.Selection, r.View);
        }
        catch (System.OperationCanceledException) { pane.Message("Pengambilan dibatalkan."); }
        catch (Exception ex) { pane.Message(ex.Message, true); }
    }

    // Called by WPF outside API context. Freeze the row, selection, view and scope before raising.
    void Queue(Input input)
    {
        if (active == null) { pane.Message("Aktifkan dokumen proyek Revit.", true); return; }
        if (queued != null) { pane.Message("Perintah sebelumnya masih dalam antrean.", true); return; }
        queued = (active, input, selected, view);
        try
        {
            if (external?.Raise() == ExternalEventRequest.Accepted) return;
            pane.Message("Revit sedang sibuk. Ulangi perintah.", true);
        }
        catch (Exception ex) { pane.Message(ex.Message, true); }
        queued = null;
    }

    internal static Result Invoke(ExternalCommandData command, Intent? action, ref string message)
    {
        try
        {
            var bridge = instance ?? throw new InvalidOperationException("Estimator belum dimuat.");
            var app = command.Application;
            var ui = app.ActiveUIDocument;
            app.GetDockablePane(PaneId).Show();
            bridge.Activate(ui?.Document);
            if (ui == null || bridge.active == null) throw new InvalidOperationException("Buka dokumen proyek Revit.");
            bridge.selected = Scope.Selection(ui.Document, ui.Selection.GetReferences());
            bridge.view = ui.ActiveView.UniqueId;
            if (action.HasValue) bridge.Run(ui, bridge.pane.Capture(action.Value), bridge.selected, bridge.view);
            return Result.Succeeded;
        }
        catch (System.OperationCanceledException) { return Result.Cancelled; }
        catch (Exception ex) { message = ex.Message; return Result.Failed; }
    }

    static Extent ChooseExtent()
    {
        var q = new TaskDialog("Kirim ke RAB")
        {
            MainInstruction = "Tidak ada elemen terpilih",
            MainContent = "Pilih elemen di Revit, atau tetapkan lingkup pengambilan secara eksplisit. Seluruh proyek hanya diambil bila Anda memilihnya di sini.",
            CommonButtons = TaskDialogCommonButtons.Cancel
        };
        q.AddCommandLink(TaskDialogCommandLinkId.CommandLink1, "Tampilan aktif");
        q.AddCommandLink(TaskDialogCommandLinkId.CommandLink2, "Seluruh proyek");
        q.AddCommandLink(TaskDialogCommandLinkId.CommandLink3, "Elemen terpilih (pilih dulu di Revit)");
        return q.Show() switch
        {
            TaskDialogResult.CommandLink1 => Extent.View,
            TaskDialogResult.CommandLink2 => Extent.Project,
            _ => throw new System.OperationCanceledException("Pengambilan dibatalkan. Pilih elemen di Revit lalu Kirim ke RAB, atau tetapkan Tampilan aktif/Seluruh proyek secara eksplisit.")
        };
    }

    void Run(UIDocument ui, Input input, HashSet<string> selection, string viewUid)
    {
        var session = active!;
        switch (input.Action)
        {
            case Intent.Show:
                session.Show(ui, input.Key);
                break;
            case Intent.Cancel:
                session.Cancel();
                pane.Message("Pembacaan dibatalkan. Hasil sebelumnya dipertahankan.", true);
                break;
            default:
                var proposed = input.Action == Intent.Send
                    ? new Scope(selection.Count > 0 ? Extent.Selection : ChooseExtent(), input.Links || selection.Any(key => key.Contains('/')), viewUid, selection, "", "")
                    : input.Action != Intent.Scan && session.Scope != null ? session.Scope :
                    new Scope((Extent)input.Mode, input.Links, viewUid, selection, input.Parameter, input.Value);
                if ((proposed.Parameter == "") != (proposed.Value == ""))
                    throw new InvalidOperationException("Isi nama dan nilai parameter atau kosongkan keduanya.");
                session.Begin(proposed, input.Action == Intent.Open || input.Action == Intent.Send);
                pane.Message(session.Scan!.Progress, busy: true);
                break;
        }
    }

    void Selection(object? sender, SelectionChangedEventArgs e)
    {
        try
        {
            if (active?.Doc.Equals(e.GetDocument()) == true){
                selected = Scope.Selection(active.Doc, e.GetReferences());
                pane.Follow(selected,active.Pending||active.Scan!=null);
                // Pilihan Revit -> Studio: hanya dari snapshot segar sesi ini;
                // stamp yang terbit membuat pilihan lama otomatis tak berlaku
                // sesudah republish. Gagal tulis tidak membatalkan panduan panel.
                if (active.Data is Snapshot current && !current.Stale && !active.Outdated)
                {
                    try
                    {
                        active.Exchange.PublishSelection(current.ModelId, current.Timestamp,
                            selected.Select(s =>
                            {
                                var i = s.IndexOf('/');
                                return i < 0 ? new SelectionToken("", s) : new SelectionToken(s[..i], s[(i + 1)..]);
                            }));
                    }
                    catch { }
                }
            }
        }
        catch { selected = []; }
    }
    void Activated(object? sender, ViewActivatedEventArgs e)
    {
        try
        {
            Activate(e.CurrentActiveView?.Document);
            view = e.CurrentActiveView?.UniqueId ?? "";
            if (active != null && sender is UIApplication app && app.ActiveUIDocument is UIDocument ui && active.Doc.Equals(ui.Document))
                selected = Scope.Selection(ui.Document, ui.Selection.GetReferences());
        }
        catch (Exception ex) { pane.Message(ex.Message, true); }
    }

    void Activate(Document? doc)
    {
        if (doc?.IsFamilyDocument == true) doc = null;
        if (active?.Doc == doc || active?.Doc.Equals(doc) == true) return;
        if (active is Session prior)
        {
            prior.Auto = pane.Automatic;
            prior.Cancel();
            prior.Invalidate("Dokumen tidak aktif. Sinkronkan kembali saat dibuka.");
        }
        active = null;
        selected = [];
        view = "";
        pane.Reset(doc?.Title ?? "Buka model Revit");
        if (doc == null) return;
        active = sessions.Find(s => s.Doc.IsValidObject && s.Doc.Equals(doc));
        if (active == null) sessions.Add(active = new(doc));
        view = doc.ActiveView?.UniqueId ?? "";
        pane.AutoSync.IsChecked = active.Auto;
        if (active.Scope is Scope scope)
        {
            pane.Mode.SelectedIndex = (int)scope.Extent;
            pane.Links.IsChecked = scope.Links;
            pane.Field.Text = scope.Parameter;
            pane.Value.Text = scope.Value;
            active.Dirty();
        }
        if (active.Data != null) pane.Display(active.Data);
    }

    void Changed(object? sender, DocumentChangedEventArgs e)
    {
        var changed = e.GetDocument();
        foreach (var session in sessions)
            if (session.Doc.Equals(changed) || session.Scope?.Links == true || session.Scan?.Scope.Links == true)
                session.Dirty();
    }

    void Idle(object? sender, IdlingEventArgs e)
    {
        if (sender is not UIApplication app) return;
        try
        {
            var ui = app.ActiveUIDocument;
            Activate(ui?.Document);
            sessions.RemoveAll(session =>
            {
                if (session.Doc.IsValidObject) return false;
                session.Dispose();
                return true;
            });
            if (active == null || ui == null) return;
            var now = Environment.TickCount64;
            if (now >= pollAt)
            {
                pollAt = now + 350;
                if (active.Data is Snapshot data)
                {
                    if (!active.Pending && active.Scan == null && !active.Outdated
                        && (data.Path != ui.Document.PathName || data.Modified != ui.Document.IsModified))
                        active.Dirty();
                    // Permintaan hanya diambil saat tidak ada pindai/perubahan tertunda;
                    // saat sibuk berkas permintaan dibiarkan dan dicoba lagi pada polling berikut.
                    if (active.Scan == null && !active.Pending && active.Scope != null && active.Exchange.Take(false, data.ModelId, data.Timestamp) != null)
                        active.Begin(active.Scope, false);
                    if (!active.Pending && active.Exchange.Take(true, data.ModelId, data.Timestamp) is Request request) active.Show(ui, request.Key);
                }
            }
            if (active.Pending && !active.Outdated && active.Data != null)
            {
                active.Invalidate("Model berubah. Menunggu sinkronisasi.");
                pane.Display(active.Data);
            }
            if (active.Pending && now >= active.Due && active.Scan == null)
            {
                if (active.Restart != null) active.Begin(active.Restart, active.Launch);
                else if (pane.Automatic && active.Scope != null) active.Begin(active.Scope, false);
            }
            if (active.Scan is not ModelScan scan) return;
            if (!scan.Advance(ui.Document))
            {
                pane.Message(scan.Progress, busy: true);
                e.SetRaiseWithoutDelay();
                return;
            }
            active.Commit();
            pane.Display(active.Data!);
            pane.Follow(selected,false);
            if (active.Launch && active.Open()) pane.Message("Data baru siap. Di Studio pilih Ambil dari Revit lalu Baca ulang.");
        }
        catch (Exception ex)
        {
            if (active?.Pending == true && !active.Outdated) active.Dirty();
            else active?.Cancel();
            pane.Message("Perlu diperiksa · " + ex.Message, true);
        }
    }
}

[Transaction(TransactionMode.ReadOnly)]
public sealed class PanelCommand : IExternalCommand
{
    public Result Execute(ExternalCommandData data, ref string message, ElementSet elements) => App.Invoke(data, null, ref message);
}
[Transaction(TransactionMode.ReadOnly)]
public sealed class ScanCommand : IExternalCommand
{
    public Result Execute(ExternalCommandData data, ref string message, ElementSet elements) => App.Invoke(data, Intent.Scan, ref message);
}
[Transaction(TransactionMode.ReadOnly)]
public sealed class SyncCommand : IExternalCommand
{
    public Result Execute(ExternalCommandData data, ref string message, ElementSet elements) => App.Invoke(data, Intent.Sync, ref message);
}
[Transaction(TransactionMode.ReadOnly)]
public sealed class OpenCommand : IExternalCommand
{
    public Result Execute(ExternalCommandData data, ref string message, ElementSet elements) => App.Invoke(data, Intent.Open, ref message);
}
[Transaction(TransactionMode.ReadOnly)]
public sealed class SendCommand : IExternalCommand
{
    public Result Execute(ExternalCommandData data, ref string message, ElementSet elements) => App.Invoke(data, Intent.Send, ref message);
}


