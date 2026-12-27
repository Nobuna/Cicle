# 第三方组件与致谢

Cicle 使用或包含以下第三方组件，其版权与许可归各自所有者所有。

## 运行时

| 组件 | 许可 | 说明 |
|---|---|---|
| Electron | MIT | https://github.com/electron/electron |
| Chromium / V8 | BSD / 详见 Electron 随附 `LICENSES.chromium.html` | 由 Electron 分发 |
| Node.js | MIT | 由 Electron 分发 |

## 字体

| 组件 | 许可 | 说明 |
|---|---|---|
| Nunito ExtraBold (`renderer/fonts/nunito-800.woff2`) | SIL Open Font License 1.1 | https://fonts.google.com/specimen/Nunito ，作者 Vernon Adams 等 |

SIL OFL 1.1 全文：https://openfontlicense.org/open-font-license-official-text/

## 可选外部服务

- **IGDB / Twitch API**：补全游戏资料与封面为可选功能，需用户自行注册 Twitch 应用并填写 Client ID / Client Secret。凭证仅保存在本机 `%APPDATA%/Cicle/cicle-settings.json`，不随软件分发、不上传。服务使用受 IGDB API Terms of Use 约束。

## 内置美术

- `renderer/covers.js` 中 38 套程序化封面母题、`build/icon.ico` / `build/icon.png` 为本项目的原创程序化生成素材，随本项目 MIT 许可一同发布。
