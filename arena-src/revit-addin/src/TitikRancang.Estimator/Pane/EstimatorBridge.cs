using System;
using System.Collections.Concurrent;
using Autodesk.Revit.UI;
namespace TitikRancang.Estimator.Pane;

public sealed class EstimatorBridge : IExternalEventHandler
{
    private readonly ConcurrentQueue<Action<UIApplication>> queue = new(); private static EstimatorBridge? handler; private static ExternalEvent? evt;
    public static void Initialize() { handler = new(); evt = ExternalEvent.Create(handler); }
    public static void Request(Action<UIApplication> action) { if (handler == null || evt == null) throw new InvalidOperationException("Revit sedang ditutup."); handler.queue.Enqueue(action); var r = evt.Raise(); if (r == ExternalEventRequest.Denied || r == ExternalEventRequest.TimedOut) { handler.queue.Clear(); throw new InvalidOperationException("Revit sedang sibuk. Selesaikan perintah aktif, lalu coba lagi."); } }
    public void Execute(UIApplication app) { while (queue.TryDequeue(out var job)) { try { job(app); } catch (Exception ex) { App.VM.Error(ex.Message); } } }
    public string GetName() => "Titik Rancang — baca model dan sorot sumber";
    public static void Close() { handler?.queue.Clear(); evt?.Dispose(); evt = null; handler = null; }
}
