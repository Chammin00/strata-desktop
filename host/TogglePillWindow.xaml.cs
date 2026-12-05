using System.Windows;
using System.Windows.Input;
using WpfPoint = System.Windows.Point;
using WpfMouseEventArgs = System.Windows.Input.MouseEventArgs;

namespace StrataHost;

public partial class TogglePillWindow : Window
{
    private readonly Action _onToggle;
    private WpfPoint _dragStart;
    private bool _isDragging;
    private bool _pointerDown;

    public TogglePillWindow(Action onToggle)
    {
        InitializeComponent();
        _onToggle = onToggle;

        var workArea = SystemParameters.WorkArea;
        Left = workArea.Right - Width - 18;
        Top = workArea.Top + 14;
    }

    private void PillBorder_MouseLeftButtonDown(object sender, MouseButtonEventArgs e)
    {
        _pointerDown = true;
        _isDragging = false;
        _dragStart = e.GetPosition(this);
        PillBorder.CaptureMouse();
    }

    private void PillBorder_MouseMove(object sender, WpfMouseEventArgs e)
    {
        if (!_pointerDown || e.LeftButton != MouseButtonState.Pressed) return;

        var pos = e.GetPosition(this);
        if (!_isDragging && (Math.Abs(pos.X - _dragStart.X) > 4 || Math.Abs(pos.Y - _dragStart.Y) > 4))
        {
            _isDragging = true;
        }

        if (_isDragging)
        {
            Left += pos.X - _dragStart.X;
            Top += pos.Y - _dragStart.Y;
        }
    }

    private void PillBorder_MouseLeftButtonUp(object sender, MouseButtonEventArgs e)
    {
        if (!_pointerDown) return;
        _pointerDown = false;
        PillBorder.ReleaseMouseCapture();

        if (!_isDragging)
        {
            _onToggle();
        }
        _isDragging = false;
    }
}
