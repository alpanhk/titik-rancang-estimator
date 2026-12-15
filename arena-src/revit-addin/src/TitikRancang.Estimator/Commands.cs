using System;
using Autodesk.Revit.Attributes;
using Autodesk.Revit.DB;
using Autodesk.Revit.UI;
namespace TitikRancang.Estimator;

public abstract class Entry : IExternalCommand
{
    protected abstract string Action { get; }
    public Result Execute(ExternalCommandData d, ref string message, ElementSet e) { try { d.Application.GetDockablePane(new DockablePaneId(App.PaneGuid)).Show(); App.VM.Dispatch(Action, d.Application); return Result.Succeeded; } catch (Exception ex) { message = ex.Message; return Result.Failed; } }
}
[Transaction(TransactionMode.ReadOnly)] public sealed class NewProject : Entry { protected override string Action => "new"; }
[Transaction(TransactionMode.ReadOnly)] public sealed class OpenProject : Entry { protected override string Action => "open"; }
[Transaction(TransactionMode.ReadOnly)] public sealed class Workspace : Entry { protected override string Action => "home"; }
[Transaction(TransactionMode.ReadOnly)] public sealed class Scope : Entry { protected override string Action => "scope"; }
[Transaction(TransactionMode.ReadOnly)] public sealed class Takeoff : Entry { protected override string Action => "read"; }
[Transaction(TransactionMode.ReadOnly)] public sealed class Prices : Entry { protected override string Action => "prices"; }
[Transaction(TransactionMode.ReadOnly)] public sealed class Budget : Entry { protected override string Action => "rab"; }
[Transaction(TransactionMode.ReadOnly)] public sealed class Schedule : Entry { protected override string Action => "schedule"; }
[Transaction(TransactionMode.ReadOnly)] public sealed class Reports : Entry { protected override string Action => "docs"; }
