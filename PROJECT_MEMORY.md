# Firenze Studio — PROJECT_MEMORY.md

> 最后更新：2026-12-31
> 用途：在新的 ChatGPT 对话或开发环境中恢复项目背景、代码结构、云端服务、部署状态与安全约定。
> 注意：区分“代码已完成”和“已在真实浏览器/线上验证”，不要把前者误写成后者。

## 1. 项目目标

Firenze Studio 是面向男女消费者的中高端时尚与皮具品牌网站，商品分类为 Bags、Shoes、Clothes。

- 品牌视觉：意大利风格、精品店质感、编辑式排版；米白、暖棕、黑色等低饱和色。
- 目标：从商品展示网站逐步升级为完整电商网站。
- 暂未启用在线收款，结账入口目前为 Coming Soon。
- 示例商品、参考图和示意文案不能误当成真实商品资料。

## 2. GitHub 仓库与开发约定

- 仓库：newnewl0822/pellefirenze
- 正式分支：main
- 新版开发分支：redesign/firenze-storefront
- Draft PR：[#1 Rebuild Firenze storefront and commerce foundation](https://github.com/newnewl0822/pellefirenze/pull/1)
- PR 尚未合并；正式分支未被本轮重建覆盖。

约定：
1. 默认只在 redesign/firenze-storefront 开发。
2. 未经用户明确同意，不合并到 main，不覆盖正式网站。
3. 优先通过 GitHub 集成直接修改文件，尽量不让用户执行复杂 Git 命令。
4. 每次修改说明分支、提交和部署状态。
5. 代码提交不等于线上生效；必须确认 EdgeOne 新部署完成后才能判断线上效果。

## 3. Supabase 项目

- 项目名：firenze-site
- Project ref：wockbegiiacqppntqymb
- URL：https://wockbegiiacqppntqymb.supabase.co
- Dashboard：https://supabase.com/dashboard/project/wockbegiiacqppntqymb
- Table Editor：https://supabase.com/dashboard/project/wockbegiiacqppntqymb/editor
- Storage：https://supabase.com/dashboard/project/wockbegiiacqppntqymb/storage/buckets
- Edge Functions：https://supabase.com/dashboard/project/wockbegiiacqppntqymb/functions

关键约定：
- 商品表：public.products；订单表：public.orders。
- 图片 bucket：product-images。
- 前端只允许使用 publishable/anon key。
- 严禁将 service_role、Stripe Secret Key、Webhook Secret 等服务端密钥写入前端或公开仓库。
- 商品表启用 RLS；匿名用户只应读取已发布商品，写入操作必须由认证与 RLS 策略保护。
- Storage 上传策略要求认证用户，并校验对象路径首段与 auth.uid() 对应。
- 不得为了方便关闭 RLS 或开放匿名写权限。

## 4. 网站与部署

- 原正式网站：https://pellefirenze.edgeone.dev/
- 原后台：https://pellefirenze.edgeone.dev/admin.html
- EdgeOne 项目：firenze-store
- GitHub 连接分支：redesign/firenze-storefront

已知部署记录：
- Deployment ID：dp8fl3dq3jwi
- 当时状态：Production / Success
- 当时分支：redesign/firenze-storefront
- 当时 commit：a50212b500364a562dd1541721cbc6b9d74d7b21
- 详情：https://console.tencentcloud.com/edgeone/makers/zone-3z2hyppvui1g/makers-qrgliarwrimc/deployment/dp8fl3dq3jwi

这只证明当时的版本成功部署，不代表之后的新提交也已部署。后续应查看 EdgeOne 部署列表确认最新 commit 是否自动部署。

用户希望使用 EdgeOne 免费固定域名，不打算购买域名。部署详情或项目设置中需核对 Production URL / Default Domain / Domains；不要猜测固定网址。Deployment ID 风格地址可能不是项目级长期固定域名。

## 5. 新版网站页面

新版分支已包含或规划以下页面（以 GitHub 当前分支文件为准）：

前台：
- index.html — 首页
- bags.html、shoes.html、clothes.html — 分类页
- product.html — 商品详情
- cart.html — 购物袋
- checkout.html — 暂停中的 Coming Soon 页面
- account.html — 注册、登录、个人订单
- order-success.html — Coming Soon，不得假装支付成功
- contact.html — 联系方式待补充
- shipping-returns.html — 运送与退换货政策草稿
- privacy.html — 隐私政策草稿
- terms.html — 销售条款草稿

后台与资源：
- admin.html — 商品管理后台
- orders.html — 后台订单管理
- css/、js/ — 分离的样式与脚本
- js/supabase-config.js — 前端 Supabase 配置，只能放 publishable/anon key
- js/app.js — 商品读取和页面渲染
- js/cart.js — 购物袋逻辑
- js/site-ui.js — 导航、移动菜单及页面交互
- css/storefront-commerce.css — 电商页面样式
- css/responsive.css — 响应式样式
- robots.txt、sitemap.xml、favicon.svg
- PAYMENTS_SETUP.md — 未来启用 Stripe 的配置说明

## 6. 商品数据与图片

商品表已知字段包括：

id, name, category, category_label, price, material, badge, summary, featured, carousel, hero_image, card_image, colors (jsonb), detail_images (jsonb), detail_cards (jsonb), lookbook_images (jsonb), specs (jsonb), sort_order, published, created_at, updated_at。

分类值：bags / shoes / clothes。

重要商品约定：
- flap-bag / The Firenze Flap Bag 是用户自己的商品。
- 其他演示商品、参考商品和示意图片可用于前台展示，但不得擅自删除商品记录、清空数据库或改变发布状态。
- 不得将演示价格、材质、尺寸、描述当作已核实的真实销售资料。
- 图片字段可能是仓库相对路径、Supabase Storage URL 或外部图片 URL。
- CSV 只包含记录及图片路径/URL，不包含图片文件本身。

最近一次检查（2026-12-31）商品表查询返回 16 条记录；该数量可能变化，修改前应重新查询。已知包括 flap-bag、若干 demo-*、test-shoes、test-no-image 及其他历史商品。不要根据旧查询推断当前总数。

### 图片存储位置

图片可能在：
1. GitHub 仓库 images/ 目录；
2. Supabase Storage 的 product-images bucket；
3. 外部图片服务。

最近一次检查 Storage bucket 时看到 4 个对象（测试商品图片）；此数字只是当时查询结果，不代表所有线上图片。

本地备份建议：
```
Firenze Studio Backup/
├── website-source.zip
├── products.csv
├── images/
└── product-images/
```
- 源码 ZIP 从 GitHub 开发分支下载。
- 商品 CSV 从 Supabase products 表导出。
- Storage 图片从 product-images bucket 下载。
- 外部 URL 图片如需归档，必须另外下载。
- 备份不得修改或删除云端数据。
- 目前没有证据证明这些备份已实际下载到用户 Mac，不得声称已完成。

## 7. 购物袋与结账

购物袋：
- js/cart.js 使用 localStorage key：firenze_bag_v1。
- 商品卡片和详情页有 Add to Bag 入口。
- 购物袋页读取已发布商品并计算金额。
- 代码中曾使用演示运费：满 €200 免邮，否则 €12；这不是用户确认的正式政策。
- 曾修复 Add to Bag 按钮嵌套在商品链接中的问题，按钮应位于链接外。
- 购物袋尚未完成真实浏览器 E2E 测试。

支付：
- 用户暂时不收款。
- checkout.html 与 order-success.html 当前应保持 Coming Soon，不创建支付会话、不显示假成功、不清空购物袋。
- 已部署 Edge Functions：create-checkout-session（verify_jwt=true）、stripe-webhook（verify_jwt=false）。
- migration 已增加 orders.payment_reference 和唯一索引。
- Stripe secrets 尚未配置；目前不需要用户配置。
- 未来启用前，必须重新审查 Checkout Session、Webhook 签名验证、幂等性、订单状态流转与错误处理。当前 webhook 曾使用自写 HMAC 校验，生产启用前应优先改用 Stripe 官方 SDK/标准验证。
- Stripe Secret Key 只能保存在服务端 secrets。

## 8. 用户账户与订单

account.html 已编写 Supabase Auth 注册/登录流程：
- 登录/注册切换、姓名/邮箱/密码输入
- 获取 session、登录后查询当前用户订单
- 注册邮件确认提示、退出登录
- 订单字段显示：order_number、total、currency、order_status、payment_status、created_at、items
- 使用 DOM textContent 安全渲染订单数据

代码已连接 Supabase Auth，但完整注册/登录流程尚未经过真实浏览器 E2E 验证；邮件确认行为取决于 Supabase Auth 设置。

orders.html 后台订单管理：
- 查询订单，访问受 RLS 控制
- 安全渲染客户、地址和商品字段
- 可更新 order_status
- 合法状态：new、processing、shipped、completed、cancelled

orders 表已知字段：
id, order_number, user_id, email, customer_name, phone, shipping_address, items, subtotal, shipping, total, currency, payment_method, payment_status, order_status, notes, created_at, updated_at, payment_reference。

已知约束：
- order_status: new / processing / shipped / completed / cancelled
- payment_status: pending / paid / failed / refunded
- 金额字段非负

账户和订单页面尚未完成真实浏览器 E2E 测试；不得声称下单、付款或通知流程已完整跑通。

## 9. Admin 后台

- 保留 Supabase Auth 管理员登录。
- 商品管理依赖 Supabase RLS；不可移除认证或放宽写权限。
- 管理后台不应作为普通访客的主要导航入口。
- 用户希望后台新增商品流程更直观、功能更精简。
- 删除商品、批量修改发布状态、清空数据等高影响操作必须先取得用户明确确认。

## 10. SEO 与政策页面

新版有 robots.txt、sitemap.xml、favicon.svg 和政策页面。
政策内容目前是草稿。商家地址、联系方式、发货地区、运费、税费、退货期限、退款方式、隐私责任主体等需用户确认。不得声称已通过法律审核或保证符合所有地区法律。
若最终固定域名变化，需同步更新 sitemap、canonical 和 SEO URL。

## 11. 页面速度优化

用户反馈页面跳转和图片加载体验偏慢。旧逻辑会在商品查询完成前等待页面渲染。

已在 redesign/firenze-storefront 分支做过：
- js/app.js 增加 sessionStorage 商品缓存，key 为 firenze_products_cache_v1，TTL 60 秒。
- 有缓存时先用缓存渲染；缓存过期后后台请求 Supabase 并刷新当前页面视图。
- 分类页搜索/排序事件改为属性事件绑定，避免重新渲染时重复绑定监听器。

最近已知提交：
- 8c8b4d6bb5d0f19dce0f036394a8c649b7e0e98e
- 只确认已提交开发分支；尚不能据此断言 EdgeOne 已部署或真实访问速度已改善。
- 导航预加载曾作为下一步建议，但除非后续实际提交，否则不算已实现。

## 12. 验证状态与后续重点

已知完成的是代码/配置层面的工作；以下仍需真实浏览器或部署验证：
- 首页、分类、详情页的桌面/手机布局与导航
- 商品图片加载与跳转速度
- Add to Bag、购物袋数量和金额计算
- 注册、登录、登出、邮件确认
- 订单列表与后台订单状态更新
- 图片上传、读取和路径兼容性
- EdgeOne 最新提交自动部署、稳定 Production URL

建议下一步：
1. 确认 EdgeOne 已部署最新开发分支 commit。
2. 用浏览器逐页检查桌面和手机布局。
3. 完成购物袋、账户、订单管理的端到端测试。
4. 用户确认商家资料、运费、退换货规则后，再完善政策页。
5. 用户准备收款时再配置 Stripe，并完成支付测试。
6. 全部测试通过且用户明确批准后，才考虑合并 PR 到 main。

## 13. 安全与交接规则

- 永远不要把 service role、Stripe secret 或 access token 暴露给前端或公开文档。
- 不要擅自删除商品、图片、订单或用户数据。
- 不要擅自合并 main 或覆盖正式网站。
- 不要把草稿政策、示例商品、演示运费写成正式承诺。
- 不要声称未测试的功能已验证。
- 新对话开始时先阅读本文件，再询问用户本次希望继续的具体任务。
