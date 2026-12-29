$ErrorActionPreference = 'Stop'

$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
if (-not $ScriptDir) { $ScriptDir = $PSScriptRoot }
Set-Location -Path $ScriptDir

$SpritesDir = Join-Path $ScriptDir 'ui\public\sprites'
$RequiredFiles = @('sonic-run.gif', 'tails-run.gif', 'diddy-run.gif', 'dixie-run.gif', 'knuckles-glide.gif')
foreach ($file in $RequiredFiles) {
    $full = Join-Path $SpritesDir $file
    if (-not (Test-Path -LiteralPath $full)) {
        throw "Missing sprite asset: $full"
    }
}

Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing

$NativeCode = @'
using System;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Runtime.InteropServices;
using System.Windows.Forms;

public class ClickThroughSpriteForm : Form
{
    private const int WS_EX_LAYERED = 0x80000;
    private const int WS_EX_TRANSPARENT = 0x20;
    private const int WS_EX_TOOLWINDOW = 0x80;
    private const int WS_EX_NOACTIVATE = 0x08000000;

    private readonly Image sonicImg;
    private readonly Image tailsImg;
    private readonly Image diddyImg;
    private readonly Image dixieImg;
    private readonly Image knucklesImg;

    private float sonicX = -180f;
    private float dkcX = -760f;
    private float knucklesX = -420f;
    private float elapsed = 0f;
    private bool paused = false;

    public ClickThroughSpriteForm(string spritesDir)
    {
        this.FormBorderStyle = FormBorderStyle.None;
        this.StartPosition = FormStartPosition.Manual;
        Rectangle area = Screen.PrimaryScreen.WorkingArea;
        this.Bounds = area;
        this.TopMost = true;
        this.ShowInTaskbar = false;
        this.DoubleBuffered = true;

        Color key = Color.FromArgb(1, 2, 3);
        this.BackColor = key;
        this.TransparencyKey = key;

        sonicImg = Image.FromFile(System.IO.Path.Combine(spritesDir, "sonic-run.gif"));
        tailsImg = Image.FromFile(System.IO.Path.Combine(spritesDir, "tails-run.gif"));
        diddyImg = Image.FromFile(System.IO.Path.Combine(spritesDir, "diddy-run.gif"));
        dixieImg = Image.FromFile(System.IO.Path.Combine(spritesDir, "dixie-run.gif"));
        knucklesImg = Image.FromFile(System.IO.Path.Combine(spritesDir, "knuckles-glide.gif"));

        EventHandler onFrame = (s, e) => { };
        if (ImageAnimator.CanAnimate(sonicImg)) ImageAnimator.Animate(sonicImg, onFrame);
        if (ImageAnimator.CanAnimate(tailsImg)) ImageAnimator.Animate(tailsImg, onFrame);
        if (ImageAnimator.CanAnimate(diddyImg)) ImageAnimator.Animate(diddyImg, onFrame);
        if (ImageAnimator.CanAnimate(dixieImg)) ImageAnimator.Animate(dixieImg, onFrame);
        if (ImageAnimator.CanAnimate(knucklesImg)) ImageAnimator.Animate(knucklesImg, onFrame);
    }

    protected override CreateParams CreateParams
    {
        get
        {
            CreateParams cp = base.CreateParams;
            cp.ExStyle |= WS_EX_LAYERED | WS_EX_TRANSPARENT | WS_EX_TOOLWINDOW | WS_EX_NOACTIVATE;
            return cp;
        }
    }

    protected override bool ShowWithoutActivation { get { return true; } }

    public bool TogglePause()
    {
        paused = !paused;
        this.Invalidate();
        return paused;
    }

    public void StepFrame(float dt)
    {
        if (paused) return;
        elapsed += dt;
        float w = this.ClientSize.Width;

        sonicX += 260f * dt;
        if (sonicX > w + 200f) sonicX = -200f;

        dkcX += 185f * dt;
        if (dkcX > w + 200f) dkcX = -200f;

        knucklesX += 215f * dt;
        if (knucklesX > w + 180f) knucklesX = -160f;

        ImageAnimator.UpdateFrames();
        this.Invalidate();
    }

