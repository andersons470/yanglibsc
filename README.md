# 羊礼 GOAT FORTUNES · DApp 设计参考源码包

HTML + CSS + 原生 JavaScript。无框架、无构建步骤、无第三方前端依赖。

## 最快打开

1. 完整解压 ZIP，不要直接在压缩包中打开页面。
2. 双击 `START_HERE.html`，查看交接目录与设计说明。
3. 打开 `index.html` 浏览完整页面，或打开 `mobile-preview.html` 查看手机画板。
4. 点击「体验演示账户」，可演示升级、奖励领取、等级切换、邀请与弹窗。

建议使用当前版本 Chrome、Edge 或 Safari。网页与素材均在本包内，不依赖外部字体或 CDN。

如果浏览器对本地文件的复制、储存或 iframe 有限制，请使用 VS Code 的 Live Server；也可在本目录用 Python 启动静态服务：

```bash
python -m http.server 8080
```

随后访问 `http://localhost:8080/` 或 `http://localhost:8080/mobile-preview.html`。

## 文件目录

```text
goat-fortunes-dapp/
├── START_HERE.html          # 给设计师的图文交接入口
├── index.html              # DApp 主页面，六个功能视图
├── mobile-preview.html     # 390 × 844 手机画板
├── css/
│   ├── style.css           # 主页面样式、色彩变量与响应式
│   └── mobile-preview.css  # 手机画板外框样式
├── js/
│   └── app.js              # 页面切换、弹窗与示例数据
├── assets/
│   ├── images/             # 页面实际使用的 WebP 素材
│   └── source/             # 对应 PNG 原图，供设计延展
└── docs/
    ├── DESIGN_GUIDE.md     # 设计规范、配色、组件与适配
    ├── INTERACTIONS.md     # 页面入口、状态与演示操作
    └── HANDOFF_NOTES.md    # 技术接入边界与交接注意项
```

## 本包用途

- 供设计师参考排版、品牌视觉、交互和响应式布局。
- 供前端团队作为静态 UI 参考，不是生产 DApp 或合约实现。
- 数据为示例；钱包、签名、合约、收款、链上索引均未接入。
- 目录已重新规整、代码已展开格式；保留现有页面内容和交互，不变更项目机制。
- 不包含平台发布配置、Git 记录、账户授权或任何私钥。

设计基准：2026-11-29，羊礼 GOAT FORTUNES 黑金白银 DApp 设计版 V1.0。
