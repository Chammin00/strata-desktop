using System.Windows;
using StrataHost.Services;

namespace StrataHost;

public partial class App : System.Windows.Application
{
    public App()
    {
        AppDomain.CurrentDomain.UnhandledException += (_, _) => WindowsShellService.RestoreWindowsDesktop();
        AppDomain.CurrentDomain.ProcessExit += (_, _) => WindowsShellService.RestoreWindowsDesktop();
        DispatcherUnhandledException += (_, _) => WindowsShellService.RestoreWindowsDesktop();
    }

    protected override void OnExit(ExitEventArgs e)
    {
        WindowsShellService.RestoreWindowsDesktop();
        base.OnExit(e);
    }
}
