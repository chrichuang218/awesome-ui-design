# 部署说明

正式地址：`https://design.chricai.com/`（独立域名根路径）。

## 构建

需要 Node.js 20.19+ 或 22.12+，x64 与 ARM64 均可。

```sh
npm ci
npm test
npm run build
```

产物在 `dist/`，是纯静态文件。服务器上不需要运行 Node，也没有数据库、环境变量、密钥或第三方请求。

规范链接、站点地图和分享图使用 `src/render.js` 中的 `SITE` 常量；更换域名时修改它并重新构建。页面资源均为相对路径，子路径也能打开，但 `404.html` 的返回按钮固定指向域名根路径。

## Nginx 示例

```nginx
server {
    listen 443 ssl;
    http2 on;
    server_name design.chricai.com;
    root /var/www/awesome-ui-design;
    index index.html;
    # ssl_certificate / ssl_certificate_key 按服务器实际配置

    gzip on;
    gzip_types text/css application/javascript text/javascript image/svg+xml application/xml;

    location /assets/ { add_header Cache-Control "public, max-age=31536000, immutable"; }
    location ~ ^/(fonts|shots|resource-icons)/ { add_header Cache-Control "public, max-age=604800"; }
    location / { add_header Cache-Control "no-cache"; try_files $uri $uri/ =404; }

    error_page 404 /404.html;
}
```

## Caddy 示例

```caddy
design.chricai.com {
    root * /var/www/awesome-ui-design
    encode zstd gzip
    @assets path /assets/*
    header @assets Cache-Control "public, max-age=31536000, immutable"
    @media path /fonts/* /shots/* /resource-icons/*
    header @media Cache-Control "public, max-age=604800"
    @pages not path /assets/* /fonts/* /shots/* /resource-icons/*
    header @pages Cache-Control "no-cache"
    file_server
    handle_errors {
        rewrite * /404.html
        file_server
    }
}
```

## 注意

- 不要把未知路径回退到 `index.html`；本站是多页面静态站，错误地址应返回 404。
- 必须使用 HTTPS，否则浏览器会禁用一键复制（页面会改为展示可手动复制的文本）。
- `woff2` 应返回 `font/woff2`，`webp` 应返回 `image/webp`。
- 更新时先上传新的 `assets/`，再替换 HTML；旧的带哈希文件可保留一段时间。
- 如需 CSP，页面包含一小段内联脚本（避免光源切换闪烁）和内联样式（色卡颜色），需要相应放行。

## 上线后验证

```sh
SITE_URL=https://design.chricai.com/ npm run test:browser
```

手动检查入口：

- 首页：`/`
- 旧筛选链接：`/?category=assets&use=motion&stack=react&price=free#library`
- 详情页：`/resources/r31.html`；issue 新增：`/resources/r80.html`、`/resources/r81.html`
- 专题页：`/collections/react-motion.html`、`/collections/x-hot-2026-12.html`
- 不存在的地址应返回 404：`/resources/r999.html`
- `/sitemap.xml`、`/robots.txt`、`/og.png`
