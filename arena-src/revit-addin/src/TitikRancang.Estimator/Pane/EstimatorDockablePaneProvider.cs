using Autodesk.Revit.UI;

namespace TitikRancang.Estimator.Pane;

/// <summary>Pendaftaran panel WPF modeless (IDockablePaneProvider).</summary>
public sealed class EstimatorDockablePaneProvider : IDockablePaneProvider
{
    private readonly EstimatorPaneView _view;

    public EstimatorDockablePaneProvider(EstimatorPaneView view)
    {
        _view = view;
    }

    public void SetupDockablePane(DockablePaneProviderData data)
    {
        data.FrameworkElement = _view;
        data.VisibleByDefault = false;
        data.InitialState = new DockablePaneState
        {
            DockPosition = DockPosition.Right,
            MinimumWidth = 520,
            MinimumHeight = 420,
        };
    }
}
