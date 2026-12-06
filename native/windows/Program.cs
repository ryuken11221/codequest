// CodeQuest for Windows — WinForms + WebView2.
//
// The course is copied to web/ next to the executable and served to the web
// view through a virtual https origin, so localStorage and relative URLs behave
// exactly as they do in a browser. The app makes no network requests.

using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace CodeQuest
{
    internal static class Program
    {
        [STAThread]
        private static void Main()
        {
            ApplicationConfiguration.Initialize();
            Application.Run(new MainForm());
        }
    }

    internal sealed class MainForm : Form
    {
        private readonly WebView2 view = new WebView2();
        private readonly Label fallback = new Label();

        public MainForm()
        {
            Text = "CodeQuest";
            ClientSize = new Size(1180, 820);
            MinimumSize = new Size(900, 640);
            StartPosition = FormStartPosition.CenterScreen;
            BackColor = Color.FromArgb(8, 13, 27);
            ForeColor = Color.FromArgb(233, 238, 251);

            fallback.Dock = DockStyle.Fill;
            fallback.TextAlign = ContentAlignment.MiddleCenter;
            fallback.Font = new Font("Segoe UI", 12f);
            fallback.Text = "Starting CodeQuest…";
            fallback.Visible = false;

            view.Dock = DockStyle.Fill;
            Controls.Add(view);
            Controls.Add(fallback);

            Load += async (_, _) => await BootAsync();
        }

        private async Task BootAsync()
        {
            try
            {
                var webRoot = Path.Combine(AppContext.BaseDirectory, "web");
                if (!File.Exists(Path.Combine(webRoot, "index.html")))
                {
                    ShowFallback("The web folder is missing. Build with build.ps1 so the course files are copied next to CodeQuest.exe.");
                    return;
                }

                var dataRoot = Path.Combine(
                    Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                    "CodeQuest",
                    "WebView2");
                Directory.CreateDirectory(dataRoot);

                var environment = await CoreWebView2Environment.CreateAsync(null, dataRoot);
                await view.EnsureCoreWebView2Async(environment);

                view.CoreWebView2.SetVirtualHostNameToFolderMapping(
                    "codequest.local",
                    webRoot,
                    CoreWebView2HostResourceAccessKind.Allow);
                view.CoreWebView2.Settings.AreDevToolsEnabled = false;
                view.CoreWebView2.Settings.IsStatusBarEnabled = false;
                view.CoreWebView2.NewWindowRequested += (_, args) =>
                {
                    args.Handled = true;
                    try
                    {
                        Process.Start(new ProcessStartInfo(args.Uri) { UseShellExecute = true });
                    }
                    catch
                    {
                        // No browser for this link: the course itself needs none.
                    }
                };

                view.CoreWebView2.Navigate("https://codequest.local/index.html");
            }
            catch (WebView2RuntimeNotFoundException)
            {
                ShowFallback(
                    "CodeQuest needs the Microsoft Edge WebView2 runtime.\r\n" +
                    "Windows 10 and 11 normally include it; install it from Microsoft, then start CodeQuest again.");
            }
            catch (Exception error)
            {
                ShowFallback("CodeQuest could not start its window.\r\n" + error.Message);
            }
        }

        private void ShowFallback(string message)
        {
            view.Visible = false;
            fallback.Text = message;
            fallback.Visible = true;
        }
    }
}
