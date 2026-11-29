// PC 앱 포장용 최소 Electron 진입점. 빌드된 dist/index.html을 연다.
const { app, BrowserWindow } = require('electron');
const path = require('node:path');

function createWindow() {
  const win = new BrowserWindow({
    width: 1280,
    height: 720,
    useContentSize: true,
    backgroundColor: '#fdf6e3',
    title: 'zzemal defense (가제)',
    autoHideMenuBar: true,
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  if (process.env.SMOKE_TEST) {
    win.webContents.on('did-finish-load', async () => {
      await new Promise((r) => setTimeout(r, 1500));
      if (process.env.SMOKE_SCRIPT) await win.webContents.executeJavaScript(process.env.SMOKE_SCRIPT);
      if (process.env.SMOKE_WAIT) await new Promise((r) => setTimeout(r, Number(process.env.SMOKE_WAIT)));
      const state = await win.webContents.executeJavaScript('JSON.stringify(window.__zzemalDefense && window.__zzemalDefense.state())');
      console.log('SMOKE', state);
      if (process.env.SMOKE_SCREENSHOT) {
        const img = await win.webContents.capturePage();
        require('node:fs').writeFileSync(process.env.SMOKE_SCREENSHOT, img.toPNG());
      }
      app.quit();
    });
  }
}

app.whenReady().then(createWindow);
app.on('window-all-closed', () => app.quit());
