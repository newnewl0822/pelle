# PROJECT_MEMORY.md

## 1. 项目背景
Firenze Leather Atelier 皮革展示网站。
纯展示、无品牌、无购物车，重点展示 Bags / Shoes / Clothes。
风格：米白 + 深棕，Cormorant Garamond + Inter。

## 2. 技术栈
- 纯静态 HTML / CSS / JS
- 数据源：Supabase `public.products` 表
- 前端读取：Supabase anon / publishable key + RLS（只读 published=true）
- 后台 admin.html：Supabase Auth 邮箱密码登录 + authenticated 全权读写
- Excel 导出：admin.html 通过 SheetJS CDN 导出商品文字信息（不含图片）
- 图片：仍存本地 `images/`，数据库只存相对路径
- 本地运行：python3 -m http.server 8000
- 部署：EdgeOne Pages
  - 预览域名：firenze.edgeone.dev
  - 自定义/备用域名：pellefirenze.edgeone.dev

## 3. 目录结构
- index.html
- bags.html
- shoes.html
- clothes.html
- product.html
- admin.html（结构精简，无内联 CSS/JS，无 JSON 导入）
- products.json（仅历史备份/模板，前台与 admin 均不自动使用）
- css/style.css
- css/admin.css
- js/app.js
- js/admin.js
- js/supabase-config.js

## 4. 图片规则
images/分类/ID/hero.webp
images/分类/ID/color-*.webp
images/分类/ID/detail-*.webp
images/分类/ID/lookbook-*.webp

## 5. 关键约定
- Supabase 表：`products`
- 数据库字段 snake_case：
  id, name, category, category_label, price, material, badge, summary,
  featured, carousel, hero_image, card_image,
  colors(jsonb), detail_images(jsonb), detail_cards(jsonb),
  lookbook_images(jsonb), specs(jsonb), sort_order, published, created_at, updated_at
- 前端 `app.js` 通过 `rowToProduct()` 映射为 camelCase
- 分类：bags / shoes / clothes
- 详情页 Details 只显示图片，不写文字
- Lightbox 支持双指缩放和拖动
- Wishlist 用 localStorage，key: `firenze_wishlist_v1`
- 前端只能使用 anon / publishable key
- admin.html 的“同步全部到 Supabase”只同步新增/未保存/内容有变化的商品，避免全表 updated_at 变化
- 每个商品保留自己的 sort_order，不随数组下标重排

## 6. 已完成
- 首页、分类页、详情页、Lightbox、Wishlist
- app.js 从 Supabase 读取 products
- Supabase products 表、RLS、GRANT 配置完成
- admin.html：
  - Supabase Auth 邮箱密码登录
  - 从 Supabase 加载全部商品（含 Draft）
  - 选择 firenze-site 文件夹后自动扫描 images/bags|shoes|clothes 下所有产品目录
  - 新目录自动新增商品行并标记“未保存”；有 hero/color/detail/lookbook 自动填，没有留空
  - 单个保存 / 删除 / 批量增量同步
  - 颜色、specs、筛选搜索、排序
  - 统计卡片只保留 Total products / Carousel enabled / Categories（已删 Total colors）
  - 导出 Excel（不含图片），不再导出 JSON 备份
- style.css：
  - 手机端产品卡片 2 列
  - 桌面端 4 列、平板 3 列
  - 主图 object-fit: contain; object-position: top center
  - 右侧颜色缩略图第一个为产品主图
  - 价格放大，保留 Saved in Wishlist 胶囊

## 7. 当前进度
静态展示站 + Supabase 数据源 + admin 在线管理与 Excel 导出已跑通。

## 8. 新增产品流程
1. 新建图片目录：`images/分类/ID/`，放 hero/color/detail/lookbook 图片。
2. 部署图片到线上站点。
3. 打开 admin.html，用 Supabase 管理员账号登录。
4. 点“选择 firenze-site 文件夹（识别图片）”，自动扫描所有产品目录。
5. 新目录自动出现“未保存”行，点 ⋯ 修改名称、价格、材质、颜色、specs、Published/Carousel/Featured。
6. 点 SAVE PRODUCT 保存单个，或点“同步全部到 Supabase”只同步变更项。
7. 前台刷新验证。

## 9. 待办 TODO
- [ ] 删除或清空 import_to_supabase.py 中的 Secret key，且不要部署到线上
- [ ] 部署新版前端到 EdgeOne
- [ ] Supabase 关闭公开注册
- [ ] Supabase Authentication → Users 确认管理员账号
- [ ] 可选：RLS 写入策略收紧到管理员邮箱
- [ ] 可选：分类页筛选/搜索
- [ ] 可选：加载失败占位图
- [ ] 可选：admin 图片路径选择 / 详情图排序

## 10. 最近修改
- 2026-12-27
  - admin.html 拆分为 css/admin.css + js/admin.js + 精简 admin.html
  - 删除 products.json 导入功能
  - 统计区删除 Total colors，保留 3 项
  - 导出按钮改为导出 Excel（SheetJS，不含图片）
  - 同步全部只更新新增/未保存/内容变化商品，未变化商品不触发 updated_at
  - 文件夹扫描自动新增缺失产品行，有图片自动填，没有留空
  - 修复登录后不跳转（登录成功等待 300ms 再切后台）

## 11. 注意事项
- 不要公开 admin.html 给访客
- 前端绝不能放 Secret / service_role key
- 图片必须单独放进 `images/` 并部署，数据库只存路径
- EdgeOne 预览链接约 3 小时过期会 401，长期稳定需自定义域名
- 换 AI / 换窗口时，先发 PROJECT_MEMORY.md，再说明本次任务

## 12. 文件夹扫描规则
- 选择 firenze-site 文件夹时，只对本地新增目录自动建档并填图片
- 已有产品默认只补空字段（缺 hero/card/colors 时才补），不覆盖已有图片与颜色
- 避免因本地文件名顺序或颜色重建导致已有产品被误标“未保存”
- 如需强制重新识别某个已有产品：编辑抽屉 → “重新识别图片”
- 未保存标记只用于提示内存数据与上次数据库快照不一致；可用“从 Supabase 刷新”清除

## 13. 2026-12-30 refinement
- Collection pages now include client-side search across product name, material, summary and category label.
- Collection pages support price ascending/descending and name sorting; default order remains the Supabase `sort_order`.
- Search result count and no-results state are displayed.
- Page-level meta descriptions and theme-color metadata added.
- Browser pinch-zoom restored by removing global gesture cancellation.
- No database schema, product records, image paths, wishlist key, Supabase credentials or admin write logic changed.
- QA checklist added in `QA_CHECKLIST.md`.
- Unverified origin, dyeing and tanning-cycle marketing claims were replaced with neutral product-specific copy pending confirmation.
