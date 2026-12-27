# PROJECT_MEMORY.md

## 1. 项目背景
Firenze Leather Atelier 皮革展示网站。
纯展示、无品牌、无购物车，重点展示 Bags / Shoes / Clothes。
风格：米白 + 深棕，Cormorant Garamond + Inter。

## 2. 技术栈
- 纯静态 HTML / CSS / JS
- 数据源：products.json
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
- admin.html
- products.json
- css/style.css
- js/app.js
- images/
  - title.webp
  - bags/flap-bag/
  - bags/shubao-01/
  - shoes/derby-wide/
  - shoes/lefu-01/
  - shoes/boots-01/
  - clothes/leather-jacket/

## 4. 图片规则
images/分类/ID/hero.webp
images/分类/ID/color-*.webp
images/分类/ID/detail-*.webp
images/分类/ID/lookbook*.webp
images/分类/ID/parameter.webp

## 5. 关键约定
- products.json 顶层是数组
- 分类：bags / shoes / clothes
- 详情页 Details 只显示图片，不写文字
- 图片点击可放大，Lightbox 支持双指缩放和拖动
- Wishlist 用 localStorage，key: firenze_wishlist_v1

## 6. 已完成
- 首页、分类页、详情页、Lightbox、Wishlist
- 修复分类页引用不存在 js/data.js 的问题
- app.js：单图/单色详情页适配、1 Color 单复数
- style.css：单图/单色布局适配
- admin.html 升级：
  - 导入 products.json
  - 搜索/分类筛选
  - 颜色增删、色值/色名编辑
  - specs 规格编辑弹窗
  - 预览详情页
  - 未保存离开提醒
- product.html 调整：
  - 删除顶部 hero 区 View Full Specifications
  - Material Standard 移到 Details 和 Lookbook 后面
- style.css 调整：
  - 手机端产品卡片一排 2 个
  - 桌面端自适应 4 列，平板 3 列

## 7. 当前进度
静态站主体完成，可在 EdgeOne 部署预览。

## 8. 待办 TODO
- [ ] 根据最新 products.json 更新部署
- [ ] 检查 EdgeOne 401 是否为预览链接过期或加速区域限制
- [ ] 如需长期稳定访问，绑定自定义域名
- [ ] 后续可选：分类页筛选/搜索、详情页加载失败占位图
- [ ] 后续可选：admin.html 增加图片路径选择/详情图排序

## 9. 最近修改
- 2026-12-27
  - 更新 product.html / style.css / admin.html
  - 手机端产品网格改为 2 列
  - 左侧主图改为 object-fit: contain; object-position: top center; 并填满容器宽度，图片靠上，不再顶部空一大块。  
  - 右侧颜色缩略图第一个加入「产品主图」，点击可切回主图。
  - 价格已放大，Saved in Wishlist 胶囊按钮保留，Free returns 和 VIEW FULL 按钮已删除。

## 10. 注意事项
- 不要公开 admin.html 给访客，正式上线可改名或仅本地使用
- 修改 products.json 后需重新部署或覆盖文件
- EdgeOne 预览链接可能 3 小时过期，过期会 401
- 换 AI / 换窗口时，先发 PROJECT_MEMORY.md，再说明本次任务