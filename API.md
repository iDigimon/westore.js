# 微信小店接口与回调索引

[使用说明](README.md) · [消息回调](#消息回调)

412 个方法，411 条 HTTP 路径，477 条身份记录。66 个事件名，71 个身份与事件组合，4 种业务回包。

方法省略客户端前缀。点击接口或事件名称可查看微信文档。代调用仍需取得对应授权。带货助手回调仅供离线解析。

关联小程序自研账号还可调用 `auth.fetchToken()` 直接换取普通令牌。该辅助方法复用小店的普通取证协议，不计入 6 条会员接口。

本版以 westore-py 0.1.0（412ca86）为基线。所有条目均对照 2026-12-24 UTC 的微信文档快照核对请求路径与动词或事件名，并使用脱敏样例离线验证。尚未使用真实账号联调。详见[核对范围与差异](https://github.com/iDigimon/westore.js/blob/main/DEVELOPMENT.md#核对范围与差异)。

| 身份 | 接口条目 | 允许代调用 | 回调 |
| --- | --- | --- | --- |
| shop | 302 | 281 | 40 |
| supplier | 71 | 68 | 15 |
| wxa | 6 | 6 | 7 |
| talent | 12 | 10 | 2 |
| league | 86 | 6 | 7 |

[交易与基础接口](#b01) · [公共接口、素材与店铺](#b02) · [商品、类目与品牌](#b03) · [订单、发货与仓库](#b04) · [售后与客服](#b05) · [电子面单、代发与供货](#b06) · [资金、发票、营销与推广](#b07) · [经营分析](#b08) · [供货商](#b09) · [关联小程序](#b10) · [带货助手](#b11) · [联盟带货](#b12)

## B01

**交易与基础接口** · `shop` · 14 条

| 接口 | 方法 | HTTP 请求 | 顶层必填字段 | 代调用 | 分页 |
| --- | --- | --- | --- | --- | --- |
| [获取接口调用凭据](https://developers.weixin.qq.com/doc/store/shop/API/apimgnt/common/api_getaccesstoken.md) | `auth.fetchToken()` | `GET /cgi-bin/token` | 无参数 | 否 | — |
| [获取稳定版接口调用凭据](https://developers.weixin.qq.com/doc/store/shop/API/apimgnt/common/api_getstableaccesstoken.md) | `auth.fetchStableToken()` | `POST /cgi-bin/stable_token` | 按场景 | 否 | — |
| [获取店铺基本信息](https://developers.weixin.qq.com/doc/store/shop/API/storemanage/api_mmecapi_basicinfo.md) | `shop.getInfo()` | `GET /channels/ec/basics/info/get` | 无参数 | 支持 | — |
| [获取商品列表](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-product/shop/api_getproductlist.md) | `product.getList()` | `POST /channels/ec/product/list/get` | `page_size` | 支持 | next_key |
| [获取商品](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-product/shop/api_getproduct.md) | `product.get()` | `POST /channels/ec/product/get` | `product_id` | 支持 | — |
| [获取库存](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-product/stock/api_getstock.md) | `product.stock.get()` | `POST /channels/ec/product/stock/get` | `product_id`、`sku_id` | 支持 | — |
| [快速更新库存](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-product/stock/api_updatestock.md) | `product.stock.update()` | `POST /channels/ec/product/stock/update` | `product_id`、`sku_id`、`diff_type`、`num` | 支持 | — |
| [获取订单列表](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-order/api_getorderlist.md) | `order.getList()` | `POST /channels/ec/order/list/get` | 按场景 | 支持 | next_key |
| [获取订单详情](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-order/api_getorder.md) | `order.get()` | `POST /channels/ec/order/get` | `order_id` | 支持 | — |
| [订单发货](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-delivery/delivery/api_senddelivery.md) | `order.delivery.send()` | `POST /channels/ec/order/delivery/send` | `order_id`、`delivery_list` | 支持 | — |
| [获取售后单列表](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-aftersale/aftersale/api_getaftersalelist.md) | `afterSale.getList()` | `POST /channels/ec/aftersale/getaftersalelist` | 按场景 | 支持 | next_key |
| [获取售后单](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-aftersale/aftersale/api_getaftersaleorder.md) | `afterSale.get()` | `POST /channels/ec/aftersale/getaftersaleorder` | `after_sale_order_id` | 支持 | — |
| [上传图片](https://developers.weixin.qq.com/doc/store/shop/API/apimgnt/resource/api_img_upload.md) | `image.upload()` | `POST /shop/ec/basics/img/upload` | `upload_type`、`resp_type` | 支持 | — |
| [通过mediaid获取数据](https://developers.weixin.qq.com/doc/store/shop/API/apimgnt/resource/api_getdatabymediaid.md) | `media.get()` | `GET /channels/ec/basics/media/get` | `media_id` | 支持 | — |

## B02

**公共接口、素材与店铺** · `shop` · 34 条

| 接口 | 方法 | HTTP 请求 | 顶层必填字段 | 代调用 | 分页 |
| --- | --- | --- | --- | --- | --- |
| [查询API调用额度](https://developers.weixin.qq.com/doc/store/shop/API/apimgnt/common/api_getapiquota.md) | `openApi.getQuota()` | `POST /cgi-bin/openapi/quota/get` | `cgi_path` | 支持 | — |
| [查询rid信息](https://developers.weixin.qq.com/doc/store/shop/API/apimgnt/common/api_getridinfo.md) | `openApi.getRid()` | `POST /cgi-bin/openapi/rid/get` | `rid` | 支持 | — |
| [重置API调用次数](https://developers.weixin.qq.com/doc/store/shop/API/apimgnt/common/api_clearquota.md) | `openApi.clearQuota()` | `POST /cgi-bin/clear_quota` | 无参数 | 支持 | — |
| [重置指定API调用次数](https://developers.weixin.qq.com/doc/store/shop/API/apimgnt/common/api_clearapiquota.md) | `openApi.clearApiQuota()` | `POST /cgi-bin/openapi/quota/clear` | `cgi_path` | 支持 | — |
| [使用AppSecret重置API调用次数](https://developers.weixin.qq.com/doc/store/shop/API/apimgnt/common/api_clearquotabyappsecret.md) | `openApi.clearQuotaV2()` | `POST /cgi-bin/clear_quota/v2` | 无参数 | 否 | — |
| [网络通信检测](https://developers.weixin.qq.com/doc/store/shop/API/apimgnt/common/api_callbackcheck.md) | `network.check()` | `POST /cgi-bin/callback/check` | `action`、`check_operator` | 支持 | — |
| [获取微信API服务器IP](https://developers.weixin.qq.com/doc/store/shop/API/apimgnt/common/api_getapidomainip.md) | `network.getApiDomainIp()` | `GET /cgi-bin/get_api_domain_ip` | 无参数 | 支持 | — |
| [获取微信推送服务器IP](https://developers.weixin.qq.com/doc/store/shop/API/apimgnt/common/api_getcallbackip.md) | `network.getCallbackIp()` | `GET /cgi-bin/getcallbackip` | 无参数 | 支持 | — |
| [上传图片V2](https://developers.weixin.qq.com/doc/store/shop/API/apimgnt/resource/api_img_uploadv2.md) | `image.uploadV2()` | `POST /shop/ec/basics/img/uploadv2` | `scene_type`、`upload_type` | 支持 | — |
| [上传资质图片](https://developers.weixin.qq.com/doc/store/shop/API/apimgnt/resource/api_qualificationupload.md) | `qualification.uploadImage()` | `POST /shop/ec/basics/qualification/upload` | `media` | 支持 | — |
| [申请上传视频](https://developers.weixin.qq.com/doc/store/shop/API/apimgnt/resource/api_video_initupload.md) | `video.initUpload()` | `POST /shop/ec/basics/video/initupload` | `scene_type`、`file_type`、`file_size` | 支持 | — |
| [上传视频数据分块](https://developers.weixin.qq.com/doc/store/shop/API/apimgnt/resource/api_video_uploadpart.md) | `video.uploadPart()` | `POST /shop/ec/basics/video/uploadpart` | `video_upload_key`、`partnum`、`media` | 支持 | — |
| [完成视频上传](https://developers.weixin.qq.com/doc/store/shop/API/apimgnt/resource/api_video_finishupload.md) | `video.finishUpload()` | `POST /shop/ec/basics/video/finishupload` | `video_upload_key`、`finish_parts` | 支持 | — |
| [获取上传后的视频临时URL](https://developers.weixin.qq.com/doc/store/shop/API/apimgnt/resource/api_video_getplayinfo.md) | `video.getPlayInfo()` | `GET /shop/ec/basics/video/getplayinfo` | `video_upload_key` | 支持 | — |
| [获取文件下载链接](https://developers.weixin.qq.com/doc/store/shop/API/miniandstore/basic/api_getdownloadurl.md) | `open.getDownloadUrl()` | `POST /channels/ec/open/get_download_url` | `openid`、`order_id` | 支持 | — |
| [上传资料](https://developers.weixin.qq.com/doc/store/shop/API/miniandstore/basic/api_uploadec.md) | `open.uploadFile()` | `POST /channels/ec/open/upload` | `upload_type`、`openid` | 支持 | — |
| [获取店铺H5链接](https://developers.weixin.qq.com/doc/store/shop/API/storemanage/api_getshoph5url.md) | `shop.getH5Url()` | `POST /channels/ec/basics/shop/h5url/get` | 按场景 | 支持 | — |
| [获取店铺二维码](https://developers.weixin.qq.com/doc/store/shop/API/storemanage/api_getshopqrcode.md) | `shop.getQrCode()` | `POST /channels/ec/basics/shop/qrcode/get` | `qrcode_type` | 支持 | — |
| [获取店铺口令](https://developers.weixin.qq.com/doc/store/shop/API/storemanage/api_getshoptaglink.md) | `shop.getTagLink()` | `POST /channels/ec/basics/shop/taglink/get` | 按场景 | 支持 | — |
| [获取主页展示商品列表](https://developers.weixin.qq.com/doc/store/shop/API/homepage/storewindow/api_getstorewindowproductlist.md) | `shop.window.getProductList()` | `POST /channels/ec/store/window/product/list/get` | `page_size` | 支持 | next_key |
| [重新排序主页展示商品](https://developers.weixin.qq.com/doc/store/shop/API/homepage/storewindow/api_reorderstorewindowproduct.md) | `shop.window.reorderProduct()` | `POST /channels/ec/store/window/product/reorder` | `product_id`、`index_num` | 支持 | — |
| [隐藏小店主页商品](https://developers.weixin.qq.com/doc/store/shop/API/homepage/storewindow/api_hidestorewindowproduct.md) | `shop.window.hideProduct()` | `POST /channels/ec/store/window/product/hide` | `product_id`、`is_set_hide` | 支持 | — |
| [置顶小店主页商品](https://developers.weixin.qq.com/doc/store/shop/API/homepage/storewindow/api_settopstorewindowproduct.md) | `shop.window.setProductTop()` | `POST /channels/ec/store/window/product/settop` | `product_id`、`is_set_top` | 支持 | — |
| [提交背景图申请](https://developers.weixin.qq.com/doc/store/shop/API/homepage/background/api_submitbackgroundapply.md) | `shop.homepage.background.submitApply()` | `POST /channels/ec/basics/homepage/background/apply/submit` | `img_url` | 支持 | — |
| [查询背景图](https://developers.weixin.qq.com/doc/store/shop/API/homepage/background/api_getbackground.md) | `shop.homepage.background.get()` | `POST /channels/ec/basics/homepage/background/get` | 无参数 | 支持 | — |
| [清空主页背景图并撤销流程中的申请](https://developers.weixin.qq.com/doc/store/shop/API/homepage/background/api_removebackground.md) | `shop.homepage.background.remove()` | `POST /channels/ec/basics/homepage/background/remove` | 无参数 | 支持 | — |
| [撤销主页背景图申请](https://developers.weixin.qq.com/doc/store/shop/API/homepage/background/api_cancelbackgroundapply.md) | `shop.homepage.background.cancelApply()` | `POST /channels/ec/basics/homepage/background/apply/cancel` | `apply_id` | 支持 | — |
| [提交精选展示位申请](https://developers.weixin.qq.com/doc/store/shop/API/homepage/banner/api_submitbannerapply.md) | `shop.homepage.banner.submitApply()` | `POST /channels/ec/basics/homepage/banner/apply/submit` | `banner` | 支持 | — |
| [查询精选展示位](https://developers.weixin.qq.com/doc/store/shop/API/homepage/banner/api_getbanner.md) | `shop.homepage.banner.get()` | `POST /channels/ec/basics/homepage/banner/get` | 无参数 | 支持 | — |
| [清空精选展示位并撤销流程中的申请](https://developers.weixin.qq.com/doc/store/shop/API/homepage/banner/api_removebanner.md) | `shop.homepage.banner.remove()` | `POST /channels/ec/basics/homepage/banner/remove` | 无参数 | 支持 | — |
| [撤销精选展示位申请](https://developers.weixin.qq.com/doc/store/shop/API/homepage/banner/api_cancelbannerapply.md) | `shop.homepage.banner.cancelApply()` | `POST /channels/ec/basics/homepage/banner/apply/cancel` | `apply_id` | 支持 | — |
| [获取在店铺主页展示的商品分类](https://developers.weixin.qq.com/doc/store/shop/API/homepage/shoptype/api_getclassificationtree.md) | `shop.classification.getTree()` | `POST /channels/ec/store/classification/tree/get` | 无参数 | 支持 | — |
| [获取分类关联的商品ID列表](https://developers.weixin.qq.com/doc/store/shop/API/homepage/shoptype/api_getclassificationproductlist.md) | `shop.classification.getProductList()` | `POST /channels/ec/store/classification/tree/product/get` | `req` | 否 | — |
| [获取店铺收藏的人数](https://developers.weixin.qq.com/doc/store/shop/API/favorite/shopfavorite/api_getfavoritescount.md) | `shop.favorites.getCount()` | `POST /channels/ec/favorites/count/get` | 无参数 | 支持 | — |

## B03

**商品、类目与品牌** · `shop` · 59 条

| 接口 | 方法 | HTTP 请求 | 顶层必填字段 | 代调用 | 分页 |
| --- | --- | --- | --- | --- | --- |
| [添加商品](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-product/shop/api_addproduct.md) | `product.add()` | `POST /channels/ec/product/add` | `title`、`head_imgs`、`extra_service`、`skus` | 支持 | — |
| [删除商品](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-product/shop/api_deleteproduct.md) | `product.delete()` | `POST /channels/ec/product/delete` | `product_id` | 支持 | — |
| [更新商品](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-product/shop/api_updateproduct.md) | `product.update()` | `POST /channels/ec/product/update` | `title`、`head_imgs`、`extra_service`、`skus` | 支持 | — |
| [免审更新商品](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-product/shop/api_updateproductauditfree.md) | `product.auditFree()` | `POST /channels/ec/product/auditfree` | `product_id`、`skus` | 支持 | — |
| [上架商品](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-product/shop/api_listingproduct.md) | `product.listing()` | `POST /channels/ec/product/listing` | `product_id` | 支持 | — |
| [下架商品](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-product/shop/api_delistingproduct.md) | `product.delisting()` | `POST /channels/ec/product/delisting` | `product_id` | 支持 | — |
| [撤回商品审核](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-product/shop/api_cancelauditproduct.md) | `product.cancelAudit()` | `POST /channels/ec/product/audit/cancel` | `product_id` | 支持 | — |
| [获取商品H5短链](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-product/shop/api_getproducth5url.md) | `product.getH5Url()` | `POST /channels/ec/product/h5url/get` | `product_id` | 支持 | — |
| [获取商品口令](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-product/shop/api_getproducttaglink.md) | `product.getTagLink()` | `POST /channels/ec/product/taglink/get` | `product_id` | 支持 | — |
| [获取商品二维码](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-product/shop/api_getproductqrcode.md) | `product.getQrCode()` | `POST /channels/ec/product/qrcode/get` | `product_id` | 支持 | — |
| [获取商品Scheme码](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-product/shop/api_getproductscheme.md) | `product.getScheme()` | `POST /channels/ec/product/scheme/get` | `product_id`、`from_appid`、`expire` | 支持 | — |
| [类目推荐](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-product/shop/api_product_classify.md) | `product.classifyCategory()` | `POST /channels/ec/product/category/classify` | `req_type`、`head_imgs` | 支持 | — |
| [商品立即开售](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-product/shop/api_begintimingsale.md) | `product.beginTimingSale()` | `POST /channels/ec/product/begintimingsale` | `product_id`、`task_id` | 支持 | — |
| [取消商品开售](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-product/shop/api_canceltimingsale.md) | `product.cancelTimingSale()` | `POST /channels/ec/product/canceltimingsale` | `product_id` | 支持 | — |
| [站内外商品属性映射](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-product/shop/api_externalproductmapping.md) | `product.mapExternalProduct()` | `POST /channels/ec/product/externalproductmapping` | `cat_id`、`external_attribute_name` | 支持 | — |
| [发品前校验](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-product/shop/api_categoryprecheck.md) | `product.precheckCategory()` | `POST /channels/ec/product/categoryprecheck` | 按场景 | 支持 | — |
| [获取商品上架策略](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-product/shop/api_getproductauditstrategy.md) | `product.getAuditStrategy()` | `POST /channels/ec/product/auditstrategy/get` | 无参数 | 支持 | — |
| [设置商品上架策略](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-product/shop/api_setproductauditstrategy.md) | `product.setAuditStrategy()` | `POST /channels/ec/product/auditstrategy/set` | `audit_strategy` | 支持 | — |
| [获取商品提审限额](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-product/shop/api_getproductauditquota.md) | `product.getAuditQuota()` | `POST /channels/ec/product/getauditquota` | 按场景 | 支持 | — |
| [商品属性映射及推荐](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-product/shop/api_externalproductmappingnew.md) | `product.mapExternalProductNew()` | `POST /channels/ec/product/externalproductmappingnew` | `cat_id`、`head_imgs`、`title` | 支持 | — |
| [商品品牌推荐](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-product/shop/api_productbrandrecommend.md) | `product.recommendBrand()` | `POST /channels/ec/product/productbrandrecommend` | `cat_id`、`head_imgs`、`title` | 支持 | — |
| [新增第三方货源信息](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-product/shop/mmecapi_addproductthirdpartysource.md) | `product.addThirdPartySource()` | `POST /channels/ec/product/addproductthirdpartysource` | `scene_value`、`supplier`、`product_source_info` | 支持 | — |
| [获取商品受限场景信息](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-product/shop/api_getproductrestrictedinfo.md) | `product.getRestrictedInfo()` | `POST /channels/ec/product/getproductrestrictedinfo` | `product_ids` | 支持 | — |
| [批量获取库存信息](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-product/stock/api_batchgetstock.md) | `product.stock.batchGet()` | `POST /channels/ec/product/stock/batchget` | `product_id` | 支持 | — |
| [获取库存流水](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-product/stock/api_getstockflow.md) | `product.stock.getFlow()` | `POST /channels/ec/product/stock/getflow` | `product_id`、`sku_id`、`stock_type`、`begin_time`、`end_time`、`page_size` | 支持 | — |
| [批量获取商品全量库存](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-product/stock/api_batchgetstockv2.md) | `product.stock.batchGetV2()` | `POST /channels/ec/product/stock/batchgetv2` | `product_id` | 支持 | — |
| [添加非卖商品](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-product/gift/api_addgiftproduct.md) | `product.gift.add()` | `POST /channels/ec/product/gift/add` | `title`、`head_imgs`、`cats_v2`、`skus` | 支持 | — |
| [更新非卖商品](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-product/gift/api_updategiftproduct.md) | `product.gift.update()` | `POST /channels/ec/product/gift/update` | `product_id`、`title`、`head_imgs`、`skus`、`cats_v2` | 支持 | — |
| [在售商品转赠品](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-product/gift/api_setproductasgift.md) | `product.gift.setOnSale()` | `POST /channels/ec/product/gift/onsale/set` | `product_id`、`skus` | 支持 | — |
| [获取赠品](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-product/gift/api_getgiftproduct.md) | `product.gift.get()` | `POST /channels/ec/product/gift/get` | `product_id` | 支持 | — |
| [获取赠品列表](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-product/gift/api_getgiftproductlist.md) | `product.gift.getList()` | `POST /channels/ec/product/gift/list/get` | `page_size` | 支持 | next_key |
| [更新赠品库存](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-product/gift/api_updategiftstock.md) | `product.gift.updateStock()` | `POST /channels/ec/product/gift/stock/update` | `product_id`、`sku_id`、`diff_type`、`num` | 支持 | — |
| [创建赠品活动](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-product/giftactivity/api_addgiftactivity.md) | `product.activity.add()` | `POST /channels/ec/product/activity/add` | `title`、`start_time`、`end_time`、`detail` | 支持 | — |
| [删除赠品活动](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-product/giftactivity/api_deletegiftactivity.md) | `product.activity.delete()` | `POST /channels/ec/product/activity/del` | `activity_id` | 支持 | — |
| [停止赠品活动](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-product/giftactivity/api_stopgiftactivity.md) | `product.activity.stop()` | `POST /channels/ec/product/activity/stop` | `activity_id` | 支持 | — |
| [添加限时抢购任务](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-product/limiteddiscounttask/api_addlimiteddiscounttask.md) | `product.limitedDiscountTask.add()` | `POST /channels/ec/product/limiteddiscounttask/add` | `product_id`、`start_time`、`end_time`、`limited_discount_skus` | 支持 | — |
| [获取限时抢购任务列表](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-product/limiteddiscounttask/api_getlimiteddiscounttasklist.md) | `product.limitedDiscountTask.getList()` | `POST /channels/ec/product/limiteddiscounttask/list/get` | `page_size` | 支持 | next_key |
| [停止限时抢购任务](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-product/limiteddiscounttask/api_stoplimiteddiscounttask.md) | `product.limitedDiscountTask.stop()` | `POST /channels/ec/product/limiteddiscounttask/stop` | `task_id` | 支持 | — |
| [删除限时抢购任务](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-product/limiteddiscounttask/api_deletelimiteddiscounttask.md) | `product.limitedDiscountTask.delete()` | `POST /channels/ec/product/limiteddiscounttask/delete` | `task_id` | 支持 | — |
| [更新限时抢购任务](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-product/limiteddiscounttask/api_updatelimiteddiscounttask.md) | `product.limitedDiscountTask.update()` | `POST /channels/ec/product/limiteddiscounttask/update` | `task_id`、`status`、`start_time`、`end_time`、`title`、`limited_discount_skus` | 支持 | — |
| [获取所有类目](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-category/api_getallcategory.md) | `category.getAll()` | `POST /shop/ec/category/all` | 无参数 | 支持 | — |
| [获取类目信息](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-category/api_getcategorydetail.md) | `category.getDetail()` | `POST /shop/ec/category/detail` | `cat_id` | 支持 | — |
| [获取店铺的类目审核单列表](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-category/api_getbizcatflowlist.md) | `category.getBizCatFlowList()` | `POST /shop/ec/category/getbizcatflowlist` | `is_filter_status`、`offset`、`limit` | 支持 | — |
| [获取店铺的类目审核单详情](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-category/api_getbizcatflowdetail.md) | `category.getBizCatFlowDetail()` | `POST /shop/ec/category/getbizcatflowdetail` | `audit_id` | 支持 | — |
| [获取店铺的类目权限列表](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-category/api_getcategoryrelationlist.md) | `category.getCategoryRelationList()` | `POST /shop/ec/category/get_category_relation_list` | `is_filter_status` | 支持 | — |
| [获取店铺的类目权限详情](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-category/api_getcategoryrelationdetail.md) | `category.getCategoryRelationDetail()` | `POST /shop/ec/category/get_category_relation_detail` | `category_id` | 支持 | — |
| [撤销类目审核](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-category/api_cancelauditcategory.md) | `category.cancelAudit()` | `POST /shop/ec/category/audit/cancel` | `audit_id` | 支持 | — |
| [获取保证金类目规则](https://developers.weixin.qq.com/doc/store/shop/API/category-rule/api_get_category_rule.md) | `category.getDepositRule()` | `POST /shop/ec/category/getcategoryrule?rule_id=1` | `category_id` | 支持 | — |
| [获取发货方式类目规则](https://developers.weixin.qq.com/doc/store/shop/API/category-rule/api_get_delivery_method_category_rule.md) | `category.getDeliveryMethodRule()` | `POST /shop/ec/category/getcategoryrule?rule_id=2` | `category_id` | 支持 | — |
| [获取类目下商品发布规则](https://developers.weixin.qq.com/doc/store/shop/API/category-rule/api_getcategoryproductrule.md) | `category.getCategoryProductRule()` | `POST /shop/ec/category/getcategoryproductrule` | `cat_id`、`release_mode` | 支持 | — |
| [申请类目](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-category/api_addcategory.md) | `category.add()` | `POST /channels/ec/category/add` | `category_info` | 支持 | — |
| [新增品牌资质](https://developers.weixin.qq.com/doc/store/shop/API/brand/api_addbrandlogic.md) | `brand.addQualification()` | `POST /shop/ec/brand/add` | `brand` | 支持 | — |
| [获取品牌库列表](https://developers.weixin.qq.com/doc/store/shop/API/brand/api_getallbrandslogic.md) | `brand.getAll()` | `POST /shop/ec/brand/all` | `page_size` | 支持 | next_key |
| [撤回品牌资质审核](https://developers.weixin.qq.com/doc/store/shop/API/brand/api_cancelauditbrandlogic.md) | `brand.cancelAudit()` | `POST /shop/ec/brand/audit/cancel` | `brand_id`、`audit_id` | 支持 | — |
| [删除品牌资质](https://developers.weixin.qq.com/doc/store/shop/API/brand/api_deletebrandlogic.md) | `brand.deleteQualification()` | `POST /channels/ec/brand/delete` | `brand_id` | 支持 | — |
| [获取品牌资质申请详情](https://developers.weixin.qq.com/doc/store/shop/API/brand/api_getbrandlogic.md) | `brand.getQualification()` | `POST /channels/ec/brand/get` | `brand_id` | 支持 | — |
| [获取品牌资质申请列表](https://developers.weixin.qq.com/doc/store/shop/API/brand/api_getbrandlistlogic.md) | `brand.getQualificationList()` | `POST /channels/ec/brand/list/get` | `page_size` | 支持 | next_key |
| [更新品牌资质](https://developers.weixin.qq.com/doc/store/shop/API/brand/api_updatebrandlogic.md) | `brand.updateQualification()` | `POST /channels/ec/brand/update` | `brand` | 支持 | — |
| [获取生效中的品牌资质列表](https://developers.weixin.qq.com/doc/store/shop/API/brand/api_getvalidbrandlistlogic.md) | `brand.getValidQualificationList()` | `POST /channels/ec/brand/valid/list/get` | `page_size` | 支持 | next_key |

## B04

**订单、发货与仓库** · `shop` · 60 条

| 接口 | 方法 | HTTP 请求 | 顶层必填字段 | 代调用 | 分页 |
| --- | --- | --- | --- | --- | --- |
| [订单搜索](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-order/api_searchorder.md) | `order.search()` | `POST /channels/ec/order/search` | `search_condition`、`page_size` | 支持 | next_key |
| [修改订单价格](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-order/api_changeorderprice.md) | `order.updatePrice()` | `POST /channels/ec/order/price/update` | `order_id`、`change_order_infos`、`change_express` | 支持 | — |
| [修改订单备注](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-order/api_changemerchantnotes.md) | `order.updateMerchantNotes()` | `POST /channels/ec/order/merchantnotes/update` | `order_id`、`merchant_notes` | 支持 | — |
| [修改订单地址](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-order/api_changeorderaddress.md) | `order.updateAddress()` | `POST /channels/ec/order/address/update` | `order_id`、`user_address` | 支持 | — |
| [同意用户修改收货地址申请](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-order/api_acceptorderaddressmodifyapply.md) | `order.acceptAddressModify()` | `POST /channels/ec/order/addressmodify/accept` | `order_id` | 支持 | — |
| [拒绝用户修改收货地址申请](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-order/api_rejectorderaddressmodifyapply.md) | `order.rejectAddressModify()` | `POST /channels/ec/order/addressmodify/reject` | `order_id` | 支持 | — |
| [上传生鲜质检信息](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-order/api_submitfreshinspectinfo.md) | `order.submitFreshInspect()` | `POST /channels/ec/order/freshinspect/submit` | `order_id`、`audit_items` | 支持 | — |
| [获取所有待发货前更换sku待处理请求](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-order/api_getpreshipmentchangeskuwaithandlelist.md) | `order.getPreShipmentChangeSku()` | `POST /channels/ec/order/preshipmentchangesku/get` | `page`、`page_size` | 支持 | — |
| [同意待发货前更换sku请求](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-order/api_approvepreshipmentchangesku.md) | `order.approvePreShipmentChangeSku()` | `POST /channels/ec/order/preshipmentchangesku/approve` | `order_id` | 支持 | — |
| [拒绝待发货前更换sku请求](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-order/api_rejectpreshipmentchangesku.md) | `order.rejectPreShipmentChangeSku()` | `POST /channels/ec/order/preshipmentchangesku/reject` | `order_id` | 支持 | — |
| [解密订单中的详细收货信息](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-order/api_decodesensitiveinfo.md) | `order.decodeSensitiveInfo()` | `POST /channels/ec/order/sensitiveinfo/decode` | `order_id` | 支持 | — |
| [申请查看订单真实号码](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-order/api_applyrealnumber.md) | `order.applyRealNumber()` | `POST /channels/ec/order/realnumber/apply` | `order_id`、`apply_type`、`apply_reason`、`pic_media_ids` | 支持 | — |
| [查看订单真实号审核状态](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-order/api_getrealnumberviewaudit.md) | `order.getRealNumberViewAudit()` | `POST /channels/ec/order/realnumberviewaudit/get` | `order_id` | 支持 | — |
| [订单再次申请虚拟号](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-order/api_applyvirtualnumberagain.md) | `order.applyVirtualNumberAgain()` | `POST /channels/ec/order/virtualnumber/applyagain` | `order_id` | 支持 | — |
| [订单虚拟号延期](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-order/api_delayvirtualnumber.md) | `order.delayVirtualNumber()` | `POST /channels/ec/order/virtualnumber/delay` | `order_id`、`has_delay_times` | 支持 | — |
| [设置潮玩订单盲盒款式](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-order/api_setblindboxitem.md) | `order.setBlindBoxItem()` | `POST /channels/ec/order/blindboxitem/set` | `order_id`、`item_list` | 支持 | — |
| [修改物流信息](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-order/api_changedeliveryinfo.md) | `order.delivery.updateDeliveryInfo()` | `POST /channels/ec/order/deliveryinfo/update` | `order_id` | 支持 | — |
| [提交发货协商申请](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-order/api_submitdeliverynegotiation.md) | `order.delivery.submitDeliveryNegotiation()` | `POST /channels/ec/order/deliverynegotiation/submit` | `order_id`、`predict_delivery_time`、`reason` | 支持 | — |
| [获取发货协商结果](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-order/api_querydeliverynegotiation.md) | `order.delivery.getDeliveryNegotiationResult()` | `POST /channels/ec/order/deliverynegotiation/result/get` | `order_id_list` | 支持 | — |
| [获取用户预约发货列表](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-order/api_pullshopuserbookinglist.md) | `order.delivery.getUserBookingList()` | `POST /channels/ec/order/userbooking/list` | `time_range_order_create`、`time_range_booking_predict` | 支持 | — |
| [礼物订单新增备注信息](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-order/api_presentnote.md) | `order.present.addPresentNote()` | `POST /channels/ec/order/presentnote/add` | `present_order_id`、`notes` | 支持 | — |
| [获取礼物单的子单列表](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-order/api_getpresentsuborder.md) | `order.present.getPresentSubOrder()` | `POST /channels/ec/order/presentsuborder/get` | `present_order_id` | 支持 | — |
| [指定礼物收礼者](https://developers.weixin.qq.com/doc/store/shop/API/miniandstore/cooperation_gift/api_set_present_receiver.md) | `order.present.setReceiver()` | `POST /channels/ec/order/presentorder/receiver/set` | `present_order_id`、`sub_order_list` | 否 | — |
| [创建并发送礼物](https://developers.weixin.qq.com/doc/store/shop/API/miniandstore/cooperation_gift/api_create_present_order.md) | `order.present.create()` | `POST /channels/ec/order/presentorder/create` | `activity_id`、`openid`、`shop_appid`、`wishmessage`、`product_id`、`sku_id` | 否 | — |
| [查询礼物订单列表](https://developers.weixin.qq.com/doc/store/shop/API/miniandstore/cooperation_gift/api_get_present_list.md) | `order.present.getList()` | `POST /channels/ec/order/presentlist/get` | `shop_appid`、`page_size` | 否 | next_key |
| [查询收礼者订单列表](https://developers.weixin.qq.com/doc/store/shop/API/miniandstore/cooperation_gift/api_get_receiver_order_list.md) | `order.present.getReceiverOrderList()` | `POST /channels/ec/order/receiverorderlist/get` | `shop_appid`、`openid`、`page_size` | 否 | next_key |
| [查询礼物订单详情](https://developers.weixin.qq.com/doc/store/shop/API/miniandstore/cooperation_gift/api_get_present.md) | `order.present.get()` | `POST /channels/ec/order/present/get` | `present_order_id` | 否 | — |
| [指定礼物单祝福语](https://developers.weixin.qq.com/doc/store/shop/API/miniandstore/cooperation_gift/api_set_present_wishmessage.md) | `order.present.setWishMessage()` | `POST /channels/ec/order/presentorder/wishmessage/set` | `present_order_id`、`wish_message` | 否 | — |
| [添加待认证的手机号](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-order/api_privatenumberaddphone.md) | `merchant.privateNumber.addPhone()` | `POST /channels/ec/merchant/privatenumber/addphone` | `mobile`、`verify_code`、`wxusername` | 支持 | — |
| [获取短信验证码](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-order/api_privatenumbersendverifycode.md) | `merchant.privateNumber.sendVerifyCode()` | `POST /channels/ec/merchant/privatenumber/sendverifycode` | `mobile` | 支持 | — |
| [获取小店手机号认证状态](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-order/api_privatenumbergetshopphone.md) | `merchant.privateNumber.getPhone()` | `POST /channels/ec/merchant/privatenumber/getphone` | `mobile` | 支持 | — |
| [查询小店礼物活动列表](https://developers.weixin.qq.com/doc/store/shop/API/miniandstore/cooperation_gift/api_list_present_activity.md) | `b2c.activity.getPromoterList()` | `POST /channels/ec/b2c/activity/list/promoter/get` | `offset`、`limit` | 否 | — |
| [查询礼物活动详情](https://developers.weixin.qq.com/doc/store/shop/API/miniandstore/cooperation_gift/api_get_activity.md) | `b2c.activity.getPromoterInfo()` | `POST /channels/ec/b2c/activity/info/promoter/get` | `shop_appid`、`activity_id` | 否 | — |
| [查询质检仓配置](https://developers.weixin.qq.com/doc/store/shop/API/qic/api_getinspectconfig.md) | `qic.inspect.getConfig()` | `GET /channels/ec/qic/inspect/config/get` | 无参数 | 支持 | — |
| [查询送检配置模板信息](https://developers.weixin.qq.com/doc/store/shop/API/qic/api_getinspectsubmitconfig.md) | `qic.inspect.getSubmitConfig()` | `GET /channels/ec/qic/inspect/submitconfig/get` | 按场景 | 支持 | — |
| [打印质检码](https://developers.weixin.qq.com/doc/store/shop/API/qic/api_printinspectcode.md) | `qic.inspect.printCode()` | `POST /channels/ec/qic/inspect/code/print` | `order_id` | 支持 | — |
| [绑定送检信息](https://developers.weixin.qq.com/doc/store/shop/API/qic/api_submitinspectinfo.md) | `qic.inspect.submit()` | `POST /channels/ec/qic/inspect/submit` | `order_id`、`inspect_info` | 支持 | — |
| [自寄快递送检](https://developers.weixin.qq.com/doc/store/shop/API/qic/api_registerlogistics.md) | `qic.inspect.registerLogistics()` | `POST /channels/ec/qic/inspect/register_logistics` | `order_id_list`、`logistics_info` | 支持 | — |
| [添加地址](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-delivery/address/api_addaddress.md) | `merchant.address.add()` | `POST /channels/ec/merchant/address/add` | `address_detail` | 支持 | — |
| [获取地址列表](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-delivery/address/api_getaddresslist.md) | `merchant.address.getList()` | `POST /channels/ec/merchant/address/list` | `offset`、`limit` | 支持 | — |
| [获取地址详情](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-delivery/address/api_getaddress.md) | `merchant.address.get()` | `POST /channels/ec/merchant/address/get` | `address_id` | 支持 | — |
| [更新地址](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-delivery/address/api_updateaddress.md) | `merchant.address.update()` | `POST /channels/ec/merchant/address/update` | `address_detail` | 支持 | — |
| [删除地址](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-delivery/address/api_deleteaddress.md) | `merchant.address.delete()` | `POST /channels/ec/merchant/address/delete` | `address_id` | 支持 | — |
| [增加运费模版](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-delivery/merchant/api_addfreighttemplate.md) | `merchant.addFreightTemplate()` | `POST /channels/ec/merchant/addfreighttemplate` | `freight_template` | 支持 | — |
| [查询运费模版](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-delivery/merchant/api_getfreighttemplatedetail.md) | `merchant.getFreightTemplateDetail()` | `POST /channels/ec/merchant/getfreighttemplatedetail` | `template_id` | 支持 | — |
| [获取运费模板列表](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-delivery/merchant/api_getfreighttemplatelist.md) | `merchant.getFreightTemplateList()` | `POST /channels/ec/merchant/getfreighttemplatelist` | `offset`、`limit` | 支持 | — |
| [更新运费模版](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-delivery/merchant/api_updatefreighttemplate.md) | `merchant.updateFreightTemplate()` | `POST /channels/ec/merchant/updatefreighttemplate` | `freight_template` | 支持 | — |
| [订单补发货](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-delivery/delivery/api_delivery_compensation.md) | `order.delivery.compensate()` | `POST /channels/ec/order/delivery/compensation` | `order_id`、`delivery_list`、`reason` | 支持 | — |
| [获取快递公司列表](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-delivery/delivery/api_getdeliverycompanylistnew.md) | `order.delivery.getDeliveryCompanyList()` | `POST /channels/ec/order/deliverycompanylist/new/get` | `ewaybill_only` | 支持 | — |
| [创建区域仓库](https://developers.weixin.qq.com/doc/store/shop/API/warehouse/api_createwarehouse.md) | `warehouse.create()` | `POST /channels/ec/warehouse/create` | `out_warehouse_id`、`name`、`intro` | 支持 | — |
| [查询区域仓库列表](https://developers.weixin.qq.com/doc/store/shop/API/warehouse/api_getwarehouselist.md) | `warehouse.getList()` | `POST /channels/ec/warehouse/list/get` | `page_size` | 支持 | — |
| [获取区域仓库](https://developers.weixin.qq.com/doc/store/shop/API/warehouse/api_getwarehouse.md) | `warehouse.get()` | `POST /channels/ec/warehouse/get` | `out_warehouse_id` | 支持 | — |
| [修改区域仓库详情](https://developers.weixin.qq.com/doc/store/shop/API/warehouse/api_updatewarehousedetail.md) | `warehouse.updateDetail()` | `POST /channels/ec/warehouse/detail/update` | `out_warehouse_id`、`name`、`intro` | 支持 | — |
| [批量增加覆盖区域](https://developers.weixin.qq.com/doc/store/shop/API/warehouse/api_addcoverlocations.md) | `warehouse.addCoverLocations()` | `POST /channels/ec/warehouse/coverlocations/add` | `out_warehouse_id`、`cover_locations` | 支持 | — |
| [批量删除覆盖区域](https://developers.weixin.qq.com/doc/store/shop/API/warehouse/api_delcoverlocations.md) | `warehouse.delCoverLocations()` | `POST /channels/ec/warehouse/coverlocations/del` | `out_warehouse_id`、`cover_locations` | 支持 | — |
| [获取指定地址下区域仓库的优先级](https://developers.weixin.qq.com/doc/store/shop/API/warehouse/api_getaddressprioritysort.md) | `warehouse.getAddressPrioritySort()` | `POST /channels/ec/warehouse/address/prioritysort/get` | `address_id1` | 支持 | — |
| [设置指定地址下区域仓库的优先级](https://developers.weixin.qq.com/doc/store/shop/API/warehouse/api_setaddressprioritysort.md) | `warehouse.setAddressPrioritySort()` | `POST /channels/ec/warehouse/address/prioritysort/set` | `address_id1` | 支持 | — |
| [更新区域仓库存数量](https://developers.weixin.qq.com/doc/store/shop/API/warehouse/api_updatewarehousestock.md) | `warehouse.updateStock()` | `POST /channels/ec/warehouse/stock/update` | `product_id`、`sku_id`、`out_warehouse_id`、`diff_type`、`num` | 支持 | — |
| [获取区域仓库存数量](https://developers.weixin.qq.com/doc/store/shop/API/warehouse/api_getwarehousestock.md) | `warehouse.getStock()` | `POST /channels/ec/warehouse/stock/get` | `product_id`、`sku_id`、`out_warehouse_id` | 支持 | — |
| [获取地址行政编码](https://developers.weixin.qq.com/doc/store/shop/API/warehouse/api_getaddresscode.md) | `addressCode.get()` | `POST /channels/ec/basics/addresscode/get` | 按场景 | 支持 | — |

## B05

**售后与客服** · `shop` · 33 条

| 接口 | 方法 | HTTP 请求 | 顶层必填字段 | 代调用 | 分页 |
| --- | --- | --- | --- | --- | --- |
| [同意售后](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-aftersale/aftersale/api_acceptapply.md) | `afterSale.acceptApply()` | `POST /channels/ec/aftersale/acceptapply` | `after_sale_order_id` | 支持 | — |
| [换货发货](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-aftersale/aftersale/api_acceptexchangereship.md) | `afterSale.acceptExchangeReship()` | `POST /channels/ec/aftersale/acceptexchangereship` | `after_sale_order_id`、`waybill_id`、`delivery_id` | 支持 | — |
| [售后单兑换虚拟号](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-aftersale/aftersale/api_applyvirtualtelnum.md) | `afterSale.applyVirtualTelNum()` | `POST /channels/ec/aftersale/applyvirtualtelnum` | `after_sale_order_id` | 支持 | — |
| [代用户发起售后](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-aftersale/aftersale/api_genaftersaleorder.md) | `afterSale.genAfterSaleOrder()` | `POST /channels/ec/aftersale/genaftersaleorder` | `request_id`、`order_id`、`product_id`、`sku_id`、`count`、`reason`、`type` | 支持 | — |
| [商家协商](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-aftersale/aftersale/api_merchantupdateaftersale.md) | `afterSale.merchantUpdateAfterSale()` | `POST /channels/ec/aftersale/merchantupdateaftersale` | `after_sale_order_id`、`type`、`merchant_update_desc`、`update_reason_type`、`merchant_update_type` | 支持 | — |
| [获取全量售后原因](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-aftersale/aftersale/api_getaftersalereason.md) | `afterSale.getReason()` | `POST /channels/ec/aftersale/reason/get` | 无参数 | 支持 | — |
| [拒绝售后](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-aftersale/aftersale/api_rejectapply.md) | `afterSale.rejectApply()` | `POST /channels/ec/aftersale/rejectapply` | `after_sale_order_id`、`reject_reason_type` | 支持 | — |
| [换货拒绝发货](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-aftersale/aftersale/api_rejectexchangereship.md) | `afterSale.rejectExchangeReship()` | `POST /channels/ec/aftersale/rejectexchangereship` | `after_sale_order_id` | 支持 | — |
| [获取拒绝售后原因](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-aftersale/aftersale/api_getaftersalerejectreason.md) | `afterSale.getRejectReason()` | `POST /channels/ec/aftersale/rejectreason/get` | 无参数 | 支持 | — |
| [上传退款凭证](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-aftersale/aftersale/api_uploadrefundcertificate.md) | `afterSale.uploadRefundCertificate()` | `POST /channels/ec/aftersale/uploadrefundcertificate` | `after_sale_order_id`、`refund_certificates`、`desc` | 支持 | — |
| [代用户发起退差价](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-aftersale/aftersale/api_refundpricediff.md) | `afterSale.refundPriceDiff()` | `POST /channels/ec/aftersale/refundpricediff` | `request_id`、`order_id`、`product_id`、`sku_id`、`amount`、`reason` | 支持 | — |
| [商家处理极速换货用户退货](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-aftersale/aftersale/api_handlefastexchangereceipt.md) | `afterSale.handleFastExchangeReceipt()` | `POST /channels/ec/aftersale/handlefastexchangereceipt` | `after_sale_order_id`、`act` | 支持 | — |
| [查询可换货列表](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-aftersale/aftersale/api_mmecapi_getexchangeableskulist.md) | `afterSale.getExchangeableSkuList()` | `POST /channels/ec/aftersale/getexchangeableskulist` | `order_id`、`product_id`、`sku_id` | 支持 | — |
| [商家补寄发货](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-aftersale/aftersale/api_merchantreship.md) | `afterSale.merchantReship()` | `POST /channels/ec/aftersale/merchantreship` | `after_sale_order_id`、`waybill_id`、`delivery_id` | 支持 | — |
| [商家更新补寄物流信息](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-aftersale/aftersale/api_merchantupdatereshipexpress.md) | `afterSale.merchantUpdateReshipExpress()` | `POST /channels/ec/aftersale/merchantupdatereshipexpress` | `after_sale_order_id`、`waybill_id`、`delivery_id` | 支持 | — |
| [按订单获取可选售后原因](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-aftersale/aftersale/api_mmecapi_getaftersalereasonbyorder.md) | `afterSale.getReasonByOrder()` | `POST /channels/ec/aftersale/reason/getbyorder` | `order_id`、`sku_id` | 支持 | — |
| [商家补充纠纷单留言](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-aftersale/complaint/api_addcomplaintmaterial.md) | `afterSale.addComplaintMaterial()` | `POST /channels/ec/aftersale/addcomplaintmaterial` | `complaint_id`、`content` | 支持 | — |
| [商家举证](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-aftersale/complaint/api_addcomplaintproof.md) | `afterSale.addComplaintProof()` | `POST /channels/ec/aftersale/addcomplaintproof` | `complaint_id`、`content` | 支持 | — |
| [获取纠纷单](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-aftersale/complaint/api_getcomplaintorder.md) | `afterSale.getComplaintOrder()` | `POST /channels/ec/aftersale/getcomplaintorder` | `complaint_id` | 支持 | — |
| [同步工单](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-aftersale/complaint/api_mmecapi_syncworkorder.md) | `afterSale.syncWorkOrder()` | `POST /channels/ec/aftersale/syncworkorder` | `complaint_id`、`work_order_info` | 支持 | — |
| [获取保障单详情](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-aftersale/guarantee/api_getguaranteeorder.md) | `afterSale.getGuaranteeOrder()` | `POST /channels/ec/aftersale/getguaranteeorder` | `guarantee_order_id` | 支持 | — |
| [商家同意保障单申请](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-aftersale/guarantee/api_merchantacceptguarantee.md) | `afterSale.merchantAcceptGuarantee()` | `POST /channels/ec/aftersale/merchantacceptguarantee` | `guarantee_order_id` | 支持 | — |
| [商家协商保障单](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-aftersale/guarantee/api_merchantmodifyguarantee.md) | `afterSale.merchantModifyGuarantee()` | `POST /channels/ec/aftersale/merchantmodifyguarantee` | `guarantee_order_id`、`bad_level` | 支持 | — |
| [商家举证保障单](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-aftersale/guarantee/api_merchantproofguarantee.md) | `afterSale.merchantProofGuarantee()` | `POST /channels/ec/aftersale/merchantproofguarantee` | `guarantee_order_id`、`content` | 支持 | — |
| [商家拒绝保障单申请](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-aftersale/guarantee/api_merchantrefuseguarantee.md) | `afterSale.merchantRefuseGuarantee()` | `POST /channels/ec/aftersale/merchantrefuseguarantee` | `guarantee_order_id`、`reason` | 支持 | — |
| [商家获取保障单列表](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-aftersale/guarantee/api_searchguaranteeorder.md) | `afterSale.searchGuaranteeOrder()` | `POST /channels/ec/aftersale/searchguaranteeorder` | `limit` | 支持 | — |
| [上传多媒体资源](https://developers.weixin.qq.com/doc/store/shop/API/kf/api_cosupload.md) | `commKf.cosUpload()` | `POST /channels/ec/commkf/cosupload` | `msg_type`、`open_id`、`file` | 否 | — |
| [发送消息](https://developers.weixin.qq.com/doc/store/shop/API/kf/api_sendmsg.md) | `commKf.sendMsg()` | `POST /channels/ec/commkf/sendmsg` | `open_id`、`msg_type` | 否 | — |
| [获取关联账号企微id](https://developers.weixin.qq.com/doc/store/shop/API/wecom/api_shop_get_wecom_openid.md) | `weCom.getWecomId()` | `POST /channels/ec/wecom/get_wecom_id` | `corp_id` | 支持 | — |
| [查询工单分类配置](https://developers.weixin.qq.com/doc/store/shop/API/platformkf/api_getticketclassconfig.md) | `platformKf.getTicketClassConfig()` | `POST /channels/ec/platformkf/getticketclassconfig` | 无参数 | 支持 | — |
| [获取商家工单列表](https://developers.weixin.qq.com/doc/store/shop/API/platformkf/api_getmchticketlist.md) | `platformKf.getMchTicketList()` | `POST /channels/ec/platformkf/getmchticketlist` | 按场景 | 支持 | — |
| [查询工单详情](https://developers.weixin.qq.com/doc/store/shop/API/platformkf/api_getmchticketdetail.md) | `platformKf.getMchTicketDetail()` | `POST /channels/ec/platformkf/getmchticketdetail` | `ticket_id` | 支持 | — |
| [商户处理商家工单](https://developers.weixin.qq.com/doc/store/shop/API/platformkf/api_operatemchticket.md) | `platformKf.operateMchTicket()` | `POST /channels/ec/platformkf/operatemchticket` | `ticket_id`、`reply_option` | 支持 | — |

## B06

**电子面单、代发与供货** · `shop` · 34 条

| 接口 | 方法 | HTTP 请求 | 顶层必填字段 | 代调用 | 分页 |
| --- | --- | --- | --- | --- | --- |
| [获取面单标准模板](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-delivery/ewaybill/api_ewaybill_get_template_config.md) | `logistics.ewaybill.template.getConfig()` | `POST /channels/ec/logistics/ewaybill/biz/template/config` | 无参数 | 支持 | — |
| [新增面单模板](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-delivery/ewaybill/api_ewaybill_createtemplate.md) | `logistics.ewaybill.template.create()` | `POST /channels/ec/logistics/ewaybill/biz/template/create` | `delivery_id`、`info` | 支持 | — |
| [删除面单模版](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-delivery/ewaybill/api_ewaybill_deltemplate.md) | `logistics.ewaybill.template.delete()` | `POST /channels/ec/logistics/ewaybill/biz/template/delete` | `delivery_id`、`template_id` | 支持 | — |
| [更新面单模版](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-delivery/ewaybill/api_ewaybill_updatetemplate.md) | `logistics.ewaybill.template.update()` | `POST /channels/ec/logistics/ewaybill/biz/template/update` | `delivery_id`、`info` | 支持 | — |
| [获取面单模板信息](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-delivery/ewaybill/api_ewaybill_gettemplate.md) | `logistics.ewaybill.template.get()` | `POST /channels/ec/logistics/ewaybill/biz/template/get` | 按场景 | 支持 | — |
| [根据模板ID获取面单模板信息](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-delivery/ewaybill/api_ewaybill_gettemplatebyid.md) | `logistics.ewaybill.template.getById()` | `POST /channels/ec/logistics/ewaybill/biz/template/getbyid` | `delivery_id`、`template_id` | 支持 | — |
| [查询开通的电子面单网点/账号信息](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-delivery/ewaybill/api_ewaybill_getacct.md) | `logistics.ewaybill.getAccount()` | `POST /channels/ec/logistics/ewaybill/biz/account/get` | `need_balance`、`limit` | 支持 | — |
| [查询开通的快递公司列表](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-delivery/ewaybill/api_ewaybill_getdeliverylist.md) | `logistics.ewaybill.getDelivery()` | `POST /channels/ec/logistics/ewaybill/biz/delivery/get` | 按场景 | 支持 | — |
| [电子面单预取号](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-delivery/ewaybill/api_ewaybill_precreateorder.md) | `logistics.ewaybill.preCreateOrder()` | `POST /channels/ec/logistics/ewaybill/biz/order/precreate` | `delivery_id`、`ewaybill_acct_id`、`sender`、`ec_order_list`、`shop_id` | 支持 | — |
| [电子面单取号](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-delivery/ewaybill/api_ewaybill_createorder.md) | `logistics.ewaybill.createOrder()` | `POST /channels/ec/logistics/ewaybill/biz/order/create` | `ewaybill_order_id`、`delivery_id`、`ewaybill_acct_id`、`sender`、`ec_order_list`、`shop_id` | 支持 | — |
| [电子面单子件追加](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-delivery/ewaybill/api_ewaybill_addsuborder.md) | `logistics.ewaybill.addSubOrder()` | `POST /channels/ec/logistics/ewaybill/biz/order/addsuborder` | `ewaybill_order_id`、`waybill_id`、`delivery_id`、`add_package_quantity` | 支持 | — |
| [电子面单取消下单](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-delivery/ewaybill/api_ewaybill_cancelorder.md) | `logistics.ewaybill.cancelOrder()` | `POST /channels/ec/logistics/ewaybill/biz/order/cancel` | `ewaybill_order_id`、`delivery_id`、`waybill_id` | 支持 | — |
| [查询面单详情](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-delivery/ewaybill/api_ewaybill_getorder.md) | `logistics.ewaybill.getOrder()` | `POST /channels/ec/logistics/ewaybill/biz/order/get` | `ewaybill_order_id` | 支持 | — |
| [获取打印报文](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-delivery/ewaybill/api_get_print_content_supplier.md) | `logistics.ewaybill.getPrintContent()` | `POST /channels/ec/logistics/ewaybill/biz/print/get` | `ewaybill_order_id`、`template_id` | 支持 | — |
| [打印成功通知](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-delivery/ewaybill/api_ewaybill_printorder.md) | `logistics.ewaybill.printOrder()` | `POST /channels/ec/logistics/ewaybill/biz/order/print` | `ewaybill_order_id`、`delivery_id`、`waybill_id`、`re_print` | 支持 | — |
| [批量打印通知](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-delivery/ewaybill/api_ewaybill_batchprintorder.md) | `logistics.ewaybill.batchPrintOrder()` | `POST /channels/ec/logistics/ewaybill/biz/order/batchprint` | `req_list` | 支持 | — |
| [查询电子面单使用的物流服务](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-delivery/ewaybill/api_getserviceresult.md) | `logistics.ewaybill.getService()` | `POST /channels/ec/logistics/ewaybill/service/get` | `waybill_id` | 支持 | — |
| [修改当面激活服务核验码](https://developers.weixin.qq.com/doc/store/shop/API/channels-shop-delivery/ewaybill/api_ewaybill_update_collection_info.md) | `logistics.ewaybill.updateCollection()` | `POST /channels/ec/logistics/ewaybill/collection/update` | `waybill_id`、`order_id`、`sn_code` | 支持 | — |
| [获取供货商列表](https://developers.weixin.qq.com/doc/store/shop/API/supplier/relation/api_get_supplier_list.md) | `supplier.relation.getSupplierList()` | `POST /channels/ec/supplier/relation/get_supplier_list` | 按场景 | 支持 | — |
| [申请关联供货商](https://developers.weixin.qq.com/doc/store/shop/API/supplier/relation/api_invite_supplier.md) | `supplier.relation.inviteSupplier()` | `POST /channels/ec/supplier/relation/invite_supplier` | `supplier_appid` | 支持 | — |
| [获取分配方式](https://developers.weixin.qq.com/doc/store/shop/API/supplier/auto/api_get_distribution.md) | `supplier.relation.getDistribute()` | `POST /channels/ec/supplier/relation/get_distribute` | 无参数 | 支持 | — |
| [设置全店订单手动分配](https://developers.weixin.qq.com/doc/store/shop/API/supplier/auto/api_set_manually_distribution.md) | `supplier.relation.setManuallyDistribute()` | `POST /channels/ec/supplier/relation/set_manually_distribute` | 无参数 | 支持 | — |
| [设置全店订单自动分配](https://developers.weixin.qq.com/doc/store/shop/API/supplier/auto/api_set_all_distribution.md) | `supplier.relation.setAllDistribution()` | `POST /channels/ec/supplier/relation/set_all_distribution` | `supplier_appid` | 支持 | — |
| [设置按商品自动分配](https://developers.weixin.qq.com/doc/store/shop/API/supplier/auto/api_set_product_distribution.md) | `supplier.relation.setProductDistribute()` | `POST /channels/ec/supplier/relation/set_product_distribute` | `list` | 支持 | — |
| [获取商品对应的自动分配供货商](https://developers.weixin.qq.com/doc/store/shop/API/supplier/auto/api_get_product_default_distribution.md) | `supplier.relation.getProductDefaultDistribute()` | `POST /channels/ec/supplier/relation/get_product_default_distribute` | `product_id` | 支持 | — |
| [获取按商品自动分配的商品列表](https://developers.weixin.qq.com/doc/store/shop/API/supplier/auto/api_get_product_list.md) | `supplier.relation.getProductList()` | `POST /channels/ec/supplier/relation/get_product_list` | 按场景 | 支持 | — |
| [分配订单代发](https://developers.weixin.qq.com/doc/store/shop/API/supplier/order/api_dropship_assign.md) | `order.dropship.assign()` | `POST /channels/ec/order/dropship/assign` | `order_id`、`supplier_appid`、`dropship_product_list` | 支持 | — |
| [取消分配代发单](https://developers.weixin.qq.com/doc/store/shop/API/supplier/order/api_dropship_cancel.md) | `order.dropship.cancel()` | `POST /channels/ec/order/dropship/cancel` | `order_id`、`ds_order_id`、`dropship_product_list` | 支持 | — |
| [查询代发单详情](https://developers.weixin.qq.com/doc/store/shop/API/supplier/order/api_dropship_get.md) | `order.dropship.get()` | `POST /channels/ec/order/dropship/get` | `ds_order_id` | 支持 | — |
| [拉取代发单列表](https://developers.weixin.qq.com/doc/store/shop/API/supplier/order/api_dropship_list.md) | `order.dropship.getList()` | `POST /channels/ec/order/dropship/list` | 按场景 | 支持 | — |
| [搜索代发单](https://developers.weixin.qq.com/doc/store/shop/API/supplier/order/api_dropship_search.md) | `order.dropship.search()` | `POST /channels/ec/order/dropship/search` | `search_condition` | 支持 | — |
| [获取供货单列表](https://developers.weixin.qq.com/doc/store/shop/API/supply/api_supplyorder_list.md) | `order.supplyOrder.getList()` | `POST /channels/ec/order/supplyorder/list` | 按场景 | 支持 | — |
| [查询供货单详情](https://developers.weixin.qq.com/doc/store/shop/API/supply/api_supplyorder_get.md) | `order.supplyOrder.get()` | `POST /channels/ec/order/supplyorder/get` | `supply_order_id` | 支持 | — |
| [搜索供货单](https://developers.weixin.qq.com/doc/store/shop/API/supply/api_supplyorder_search.md) | `order.supplyOrder.search()` | `POST /channels/ec/order/supplyorder/search` | `search_condition`、`page_info` | 支持 | — |

## B07

**资金、发票、营销与推广** · `shop` · 42 条

| 接口 | 方法 | HTTP 请求 | 顶层必填字段 | 代调用 | 分页 |
| --- | --- | --- | --- | --- | --- |
| [获取账户余额](https://developers.weixin.qq.com/doc/store/shop/API/funds/funds/api_getbalance.md) | `funds.getBalance()` | `POST /channels/ec/funds/getbalance` | 无参数 | 支持 | — |
| [获取结算账户](https://developers.weixin.qq.com/doc/store/shop/API/funds/funds/api_getbankacct.md) | `funds.getBankAcct()` | `POST /channels/ec/funds/getbankacct` | 无参数 | 支持 | — |
| [获取资金流水详情](https://developers.weixin.qq.com/doc/store/shop/API/funds/funds/api_getfundsflowdetail.md) | `funds.getFundsFlowDetail()` | `POST /channels/ec/funds/getfundsflowdetail` | `flow_id` | 支持 | — |
| [获取资金流水列表](https://developers.weixin.qq.com/doc/store/shop/API/funds/funds/api_getfundsflowlist.md) | `funds.getFundsFlowList()` | `POST /channels/ec/funds/getfundsflowlist` | 按场景 | 支持 | next_key |
| [获取提现记录](https://developers.weixin.qq.com/doc/store/shop/API/funds/funds/api_getwithdrawdetail.md) | `funds.getWithdrawDetail()` | `POST /channels/ec/funds/getwithdrawdetail` | `withdraw_id` | 支持 | — |
| [获取提现记录列表](https://developers.weixin.qq.com/doc/store/shop/API/funds/funds/api_getwithdrawlist.md) | `funds.getWithdrawList()` | `POST /channels/ec/funds/getwithdrawlist` | `page_num`、`page_size` | 支持 | — |
| [修改结算账户](https://developers.weixin.qq.com/doc/store/shop/API/funds/funds/api_setbankacct.md) | `funds.setBankAcct()` | `POST /channels/ec/funds/setbankacct` | `account_info` | 支持 | — |
| [商户提现](https://developers.weixin.qq.com/doc/store/shop/API/funds/funds/api_submitwithdraw.md) | `funds.submitWithdraw()` | `POST /channels/ec/funds/submitwithdraw` | `amount` | 支持 | — |
| [查询订单流水列表](https://developers.weixin.qq.com/doc/store/shop/API/funds/funds/api_listorderflow.md) | `funds.listOrderFlow()` | `POST /channels/ec/funds/listorderflow` | `order_settle_state` | 支持 | — |
| [根据卡号查银行信息](https://developers.weixin.qq.com/doc/store/shop/API/funds/bank/api_ecgetbankbynum.md) | `funds.getBankByNum()` | `POST /shop/funds/getbankbynum` | `account_number` | 支持 | — |
| [搜索银行列表](https://developers.weixin.qq.com/doc/store/shop/API/funds/bank/api_ecgetbanklist.md) | `funds.getBankList()` | `POST /shop/funds/getbanklist` | 按场景 | 支持 | — |
| [查询城市列表](https://developers.weixin.qq.com/doc/store/shop/API/funds/bank/api_ecgetcity.md) | `funds.getCity()` | `POST /shop/funds/getcity` | `province_code` | 支持 | — |
| [查询大陆银行省份列表](https://developers.weixin.qq.com/doc/store/shop/API/funds/bank/api_ecgetprovince.md) | `funds.getProvince()` | `POST /shop/funds/getprovince` | 无参数 | 支持 | — |
| [查询支行列表](https://developers.weixin.qq.com/doc/store/shop/API/funds/bank/api_ecgetsubbranch.md) | `funds.getSubBranch()` | `POST /shop/funds/getsubbranch` | `bank_code`、`city_code` | 支持 | — |
| [获取二维码](https://developers.weixin.qq.com/doc/store/shop/API/funds/qrcode/api_ecgetqrcode.md) | `funds.qrCode.get()` | `POST /shop/funds/qrcode/get` | `qrcode_ticket` | 支持 | — |
| [查询扫码状态](https://developers.weixin.qq.com/doc/store/shop/API/funds/qrcode/api_eccheckqrcode.md) | `funds.qrCode.checkScanStatus()` | `POST /shop/funds/qrcode/check` | `qrcode_ticket` | 支持 | — |
| [获取国补订单开票信息](https://developers.weixin.qq.com/doc/store/shop/API/subsidy/invoicing/api_query_invoicing_info.md) | `subsidy.queryInvoicingInfo()` | `POST /channels/ec/subsidy/query_invoicing_info` | `order_id` | 否 | — |
| [上传国补订单发票信息](https://developers.weixin.qq.com/doc/store/shop/API/subsidy/invoicing/api_upload_invoice_info.md) | `subsidy.uploadInvoiceInfo()` | `POST /channels/ec/subsidy/upload_invoice_info` | `order_id`、`invoice_no`、`invoice_date`、`invoice_media_id`、`invoice_type`、`invoice_total_amount`、`invoice_tax_amount`、`sales_enterprise_name`、`tax_payer`、`num`、`service_name`、`remark`、`invoice_goods_model` | 否 | — |
| [上传国补订单发票文件](https://developers.weixin.qq.com/doc/store/shop/API/subsidy/invoicing/api_upload_invoice_file.md) | `subsidy.uploadInvoiceFile()` | `POST /channels/ec/subsidy/upload_invoice_file` | `file_link` | 否 | — |
| [创建优惠券](https://developers.weixin.qq.com/doc/store/shop/API/coupon/api_createcoupon.md) | `coupon.create()` | `POST /channels/ec/coupon/create` | `type`、`name`、`promote_info`、`receive_info` | 支持 | — |
| [获取优惠券详情](https://developers.weixin.qq.com/doc/store/shop/API/coupon/api_getcoupon.md) | `coupon.get()` | `POST /channels/ec/coupon/get` | `coupon_id` | 支持 | — |
| [获取优惠券ID列表](https://developers.weixin.qq.com/doc/store/shop/API/coupon/api_getcouponlist.md) | `coupon.getList()` | `POST /channels/ec/coupon/get_list` | `status`、`page`、`page_size`、`page_ctx` | 支持 | — |
| [获取用户优惠券详情](https://developers.weixin.qq.com/doc/store/shop/API/coupon/api_getusercoupon.md) | `coupon.getUserCoupon()` | `POST /channels/ec/coupon/get_user_coupon` | `user_coupon_id`、`openid` | 支持 | — |
| [获取用户优惠券ID列表](https://developers.weixin.qq.com/doc/store/shop/API/coupon/api_getusercouponlist.md) | `coupon.getUserCouponList()` | `POST /channels/ec/coupon/get_user_coupon_list` | `openid`、`page`、`page_size`、`page_ctx` | 支持 | — |
| [更新优惠券内容](https://developers.weixin.qq.com/doc/store/shop/API/coupon/api_updatecoupon.md) | `coupon.update()` | `POST /channels/ec/coupon/update` | `coupon_id`、`type`、`name`、`promote_info`、`receive_info`、`valid_info` | 支持 | — |
| [更新优惠券状态](https://developers.weixin.qq.com/doc/store/shop/API/coupon/api_updatecouponstatus.md) | `coupon.updateStatus()` | `POST /channels/ec/coupon/update_status` | `coupon_id`、`status` | 支持 | — |
| [获取用户积分](https://developers.weixin.qq.com/doc/store/shop/API/vip/api_getvipuserscore.md) | `vip.user.getScore()` | `POST /channels/ec/vip/user/score/get` | `openid` | 否 | — |
| [获取用户信息](https://developers.weixin.qq.com/doc/store/shop/API/vip/api_getuserinfo.md) | `vip.user.getInfo()` | `POST /channels/ec/vip/user/info/get` | `openid` | 否 | — |
| [获取用户列表](https://developers.weixin.qq.com/doc/store/shop/API/vip/api_getuserlist.md) | `vip.user.getList()` | `POST /channels/ec/vip/user/list/get` | `page_size` | 否 | — |
| [获取用户积分流水](https://developers.weixin.qq.com/doc/store/shop/API/vip/api_getuserscoreflowrecord.md) | `vip.user.getScoreFlowRecord()` | `POST /channels/ec/vip/user/score/flowrecord/get` | `openid`、`page_num`、`page_size` | 否 | — |
| [小店获取关联小程序信息](https://developers.weixin.qq.com/doc/store/shop/API/wxamember/shop/api_v3_getwxainfo.md) | `vip.wxa.getInfo()` | `POST /channels/ec/vip/v3/wxa/info/get` | 无参数 | 支持 | — |
| [获取带货者详情信息](https://developers.weixin.qq.com/doc/store/shop/API/league/promoter/api_getpromoter.md) | `league.promoter.get()` | `POST /channels/ec/league/promoter/get` | 按场景 | 支持 | — |
| [获取带货者列表](https://developers.weixin.qq.com/doc/store/shop/API/league/promoter/api_getpromoterlist.md) | `league.promoter.getList()` | `POST /channels/ec/league/promoter/list/get` | `page_size` | 支持 | page_index |
| [获取带货者商品数据列表](https://developers.weixin.qq.com/doc/store/shop/API/league/promoter/api_gettalentproductdata.md) | `league.talent.getProductDataList()` | `POST /channels/ec/league/talent/getproductdatalist` | `get_data_type`、`page_index`、`page_size`、`talent_appid` | 支持 | page_index |
| [编辑带货者](https://developers.weixin.qq.com/doc/store/shop/API/league/promoter/api_updatetalent.md) | `league.talent.update()` | `POST /channels/ec/league/talent/update` | `talent_appid`、`upd_talent_type` | 支持 | — |
| [批量新增联盟商品](https://developers.weixin.qq.com/doc/store/shop/API/league/item/api_batchadditem.md) | `league.item.batchAdd()` | `POST /channels/ec/league/item/batchadd` | `type`、`list` | 支持 | — |
| [获取联盟推广计划详情](https://developers.weixin.qq.com/doc/store/shop/API/league/item/api_getitem.md) | `league.item.getPromotionPlan()` | `POST /channels/ec/league/item/get` | `type`、`product_id` | 支持 | — |
| [批量新增联盟机构推广](https://developers.weixin.qq.com/doc/store/shop/API/league/item/api_batchaddheadsupplieritem.md) | `league.item.batchAddHeadSupplier()` | `POST /channels/ec/league/item/headsupplier/batchadd` | `headsupplier_appid`、`list` | 支持 | — |
| [获取联盟商品列表](https://developers.weixin.qq.com/doc/store/shop/API/league/item/api_getitemlist.md) | `league.item.getList()` | `POST /channels/ec/league/item/list/get` | `page_size` | 支持 | page_index |
| [更新联盟推广计划信息](https://developers.weixin.qq.com/doc/store/shop/API/league/item/api_upditem.md) | `league.item.updatePromotionPlan()` | `POST /channels/ec/league/item/upd` | `type`、`product_id`、`promotion_plan_id`、`operate_type` | 支持 | — |
| [获取商品推广计划列表](https://developers.weixin.qq.com/doc/store/shop/API/league/item/api_listspupromotionplans.md) | `league.promotion.getPlanList()` | `POST /channels/ec/league/promotion/plan/list` | `product_id`、`page_index`、`page_size` | 支持 | page_index |
| [获取商品推广带货者列表](https://developers.weixin.qq.com/doc/store/shop/API/league/item/api_listspupromotiontalents.md) | `league.promotion.getTalentList()` | `POST /channels/ec/league/promotion/talent/list` | `product_id`、`page_index`、`page_size`、`promotion_plan_id` | 支持 | page_index |

## B08

**经营分析** · `shop` · 26 条

| 接口 | 方法 | HTTP 请求 | 顶层必填字段 | 代调用 | 分页 |
| --- | --- | --- | --- | --- | --- |
| [成交分析](https://developers.weixin.qq.com/doc/store/shop/API/compass/v2/api_transaction-analysis-v2.md) | `compass.shop.getTransactionAnalysis()` | `POST /channels/ec/compass/shop/transaction/analysis` | 按场景 | 支持 | — |
| [获取店铺人群数据](https://developers.weixin.qq.com/doc/store/shop/API/compass/v2/api_sale-profile-v2.md) | `compass.shop.getProfile()` | `POST /channels/ec/compass/shop/sale/profile` | 按场景 | 支持 | — |
| [获取电商数据概览](https://developers.weixin.qq.com/doc/store/shop/API/compass/v1/api_getshopoverall.md) | `compass.shop.getOverall()` | `POST /channels/ec/compass/shop/overall/get` | `ds` | 支持 | — |
| [获取店铺人群数据](https://developers.weixin.qq.com/doc/store/shop/API/compass/v1/api_getshopsaleprofiledata.md) | `compass.shop.getProfileData()` | `POST /channels/ec/compass/shop/sale/profile/data/get` | `ds`、`type` | 支持 | — |
| [直播分析](https://developers.weixin.qq.com/doc/store/shop/API/compass/v2/api_live-analysis-v2.md) | `compass.live.getAnalysisV2()` | `POST /channels/ec/compass/shop/live/analysis/get_v2` | 按场景 | 支持 | — |
| [直播明细](https://developers.weixin.qq.com/doc/store/shop/API/compass/v2/api_live-detail-v2.md) | `compass.live.getDetail()` | `POST /channels/ec/compass/shop/live/detail` | 按场景 | 支持 | — |
| [直播洞察](https://developers.weixin.qq.com/doc/store/shop/API/compass/v2/api_live-insight-v2.md) | `compass.live.getInsight()` | `POST /channels/ec/compass/shop/live/insight` | `cat_id`、`sale_type` | 支持 | — |
| [获取店铺开播列表](https://developers.weixin.qq.com/doc/store/shop/API/compass/v1/api_getshoplivelist.md) | `compass.live.getList()` | `POST /channels/ec/compass/shop/live/list/get` | `ds`、`finder_id` | 支持 | — |
| [洞察类目列表](https://developers.weixin.qq.com/doc/store/shop/API/compass/v2/api_insight-category-v2.md) | `compass.market.getInsightCategoryList()` | `POST /channels/ec/compass/shop/market/insight/category/list` | 无参数 | 支持 | — |
| [商家推荐](https://developers.weixin.qq.com/doc/store/shop/API/compass/v2/api_merchant-recommend-v2.md) | `compass.market.recommendMerchant()` | `POST /channels/ec/compass/shop/market/merchant/recommend` | `cat_id`、`rank_type` | 支持 | — |
| [商品推荐](https://developers.weixin.qq.com/doc/store/shop/API/compass/v2/api_product-recommend-v2.md) | `compass.market.recommendProduct()` | `POST /channels/ec/compass/shop/market/product/recommend` | `cat_id`、`rank_type` | 支持 | — |
| [搜索词](https://developers.weixin.qq.com/doc/store/shop/API/compass/v2/api_search-word-v2.md) | `compass.market.getSearchWord()` | `POST /channels/ec/compass/shop/market/search/word` | `cat_id`、`rank_type` | 支持 | — |
| [商品分析](https://developers.weixin.qq.com/doc/store/shop/API/compass/v2/api_product-analysis-v2.md) | `compass.product.getAnalysis()` | `POST /channels/ec/compass/shop/product/analysis` | 按场景 | 支持 | — |
| [小店与卡包推荐数据](https://developers.weixin.qq.com/doc/store/shop/API/compass/v2/api_product-card-recommend-v2.md) | `compass.product.recommendCard()` | `POST /channels/ec/compass/shop/product/card/recommend` | 按场景 | 支持 | — |
| [商品卡搜索](https://developers.weixin.qq.com/doc/store/shop/API/compass/v2/api_product-card-search-v2.md) | `compass.product.searchCard()` | `POST /channels/ec/compass/shop/product/card/search` | 按场景 | 支持 | — |
| [商品详情](https://developers.weixin.qq.com/doc/store/shop/API/compass/v2/api_product-detail-v2.md) | `compass.product.getDetail()` | `POST /channels/ec/compass/shop/product/detail` | `product_id` | 支持 | — |
| [获取商品详细信息](https://developers.weixin.qq.com/doc/store/shop/API/compass/v1/api_getshopproductdata.md) | `compass.product.getData()` | `POST /channels/ec/compass/shop/product/data/get` | `ds`、`product_id` | 支持 | — |
| [获取商品列表](https://developers.weixin.qq.com/doc/store/shop/API/compass/v1/api_getshopproductlist.md) | `compass.product.getList()` | `POST /channels/ec/compass/shop/product/list/get` | `ds` | 支持 | — |
| [短视频分析](https://developers.weixin.qq.com/doc/store/shop/API/compass/v2/api_video-analysis-v2.md) | `compass.video.getAnalysis()` | `POST /channels/ec/compass/shop/video/analysis` | 按场景 | 支持 | — |
| [短视频明细](https://developers.weixin.qq.com/doc/store/shop/API/compass/v2/api_video-detail-v2.md) | `compass.video.getDetail()` | `POST /channels/ec/compass/shop/video/detail` | 按场景 | 支持 | — |
| [短视频洞察](https://developers.weixin.qq.com/doc/store/shop/API/compass/v2/api_video-insight-v2.md) | `compass.video.getInsight()` | `POST /channels/ec/compass/shop/video/insight` | `cat_id`、`sale_type` | 支持 | — |
| [获取授权视频号列表](https://developers.weixin.qq.com/doc/store/shop/API/compass/v1/api_getshopfinderauthorizationlist.md) | `compass.finder.getAuthorizationList()` | `POST /channels/ec/compass/shop/finder/authorization/list/get` | 无参数 | 支持 | — |
| [获取带货达人列表](https://developers.weixin.qq.com/doc/store/shop/API/compass/v1/api_getshopfinderlist.md) | `compass.finder.getList()` | `POST /channels/ec/compass/shop/finder/list/get` | `ds` | 支持 | — |
| [获取带货数据概览](https://developers.weixin.qq.com/doc/store/shop/API/compass/v1/api_getshopfinderoverall.md) | `compass.finder.getOverall()` | `POST /channels/ec/compass/shop/finder/overall/get` | `ds` | 支持 | — |
| [获取带货达人商品列表](https://developers.weixin.qq.com/doc/store/shop/API/compass/v1/api_getshopfinderproductlist.md) | `compass.finder.getProductList()` | `POST /channels/ec/compass/shop/finder/product/list/get` | `ds` | 支持 | — |
| [获取带货达人详情](https://developers.weixin.qq.com/doc/store/shop/API/compass/v1/api_getshopfinderproductoverall.md) | `compass.finder.getProductOverall()` | `POST /channels/ec/compass/shop/finder/product/overall/get` | `ds` | 支持 | — |

## B09

**供货商** · `supplier` · 71 条

| 接口 | 方法 | HTTP 请求 | 顶层必填字段 | 代调用 | 分页 |
| --- | --- | --- | --- | --- | --- |
| [获取接口调用凭据](https://developers.weixin.qq.com/doc/store/supplier/api/basics/api_getaccesstoken.md) | `auth.fetchToken()` | `GET /cgi-bin/token` | 无参数 | 否 | — |
| [查询API调用额度](https://developers.weixin.qq.com/doc/store/supplier/api/basics/api_getapiquota.md) | `openApi.getQuota()` | `POST /cgi-bin/openapi/quota/get` | `cgi_path` | 支持 | — |
| [重置API调用次数](https://developers.weixin.qq.com/doc/store/supplier/api/basics/api_clearquota.md) | `openApi.clearQuota()` | `POST /cgi-bin/clear_quota` | 无参数 | 支持 | — |
| [使用AppSecret重置API调用次数](https://developers.weixin.qq.com/doc/store/supplier/api/basics/api_clearquotabyappsecret.md) | `openApi.clearQuotaV2()` | `POST /cgi-bin/clear_quota/v2` | 无参数 | 否 | — |
| [重置指定API调用次数](https://developers.weixin.qq.com/doc/store/supplier/api/basics/api_clearapiquota.md) | `openApi.clearApiQuota()` | `POST /cgi-bin/openapi/quota/clear` | `cgi_path` | 支持 | — |
| [获取微信API服务器IP](https://developers.weixin.qq.com/doc/store/supplier/api/basics/api_getapidomainip.md) | `network.getApiDomainIp()` | `GET /cgi-bin/get_api_domain_ip` | 无参数 | 支持 | — |
| [获取微信推送服务器IP](https://developers.weixin.qq.com/doc/store/supplier/api/basics/api_getcallbackip.md) | `network.getCallbackIp()` | `GET /cgi-bin/getcallbackip` | 无参数 | 支持 | — |
| [网络通信检测](https://developers.weixin.qq.com/doc/store/supplier/api/basics/api_callbackcheck.md) | `network.check()` | `POST /cgi-bin/callback/check` | `action`、`check_operator` | 支持 | — |
| [获取供货商基础信息](https://developers.weixin.qq.com/doc/store/supplier/api/account/api_get_supplier_base_info.md) | `supplier.getInfo()` | `POST /channels/ec/supplier/base/get_supplier_base_info` | 无参数 | 支持 | — |
| [获取关联的商家列表](https://developers.weixin.qq.com/doc/store/supplier/api/dropship/dropship-relation/api_get_ec_list.md) | `supplier.relation.getEcList()` | `POST /channels/ec/supplier/relation/get_ec_list` | `offset`、`limit` | 支持 | — |
| [同意商家关联申请](https://developers.weixin.qq.com/doc/store/supplier/api/dropship/dropship-relation/api_accept_invitation.md) | `supplier.relation.acceptInvitation()` | `POST /channels/ec/supplier/relation/accept_invitation` | `ec_appid` | 支持 | — |
| [拒绝商家关联申请](https://developers.weixin.qq.com/doc/store/supplier/api/dropship/dropship-relation/api_reject_invitation.md) | `supplier.relation.rejectInvitation()` | `POST /channels/ec/supplier/relation/reject_invitation` | `ec_appid` | 支持 | — |
| [获取代发单列表](https://developers.weixin.qq.com/doc/store/supplier/api/dropship/dropship-order/api_dropship_list.md) | `supplier.dropship.getList()` | `POST /channels/ec/order/dropship/supplier/list` | 按场景 | 支持 | — |
| [查询代发单详情](https://developers.weixin.qq.com/doc/store/supplier/api/dropship/dropship-order/api_dropship_get.md) | `supplier.dropship.get()` | `POST /channels/ec/order/dropship/supplier/get` | `ds_order_id` | 支持 | — |
| [搜索代发单](https://developers.weixin.qq.com/doc/store/supplier/api/dropship/dropship-order/api_dropship_search.md) | `supplier.dropship.search()` | `POST /channels/ec/order/dropship/supplier/search` | `search_condition`、`page_info` | 支持 | — |
| [获取供货单列表](https://developers.weixin.qq.com/doc/store/supplier/api/supply/supply-order/api_supplyorder_list.md) | `supplier.supplyOrder.getList()` | `POST /channels/ec/order/supplyorder/supplier/list` | 按场景 | 支持 | — |
| [查询供货单详情](https://developers.weixin.qq.com/doc/store/supplier/api/supply/supply-order/api_supplyorder_get.md) | `supplier.supplyOrder.get()` | `POST /channels/ec/order/supplyorder/supplier/get` | `supply_order_id` | 支持 | — |
| [搜索供货单](https://developers.weixin.qq.com/doc/store/supplier/api/supply/supply-order/api_supplyorder_search.md) | `supplier.supplyOrder.search()` | `POST /channels/ec/order/supplyorder/supplier/search` | `search_condition`、`page_info` | 支持 | — |
| [获取所有类目](https://developers.weixin.qq.com/doc/store/supplier/api/supply/supply-category/api_getallcategory.md) | `category.getAll()` | `POST /shop/ec/category/all` | 无参数 | 支持 | — |
| [获取类目信息](https://developers.weixin.qq.com/doc/store/supplier/api/supply/supply-category/api_getcategorydetail.md) | `category.getDetail()` | `POST /shop/ec/category/detail` | `cat_id` | 支持 | — |
| [撤销类目审核](https://developers.weixin.qq.com/doc/store/supplier/api/supply/supply-category/api_cancelauditcategory.md) | `category.cancelAudit()` | `POST /shop/ec/category/audit/cancel` | `audit_id` | 支持 | — |
| [获取店铺的类目权限列表](https://developers.weixin.qq.com/doc/store/supplier/api/supply/supply-category/api_getcategoryrelationlist.md) | `category.getCategoryRelationList()` | `POST /shop/ec/category/get_category_relation_list` | `is_filter_status` | 支持 | — |
| [获取店铺的类目权限详情](https://developers.weixin.qq.com/doc/store/supplier/api/supply/supply-category/api_getcategoryrelationdetail.md) | `category.getCategoryRelationDetail()` | `POST /shop/ec/category/get_category_relation_detail` | `category_id` | 支持 | — |
| [获取店铺的类目审核单列表](https://developers.weixin.qq.com/doc/store/supplier/api/supply/supply-category/api_getbizcatflowlist.md) | `category.getBizCatFlowList()` | `POST /shop/ec/category/getbizcatflowlist` | `is_filter_status`、`offset`、`limit` | 支持 | — |
| [获取店铺的类目审核单详情](https://developers.weixin.qq.com/doc/store/supplier/api/supply/supply-category/api_getbizcatflowdetail.md) | `category.getBizCatFlowDetail()` | `POST /shop/ec/category/getbizcatflowdetail` | `audit_id` | 支持 | — |
| [获取类目下商品发布规则](https://developers.weixin.qq.com/doc/store/supplier/api/supply/supply-product/api_getcategoryproductrule.md) | `category.getCategoryProductRule()` | `POST /shop/ec/category/getcategoryproductrule` | `cat_id`、`release_mode` | 支持 | — |
| [申请类目](https://developers.weixin.qq.com/doc/store/supplier/api/supply/supply-category/api_addcategory.md) | `category.add()` | `POST /channels/ec/category/add` | `category_info` | 支持 | — |
| [添加货品](https://developers.weixin.qq.com/doc/store/supplier/api/supply/supply-product/api_addsupplyproduct.md) | `supplier.product.add()` | `POST /channels/ec/supplier/product/add` | `title`、`head_imgs`、`cats`、`skus` | 支持 | — |
| [更新货品](https://developers.weixin.qq.com/doc/store/supplier/api/supply/supply-product/api_updatesupplyproduct.md) | `supplier.product.update()` | `POST /channels/ec/supplier/product/update` | `product_id`、`title`、`head_imgs`、`cats`、`skus` | 支持 | — |
| [获取货品详情](https://developers.weixin.qq.com/doc/store/supplier/api/supply/supply-product/api_getsupplyproduct.md) | `supplier.product.get()` | `POST /channels/ec/supplier/product/get` | `product_id` | 支持 | — |
| [获取货品列表](https://developers.weixin.qq.com/doc/store/supplier/api/supply/supply-product/api_getsupplyproductlist.md) | `supplier.product.getList()` | `POST /channels/ec/supplier/product/list/get` | `page_size` | 支持 | next_key |
| [删除货品](https://developers.weixin.qq.com/doc/store/supplier/api/supply/supply-product/api_deletesupplyproduct.md) | `supplier.product.delete()` | `POST /channels/ec/supplier/product/delete` | `product_id` | 支持 | — |
| [上架货品](https://developers.weixin.qq.com/doc/store/supplier/api/supply/supply-product/api_listingsupplyproduct.md) | `supplier.product.listing()` | `POST /channels/ec/supplier/product/listing` | `product_id` | 支持 | — |
| [下架货品](https://developers.weixin.qq.com/doc/store/supplier/api/supply/supply-product/api_delistingsupplyproduct.md) | `supplier.product.delisting()` | `POST /channels/ec/supplier/product/delisting` | `product_id` | 支持 | — |
| [撤回货品审核](https://developers.weixin.qq.com/doc/store/supplier/api/supply/supply-product/api_cancelauditsupplyproduct.md) | `supplier.product.cancelAudit()` | `POST /channels/ec/supplier/product/audit/cancel` | `product_id` | 支持 | — |
| [免审更新货品](https://developers.weixin.qq.com/doc/store/supplier/api/supply/supply-product/api_updatesupplyproductauditfree.md) | `supplier.product.auditFree()` | `POST /channels/ec/supplier/product/auditfree` | `product_id`、`skus` | 支持 | — |
| [类目推荐](https://developers.weixin.qq.com/doc/store/supplier/api/supply/supply-product/api_product_classify.md) | `product.classifyCategory()` | `POST /channels/ec/product/category/classify` | `req_type`、`head_imgs` | 支持 | — |
| [商品属性映射及推荐](https://developers.weixin.qq.com/doc/store/supplier/api/supply/supply-product/api_externalproductmappingnew.md) | `product.mapExternalProductNew()` | `POST /channels/ec/product/externalproductmappingnew` | `cat_id`、`head_imgs`、`title` | 支持 | — |
| [批量获取库存信息](https://developers.weixin.qq.com/doc/store/supplier/api/supply/supply-product-stock/api_batchgetstock.md) | `product.stock.batchGet()` | `POST /channels/ec/product/stock/batchget` | `product_id` | 支持 | — |
| [获取库存](https://developers.weixin.qq.com/doc/store/supplier/api/supply/supply-product-stock/api_getstock.md) | `product.stock.get()` | `POST /channels/ec/product/stock/get` | `product_id`、`sku_id` | 支持 | — |
| [获取库存流水](https://developers.weixin.qq.com/doc/store/supplier/api/supply/supply-product-stock/api_getstockflow.md) | `product.stock.getFlow()` | `POST /channels/ec/product/stock/getflow` | `product_id`、`sku_id`、`stock_type`、`begin_time`、`end_time`、`page_size` | 支持 | — |
| [快速更新库存](https://developers.weixin.qq.com/doc/store/supplier/api/supply/supply-product-stock/api_updatestock.md) | `product.stock.update()` | `POST /channels/ec/product/stock/update` | `product_id`、`sku_id`、`diff_type`、`num` | 支持 | — |
| [增加运费模版](https://developers.weixin.qq.com/doc/store/supplier/api/supply/freight-template/api_addfreighttemplate.md) | `merchant.addFreightTemplate()` | `POST /channels/ec/merchant/addfreighttemplate` | `freight_template` | 支持 | — |
| [查询运费模版](https://developers.weixin.qq.com/doc/store/supplier/api/supply/freight-template/api_getfreighttemplatedetail.md) | `merchant.getFreightTemplateDetail()` | `POST /channels/ec/merchant/getfreighttemplatedetail` | `template_id` | 支持 | — |
| [获取运费模板列表](https://developers.weixin.qq.com/doc/store/supplier/api/supply/freight-template/api_getfreighttemplatelist.md) | `merchant.getFreightTemplateList()` | `POST /channels/ec/merchant/getfreighttemplatelist` | `offset`、`limit` | 支持 | — |
| [更新运费模版](https://developers.weixin.qq.com/doc/store/supplier/api/supply/freight-template/api_updatefreighttemplate.md) | `merchant.updateFreightTemplate()` | `POST /channels/ec/merchant/updatefreighttemplate` | `freight_template` | 支持 | — |
| [添加地址](https://developers.weixin.qq.com/doc/store/supplier/api/delivery/address/api_addaddress.md) | `merchant.address.add()` | `POST /channels/ec/merchant/address/add` | `address_detail` | 支持 | — |
| [获取地址列表](https://developers.weixin.qq.com/doc/store/supplier/api/delivery/address/api_getaddresslist.md) | `merchant.address.getList()` | `POST /channels/ec/merchant/address/list` | `offset`、`limit` | 支持 | — |
| [获取地址详情](https://developers.weixin.qq.com/doc/store/supplier/api/delivery/address/api_getaddress.md) | `merchant.address.get()` | `POST /channels/ec/merchant/address/get` | `address_id` | 支持 | — |
| [更新地址](https://developers.weixin.qq.com/doc/store/supplier/api/delivery/address/api_updateaddress.md) | `merchant.address.update()` | `POST /channels/ec/merchant/address/update` | `address_detail` | 支持 | — |
| [删除地址](https://developers.weixin.qq.com/doc/store/supplier/api/delivery/address/api_deleteaddress.md) | `merchant.address.delete()` | `POST /channels/ec/merchant/address/delete` | `address_id` | 支持 | — |
| [获取面单标准模板](https://developers.weixin.qq.com/doc/store/supplier/api/delivery/electronic/api_ewaybill_get_template_config.md) | `logistics.ewaybill.template.getConfig()` | `POST /channels/ec/logistics/ewaybill/biz/template/config` | 无参数 | 支持 | — |
| [新增面单模板](https://developers.weixin.qq.com/doc/store/supplier/api/delivery/electronic/api_ewaybill_createtemplate.md) | `logistics.ewaybill.template.create()` | `POST /channels/ec/logistics/ewaybill/biz/template/create` | `delivery_id`、`info` | 支持 | — |
| [删除面单模版](https://developers.weixin.qq.com/doc/store/supplier/api/delivery/electronic/api_ewaybill_deltemplate.md) | `logistics.ewaybill.template.delete()` | `POST /channels/ec/logistics/ewaybill/biz/template/delete` | `delivery_id`、`template_id` | 支持 | — |
| [更新面单模版](https://developers.weixin.qq.com/doc/store/supplier/api/delivery/electronic/api_ewaybill_updatetemplate.md) | `logistics.ewaybill.template.update()` | `POST /channels/ec/logistics/ewaybill/biz/template/update` | `delivery_id`、`info` | 支持 | — |
| [获取面单模板信息](https://developers.weixin.qq.com/doc/store/supplier/api/delivery/electronic/api_ewaybill_gettemplate.md) | `logistics.ewaybill.template.get()` | `POST /channels/ec/logistics/ewaybill/biz/template/get` | 按场景 | 支持 | — |
| [根据模板ID获取面单模板信息](https://developers.weixin.qq.com/doc/store/supplier/api/delivery/electronic/api_ewaybill_gettemplatebyid.md) | `logistics.ewaybill.template.getById()` | `POST /channels/ec/logistics/ewaybill/biz/template/getbyid` | `delivery_id`、`template_id` | 支持 | — |
| [查询开通的电子面单网点/账号信息](https://developers.weixin.qq.com/doc/store/supplier/api/delivery/electronic/api_ewaybill_getacct.md) | `logistics.ewaybill.getAccount()` | `POST /channels/ec/logistics/ewaybill/biz/account/get` | `need_balance`、`limit` | 支持 | — |
| [查询开通的快递公司列表](https://developers.weixin.qq.com/doc/store/supplier/api/delivery/electronic/api_ewaybill_getdeliverylist.md) | `logistics.ewaybill.getDelivery()` | `POST /channels/ec/logistics/ewaybill/biz/delivery/get` | 按场景 | 支持 | — |
| [电子面单预取号](https://developers.weixin.qq.com/doc/store/supplier/api/delivery/electronic/api_ewaybill_precreateorder.md) | `logistics.ewaybill.preCreateOrder()` | `POST /channels/ec/logistics/ewaybill/biz/order/precreate` | `delivery_id`、`ewaybill_acct_id`、`sender`、`ec_order_list`、`shop_id` | 支持 | — |
| [电子面单取号](https://developers.weixin.qq.com/doc/store/supplier/api/delivery/electronic/api_ewaybill_createorder.md) | `logistics.ewaybill.createOrder()` | `POST /channels/ec/logistics/ewaybill/biz/order/create` | `ewaybill_order_id`、`delivery_id`、`ewaybill_acct_id`、`sender`、`ec_order_list`、`shop_id` | 支持 | — |
| [电子面单子件追加](https://developers.weixin.qq.com/doc/store/supplier/api/delivery/electronic/api_ewaybill_addsuborder.md) | `logistics.ewaybill.addSubOrder()` | `POST /channels/ec/logistics/ewaybill/biz/order/addsuborder` | `ewaybill_order_id`、`waybill_id`、`delivery_id`、`add_package_quantity` | 支持 | — |
| [电子面单取消下单](https://developers.weixin.qq.com/doc/store/supplier/api/delivery/electronic/api_ewaybill_cancelorder.md) | `logistics.ewaybill.cancelOrder()` | `POST /channels/ec/logistics/ewaybill/biz/order/cancel` | `ewaybill_order_id`、`delivery_id`、`waybill_id` | 支持 | — |
| [查询面单详情](https://developers.weixin.qq.com/doc/store/supplier/api/delivery/electronic/api_ewaybill_getorder.md) | `logistics.ewaybill.getOrder()` | `POST /channels/ec/logistics/ewaybill/biz/order/get` | `ewaybill_order_id` | 支持 | — |
| [获取打印报文](https://developers.weixin.qq.com/doc/store/supplier/api/delivery/electronic/api_get_print_content_supplier.md) | `logistics.ewaybill.getPrintInfo()` | `POST /channels/ec/logistics/ewaybill/biz/order/getprintinfo` | `ewaybill_order_id`、`template_id` | 支持 | — |
| [打印成功通知](https://developers.weixin.qq.com/doc/store/supplier/api/delivery/electronic/api_ewaybill_printorder.md) | `logistics.ewaybill.printOrder()` | `POST /channels/ec/logistics/ewaybill/biz/order/print` | `ewaybill_order_id`、`delivery_id`、`waybill_id`、`re_print` | 支持 | — |
| [批量打印通知](https://developers.weixin.qq.com/doc/store/supplier/api/delivery/electronic/api_ewaybill_batchprintorder.md) | `logistics.ewaybill.batchPrintOrder()` | `POST /channels/ec/logistics/ewaybill/biz/order/batchprint` | `req_list` | 支持 | — |
| [查询电子面单「委托打单」委托关系](https://developers.weixin.qq.com/doc/store/supplier/api/delivery/electronic/api_supplierdelegation_getmydelegations.md) | `logistics.ewaybill.getMyDelegations()` | `POST /channels/ec/logistics/ewaybill/supplier_delegation/get_my_delegations` | `role` | 否 | — |
| [获取快递公司列表](https://developers.weixin.qq.com/doc/store/supplier/api/delivery/electronic/api_getdeliverycompanylistnew.md) | `order.delivery.getDeliveryCompanyList()` | `POST /channels/ec/order/deliverycompanylist/new/get` | `ewaybill_only` | 支持 | — |
| [代发单与供货单发货](https://developers.weixin.qq.com/doc/store/supplier/api/delivery/shipping/api_delivery_send.md) | `supplier.dropship.sendDelivery()` | `POST /channels/ec/order/dropship/supplier/delivery/send` | `delivery_list` | 支持 | — |
| [修改代发单与供货单物流](https://developers.weixin.qq.com/doc/store/supplier/api/delivery/shipping/api_delivery_update.md) | `supplier.dropship.updateDelivery()` | `POST /channels/ec/order/dropship/supplier/delivery/update` | `change_infos` | 支持 | — |

## B10

**关联小程序** · `wxa` · 6 条

| 接口 | 方法 | HTTP 请求 | 顶层必填字段 | 代调用 | 分页 |
| --- | --- | --- | --- | --- | --- |
| [新增小程序会员信息](https://developers.weixin.qq.com/doc/store/shop/API/wxamember/wxa/api_v3_wxa_adduserinfo.md) | `wxa.vip.user.addInfo()` | `POST /wxa/vip/user/info/add` | `session_id`、`wxa_openid`、`info` | 支持 | — |
| [更新小程序会员信息](https://developers.weixin.qq.com/doc/store/shop/API/wxamember/wxa/api_v3_wxa_updateuserinfo.md) | `wxa.vip.user.updateInfo()` | `POST /wxa/vip/user/info/update` | `wxa_openid`、`info` | 支持 | — |
| [获取小程序会员信息](https://developers.weixin.qq.com/doc/store/shop/API/wxamember/wxa/api_v3_wxa_getuserinfo.md) | `wxa.vip.user.getInfo()` | `POST /wxa/vip/user/info/get` | `wxa_openid` | 支持 | — |
| [获取小程序会员列表](https://developers.weixin.qq.com/doc/store/shop/API/wxamember/wxa/api_v3_wxa_getuserlist.md) | `wxa.vip.user.getList()` | `POST /wxa/vip/user/list/get` | `offset`、`limit` | 支持 | — |
| [删除小程序会员信息](https://developers.weixin.qq.com/doc/store/shop/API/wxamember/wxa/api_v3_wxa_deluserinfo.md) | `wxa.vip.user.deleteInfo()` | `POST /wxa/vip/user/info/delete` | `wxa_openid` | 支持 | — |
| [获取小程序已关联小店列表](https://developers.weixin.qq.com/doc/store/shop/API/wxamember/wxa/api_v3_wxa_getshoplist.md) | `wxa.vip.shop.getList()` | `POST /wxa/vip/shop/list/get` | 无参数 | 支持 | — |

## B11

**带货助手** · `talent` · 12 条

| 接口 | 方法 | HTTP 请求 | 顶层必填字段 | 代调用 | 分页 |
| --- | --- | --- | --- | --- | --- |
| [获取接口调用凭据](https://developers.weixin.qq.com/doc/store/talent/openapi/basics/api_getaccesstoken.md) | `auth.fetchToken()` | `GET /cgi-bin/token` | 无参数 | 否 | — |
| [查询API调用额度](https://developers.weixin.qq.com/doc/store/talent/openapi/basics/api_getapiquota.md) | `openApi.getQuota()` | `POST /cgi-bin/openapi/quota/get` | `cgi_path` | 支持 | — |
| [重置API调用次数](https://developers.weixin.qq.com/doc/store/talent/openapi/basics/api_clearquota.md) | `openApi.clearQuota()` | `POST /cgi-bin/clear_quota` | 无参数 | 支持 | — |
| [使用AppSecret重置API调用次数](https://developers.weixin.qq.com/doc/store/talent/openapi/basics/api_clearquotabyappsecret.md) | `openApi.clearQuotaV2()` | `POST /cgi-bin/clear_quota/v2` | 无参数 | 否 | — |
| [重置指定API调用次数](https://developers.weixin.qq.com/doc/store/talent/openapi/basics/api_clearapiquota.md) | `openApi.clearApiQuota()` | `POST /cgi-bin/openapi/quota/clear` | `cgi_path` | 支持 | — |
| [获取微信API服务器IP](https://developers.weixin.qq.com/doc/store/talent/openapi/basics/api_getapidomainip.md) | `network.getApiDomainIp()` | `GET /cgi-bin/get_api_domain_ip` | 无参数 | 支持 | — |
| [获取微信推送服务器IP](https://developers.weixin.qq.com/doc/store/talent/openapi/basics/api_getcallbackip.md) | `network.getCallbackIp()` | `GET /cgi-bin/getcallbackip` | 无参数 | 支持 | — |
| [网络通信检测](https://developers.weixin.qq.com/doc/store/talent/openapi/basics/api_callbackcheck.md) | `network.check()` | `POST /cgi-bin/callback/check` | `action`、`check_operator` | 支持 | — |
| [获取佣金单列表](https://developers.weixin.qq.com/doc/store/talent/openapi/order/api_get_order_list.md) | `commission.getOrderList()` | `POST /channels/ec/talent/get_order_list` | `page_size` | 支持 | next_key |
| [获取佣金单详情](https://developers.weixin.qq.com/doc/store/talent/openapi/order/api_get_order_detail.md) | `commission.getOrderDetail()` | `POST /channels/ec/talent/get_order_detail` | `order_id`、`sku_id` | 支持 | — |
| [获取达人橱窗商品列表](https://developers.weixin.qq.com/doc/store/talent/openapi/window/api_get_product_list.md) | `window.getProductList()` | `POST /channels/ec/talent/window/product/list/get` | `page_size` | 支持 | last_buffer |
| [获取达人橱窗商品详情](https://developers.weixin.qq.com/doc/store/talent/openapi/window/api_get_product_detail.md) | `window.getProduct()` | `POST /channels/ec/talent/window/product/get` | `product_id` | 支持 | — |

## B12

**联盟带货** · `league` · 86 条

| 接口 | 方法 | HTTP 请求 | 顶层必填字段 | 代调用 | 分页 |
| --- | --- | --- | --- | --- | --- |
| [获取接口调用凭据](https://developers.weixin.qq.com/doc/store/leagueheadsupplier/api/basic/api_getaccesstoken.md) | `auth.fetchToken()` | `GET /cgi-bin/token` | 无参数 | 否 | — |
| [获取稳定版接口调用凭据](https://developers.weixin.qq.com/doc/store/leagueheadsupplier/api/basic/api_getstableaccesstoken.md) | `auth.fetchStableToken()` | `POST /cgi-bin/stable_token` | 按场景 | 否 | — |
| [查询API调用额度](https://developers.weixin.qq.com/doc/store/leagueheadsupplier/api/basic/api_getapiquota.md) | `openApi.getQuota()` | `POST /cgi-bin/openapi/quota/get` | `cgi_path` | 支持 | — |
| [重置API调用次数](https://developers.weixin.qq.com/doc/store/leagueheadsupplier/api/basic/api_clearquota.md) | `openApi.clearQuota()` | `POST /cgi-bin/clear_quota` | 无参数 | 支持 | — |
| [使用AppSecret重置API调用次数](https://developers.weixin.qq.com/doc/store/leagueheadsupplier/api/basic/api_clearquotabyappsecret.md) | `openApi.clearQuotaV2()` | `POST /cgi-bin/clear_quota/v2` | 无参数 | 否 | — |
| [重置指定API调用次数](https://developers.weixin.qq.com/doc/store/leagueheadsupplier/api/basic/api_clearapiquota.md) | `openApi.clearApiQuota()` | `POST /cgi-bin/openapi/quota/clear` | `cgi_path` | 支持 | — |
| [获取微信API服务器IP](https://developers.weixin.qq.com/doc/store/leagueheadsupplier/api/basic/api_getapidomainip.md) | `network.getApiDomainIp()` | `GET /cgi-bin/get_api_domain_ip` | 无参数 | 支持 | — |
| [获取微信推送服务器IP](https://developers.weixin.qq.com/doc/store/leagueheadsupplier/api/basic/api_getcallbackip.md) | `network.getCallbackIp()` | `GET /cgi-bin/getcallbackip` | 无参数 | 支持 | — |
| [网络通信检测](https://developers.weixin.qq.com/doc/store/leagueheadsupplier/api/basic/api_callbackcheck.md) | `network.check()` | `POST /cgi-bin/callback/check` | `action`、`check_operator` | 支持 | — |
| [获取合作小店详情](https://developers.weixin.qq.com/doc/store/leagueheadsupplier/api/headsupplier/api_getshop.md) | `headSupplier.shop.get()` | `POST /channels/ec/league/headsupplier/shop/get` | `appid` | 否 | — |
| [获取合作小店列表](https://developers.weixin.qq.com/doc/store/leagueheadsupplier/api/headsupplier/api_getshoplist.md) | `headSupplier.shop.getList()` | `POST /channels/ec/league/headsupplier/shop/list/get` | `page_size` | 否 | next_key |
| [获取店铺自定义的推广锁客时效](https://developers.weixin.qq.com/doc/store/leagueheadsupplier/api/headsupplier/api_getshoplocktime.md) | `headSupplier.shop.getLockTime()` | `POST /channels/ec/league/headsupplier/lockcustomertime/getlocktime` | `shop_appid` | 否 | — |
| [更新机构合作关系](https://developers.weixin.qq.com/doc/store/leagueheadsupplier/api/headsupplier/api_update_hs_relation.md) | `headSupplier.shop.updateRelation()` | `POST /channels/ec/league/headsupplier/headsupplierrelation/update` | `object_type` | 否 | — |
| [获取商品基础详情](https://developers.weixin.qq.com/doc/store/leagueheadsupplier/api/shop/api_getproductdetail.md) | `headSupplier.product.getDetail()` | `POST /channels/ec/league/headsupplier/productdetail/get` | `shop_appid`、`product_id` | 否 | — |
| [获取订阅的商品列表](https://developers.weixin.qq.com/doc/store/leagueheadsupplier/api/shop/api_getsubscribeproduct.md) | `headSupplier.product.getSubscribe()` | `POST /channels/ec/league/headsupplier/subscription/getsubscribe` | `page_size` | 否 | next_key |
| [商品订阅](https://developers.weixin.qq.com/doc/store/leagueheadsupplier/api/shop/api_subscribeproduct.md) | `headSupplier.product.subscribe()` | `POST /channels/ec/league/headsupplier/subscription/subscribe` | `product_id` | 否 | — |
| [取消商品订阅](https://developers.weixin.qq.com/doc/store/leagueheadsupplier/api/shop/api_unsubscribeproduct.md) | `headSupplier.product.unsubscribe()` | `POST /channels/ec/league/headsupplier/subscription/unsubscribe` | `product_id` | 否 | — |
| [获取商品活动补贴信息](https://developers.weixin.qq.com/doc/store/leagueheadsupplier/api/shop/api_league_get_product_activity_info.md) | `headSupplier.product.getActivity()` | `POST /channels/ec/league/headsupplier/product/getactivity` | `product_id`、`shop_appid` | 否 | — |
| [获取所有类目](https://developers.weixin.qq.com/doc/store/leagueheadsupplier/api/category/api_getallcategoryfromleague.md) | `category.getAllLeague()` | `GET /channels/ec/category/league/all` | 无参数 | 否 | — |
| [添加机构商品到橱窗](https://developers.weixin.qq.com/doc/store/leagueheadsupplier/api/opentalent/window/api_addwindow.md) | `headSupplier.window.addProduct()` | `POST /channels/ec/league/headsupplier/window/add` | `product_id` | 否 | — |
| [获取达人橱窗授权链接](https://developers.weixin.qq.com/doc/store/leagueheadsupplier/api/opentalent/window/api_getwindowauth.md) | `headSupplier.window.getAuth()` | `POST /channels/ec/league/headsupplier/windowauth/get` | 按场景 | 否 | — |
| [获取达人橱窗授权状态](https://developers.weixin.qq.com/doc/store/leagueheadsupplier/api/opentalent/window/api_getwindowauthstatus.md) | `headSupplier.window.getAuthStatus()` | `POST /channels/ec/league/headsupplier/windowauth/status/get` | 按场景 | 否 | — |
| [查询橱窗上机构商品详情](https://developers.weixin.qq.com/doc/store/leagueheadsupplier/api/opentalent/window/api_getwindowdetail.md) | `headSupplier.window.getProductDetail()` | `POST /channels/ec/league/headsupplier/window/getdetail` | 按场景 | 否 | — |
| [查询橱窗上机构商品列表](https://developers.weixin.qq.com/doc/store/leagueheadsupplier/api/opentalent/window/api_getallwindow.md) | `headSupplier.window.getProductList()` | `POST /channels/ec/league/headsupplier/window/getall` | `offset` | 否 | — |
| [从橱窗移除机构商品](https://developers.weixin.qq.com/doc/store/leagueheadsupplier/api/opentalent/window/api_removewindow.md) | `headSupplier.window.removeProduct()` | `POST /channels/ec/league/headsupplier/window/remove` | 按场景 | 否 | — |
| [获取合作商品列表](https://developers.weixin.qq.com/doc/store/leagueheadsupplier/api/opentalent/getshop/api_getcooperativeitemlist.md) | `headSupplier.item.getCooperativeItemList()` | `POST /channels/ec/league/headsupplier/cooperativeitem/list/get` | `commission_type`、`page_size` | 否 | next_key |
| [获取机构选品广场商品列表](https://developers.weixin.qq.com/doc/store/leagueheadsupplier/api/opentalent/getshop/api_listselectionproducts.md) | `headSupplier.item.getSelectionProductsList()` | `POST /channels/ec/league/headsupplier/selectionproducts/list/get` | `plan_type` | 否 | next_key |
| [获取商品推广参数详情](https://developers.weixin.qq.com/doc/store/leagueheadsupplier/api/opentalent/getshop/api_getitempromotiondetail.md) | `headSupplier.item.getPromotionDetail()` | `POST /channels/ec/league/headsupplier/item/promotiondetail/get` | `head_supplier_item_link` | 否 | — |
| [配置达人佣金率](https://developers.weixin.qq.com/doc/store/leagueheadsupplier/api/opentalent/getshop/api_addsubitem.md) | `headSupplier.item.addSubItem()` | `POST /channels/ec/league/headsupplier/subitem/add` | `cooperative_item_id` | 否 | — |
| [获取机构配置达人佣金计划列表](https://developers.weixin.qq.com/doc/store/leagueheadsupplier/api/opentalent/getshop/api_getsubitemlist.md) | `headSupplier.item.getSubItemList()` | `POST /channels/ec/league/headsupplier/subitem/list/get` | `cooperative_item_id`、`page_size` | 否 | — |
| [机构添加合作商品](https://developers.weixin.qq.com/doc/store/leagueheadsupplier/api/opentalent/getshop/api_addcooperativeitem.md) | `headSupplier.item.addCooperativeItem()` | `POST /channels/ec/league/headsupplier/cooperativeitem/add` | `head_supplier_item_link` | 否 | — |
| [机构给帮卖机构供货](https://developers.weixin.qq.com/doc/store/leagueheadsupplier/api/opentalent/getshop/api_add_secondheadsupplier_item.md) | `headSupplier.item.addSecondHeadSupplierItem()` | `POST /channels/ec/league/headsupplier/secondheadsupplieritem/add` | `plan_type`、`service_ratio` | 否 | — |
| [机构获取已添加的推广计划](https://developers.weixin.qq.com/doc/store/leagueheadsupplier/api/opentalent/getshop/api_get_secondheadsupplier_itemlist.md) | `headSupplier.item.getSecondHeadSupplierItemList()` | `POST /channels/ec/league/headsupplier/secondheadsupplieritem/getlist` | `plan_type`、`limit`、`offset` | 否 | — |
| [机构更新或删除已添加的推广计划](https://developers.weixin.qq.com/doc/store/leagueheadsupplier/api/opentalent/getshop/api_update_secondheadsupplier_item.md) | `headSupplier.item.updateSecondHeadSupplierItem()` | `POST /channels/ec/league/headsupplier/secondheadsupplieritem/update` | `plan_type`、`update_type` | 否 | — |
| [获取推客对某个商品的推广短链](https://developers.weixin.qq.com/doc/store/leagueheadsupplier/api/sharer/getshop/api_getproductpromotionlinkinfo.md) | `promoter.getProductPromotionLinkInfo()` | `POST /channels/ec/promoter/get_product_promotion_link_info` | 按场景 | 否 | — |
| [获取推客对某个商品的推广二维码](https://developers.weixin.qq.com/doc/store/leagueheadsupplier/api/sharer/getshop/api_getproductpromotionqrcodeinfo.md) | `promoter.getProductPromotionQrCodeInfo()` | `POST /channels/ec/promoter/get_product_promotion_qrcode_info` | 按场景 | 否 | — |
| [获取可推广的商品详情](https://developers.weixin.qq.com/doc/store/leagueheadsupplier/api/sharer/getshop/api_getpromoteproductdetail.md) | `promoter.getPromoteProductDetail()` | `POST /channels/ec/promoter/get_promote_product_detail` | `shop_appid`、`plan_type`、`product_id` | 否 | — |
| [获取可推广的商品id列表](https://developers.weixin.qq.com/doc/store/leagueheadsupplier/api/sharer/getshop/api_getpromoteproductlist.md) | `promoter.getPromoteProductList()` | `POST /channels/ec/promoter/get_promote_product_list` | `plan_type`、`page_size` | 否 | next_key |
| [获取某个推客某个商品的内嵌商品卡片product_promotion_link](https://developers.weixin.qq.com/doc/store/leagueheadsupplier/api/sharer/getshop/api_getpromotersingleproductpromotioninfo.md) | `promoter.getPromoterSingleProductPromotionInfo()` | `POST /channels/ec/promoter/get_promoter_single_product_promotion_info` | 按场景 | 否 | — |
| [获取推客的某个商品的推广分佣比例](https://developers.weixin.qq.com/doc/store/leagueheadsupplier/api/sharer/getshop/api_getsharerproductcommissioninfo.md) | `promoter.getSharerProductCommissionInfo()` | `POST /channels/ec/promoter/get_sharer_product_commission_info` | `sharer_appid`、`product_id` | 否 | — |
| [设置推客的单个商品的分佣比例信息](https://developers.weixin.qq.com/doc/store/leagueheadsupplier/api/sharer/getshop/api_setsharerproductcommissioninfo.md) | `promoter.setSharerProductCommissionInfo()` | `POST /channels/ec/promoter/set_sharer_product_commission_info` | `sharer_appid`、`commission_ratio`、`product_id` | 否 | — |
| [获取商品推广统计数据](https://developers.weixin.qq.com/doc/store/leagueheadsupplier/api/sharer/getshop/api_getpromoterproductsharestats.md) | `headSupplier.promoterAction.getProductShareStats()` | `POST /channels/ec/league/headsupplier/promoteraction/getproductsharestats` | `sharer_appid`、`product_id`、`start_time`、`end_time` | 否 | — |
| [获取佣金单详情](https://developers.weixin.qq.com/doc/store/leagueheadsupplier/api/order/api_getorder.md) | `headSupplier.order.get()` | `POST /channels/ec/league/headsupplier/order/get` | `order_id`、`sku_id` | 否 | — |
| [获取佣金单列表](https://developers.weixin.qq.com/doc/store/leagueheadsupplier/api/order/api_getorderlist.md) | `headSupplier.order.getList()` | `POST /channels/ec/league/headsupplier/order/list/get` | `page_size` | 否 | next_key |
| [获取机构账户余额](https://developers.weixin.qq.com/doc/store/leagueheadsupplier/api/balance/api_getbalance.md) | `headSupplier.funds.getBalance()` | `POST /channels/ec/league/headsupplier/funds/balance/get` | 无参数 | 否 | — |
| [获取资金流水详情](https://developers.weixin.qq.com/doc/store/leagueheadsupplier/api/balance/api_getfundsflowdetail.md) | `headSupplier.funds.getFlowDetail()` | `POST /channels/ec/league/headsupplier/funds/flowdetail/get` | `flow_id` | 否 | — |
| [获取资金流水列表](https://developers.weixin.qq.com/doc/store/leagueheadsupplier/api/balance/api_getfundsflowlist.md) | `headSupplier.funds.getFlowList()` | `POST /channels/ec/league/headsupplier/funds/flowlist/get` | 按场景 | 否 | next_key |
| [推客机构获取内容推广的自营商品订单详情](https://developers.weixin.qq.com/doc/store/leagueheadsupplier/api/sharer/clue/api_getclue.md) | `headSupplier.clue.getOrder()` | `POST /channels/ec/league/headsupplier/clue/get` | `order_id`、`sku_id` | 否 | — |
| [推客机构获取内容推广的自营商品订单列表](https://developers.weixin.qq.com/doc/store/leagueheadsupplier/api/sharer/clue/api_getcluelist.md) | `headSupplier.clue.getOrderList()` | `POST /channels/ec/league/headsupplier/clue/list/get` | `create_time_range`、`page_size` | 否 | next_key |
| [获取推客的注册状态以及和机构的绑定状态](https://developers.weixin.qq.com/doc/store/leagueheadsupplier/api/sharer/account/api_getpromoterregisterandbindstatus.md) | `promoter.getPromoterRegisterAndBindStatus()` | `POST /channels/ec/promoter/get_promoter_register_and_bind_status` | `is_simple_register` | 否 | — |
| [设置推客的的分佣类型和比例信息](https://developers.weixin.qq.com/doc/store/leagueheadsupplier/api/sharer/account/api_setsharercommissioninfo.md) | `promoter.setSharerCommissionInfo()` | `POST /channels/ec/promoter/set_sharer_commission_info` | `sharer_appid`、`commission_ratio`、`commission_type` | 否 | — |
| [获取机构绑定的推客信息](https://developers.weixin.qq.com/doc/store/leagueheadsupplier/api/sharer/account/api_getbindsharerlist.md) | `promoter.getBindSharerList()` | `POST /channels/ec/promoter/get_bind_sharer_list` | `page_size` | 否 | next_key |
| [机构解绑推客](https://developers.weixin.qq.com/doc/store/leagueheadsupplier/api/sharer/account/api_mmecpromoter_headsupplier_unbind_promoter.md) | `promoter.headSupplierUnbindPromoter()` | `POST /channels/ec/promoter/headsupplier_unbind_promoter` | `sharer_appid` | 否 | — |
| [获取合作的小店列表](https://developers.weixin.qq.com/doc/store/leagueheadsupplier/api/sharer/account/api_getbindshoplist.md) | `promoter.getBindShopList()` | `POST /channels/ec/promoter/get_bind_shop_list` | `page_size` | 否 | next_key |
| [获取合作小店的关联账号列表](https://developers.weixin.qq.com/doc/store/leagueheadsupplier/api/sharer/account/api_getbindshoppromoterlist.md) | `promoter.getBindShopPromoterList()` | `POST /channels/ec/promoter/get_bind_shop_promoter_list` | `page_size`、`shop_appid` | 否 | next_key |
| [获取合作的带货者列表](https://developers.weixin.qq.com/doc/store/leagueheadsupplier/api/sharer/account/api_getbindtalentlist.md) | `promoter.getBindTalentList()` | `POST /channels/ec/promoter/get_bind_talent_list` | `page_size` | 否 | next_key |
| [获取定向券ID列表](https://developers.weixin.qq.com/doc/store/leagueheadsupplier/api/sharer/coupon/api_getpromotecooperativecouponlist.md) | `promoter.getCooperativeCouponList()` | `POST /channels/ec/promoter/get_cooperative_coupon_list` | `page_size` | 否 | next_key |
| [获取券ID对应的详情内容](https://developers.weixin.qq.com/doc/store/leagueheadsupplier/api/sharer/coupon/api_getpromotecoupondetail.md) | `promoter.getCouponDetail()` | `POST /channels/ec/promoter/get_coupon_detail` | `coupon_id` | 否 | — |
| [获取某个券ID对应的小程序内嵌微信小店优惠券推广参数](https://developers.weixin.qq.com/doc/store/leagueheadsupplier/api/sharer/coupon/api_getpromotecouponpromotersharelink.md) | `promoter.getCouponPromoterShareLink()` | `POST /channels/ec/promoter/get_coupon_promoter_share_link` | `coupon_id` | 否 | — |
| [获取某个券ID对应的推广二维码](https://developers.weixin.qq.com/doc/store/leagueheadsupplier/api/sharer/coupon/api_getpromotecouponqrcode.md) | `promoter.getCouponQrCode()` | `POST /channels/ec/promoter/get_coupon_qr_code` | `coupon_id` | 否 | — |
| [获取某个券ID对应的推广短链](https://developers.weixin.qq.com/doc/store/leagueheadsupplier/api/sharer/coupon/api_getpromotecouponshortlink.md) | `promoter.getCouponShortLink()` | `POST /channels/ec/promoter/get_coupon_short_link` | `coupon_id` | 否 | — |
| [获取公开券ID列表](https://developers.weixin.qq.com/doc/store/leagueheadsupplier/api/sharer/coupon/api_getpromotepublishcouponlist.md) | `promoter.getPublicCouponList()` | `POST /channels/ec/promoter/get_public_coupon_list` | `page_size` | 否 | next_key |
| [分发优惠券给其他机构](https://developers.weixin.qq.com/doc/store/leagueheadsupplier/api/sharer/coupon/api_set_coupon_to_headsupplier.md) | `promoter.setCouponToHeadSupplier()` | `POST /channels/ec/promoter/set_coupon_to_headsupplier` | `to_head_supplier_appid`、`coupon_id` | 否 | — |
| [获取分发给其他机构的优惠券](https://developers.weixin.qq.com/doc/store/leagueheadsupplier/api/sharer/coupon/api_get_coupon_to_headsupplier.md) | `promoter.getCouponToHeadSupplier()` | `POST /channels/ec/promoter/get_coupon_to_headsupplier` | `to_head_supplier_appid`、`limit`、`page_context` | 否 | — |
| [获取直播大场保护的提报二维码](https://developers.weixin.qq.com/doc/store/leagueheadsupplier/api/sharer/live/api_getliveprotectionqrcode.md) | `headSupplier.liveProtection.getQrCode()` | `POST /channels/ec/league/headsupplier/liveprotection/getqrcode` | 无参数 | 否 | — |
| [获取某个带货者当前直播的带货商品列表](https://developers.weixin.qq.com/doc/store/leagueheadsupplier/api/sharer/live/api_getlivecommissionproductlist.md) | `promoter.getLiveCommissionProductList()` | `POST /channels/ec/promoter/get_live_commission_product_list` | `talent_appid`、`page_size` | 否 | next_key |
| [获取带货者的直播预约列表](https://developers.weixin.qq.com/doc/store/leagueheadsupplier/api/sharer/live/api_getlivenoticerecordlist.md) | `promoter.getLiveNoticeRecordList()` | `POST /channels/ec/promoter/get_live_notice_record_list` | `talent_appid` | 否 | — |
| [为某个推客生成单个直播预约的推广二维码](https://developers.weixin.qq.com/doc/store/leagueheadsupplier/api/sharer/live/api_getlivenoticerecordqrcode.md) | `promoter.getLiveNoticeRecordQrCode()` | `POST /channels/ec/promoter/get_live_notice_record_qr_code` | `talent_appid`、`notice_id`、`sharer_appid` | 否 | — |
| [获取直播预约的单个推客的推广预约人数](https://developers.weixin.qq.com/doc/store/leagueheadsupplier/api/sharer/live/api_getlivenoticereservationinfo.md) | `promoter.getLiveNoticeReservationInfo()` | `POST /channels/ec/promoter/get_live_notice_reservation_info` | `live_notice_id`、`sharer_appid` | 否 | — |
| [获取带货者的直播列表](https://developers.weixin.qq.com/doc/store/leagueheadsupplier/api/sharer/live/api_getliverecordlist.md) | `promoter.getLiveRecordList()` | `POST /channels/ec/promoter/get_live_record_list` | `talent_appid`、`mini_program_appid` | 否 | — |
| [为某个推客生成单个直播的推广二维码](https://developers.weixin.qq.com/doc/store/leagueheadsupplier/api/sharer/live/api_getliverecordqrcode.md) | `promoter.getLiveRecordQrCode()` | `POST /channels/ec/promoter/get_live_record_qr_code` | `talent_appid`、`export_id`、`sharer_appid` | 否 | — |
| [获取小店关联账号的当前直播的自营商品列表](https://developers.weixin.qq.com/doc/store/leagueheadsupplier/api/sharer/live/api_getshoplivecommissionproductlist.md) | `promoter.getShopLiveCommissionProductList()` | `POST /channels/ec/promoter/get_shop_live_commission_product_list` | `page_size`、`shop_appid`、`promoter_id`、`promoter_type` | 否 | next_key |
| [获取小店关联账号的预约直播列表](https://developers.weixin.qq.com/doc/store/leagueheadsupplier/api/sharer/live/api_getshoplivenoticerecordlist.md) | `promoter.getShopLiveNoticeRecordList()` | `POST /channels/ec/promoter/get_shop_live_notice_record_list` | `shop_appid`、`promoter_id`、`promoter_type` | 否 | — |
| [为推客生成小店关联账号直播预约的推广二维码](https://developers.weixin.qq.com/doc/store/leagueheadsupplier/api/sharer/live/api_getshoplivenoticerecordqrcode.md) | `promoter.getShopLiveNoticeRecordQrCode()` | `POST /channels/ec/promoter/get_shop_live_notice_record_qr_code` | `shop_appid`、`promoter_id`、`notice_id`、`sharer_appid`、`promoter_type` | 否 | — |
| [获取小店关联账号的直播列表](https://developers.weixin.qq.com/doc/store/leagueheadsupplier/api/sharer/live/api_getshopliverecordlist.md) | `promoter.getShopLiveRecordList()` | `POST /channels/ec/promoter/get_shop_live_record_list` | `shop_appid`、`promoter_id`、`mini_program_appid`、`sharer_appid`、`promoter_type` | 否 | — |
| [为推客生成小店关联账号直播的推广二维码](https://developers.weixin.qq.com/doc/store/leagueheadsupplier/api/sharer/live/api_getshopliverecordqrcode.md) | `promoter.getShopLiveRecordQrCode()` | `POST /channels/ec/promoter/get_shop_live_record_qr_code` | `shop_appid`、`promoter_id`、`export_id`、`sharer_appid`、`promoter_type` | 否 | — |
| [为推客获取小店关联账号直播预约的推广参数](https://developers.weixin.qq.com/doc/store/leagueheadsupplier/api/sharer/live/api_getshoplivenoticepromotersharelink.md) | `promoter.getShopLiveNoticePromoterShareLink()` | `POST /channels/ec/promoter/get_shop_live_notice_promoter_share_link` | `shop_appid`、`promoter_id`、`promoter_type`、`notice_id`、`sharer_appid` | 否 | — |
| [生成某个带货者的用于直播预约的推广参数](https://developers.weixin.qq.com/doc/store/leagueheadsupplier/api/sharer/live/api_getlivenoticepromotersharelink.md) | `promoter.getLiveNoticePromoterShareLink()` | `POST /channels/ec/promoter/get_live_notice_promoter_share_link` | `mini_program_appid`、`notice_id`、`talent_appid`、`sharer_appid` | 否 | — |
| [获取带货者推广的短视频信息](https://developers.weixin.qq.com/doc/store/leagueheadsupplier/api/sharer/video/api_getfeedlist.md) | `promoter.getFeedList()` | `POST /channels/ec/promoter/get_feed_list` | `talent_appid`、`page_size` | 否 | next_key |
| [生成某个带货者的某些短视频内嵌短视频卡片需要的feedtoken](https://developers.weixin.qq.com/doc/store/leagueheadsupplier/api/sharer/video/api_getfeedpromotioninfo.md) | `promoter.getFeedPromotionInfo()` | `POST /channels/ec/promoter/get_feed_promotion_info` | `feed_list`、`mini_program_appid`、`talent_appid` | 否 | — |
| [获取小店关联账号的短视频列表](https://developers.weixin.qq.com/doc/store/leagueheadsupplier/api/sharer/video/api_getshopfeedlist.md) | `promoter.getShopFeedList()` | `POST /channels/ec/promoter/get_shop_feed_list` | `page_size`、`shop_appid`、`promoter_id`、`promoter_type` | 否 | next_key |
| [生成小店关联账号的短视频内嵌小程序推广信息](https://developers.weixin.qq.com/doc/store/leagueheadsupplier/api/sharer/video/api_getshopfeedpromotioninfo.md) | `promoter.getShopFeedPromotionInfo()` | `POST /channels/ec/promoter/get_shop_feed_promotion_info` | `shop_appid`、`promoter_id`、`mini_program_appid`、`feed_list`、`sharer_appid` | 否 | — |
| [获取小店关联账号的文章列表](https://developers.weixin.qq.com/doc/store/leagueheadsupplier/api/sharer/article/api_getshopmparticlelist.md) | `promoter.getShopMpArticleList()` | `POST /channels/ec/promoter/get_shop_mp_article_list` | `page_size`、`shop_appid`、`promoter_id`、`promoter_type`、`sharer_appid` | 否 | next_key |
| [获取某个带货者可推广文章列表](https://developers.weixin.qq.com/doc/store/leagueheadsupplier/api/sharer/article/api_gettalentbizarticlelist.md) | `promoter.getTalentBizArticleList()` | `POST /channels/ec/promoter/get_talent_biz_article_list` | `talent_appid`、`page_size`、`sharer_appid` | 否 | next_key |
| [获取直播预告推广统计数据](https://developers.weixin.qq.com/doc/store/leagueheadsupplier/api/sharer/live/api_getlivenoticestats.md) | `headSupplier.promoterAction.getLiveNoticeStats()` | `POST /channels/ec/league/headsupplier/promoteraction/getlivenoticestats` | `sharer_appid`、`live_notice_id`、`start_time`、`end_time` | 否 | — |
| [获取直播推广统计数据](https://developers.weixin.qq.com/doc/store/leagueheadsupplier/api/sharer/live/api_getpromoterlivestats.md) | `headSupplier.promoterAction.getLiveStats()` | `POST /channels/ec/league/headsupplier/promoteraction/getlivestats` | `sharer_appid`、`live_id`、`start_time`、`end_time` | 否 | — |

## 消息回调

| 接收身份 | 事件 | 协议值 | 类型 | 回包 |
| --- | --- | --- | --- | --- |
| shop | [售后单更新通知](https://developers.weixin.qq.com/doc/store/shop/notify/aftersale_callback/channels_ec_aftersale_update.md) | `channels_ec_aftersale_update` | `ChannelsEcAftersaleUpdateEvent` | success |
| shop | [订单发货](https://developers.weixin.qq.com/doc/store/shop/notify/order_callback/channels_ec_order_deliver.md) | `channels_ec_order_deliver` | `ChannelsEcOrderDeliverEvent` | success |
| shop | [订单支付成功](https://developers.weixin.qq.com/doc/store/shop/notify/order_callback/channels_ec_order_pay.md) | `channels_ec_order_pay` | `ChannelsEcOrderPayEvent` | success |
| shop | [纠纷单更新通知](https://developers.weixin.qq.com/doc/store/shop/notify/aftersale_callback/channels_ec_complaint_update.md) | `channels_ec_complaint_update` | `ChannelsEcComplaintUpdateEvent` | success |
| shop | [保障单更新通知](https://developers.weixin.qq.com/doc/store/shop/notify/aftersale_callback/channels_ec_guarantee_update.md) | `channels_ec_guarantee_update` | `ChannelsEcGuaranteeUpdateEvent` | success |
| shop | [品牌资质事件通知](https://developers.weixin.qq.com/doc/store/shop/notify/brand_callback/brand_event.md) | `channels_ec_brand` | `ChannelsEcBrandEvent` | success |
| shop | [类目审核结果通知](https://developers.weixin.qq.com/doc/store/shop/notify/category_callback/ProductCategoryAudit.md) | `product_category_audit` | `ProductCategoryAuditEvent` | success |
| shop | [API变更日志回调](https://developers.weixin.qq.com/doc/store/shop/notify/common_callback/API_change_log_callback.md) | `api_diff` | `ApiDiffEvent` | success |
| shop | [创建优惠券通知](https://developers.weixin.qq.com/doc/store/shop/notify/coupon_callback/channels_ec_coupon_create.md) | `channels_ec_coupon_create` | `ChannelsEcCouponCreateEvent` | success |
| shop | [删除优惠券通知](https://developers.weixin.qq.com/doc/store/shop/notify/coupon_callback/channels_ec_coupon_delete.md) | `channels_ec_coupon_delete` | `ChannelsEcCouponDeleteEvent` | success |
| shop | [优惠券过期通知](https://developers.weixin.qq.com/doc/store/shop/notify/coupon_callback/channels_ec_coupon_expire.md) | `channels_ec_coupon_expire` | `ChannelsEcCouponExpireEvent` | success |
| shop | [优惠券信息更新通知](https://developers.weixin.qq.com/doc/store/shop/notify/coupon_callback/channels_ec_coupon_info_change.md) | `channels_ec_coupon_info_change` | `ChannelsEcCouponInfoChangeEvent` | success |
| shop | [作废优惠券通知](https://developers.weixin.qq.com/doc/store/shop/notify/coupon_callback/channels_ec_coupon_invalid.md) | `channels_ec_coupon_invalid` | `ChannelsEcCouponInvalidEvent` | success |
| shop | [领取优惠券通知](https://developers.weixin.qq.com/doc/store/shop/notify/coupon_callback/channels_ec_coupon_receive.md) | `channels_ec_coupon_receive` | `ChannelsEcCouponReceiveEvent` | success |
| shop | [用户优惠券过期通知](https://developers.weixin.qq.com/doc/store/shop/notify/coupon_callback/channels_ec_user_coupon_expire.md) | `channels_ec_user_coupon_expire` | `ChannelsEcUserCouponExpireEvent` | success |
| shop | [优惠券返还通知](https://developers.weixin.qq.com/doc/store/shop/notify/coupon_callback/channels_ec_user_coupon_unuse.md) | `channels_ec_user_coupon_unuse` | `ChannelsEcUserCouponUnuseEvent` | success |
| shop | [优惠券核销通知](https://developers.weixin.qq.com/doc/store/shop/notify/coupon_callback/channels_ec_user_coupon_use.md) | `channels_ec_user_coupon_use` | `ChannelsEcUserCouponUseEvent` | success |
| shop | [结算账户变更回调](https://developers.weixin.qq.com/doc/store/shop/notify/funds_callback/channels_ec_acct_notify.md) | `channels_ec_acct_notify` | `ChannelsEcAcctNotifyEvent` | success |
| shop | [提现回调](https://developers.weixin.qq.com/doc/store/shop/notify/funds_callback/channels_ec_withdraw_notify.md) | `channels_ec_withdraw_notify` | `ChannelsEcWithdrawNotifyEvent` | success |
| shop | [提现二维码回调](https://developers.weixin.qq.com/doc/store/shop/notify/funds_callback/qrcode_status.md) | `qrcode_status` | `QrCodeStatusEvent` | success |
| shop | [客服消息事件](https://developers.weixin.qq.com/doc/store/shop/notify/kf_callback/kf_msg_event.md) | `commkf_send_msg_to_kf` | `CommkfSendMsgToKfEvent` | success |
| shop | [物流轨迹推送通知](https://developers.weixin.qq.com/doc/store/shop/notify/merchant_callback/ewaybill_push_path.md) | `ewaybill_push_path` | `EwaybillPushPathEvent` | success |
| shop | [订单取消](https://developers.weixin.qq.com/doc/store/shop/notify/order_callback/channels_ec_order_cancel.md) | `channels_ec_order_cancel` | `ChannelsEcOrderCancelEvent` | success |
| shop | [订单确认收货](https://developers.weixin.qq.com/doc/store/shop/notify/order_callback/channels_ec_order_confirm.md) | `channels_ec_order_confirm` | `ChannelsEcOrderConfirmEvent` | success |
| shop | [订单其他信息更新](https://developers.weixin.qq.com/doc/store/shop/notify/order_callback/channels_ec_order_ext_info.md) | `channels_ec_order_ext_info_update` | `ChannelsEcOrderExtInfoUpdateEvent` | success |
| shop | [订单下单](https://developers.weixin.qq.com/doc/store/shop/notify/order_callback/channels_ec_order_new.md) | `channels_ec_order_new` | `ChannelsEcOrderNewEvent` | success |
| shop | [订单结算成功](https://developers.weixin.qq.com/doc/store/shop/notify/order_callback/channels_ec_order_settle.md) | `channels_ec_order_settle` | `ChannelsEcOrderSettleEvent` | success |
| shop | [订单待发货](https://developers.weixin.qq.com/doc/store/shop/notify/order_callback/channels_ec_order_wait_shipping.md) | `channels_ec_order_wait_shipping` | `ChannelsEcOrderWaitShippingEvent` | success |
| shop | [工单创建通知](https://developers.weixin.qq.com/doc/store/shop/notify/platformkf/ec_platform_kf_create_mch_ticket.md) | `ec_platform_kf_create_mch_ticket` | `EcPlatformKfCreateMchTicketEvent` | success |
| shop | [工单超时通知](https://developers.weixin.qq.com/doc/store/shop/notify/platformkf/ec_platform_kf_ticket_timeout.md) | `ec_platform_kf_ticket_timeout` | `EcPlatformKfTicketTimeoutEvent` | success |
| shop | [商品审核](https://developers.weixin.qq.com/doc/store/shop/notify/product_callback/ProductSpuAudit.md) | `product_spu_audit` | `ProductSpuAuditEvent` | success |
| shop | [商品上下架](https://developers.weixin.qq.com/doc/store/shop/notify/product_callback/ProductSpuListing.md) | `product_spu_listing` | `ProductSpuListingEvent` | success |
| shop | [商品更新](https://developers.weixin.qq.com/doc/store/shop/notify/product_callback/ProductSpuUpdate.md) | `product_spu_update` | `ProductSpuUpdateEvent` | success |
| shop | [商品定时开售](https://developers.weixin.qq.com/doc/store/shop/notify/product_callback/Product_TimingOnSale_Event_Notification.md) | `product_spu_timing_onsale` | `ProductSpuTimingOnsaleEvent` | success |
| shop | [小店状态变更回调事件](https://developers.weixin.qq.com/doc/store/shop/notify/storebasics_callback/channels_ec_basic_change_status.md) | `channels_ec_change_status` | `ChannelsEcChangeStatusEvent` | success |
| shop | [小店最终注销回调事件](https://developers.weixin.qq.com/doc/store/shop/notify/storebasics_callback/channels_ec_basic_close_store.md) | `channels_ec_close_store` | `ChannelsEcCloseStoreEvent` | success |
| shop | [小店修改头像事件](https://developers.weixin.qq.com/doc/store/shop/notify/storebasics_callback/set_headimg.md) | `set_shop_headimg` | `SetShopHeadimgEvent` | success |
| shop | [小店修改名称事件](https://developers.weixin.qq.com/doc/store/shop/notify/storebasics_callback/set_shop_nickname.md) | `set_shop_nickname` | `SetShopNicknameEvent` | success |
| shop | [虚拟号更新回调通知](https://developers.weixin.qq.com/doc/store/shop/notify/merchant_callback/delivery_virtual_number_get_push_poll.md) | `channels_ec_phonenumberpool_update` | `ChannelsEcPhonenumberpoolUpdateEvent` | success |
| shop | [平台运单发货通知](https://developers.weixin.qq.com/doc/store/shop/notify/merchant_callback/delivery_virtual_number_get_push_waybill.md) | `channels_ec_phonenumber_push` | `ChannelsEcPhonenumberPushEvent` | success |
| supplier | [类目审核结果通知](https://developers.weixin.qq.com/doc/store/supplier/notify/category_callback/Category_Review_Result_Notification.md) | `product_category_audit` | `ProductCategoryAuditEvent` | success |
| supplier | [API变更日志回调](https://developers.weixin.qq.com/doc/store/supplier/notify/common_callback/API_change_log_callback.md) | `api_diff` | `ApiDiffEvent` | success |
| supplier | [代发单新增](https://developers.weixin.qq.com/doc/store/supplier/notify/ds_order_notify/ds_order_add_notice.md) | `dropship_order_new` | `DropshipOrderNewEvent` | success |
| supplier | [代发单取消](https://developers.weixin.qq.com/doc/store/supplier/notify/ds_order_notify/ds_order_cancel_notice.md) | `dropship_order_cancel` | `DropshipOrderCancelEvent` | success |
| supplier | [代发单更新](https://developers.weixin.qq.com/doc/store/supplier/notify/ds_order_notify/ds_order_update_notice.md) | `dropship_order_update` | `DropshipOrderUpdateEvent` | success |
| supplier | [电子面单「委托打单」委托关系变化通知](https://developers.weixin.qq.com/doc/store/supplier/notify/merchant_callback/channels_ec_logistics_supplier_delegation_change.md) | `channels_ec_logistics_supplier_delegation_change` | `ChannelsEcLogisticsSupplierDelegationChangeEvent` | DelegationReply |
| supplier | [物流轨迹推送通知](https://developers.weixin.qq.com/doc/store/supplier/notify/merchant_callback/ewaybill_push_path.md) | `ewaybill_push_path` | `EwaybillPushPathEvent` | success |
| supplier | [商家关联供货商邀请](https://developers.weixin.qq.com/doc/store/supplier/notify/partnership/invite_supplier.md) | `ec_supplier_invite_relation` | `EcSupplierInviteRelationEvent` | success |
| supplier | [供货单取消](https://developers.weixin.qq.com/doc/store/supplier/notify/supply-order/supply_order_cancel.md) | `supply_order_cancel` | `SupplyOrderCancelEvent` | success |
| supplier | [供货单完成](https://developers.weixin.qq.com/doc/store/supplier/notify/supply-order/supply_order_complete.md) | `supply_order_complete` | `SupplyOrderCompleteEvent` | success |
| supplier | [供货单新增](https://developers.weixin.qq.com/doc/store/supplier/notify/supply-order/supply_order_new.md) | `supply_order_new` | `SupplyOrderNewEvent` | success |
| supplier | [供货单更新](https://developers.weixin.qq.com/doc/store/supplier/notify/supply-order/supply_order_update.md) | `supply_order_update` | `SupplyOrderUpdateEvent` | success |
| supplier | [货品审核](https://developers.weixin.qq.com/doc/store/supplier/notify/supply-product/ec_supplier_product_audit.md) | `ec_supplier_product_audit` | `EcSupplierProductAuditEvent` | success |
| supplier | [货品上下架](https://developers.weixin.qq.com/doc/store/supplier/notify/supply-product/ec_supplier_product_listing.md) | `ec_supplier_product_listing` | `EcSupplierProductListingEvent` | success |
| supplier | [货品更新](https://developers.weixin.qq.com/doc/store/supplier/notify/supply-product/ec_supplier_product_update.md) | `ec_supplier_product_update` | `EcSupplierProductUpdateEvent` | success |
| wxa | [用户进入下单页获取初始会员权益](https://developers.weixin.qq.com/doc/store/shop/notify/wxa_callback/channels_ec_gen_order_info_init.md) | `channels_ec_gen_order_info_init` | `ChannelsEcGenOrderInfoInitEvent` | DiscountReply |
| wxa | [用户取消使用会员权益](https://developers.weixin.qq.com/doc/store/shop/notify/wxa_callback/channels_ec_order_unuse_vip_discount.md) | `channels_ec_order_unuse_vip_discount` | `ChannelsEcOrderUnuseVipDiscountEvent` | success |
| wxa | [用户下单使用会员权益](https://developers.weixin.qq.com/doc/store/shop/notify/wxa_callback/channels_ec_order_use_vip_discount.md) | `channels_ec_order_use_vip_discount` | `ChannelsEcOrderUseVipDiscountEvent` | UseDiscountReply |
| wxa | [用户静默关联小店会员通知](https://developers.weixin.qq.com/doc/store/shop/notify/wxa_callback/channels_ec_vip_user_auto_add.md) | `channels_ec_vip_user_auto_add` | `ChannelsEcVipUserAutoAddEvent` | success |
| wxa | [静默关联时获取小程序会员信息](https://developers.weixin.qq.com/doc/store/shop/notify/wxa_callback/channels_ec_vip_user_info_get.md) | `channels_ec_vip_user_info_get` | `ChannelsEcVipUserInfoGetEvent` | MemberReply |
| wxa | [订单通知](https://developers.weixin.qq.com/doc/store/shop/linkstore/miniprogram_connection/miniprogram_callback/Order_notification.md) | `cooperation_shop_order` | `CooperationShopOrderEvent` | success |
| wxa | [订单通知](https://developers.weixin.qq.com/doc/store/shop/linkstore/miniprogram_connection/miniprogram_callback/Order_notification.md) | `related_shop_order_submission` | `RelatedShopOrderSubmissionEvent` | success |
| talent | [API变更日志回调](https://developers.weixin.qq.com/doc/store/talent/notify/API_change_log_callback.md) | `api_diff` | `ApiDiffEvent` | success |
| talent | [达人佣金单变更回调](https://developers.weixin.qq.com/doc/store/talent/notify/talent_commission_order_update.md) | `talent_commission_order_update` | `TalentCommissionOrderUpdateEvent` | success |
| league | [API变更日志回调](https://developers.weixin.qq.com/doc/store/leagueheadsupplier/callback/API_change_log_callback.md) | `api_diff` | `ApiDiffEvent` | success |
| league | [机构佣金单变更回调](https://developers.weixin.qq.com/doc/store/leagueheadsupplier/callback/head_supplier_commission_order_update.md) | `head_supplier_commission_order_update` | `HeadSupplierCommissionOrderUpdateEvent` | success |
| league | [机构商品变更通知](https://developers.weixin.qq.com/doc/store/leagueheadsupplier/callback/head_supplier_item_update.md) | `head_supplier_item_update` | `HeadSupplierItemUpdateEvent` | success |
| league | [订阅商品基础信息变更通知](https://developers.weixin.qq.com/doc/store/leagueheadsupplier/callback/head_supplier_subscribe_baseinfo_update.md) | `head_supplier_subscribe_product_baseinfo_update` | `HeadSupplierSubscribeProductBaseinfoUpdateEvent` | success |
| league | [订阅商品计划信息变更通知](https://developers.weixin.qq.com/doc/store/leagueheadsupplier/callback/head_supplier_subscribe_planinfo_update.md) | `head_supplier_subscribe_product_planinfo_update` | `HeadSupplierSubscribeProductPlaninfoUpdateEvent` | success |
| league | [推客绑定机构的回调](https://developers.weixin.qq.com/doc/store/leagueheadsupplier/callback/promoter_bind_event.md) | `promoter_bind_result` | `PromoterBindResultEvent` | success |
| league | [达人橱窗解除授权通知](https://developers.weixin.qq.com/doc/store/leagueheadsupplier/callback/talent_window_cancel_auth_callback.md) | `talent_window_cancel_auth` | `TalentWindowCancelAuthEvent` | success |
