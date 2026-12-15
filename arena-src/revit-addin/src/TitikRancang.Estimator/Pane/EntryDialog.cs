using System;
using System.Collections.Generic;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Media;
using System.Windows.Interop;
namespace TitikRancang.Estimator.Pane;

public static class EntryDialog
{
    public static Dictionary<string, string>? Ask(string title, string description, params (string Name, string Default)[] fields) { var w = new Window { Title = "Titik Rancang • " + title, Width = 460, SizeToContent = SizeToContent.Height, MaxHeight = 780, WindowStartupLocation = WindowStartupLocation.CenterScreen, ResizeMode = ResizeMode.NoResize, Background = Brushes.White, ShowInTaskbar = false }; var handle = System.Diagnostics.Process.GetCurrentProcess().MainWindowHandle; if (handle != IntPtr.Zero) new WindowInteropHelper(w).Owner = handle; var stack = new StackPanel { Margin = new Thickness(22) }; w.Content = new ScrollViewer { Content = stack, VerticalScrollBarVisibility = ScrollBarVisibility.Auto }; stack.Children.Add(new TextBlock { Text = title, FontSize = 19, FontWeight = FontWeights.SemiBold }); stack.Children.Add(new TextBlock { Text = description, TextWrapping = TextWrapping.Wrap, Margin = new Thickness(0, 6, 0, 10), Foreground = Brushes.DimGray }); var boxes = new Dictionary<string, TextBox>(); foreach (var f in fields) { stack.Children.Add(new TextBlock { Text = f.Name, Margin = new Thickness(0, 7, 0, 3) }); var box = new TextBox { Text = f.Default, Padding = new Thickness(6), BorderBrush = Brushes.Silver }; boxes.Add(f.Name, box); stack.Children.Add(box); } var actions = new StackPanel { Orientation = Orientation.Horizontal, HorizontalAlignment = HorizontalAlignment.Right, Margin = new Thickness(0, 14, 0, 0) }; var cancel = new Button { Content = "Batal", IsCancel = true, Padding = new Thickness(12, 5, 12, 5) }; var save = new Button { Content = "Terapkan", IsDefault = true, Padding = new Thickness(12, 5, 12, 5), Margin = new Thickness(6, 0, 0, 0) }; save.Click += (_, _) => w.DialogResult = true; actions.Children.Add(cancel); actions.Children.Add(save); stack.Children.Add(actions); if (w.ShowDialog() != true) return null; var data = new Dictionary<string, string>(); foreach (var b in boxes) data[b.Key] = b.Value.Text.Trim(); return data; }
}