    private void DrawPixelSprite(Graphics g, Image img, float x, float y, float targetH, bool flipX)
    {
        float scale = targetH / img.Height;
        float drawW = img.Width * scale;
        if (x + drawW < -20 || x > this.ClientSize.Width + 20) return;

        GraphicsState state = g.Save();
        g.InterpolationMode = InterpolationMode.NearestNeighbor;
        g.PixelOffsetMode = PixelOffsetMode.Half;
        if (flipX)
        {
            g.TranslateTransform(x + drawW, y);
            g.ScaleTransform(-1f, 1f);
            g.DrawImage(img, 0f, 0f, drawW, targetH);
        }
        else
        {
            g.DrawImage(img, x, y, drawW, targetH);
        }
        g.Restore(state);
    }

    protected override void OnPaint(PaintEventArgs e)
    {
        base.OnPaint(e);
        if (paused) return;

        Graphics g = e.Graphics;
        float h = this.ClientSize.Height;

        // Upper layer: Knuckles gliding left -> right
        float knuxY = h * 0.10f + (float)Math.Sin(elapsed * 3.2f) * 8f;
        DrawPixelSprite(g, knucklesImg, knucklesX, knuxY, 48f, false);

        // Middle layer: Sonic & Tails sprinting left -> right
        float sonicY = h * 0.46f;
        DrawPixelSprite(g, tailsImg, sonicX - 88f, sonicY + 4f, 64f, false);
        DrawPixelSprite(g, sonicImg, sonicX, sonicY, 68f, false);

        // Lower layer: Diddy Kong & Dixie Kong (flipped forward) running left -> right
        float dkcY = h * 0.80f;
        DrawPixelSprite(g, dixieImg, dkcX - 84f, dkcY + 4f, 64f, true);
        DrawPixelSprite(g, diddyImg, dkcX, dkcY, 68f, false);
    }

    protected override void Dispose(bool disposing)
    {
        if (disposing)
        {
            sonicImg.Dispose();
            tailsImg.Dispose();
            diddyImg.Dispose();
            dixieImg.Dispose();
            knucklesImg.Dispose();
        }
        base.Dispose(disposing);
    }
}
'@

if (-not ('ClickThroughSpriteForm' -as [type])) {
    Add-Type -TypeDefinition $NativeCode -ReferencedAssemblies @('System.Windows.Forms', 'System.Drawing')
}

$form = New-Object ClickThroughSpriteForm($SpritesDir)
$tray = New-Object System.Windows.Forms.NotifyIcon
$tray.Icon = [System.Drawing.SystemIcons]::Application
$tray.Text = 'Cham PC 2D Sprite Parade (Right-click to Pause/Exit)'
$tray.Visible = $true

$menu = New-Object System.Windows.Forms.ContextMenuStrip
$pauseItem = $menu.Items.Add('Pause Sprites')
$exitItem = $menu.Items.Add('Exit Sprite Parade')

$pauseItem.Add_Click({
    $isPaused = $form.TogglePause()
    $pauseItem.Text = if ($isPaused) { 'Resume Sprites' } else { 'Pause Sprites' }
})

$timer = New-Object System.Windows.Forms.Timer
$timer.Interval = 33
$timer.Add_Tick({ $form.StepFrame(0.033) })

$exitItem.Add_Click({
    $timer.Stop()
    $tray.Visible = $false
    $form.Close()
})

$tray.ContextMenuStrip = $menu

try {
    $timer.Start()
    [System.Windows.Forms.Application]::Run($form)
}
finally {
    $timer.Stop()
    $timer.Dispose()
    $tray.Visible = $false
    $tray.Dispose()
    $menu.Dispose()
    $form.Dispose()
}
