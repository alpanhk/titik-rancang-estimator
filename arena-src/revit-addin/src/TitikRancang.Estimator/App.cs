using System;
using System.Reflection;
using Autodesk.Revit.UI;
using Autodesk.Revit.DB.Events;
using Autodesk.Revit.UI.Events;
using TitikRancang.Estimator.Pane;
namespace TitikRancang.Estimator;

public sealed class App : IExternalApplication
{
    public static readonly Guid PaneGuid = new("1f7a6d20-3c11-4f2a-9c6e-5f0a2b8d4410");
    internal static EstimatorViewModel VM = null!;
    public Result OnStartup(UIControlledApplication a)
    {
        try
        {
            try { a.CreateRibbonTab("Titik Rancang"); } catch (Autodesk.Revit.Exceptions.ArgumentException) { }
            EstimatorBridge.Initialize(); VM = new(); var view = new EstimatorPaneView { DataContext = VM }; a.RegisterDockablePane(new(PaneGuid), "Titik Rancang · Estimator", new EstimatorDockablePaneProvider(view));
            void Panel(string name, params (string Label, Type Type)[] buttons) { var p = a.CreateRibbonPanel("Titik Rancang", name); foreach (var b in buttons) p.AddItem(new PushButtonData(b.Type.Name, b.Label, Assembly.GetExecutingAssembly().Location, b.Type.FullName)); }
            Panel("Proyek", ("Proyek\nbaru", typeof(NewProject)), ("Buka\nproyek", typeof(OpenProject)), ("Ruang\nkerja", typeof(Workspace)), ("Model\nuji", typeof(SampleModel)));
            Panel("Volume", ("Lingkup\nmodel", typeof(Scope)), ("Ambil\nvolume", typeof(Takeoff)));
            Panel("Harga & Analisis", ("Pustaka\nharga", typeof(Prices))); Panel("RAB", ("Rincian\nRAB", typeof(Budget))); Panel("Jadwal & Progres", ("Jadwal &\nKurva S", typeof(Schedule))); Panel("Dokumen", ("Pratinjau\ndokumen", typeof(Reports)));
            a.ControlledApplication.DocumentChanged += Changed; a.Idling += Idle; a.ViewActivated += Switched; return Result.Succeeded;
        }
        catch (Exception ex) { TaskDialog.Show("Titik Rancang", "Panel gagal dimuat: " + ex.Message); return Result.Failed; }
    }
    private static void Changed(object? sender, DocumentChangedEventArgs e) => VM.MarkChanged(e.GetDocument());
    private static void Idle(object? sender, IdlingEventArgs e) { if (sender is UIApplication app) VM.ReconcileIfDirty(app); }
    private static void Switched(object? sender, ViewActivatedEventArgs e) => VM.MarkActiveDocument(e.CurrentActiveView?.Document);
    public Result OnShutdown(UIControlledApplication a) { a.ControlledApplication.DocumentChanged -= Changed; a.Idling -= Idle; a.ViewActivated -= Switched; VM?.Dispose(); EstimatorBridge.Close(); return Result.Succeeded; }
}
