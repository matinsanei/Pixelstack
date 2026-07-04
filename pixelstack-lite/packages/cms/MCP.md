# Strapi MCP Server

## چیست؟

Strapi 5.47+ یه **MCP (Model Context Protocol) Server** داخلی داره. وقتی فعال باشه، ابزار AI مثل Claude Code، Cursor، یا هر MCP client دیگه‌ای می‌تونن مستقیماً محتوا رو توی Strapi CRUD کنن.

## وضعیت فعلی

- **MCP Enabled**: `config/server.js` → `mcp: { enabled: true }`
- **Endpoint**: `http://localhost:1337/mcp`
- **Transport**: Streamable HTTP (فقط POST)
- **احراز هویت**: Admin Token (Bearer)

## ابزارهای در دسترس

### Content Types (Collection Types)

| Content Type | ابزارها |
|---|---|
| `animated-badge` | list, get, create, update, delete, publish, unpublish, discard_draft |
| `author` | list, get, create, update, delete, publish, unpublish, discard_draft |
| `bento-category` | list, get, create, update, delete, publish, unpublish, discard_draft |
| `information-page` | list, get, create, update, delete, publish, unpublish, discard_draft |
| `page` | list, get, create, update, delete, publish, unpublish, discard_draft |
| `post` | list, get, create, update, delete, publish, unpublish, discard_draft |
| `product-page` | list, get, create, update, delete, publish, unpublish, discard_draft |

### کاربرد

با MCP می‌تونی با زبان فارسی یا انگلیسی محتوا بسازی:

| پرامپت | عمل |
|---|---|
| "یه صفحه با عنوان صفحه اصلی بساز" | `create_page` |
| "لیست پست‌ها رو نشون بده" | `list_post` |
| "این صفحه رو publish کن" | `publish_page` |
| "عنوان صفحه رو به 'خانه' تغییر بده" | `update_page` |

## نحوه اتصال

### Claude Code
```bash
claude mcp add strapi-mcp --transport http http://localhost:1337/mcp -H "Authorization: Bearer YOUR_ADMIN_TOKEN"
```

### Cursor
```json
{
  "mcpServers": {
    "strapi-mcp": {
      "type": "streamable-http",
      "url": "http://localhost:1337/mcp",
      "headers": {
        "Authorization": "Bearer YOUR_ADMIN_TOKEN"
      }
    }
  }
}
```

### Windsurf
```json
{
  "mcpServers": {
    "strapi-mcp": {
      "serverUrl": "http://localhost:1337/mcp",
      "headers": {
        "Authorization": "Bearer YOUR_ADMIN_TOKEN"
      }
    }
  }
}
```

## تست دستی

```bash
# تست اتصال
curl -s http://localhost:1337/mcp \
  -H "Authorization: Bearer YOUR_ADMIN_TOKEN" \
  -H "Content-Type: application/json" \
  -H "Accept: application/json, text/event-stream" \
  -X POST \
  -d '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-03-26","capabilities":{},"clientInfo":{"name":"test","version":"1.0"}}}'

# لیست ابزارها
curl -s http://localhost:1337/mcp \
  -H "Authorization: Bearer YOUR_ADMIN_TOKEN" \
  -H "Content-Type: application/json" \
  -H "Accept: application/json, text/event-stream" \
  -X POST \
  -d '{"jsonrpc":"2.0","id":2,"method":"tools/list","params":{}}'
```

## نکات مهم

- **فقط Admin Token** کار می‌کنه، API Token نه
- هر request یه session جدید ایجاد می‌کنه (stateless)
- محدودیت: Dynamic zones بدون schema توصیفی هستن
- محدودیت: آپلود فایل از طریق MCP ممکن نیست
- permissions بر اساس Admin Token هست — فقط ابزارهایی که دسترسی داری نشون داده میشه
